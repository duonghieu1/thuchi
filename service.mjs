import {providerIds, defaultProviders} from './public/providers.js';

export const builtin = new Map([
  ['food','Ăn uống'],['shop','Mua sắm'],['car','Di chuyển'],['bills','Hóa đơn'],
  ['heart','Sức khỏe'],['game','Giải trí'],['other','Khác']
]);
const categoryKey = name => name.trim().normalize('NFC').toLocaleLowerCase('vi');
const idPattern = /^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;
const fields = 'id, amount, category, note, provider, status, created_at, resolved_at';
const baseHeaders = {
  'x-content-type-options':'nosniff',
  'referrer-policy':'no-referrer',
  'permissions-policy':'camera=(), microphone=(), geolocation=()'
};
export function asset(body,type,cache='no-cache') {
  return new Response(body,{headers:{...baseHeaders,'content-type':type,'cache-control':cache,
    ...(type===mime.html?{'permissions-policy':'camera=(self), microphone=(), geolocation=()'}:{}),
    'content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'"}});
}
export function json(value,status=200) {
  return Response.json(value,{status,headers:{...baseHeaders,'cache-control':'private, no-store'}});
}
const fail = (error,status=400) => json({error},status);
const validExpenseAmount = amount => Number.isSafeInteger(amount) && amount>=1 && amount<=999999999999;
function expense(row) {
  return {id:row.id,amount:row.amount===null?null:Number(row.amount),category:row.category,note:row.note,provider:row.provider,
    status:row.status,createdAt:row.created_at,resolvedAt:row.resolved_at};
}
export function sitesIdentity(request) {
  const id=request.headers.get('oai-authenticated-user-id');
  if (!id) return null;
  const email=request.headers.get('oai-authenticated-user-email') || '';
  let name=request.headers.get('oai-authenticated-user-full-name') || '';
  if (request.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8') {
    try { name=decodeURIComponent(name); } catch { name=''; }
  }
  return {id:'sites:'+id,email,name:name || email || 'Tài khoản'};
}
function safeWrite(request,origin) {
  return request.headers.get('origin')===origin &&
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()==='application/json';
}
async function input(request) {
  if (!request.body) return null;
  const reader=request.body.getReader();
  const decoder=new TextDecoder();
  let content='';
  let size=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      size+=value.byteLength;
      if (size>8192) { await reader.cancel(); return null; }
      content+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(content+decoder.decode());
  } catch { return null; }
}
const pinPattern=/^\d{6}$/;
const unlockTokenPattern=/^[a-f0-9]{64}$/;
const nowSeconds=()=>Math.floor(Date.now()/1000);
const securityWindow=15*60;
const attemptLimit=5;
const securityEncoder=new TextEncoder();
const toHex=bytes=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
const randomHex=length=>toHex(crypto.getRandomValues(new Uint8Array(length)));
const tokenHash=async token=>toHex(await crypto.subtle.digest('SHA-256',securityEncoder.encode(token)));
const locked=()=>json({code:'pin_locked',error:'Nhập mã PIN để mở khóa Sổ Chi.'},423);
const setupRequired=()=>json({code:'pin_setup_required',error:'Thiết lập mã PIN để sử dụng Sổ Chi.'},423);
const securityChanged=()=>fail('Cài đặt bảo mật đã thay đổi. Vui lòng tải lại trang.',409);
function securityText(value,min,max) {
  if (typeof value!=='string' || value.length>max) return '';
  const text=value.trim().normalize('NFC');
  return text.length>=min && text.length<=max && !/[\u0000-\u001f\u007f]/.test(text)?text:'';
}
const normalizeAnswer=value=>securityText(value,4,128).toLocaleLowerCase('vi').replace(/\s+/g,' ');
async function securityHash(value,salt,secret,mode) {
  const material=await crypto.subtle.importKey('raw',securityEncoder.encode(JSON.stringify([value,secret])),'PBKDF2',false,['deriveBits']);
  // Cloudflare Workers caps each PBKDF2 operation at 100,000 iterations.
  return toHex(await crypto.subtle.deriveBits({
    name:'PBKDF2',hash:'SHA-256',salt:securityEncoder.encode(salt),iterations:mode==='sites'?100000:600000
  },material,256));
}
function equalHash(left,right) {
  let diff=0;
  for (let i=0;i<64;i++) diff|=left.charCodeAt(i)^right.charCodeAt(i);
  return diff===0;
}
async function hasUnlock(db,owner,security,token) {
  if (!unlockTokenPattern.test(token || '')) return false;
  return (await db.all(
    'SELECT owner FROM pin_sessions WHERE owner = ? AND token_hash = ? AND pin_salt = ? AND expires_at > ?',
    [owner,await tokenHash(token),security.pin_salt,nowSeconds()]
  )).length>0;
}
async function securityWrite(path,body,{db,user,mode,pinSecret,security,unlockToken}) {
  const owner=user.id;
  const {pin}=body;
  const validPin=typeof pin==='string' && pin.length===6 && pinPattern.test(pin);
  const answer=normalizeAnswer(body.answer);
  if (path==='/api/security/setup') {
    if (security) return fail('Tài khoản đã có mã PIN.',409);
    const question=securityText(body.question,8,120);
    if (!validPin || !question || !answer) return fail('Nhập mã PIN 6 số, câu hỏi và câu trả lời hợp lệ.');
    const pinSalt=randomHex(16), answerSalt=randomHex(16);
    const [pinHash,answerHash]=await Promise.all([
      securityHash(pin,pinSalt,pinSecret,mode),securityHash(answer,answerSalt,pinSecret,mode)
    ]);
    const rows=await db.all(
      'INSERT INTO account_security (owner,question,pin_salt,pin_hash,answer_salt,answer_hash) VALUES (?,?,?,?,?,?) ON CONFLICT (owner) DO NOTHING RETURNING owner',
      [owner,question,pinSalt,pinHash,answerSalt,answerHash]
    );
    return rows.length?json({ok:true},201):securityChanged();
  }
  if (!security) return fail('Tài khoản chưa có mã PIN.',404);
  if (path==='/api/security/lock') {
    if (unlockTokenPattern.test(unlockToken || '')) {
      await db.all('DELETE FROM pin_sessions WHERE owner = ? AND token_hash = ? RETURNING owner',[owner,await tokenHash(unlockToken)]);
    }
    return json({ok:true});
  }
  const resetting=path==='/api/security/reset';
  if (!resetting && path!=='/api/security/unlock') return fail('Không tìm thấy yêu cầu.',404);
  if (!validPin) return fail('Mã PIN phải có đúng 6 chữ số.');
  if (resetting && !answer) return fail('Nhập câu trả lời bảo mật hợp lệ.');
  const attempt=resetting?'answer':'pin';
  const now=nowSeconds();
  // Reserve an attempt atomically before computing the hash, including simultaneous requests.
  const attempts=await db.all(
    `UPDATE account_security SET ${attempt}_attempts = CASE WHEN ${attempt}_retry_at <= ? THEN 1 ELSE ${attempt}_attempts + 1 END,
      ${attempt}_retry_at = CASE WHEN ${attempt}_retry_at <= ? THEN ? ELSE ${attempt}_retry_at END
      WHERE owner = ? AND pin_salt = ? AND (${attempt}_retry_at <= ? OR ${attempt}_attempts < ?) RETURNING owner`,
    [now,now,now+securityWindow,owner,security.pin_salt,now,attemptLimit]
  );
  if (!attempts.length) return fail('Đã vượt giới hạn thử. Vui lòng thử lại sau tối đa 15 phút.',429);
  const hash=await securityHash(resetting?answer:pin,security[attempt+'_salt'],pinSecret,mode);
  if (!equalHash(hash,security[attempt+'_hash'])) {
    return fail(resetting?'Câu trả lời bảo mật chưa đúng.':'Mã PIN chưa đúng.',403);
  }
  if (resetting) {
    const salt=randomHex(16);
    const changed=await db.all(
      'UPDATE account_security SET pin_salt = ?, pin_hash = ?, pin_attempts = 0, pin_retry_at = 0, answer_attempts = 0, answer_retry_at = 0 WHERE owner = ? AND pin_salt = ? RETURNING owner',
      [salt,await securityHash(pin,salt,pinSecret,mode),owner,security.pin_salt]
    );
    return changed.length?json({ok:true}):securityChanged();
  }
  const token=randomHex(32);
  const expiresAt=nowSeconds()+securityWindow;
  await db.all(
    'DELETE FROM pin_sessions WHERE owner = ? AND expires_at <= ? RETURNING owner',
    [owner,now]
  );
  const sessions=await db.all(
    'INSERT INTO pin_sessions (owner,token_hash,pin_salt,expires_at) SELECT owner, ?, pin_salt, ? FROM account_security WHERE owner = ? AND pin_salt = ? RETURNING owner',
    [await tokenHash(token),expiresAt,owner,security.pin_salt]
  );
  if (!sessions.length) return securityChanged();
  await db.all('UPDATE account_security SET pin_attempts = 0, pin_retry_at = 0 WHERE owner = ? AND pin_salt = ? RETURNING owner',[owner,security.pin_salt]);
  return json({token,expiresIn:securityWindow});
}
export async function api(request,{db,user,mode,origin,pinSecret=''}) {
  const {pathname}=new URL(request.url);
  const {method}=request;
  if (mode==='dummy') {
    if (method!=='GET' || pathname!=='/api/state') return fail('Dữ liệu tài khoản ảo chỉ lưu trên trình duyệt.',404);
    const profile={name:'Tài khoản ảo',email:'dummy@example.test'};
    return json({mode,user:profile,expenses:[],categories:[],visibleProviders:defaultProviders});
  }
  const security=user?(await db.all('SELECT * FROM account_security WHERE owner = ?',[user.id]))[0]:null;
  const unlockToken=request.headers.get('x-sochi-unlock');
  const securityRoute=pathname.startsWith('/api/security/');
  const unlocked=security && !securityRoute && await hasUnlock(db,user.id,security,unlockToken);
  if (method==='GET' && pathname==='/api/state') {
    if (!user) return json({mode,user:null,expenses:[],categories:[],visibleProviders:defaultProviders});
    const profile={name:user.name,email:user.email};
    if (!security) return json({mode,user:profile,pinSetupRequired:true});
    if (!unlocked) return json({mode,user:profile,pinEnabled:true,pinLocked:true,question:security.question});
    const [categories,rows,settings]=await Promise.all([
      db.all('SELECT id, name FROM categories WHERE owner = ? ORDER BY name_key',[user.id]),
      db.all(`SELECT ${fields} FROM expenses WHERE owner = ? AND status <> 'cancelled' ORDER BY created_at DESC, id DESC`,[user.id]),
      db.all('SELECT visible_providers FROM payment_settings WHERE owner = ?',[user.id])
    ]);
    const visibleProviders=settings.length?JSON.parse(settings[0].visible_providers):defaultProviders;
    return json({mode,user:profile,pinEnabled:true,categories,expenses:rows.map(expense),visibleProviders});
  }
  if (!user) return fail('Đăng nhập để lưu khoản chi.',401);
  if (!safeWrite(request,origin)) return fail('Yêu cầu không hợp lệ.',403);
  const body=await input(request);
  if (!body || typeof body!=='object' || Array.isArray(body)) return fail('Dữ liệu không hợp lệ.');
  if (method==='POST' && securityRoute) return securityWrite(pathname,body,{db,user,mode,pinSecret,security,unlockToken});
  if (!security) return setupRequired();
  if (!unlocked) return locked();
  if (method==='PUT' && pathname==='/api/payment-settings') {
    const {visibleProviders}=body;
    if (!Array.isArray(visibleProviders) || visibleProviders.length>providerIds.length ||
        !visibleProviders.every(id=>providerIds.includes(id)) || new Set(visibleProviders).size!==visibleProviders.length) {
      return fail('Danh sách ứng dụng thanh toán không hợp lệ.');
    }
    await db.all(
      'INSERT INTO payment_settings (owner,visible_providers) VALUES (?,?) ON CONFLICT (owner) DO UPDATE SET visible_providers = excluded.visible_providers RETURNING owner',
      [user.id,JSON.stringify(visibleProviders)]
    );
    return json({visibleProviders});
  }
  if (method==='POST' && pathname==='/api/categories') {
    const name=typeof body.name==='string'?body.name.trim().normalize('NFC'):'';
    const nameKey=categoryKey(name);
    if (!name || name.length>40 || /[\u0000-\u001f\u007f]/.test(name)) return fail('Tên danh mục phải có từ 1 đến 40 ký tự hợp lệ.');
    if ([...builtin.values()].some(value=>categoryKey(value)===nameKey)) return fail('Danh mục này đã tồn tại.',409);
    const category={id:crypto.randomUUID(),name};
    const rows=await db.all(
      'INSERT INTO categories (owner,id,name,name_key) VALUES (?,?,?,?) ON CONFLICT (owner,name_key) DO NOTHING RETURNING id,name',
      [user.id,category.id,category.name,nameKey]
    );
    return rows.length?json({category:rows[0]},201):fail('Danh mục này đã tồn tại.',409);
  }
  if (method==='POST' && pathname==='/api/expenses') {
    const {id,amount,category,provider,note}=body;
    if (typeof id!=='string' || !idPattern.test(id) || (amount!==null && !validExpenseAmount(amount)) ||
        typeof category!=='string' || (!builtin.has(category) && !idPattern.test(category)) ||
        !providerIds.includes(provider) || typeof note!=='string' || note.length>140 || note.includes('\0')) {
      return fail('Kiểm tra số tiền, danh mục và thông tin thanh toán.');
    }
    if (!builtin.has(category) && !(await db.all('SELECT id FROM categories WHERE owner = ? AND id = ?',[user.id,category])).length) {
      return fail('Danh mục này không tồn tại.');
    }
    const rows=await db.all(
      `INSERT INTO expenses (owner,id,amount,category,note,provider,status,created_at) VALUES (?,?,?,?,?,?,'pending',?) ON CONFLICT (owner,id) DO NOTHING RETURNING ${fields}`,
      [user.id,id,amount,category,note.trim(),provider,new Date().toISOString()]
    );
    const row=rows[0] || (await db.all(`SELECT ${fields} FROM expenses WHERE owner = ? AND id = ?`,[user.id,id]))[0];
    if (!row || expense(row).amount!==amount || row.category!==category || row.provider!==provider || row.note!==note.trim()) {
      return fail('Khoản chi trùng mã. Vui lòng nhập lại.',409);
    }
    return json({expense:expense(row)},rows.length?201:200);
  }
  const match=/^\/api\/expenses\/([^/]+)$/.exec(pathname);
  if (method==='DELETE' && match && idPattern.test(match[1])) {
    await db.all('DELETE FROM expenses WHERE owner = ? AND id = ?',[user.id,match[1]]);
    return json({ok:true});
  }
  if (method==='PATCH' && match && idPattern.test(match[1])) {
    const {status,amount}=body;
    if (!['paid','cancelled'].includes(status)) return fail('Trạng thái không hợp lệ.');
    if (amount!==undefined && (status!=='paid' || !validExpenseAmount(amount))) return fail('Số tiền đã thanh toán không hợp lệ.');
    const id=match[1];
    const rows=await db.all(
      `UPDATE expenses SET status = ?, resolved_at = ?, amount = COALESCE(?, amount)
        WHERE owner = ? AND id = ? AND status = 'pending' AND (? = 'cancelled' OR COALESCE(?, amount) IS NOT NULL) RETURNING ${fields}`,
      [status,new Date().toISOString(),amount ?? null,user.id,id,status,amount ?? null]
    );
    const row=rows[0] || (await db.all(`SELECT ${fields} FROM expenses WHERE owner = ? AND id = ?`,[user.id,id]))[0];
    if (!row) return fail('Khoản chi không tồn tại.',404);
    const result=expense(row);
    if (result.status==='pending') return fail('Nhập số tiền đã thanh toán.');
    if (result.status!==status || (amount!==undefined && result.amount!==amount)) {
      return fail('Khoản chi đã được xử lý trên thiết bị khác. Tải lại để xem trạng thái.',409);
    }
    return json({expense:result});
  }
  return fail('Không tìm thấy yêu cầu.',404);
}
export const mime = {
  html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json; charset=utf-8',
  txt:'text/plain; charset=utf-8'
};
