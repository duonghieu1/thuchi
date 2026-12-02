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
    'content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'"}});
}
export function json(value,status=200) {
  return Response.json(value,{status,headers:{...baseHeaders,'cache-control':'private, no-store'}});
}
const fail = (error,status=400) => json({error},status);
function expense(row) {
  return {id:row.id,amount:Number(row.amount),category:row.category,note:row.note,provider:row.provider,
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
export async function api(request,{db,user,mode,origin}) {
  const {pathname}=new URL(request.url);
  const {method}=request;
  if (method==='GET' && pathname==='/api/state') {
    if (!user) return json({mode,user:null,expenses:[],categories:[],visibleProviders:defaultProviders});
    const [categories,rows,settings]=await Promise.all([
      db.all('SELECT id, name FROM categories WHERE owner = ? ORDER BY name_key',[user.id]),
      db.all(`SELECT ${fields} FROM expenses WHERE owner = ? AND status <> 'cancelled' ORDER BY created_at DESC, id DESC`,[user.id]),
      db.all('SELECT visible_providers FROM payment_settings WHERE owner = ?',[user.id])
    ]);
    const visibleProviders=settings.length?JSON.parse(settings[0].visible_providers):defaultProviders;
    return json({mode,user:{name:user.name,email:user.email},categories,expenses:rows.map(expense),visibleProviders});
  }
  if (!user) return fail('Đăng nhập để lưu khoản chi.',401);
  if (!safeWrite(request,origin)) return fail('Yêu cầu không hợp lệ.',403);
  const body=await input(request);
  if (!body || typeof body!=='object' || Array.isArray(body)) return fail('Dữ liệu không hợp lệ.');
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
    if (typeof id!=='string' || !idPattern.test(id) || !Number.isSafeInteger(amount) || amount<1 || amount>999999999999 ||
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
    if (!row || Number(row.amount)!==amount || row.category!==category || row.provider!==provider || row.note!==note.trim()) {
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
    const {status}=body;
    if (!['paid','cancelled'].includes(status)) return fail('Trạng thái không hợp lệ.');
    const id=match[1];
    const rows=await db.all(
      `UPDATE expenses SET status = ?, resolved_at = ? WHERE owner = ? AND id = ? AND status = 'pending' RETURNING ${fields}`,
      [status,new Date().toISOString(),user.id,id]
    );
    const row=rows[0] || (await db.all(`SELECT ${fields} FROM expenses WHERE owner = ? AND id = ?`,[user.id,id]))[0];
    if (!row) return fail('Khoản chi không tồn tại.',404);
    if (row.status!==status) return fail('Khoản chi đã được xử lý trên thiết bị khác. Tải lại để xem trạng thái.',409);
    return json({expense:expense(row)});
  }
  return fail('Không tìm thấy yêu cầu.',404);
}
export const mime = {
  html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  png:'image/png',woff2:'font/woff2',webmanifest:'application/manifest+json; charset=utf-8'
};
