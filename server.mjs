import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {readFile} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import pg from 'pg';
import {SignJWT, createRemoteJWKSet, jwtVerify} from 'jose';
import {api, asset, json, mime} from './service.mjs';

const mode=process.env.AUTH_MODE==='dummy'?'dummy':process.argv.includes('--demo')?'demo':'google';
const googleAuth=mode==='google';
function option(flag) {
  const i=process.argv.indexOf(flag);
  return i===-1?undefined:process.argv[i+1];
}
const vercel=process.env.VERCEL==='1';
const port=Number(option('--port') ?? process.env.PORT ?? 4173);
const host=option('--host') ?? (vercel?undefined:'127.0.0.1');
const origin=new URL(process.env.APP_ORIGIN || 'http://localhost:'+port).origin;
const secure=origin.startsWith('https:');
const appKey=process.env.GOOGLE_CLIENT_ID;
const appSecret=process.env.GOOGLE_CLIENT_SECRET;
const secret=process.env.SESSION_SECRET;
if (googleAuth && vercel && !secure) {
  throw new Error('Set APP_ORIGIN to the HTTPS URL of this Vercel deployment.');
}
if (googleAuth && (!appKey || !appSecret || !process.env.DATABASE_URL || !secret || secret.length<32)) {
  throw new Error('Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, DATABASE_URL and SESSION_SECRET (at least 32 characters).');
}
if (googleAuth && !secure && !['localhost','127.0.0.1','[::1]'].includes(new URL(origin).hostname)) {
  throw new Error('APP_ORIGIN must use HTTPS outside local development.');
}
const key=new TextEncoder().encode(secret || '');
const pool=googleAuth?new pg.Pool({connectionString:process.env.DATABASE_URL}):null;
pool?.on('error',error=>console.error('Sổ Chi database connection error',error.code || 'unknown'));
const db={all:async (sql,params)=>{
  let i=0;
  return (await pool.query(sql.replaceAll('?',()=>'$'+ ++i),params)).rows;
}};
const oauthKeys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const callback=origin+'/auth/google/callback';
const random=()=>randomBytes(32).toString('base64url');
const sessionCookie='sochi_session';
const flowCookie='sochi_oauth';
function cookie(name,value,maxAge) {
  return `${name}=${value}; Max-Age=${maxAge}; Path=/; HttpOnly; SameSite=Lax${secure?'; Secure':''}`;
}
function readCookie(request,name) {
  return (request.headers.get('cookie') || '').split(';').map(value=>value.trim()).find(value=>value.startsWith(name+'='))?.slice(name.length+1);
}
function token(audience,body,expiry) {
  return new SignJWT(body).setProtectedHeader({alg:'HS256'}).setIssuer(origin).setAudience(audience).setIssuedAt().setExpirationTime(expiry).sign(key);
}
async function verified(request,name,audience) {
  const value=readCookie(request,name);
  if (!value) return null;
  try { return (await jwtVerify(value,key,{issuer:origin,audience,algorithms:['HS256']})).payload; } catch { return null; }
}
function redirect(path,cookies=[]) {
  const headers=new Headers({location:path,'cache-control':'private, no-store','referrer-policy':'no-referrer'});
  for (const value of cookies) headers.append('set-cookie',value);
  return new Response(null,{status:303,headers});
}
async function google(request,url) {
  if (url.pathname==='/auth/google' && request.method==='GET') {
    const flow={state:random(),nonce:random(),verifier:random()};
    const target=new URL('https://accounts.google.com/o/oauth2/v2/auth');
    target.search=new URLSearchParams({
      client_id:appKey,redirect_uri:callback,scope:'openid email profile',response_type:'code',
      state:flow.state,nonce:flow.nonce,code_challenge:createHash('sha256').update(flow.verifier).digest('base64url'),code_challenge_method:'S256'
    }).toString();
    return redirect(target,[cookie(flowCookie,await token('oauth',flow,'10m'),600)]);
  }
  if (url.pathname==='/auth/google/callback' && request.method==='GET') {
    const clear=cookie(flowCookie,'',0);
    try {
      const flow=await verified(request,flowCookie,'oauth');
      const code=url.searchParams.get('code');
      if (!flow || url.searchParams.get('state')!==flow.state || !code) return redirect('/?auth_error=1',[clear]);
      const exchange=await fetch('https://oauth2.googleapis.com/token',{
        method:'POST',signal:AbortSignal.timeout(12000),
        body:new URLSearchParams({code,client_id:appKey,client_secret:appSecret,redirect_uri:callback,grant_type:'authorization_code',code_verifier:flow.verifier})
      });
      if (!exchange.ok) return redirect('/?auth_error=1',[clear]);
      const {id_token:idToken}=await exchange.json();
      const {payload}=await jwtVerify(idToken,oauthKeys,{issuer:['https://accounts.google.com','accounts.google.com'],audience:appKey,algorithms:['RS256']});
      if (!payload.sub || !payload.email || payload.email_verified!==true || payload.nonce!==flow.nonce ||
        (payload.azp && payload.azp!==appKey)) return redirect('/?auth_error=1',[clear]);
      const user={id:'google:'+payload.sub,email:payload.email,name:payload.name || payload.email};
      return redirect('/',[clear,cookie(sessionCookie,await token('session',user,'7d'),604800)]);
    } catch { return redirect('/?auth_error=1',[clear]); }
  }
  if (url.pathname==='/auth/logout' && request.method==='POST') {
    if (request.headers.get('origin')!==origin || request.headers.get('content-type')!=='application/json') return json({error:'Yêu cầu không hợp lệ.'},403);
    const response=json({ok:true});
    response.headers.append('set-cookie',cookie(sessionCookie,'',0));
    return response;
  }
  return new Response('Not found',{status:404});
}
async function route(request) {
  const url=new URL(request.url);
  if (googleAuth && url.pathname.startsWith('/auth/')) return google(request,url);
  if (url.pathname.startsWith('/api/')) {
    const user=googleAuth?await verified(request,sessionCookie,'session'):null;
    return api(request,{db,user,mode,origin,pinSecret:process.env.PIN_SECRET || secret});
  }
  if (!['GET','HEAD'].includes(request.method)) return new Response('Not found',{status:404});
  const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
  const type=mime[file.split('.').at(-1)];
  if (!type || !/^[a-zA-Z0-9.-]+$/.test(file)) return new Response('Not found',{status:404});
  try {
    const body=await readFile(new URL('./public/'+file,import.meta.url));
    return asset(request.method==='HEAD'?null:body,type);
  } catch(error) {
    if(error.code==='ENOENT') return new Response('Not found',{status:404});
    throw error;
  }
}
createServer(async (req,res)=>{
  let response;
  try {
    const target=new URL(req.url,origin);
    if(target.origin!==origin) response=json({error:'Yêu cầu không hợp lệ.'},400);
    else {
      const settings={method:req.method,headers:req.headers};
      if(!['GET','HEAD'].includes(req.method)) Object.assign(settings,{body:Readable.toWeb(req),duplex:'half'});
      response=await route(new Request(target,settings));
    }
  } catch(error) {
    console.error('Sổ Chi request error',error.code || error.name);
    response=json({error:'Chưa kết nối được với Sổ Chi. Vui lòng thử lại.'},503);
  }
  res.statusCode=response.status;
  for(const [name,value] of response.headers) {
    if(name!=='set-cookie') res.setHeader(name,value);
  }
  const cookies=response.headers.getSetCookie();
  if(cookies.length) res.setHeader('set-cookie',cookies);
  if (response.body) Readable.fromWeb(response.body).pipe(res);
  else res.end();
}).listen(port,host,()=>console.log(`Sổ Chi available on ${host ?? '0.0.0.0'}:${port}`));
