import {api, asset, json, mime, sitesIdentity} from './service.mjs';
import files from './files.mjs';
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    try {
      if (url.pathname.startsWith('/api/')) {
        const mode=env.AUTH_MODE==='dummy'?'dummy':'sites';
        const user=mode==='sites'?sitesIdentity(request):null;
        const db={all:async (sql,params)=>(await env.DB.prepare(sql).bind(...params).all()).results};
        return await api(request,{db,user,mode,origin:url.origin,pinSecret:env.PIN_SECRET});
      }
      const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
      if (!['GET','HEAD'].includes(request.method) || !Object.hasOwn(files,name)) return new Response('Not found',{status:404});
      const file=files[name];
      if (name==='so-chi-source.zip') {
        if (!sitesIdentity(request)) return new Response('Sign in through Sổ Chi to download the source.',{status:401});
        const bytes=request.method==='HEAD'?null:Uint8Array.from(atob(file.base64),char=>char.charCodeAt(0));
        const response=asset(bytes,'application/zip','private, no-store');
        response.headers.set('content-disposition','attachment; filename="so-chi-source.zip"');
        return response;
      }
      const type=mime[name.split('.').at(-1)];
      const bytes=typeof file==='string'?file:Uint8Array.from(atob(file.base64),char=>char.charCodeAt(0));
      return asset(request.method==='HEAD'?null:bytes,type);
    } catch(error) {
      console.error('Sổ Chi request error',error.message);
      return json({error:'Chưa kết nối được với Sổ Chi. Vui lòng thử lại.'},503);
    }
  }
};
