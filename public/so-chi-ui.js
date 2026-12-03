import {providers, providerIds, defaultProviders} from './providers.js';
import {bankPaymentLink, defaultTransferNote, readPaymentQr} from './qr-payment.js';
import {readQrImage, startQrCamera} from './qr-scanner.js';

const paths = {
  wallet:'<path d="M20 8V6a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V7"/><path d="M21 14h-5a1 1 0 0 0 0 2h5"/>',
  home:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  chart:'<path d="M21 12a9 9 0 1 1-9-9v9z"/><path d="M16 3.9A9 9 0 0 1 20.1 8H16Z"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  tags:'<path d="M20 13.5 13.5 20a2 2 0 0 1-2.8 0L3 12.3V4h8.3l8.7 6.7a2 2 0 0 1 0 2.8Z"/><circle cx="7.6" cy="8" r=".8"/>',
  half:'<path d="m9 6 6 6-6 6"/>', arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>', up:'<path d="M6 18 18 6M8 6h10v10"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4m-5 3h18"/>',
  receipt:'<path d="M5 3l2 2 2-2 3 2 3-2 2 2 2-2v18l-2-2-2 2-3-2-3 2-2-2-2 2Z"/><path d="M9 10h6m-6 4h5"/>',
  food:'<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18m12-18a7 7 0 0 0-4 6v4h4m0-10v18"/>',
  shop:'<path d="M5 8h14l2 13H3L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
  car:'<path d="m5 10 2-5h10l2 5M4 17v2m16-2v2M3 14l2-4h14l2 4v3H3zM7 14h.1m9.9 0h.1"/>',
  bills:'<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
  heart:'<path d="M20.8 8.6c0 4.4-8.8 9.7-8.8 9.7S3.2 13 3.2 8.6A4.4 4.4 0 0 1 12 8a4.4 4.4 0 0 1 8.8.6Z"/>',
  game:'<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M7 12h4m-2-2v4m6-3h.1m2 2h.1"/>',
  dots:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  qr:'<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M4 12h16"/>',
  user:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/>',
  check:'<path d="m5 12 4 4L19 6"/>'
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.tags}</svg>`;
}
const base = [
  ['food','Ăn uống','#438963','#edf6ec','#2b704c'],['shop','Mua sắm','#a58ec7','#f2edf7','#755191'],
  ['car','Di chuyển','#5594a8','#e9f4f6','#316c80'],['bills','Hóa đơn','#d79851','#fff2e1','#925b24'],
  ['heart','Sức khỏe','#cb7892','#fbeef2','#99516a'],['game','Giải trí','#6c83c1','#edf1fb','#4d61a1'],
  ['other','Khác','#809184','#eff2ed','#576b5c']
].map(([id,name,color,bg,ink])=>({id,name,color,bg,ink,glyph:id==='other'?'dots':id}));
const pages = {home:['Tổng quan','home'],analysis:['Phân tích','chart'],history:['Lịch sử','clock'],categories:['Danh mục','tags']};
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toastBox = document.querySelector('#toast');
const money = new Intl.NumberFormat('vi-VN');
const tz = 'Asia/Ho_Chi_Minh';
const monthKey = date => new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',timeZone:tz}).format(new Date(date));
const dateText = date => new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:tz}).format(new Date(date));
const currentMonth = () => monthKey(Date.now());
const monthText = key => { const [year,month] = key.split('-'); return `Tháng ${Number(month)}, ${year}`; };
const vnd = amount => amount===null?'Chưa nhập số tiền':money.format(amount)+' ₫';
const validExpenseAmount = amount => Number.isSafeInteger(amount) && amount>=1 && amount<=999999999999;
const amountError = 'Nhập số tiền từ 1 đến 999.999.999.999 ₫.';
const clean = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localMode = mode => mode==='demo' || mode==='dummy';
const localStoreKey = mode => `sochi.${mode}.v1`;
const draft = {amount:'',category:'food',note:'',provider:defaultProviders[0],id:null};
let state = {mode:'demo', user:null,categories:[],expenses:[],visibleProviders:defaultProviders};
let filters = {month:currentMonth(),historyMonth:'all',status:'all',category:'all'};
let toastTimer;
let launching = false;
let savingProviders = false;
let unlockToken = '';
let unlockExpiresAt = 0;
let unlockTimer;
let stateVersion = 0;
let savingPin = false;
let qrCamera;

function seed() {
  const today = dateText(Date.now()).split('/')[0];
  const sample = [
    [85000,'food','Cà phê cuối tuần','momo',0],[245000,'shop','Đồ dùng cá nhân','mb',1],
    [65000,'car','Đổ xăng','momo',2],[380000,'bills','Tiền điện tháng này','mb',4],
    [155000,'food','Bữa tối cùng bạn','momo',8],[120000,'game','Vé xem phim','mb',11],
    [535000,'food','Đi chợ cuối tuần','momo',13],[269000,'heart','Nhà thuốc','mb',15],
    [356000,'shop','Sách và văn phòng phẩm','mb',17],[275000,'car','Vé xe','mb',18]
  ];
  return sample.map(([amount,category,note,provider,offset],i)=>{
    const at = `${currentMonth()}-${String(Math.max(1,Number(today)-offset)).padStart(2,'0')}T08:00:00+07:00`;
    return {id:'sample-'+i,amount,category,note,provider,status:'paid',createdAt:new Date(at).toISOString(),resolvedAt:new Date(at).toISOString()};
  });
}
function readLocalState(initial) {
  let saved;
  try { saved=JSON.parse(localStorage.getItem(localStoreKey(initial.mode))); } catch {}
  return {
    ...initial,
    expenses:saved?.expenses ?? (initial.mode==='demo'?seed():initial.expenses),
    categories:saved?.categories ?? initial.categories,
    visibleProviders:saved?.visibleProviders ?? initial.visibleProviders
  };
}
function saveLocalState({mode,expenses,categories,visibleProviders}=state) {
  localStorage.setItem(localStoreKey(mode),JSON.stringify({expenses,categories,visibleProviders}));
}
function categories() {
  return [...base,...state.categories.map(c=>({...c,color:'#729d65',bg:'#eef4e9',ink:'#416740',glyph:'tags'}))];
}
function categoryOf(id) { return categories().find(c=>c.id===id) || base.at(-1); }
function tile(cat) {
  return `<span class="tile-icon" style="background:${cat.bg};color:${cat.ink}">${icon(cat.glyph)}</span>`;
}
function page() { const name=location.hash.slice(2); return Object.hasOwn(pages,name)?name:'home'; }
function notify(message) { toastBox.textContent=message; clearTimeout(toastTimer); toastTimer=setTimeout(()=>toastBox.textContent='',3300); }
function totals(key) {
  const rows=state.expenses.filter(e=>e.status==='paid' && monthKey(e.resolvedAt || e.createdAt)===key);
  const sums=new Map();
  for(const row of rows) sums.set(row.category,(sums.get(row.category)||0)+row.amount);
  return {rows,sum:rows.reduce((sum,row)=>sum+row.amount,0),breakdown:[...sums].map(([id,amount])=>({cat:categoryOf(id),amount})).sort((a,b)=>b.amount-a.amount)};
}
function avatar() { return `<span class="avatar">${state.user ? clean((state.user.name || state.user.email || 'S').trim().charAt(0).toUpperCase()):icon('user')}</span>`; }
function brand(extra='') { return `<a class="brand ${extra}" href="#/home"><span class="brand-mark">${icon('wallet')}</span><strong>Sổ Chi</strong></a>`; }
function render() {
  if (state.pinLocked || state.pinSetupRequired) return renderPinLock();
  const active=page();
  const pending=state.expenses.filter(e=>e.status==='pending');
  const localBadge=state.mode==='dummy'?'Tài khoản ảo':state.mode==='demo'?'Dữ liệu dùng thử':'';
  app.innerHTML=`<div class="shell">
    <aside class="sidebar">
      ${brand()}<p class="nav-title">Quản lý chi tiêu</p>
      <nav class="nav" aria-label="Điều hướng chính">${Object.entries(pages).map(([id,[label,glyph]])=>`<a href="#/${id}" aria-label="${label}" ${id===active?'aria-current="page"':''}>${icon(glyph)}<span>${label}</span></a>`).join('')}</nav>
      <div class="sidebar-foot"><button class="account" data-account aria-label="Tài khoản">${avatar()}<span class="account-text"><strong>${clean(state.user?.name || 'Tài khoản')}</strong><small>${state.mode==='dummy'?'Lưu trên trình duyệt':state.user?'Đã đăng nhập':state.mode==='demo'?'Chế độ dùng thử':'Đăng nhập để đồng bộ'}</small></span>${icon('half')}</button></div>
    </aside>
    <main class="main" id="main" tabindex="-1">
      <header class="topbar">${brand('mobile-brand')}<span class="crumb">${pages[active][0]}</span><div class="top-actions">${localBadge?`<span class="demo-badge">${localBadge}</span>`:''}<span class="date-badge">${icon('calendar')}${clean(monthText(currentMonth()))}</span><button class="avatar mobile-account" data-account aria-label="Tài khoản">${state.user ? clean((state.user.name || 'S').charAt(0).toUpperCase()):icon('user')}</button></div></header>
      ${active==='home'?home(pending):active==='analysis'?analysis():active==='history'?history():categoryPage()}
    </main></div>`;
}
function heading(title,description,action='') {
  return `<div class="heading ${action?'with-action':''}"><div><h1>${title}</h1><p>${description}</p></div>${action}</div>`;
}
function home(pending) {
  const key=currentMonth();
  const {rows,sum,breakdown}=totals(key);
  const bars=Array.from({length:7},(_,index)=>rows.filter(row=>Math.floor((Number(dateText(row.resolvedAt||row.createdAt).slice(0,2))-1)/5)===index).reduce((n,row)=>n+row.amount,0));
  const max=Math.max(1,...bars);
  return heading('Tổng quan chi tiêu','Ghi chi tiêu hằng ngày và xem tiền của bạn đi đâu.',`<button type="button" class="primary" data-scan-qr>${icon('qr')} Quét QR</button>`)+
    (pending.length?`<div class="banner"><span>${pending.length} khoản chi đang chờ xác nhận</span><button class="text-button" data-expense="${clean(pending[0].id)}">Xem khoản chờ ${icon('half')}</button></div>`:'')+
    `<div class="dashboard">
    <div class="left">
      <section class="card hero" aria-label="Chi tiêu tháng này"><div class="hero-ring"></div><div class="hero-bars" aria-hidden="true">${bars.map(value=>`<span style="height:${12+value/max*86}%"></span>`).join('')}</div>
      <div class="hero-label">${icon('wallet')} Đã chi tháng này</div><div class="hero-total">${money.format(sum)} <span>₫</span></div><div class="hero-period">${clean(monthText(key))}</div><a class="hero-link" href="#/analysis">Xem phân tích ${icon('arrow')}</a></section>
      <div class="metrics"><div class="card metric"><span class="tile-icon">${icon('receipt')}</span><span><small>Giao dịch đã xác nhận</small><strong>${rows.length} giao dịch</strong></span></div><div class="card metric"><span class="tile-icon peach">${icon('tags')}</span><span><small>Danh mục chi nhiều nhất</small><strong>${clean(breakdown[0]?.cat.name || 'Chưa có')}</strong></span></div></div>
      <section class="card recent"><header class="section-head"><h2>Giao dịch gần đây</h2><a href="#/history">Xem tất cả ${icon('half')}</a></header>
      ${transactionList(state.expenses.slice(0,4),'Chưa có giao dịch','Khoản chi mới sẽ xuất hiện ở đây.')}</section>
    </div>
    <div class="right">${expenseForm()}<aside class="help-card">${icon('info')}<div><strong>Sau khi thanh toán</strong>Quay lại Sổ Chi và xác nhận để khoản chi được tính vào thống kê.</div></aside></div>
    </div>`;
}
function expenseForm() {
  const choices=state.visibleProviders;
  return `<section class="card form-card" id="new-expense">
    <header class="form-head"><span class="tile-icon">${icon('plus')}</span><div><h2>Khoản chi mới</h2><p>Nhập thông tin trước khi mở app thanh toán.</p></div></header>
    <form id="expense-form">
      <label class="field"><span>Số tiền</span><div class="amount-box"><input class="amount" name="amount" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="0" value="${clean(draft.amount)}" required><b>VNĐ</b></div></label>
      <div class="field-line"><span class="field-label" id="cat-label">Danh mục</span><button class="text-button" type="button" data-new-category>+ Tạo danh mục</button></div>
      <div class="category-grid" role="group" aria-labelledby="cat-label">${categories().map(cat=>`<button class="chip" type="button" data-category="${clean(cat.id)}" aria-pressed="${cat.id===draft.category}">${icon(cat.glyph)}${clean(cat.name)}</button>`).join('')}</div>
      <label class="field"><span>Ghi chú <span class="optional">(không bắt buộc)</span></span><input name="note" maxlength="140" placeholder="Ví dụ: Cà phê sáng" value="${clean(draft.note)}"></label>
      <fieldset class="providers"><legend class="field-label">Ứng dụng thanh toán</legend>
        ${choices.length?`<div class="provider-grid">${choices.map(id=>providerChoice(id,'radio',id===draft.provider)).join('')}</div>`:'<p class="provider-help">Chưa có ứng dụng nào được bật. <a href="#/categories">Chọn trong Danh mục</a>.</p>'}
      </fieldset>
      <p class="form-error" role="alert"></p><button class="primary wide" type="submit" ${choices.length?'':'disabled'}>Tiếp tục thanh toán ${icon('arrow')}</button>
      <p class="form-foot">Số tiền được ghi lại để theo dõi chi tiêu.</p>
    </form>
  </section>`;
}
function providerChoice(id,type,checked) {
  const provider=providers[id];
  return `<label class="provider"><span class="provider-logo ${id}" aria-hidden="true">${provider.logo}</span>${provider.name}<input type="${type}" name="provider" value="${id}" ${checked?'checked':''}></label>`;
}
function transactionList(rows,title,description) {
  if (!rows.length) return `<div class="empty"><span class="tile-icon">${icon('receipt')}</span><strong>${title}</strong>${description}</div>`;
  const statuses={pending:'Chờ xác nhận',paid:'Đã thanh toán'};
  return `<ul class="tx-list">${rows.map(e=>{const cat=categoryOf(e.category);return `<li class="tx-row">${tile(cat)}<div class="tx-main"><strong>${clean(e.note || cat.name)}</strong><small>${clean(cat.name)} · ${providers[e.provider].name} · ${dateText(e.createdAt)}</small></div><div class="tx-value"><strong>${vnd(e.amount)}</strong><small class="${e.status}">${statuses[e.status]}</small></div><button type="button" data-expense="${clean(e.id)}" aria-label="Chi tiết khoản chi ${clean(e.note || cat.name)}">${icon(e.status==='pending'?'half':'dots')}</button></li>`;}).join('')}</ul>`;
}
function months() {
  return [...new Set([currentMonth(),...state.expenses.flatMap(e=>[monthKey(e.createdAt),...(e.resolvedAt?[monthKey(e.resolvedAt)]:[])])])].sort().reverse();
}
function selectField(label,id,items,value) {
  return `<label>${label}<select data-filter="${id}">${items.map(([key,name])=>`<option value="${clean(key)}" ${key===value?'selected':''}>${clean(name)}</option>`).join('')}</select></label>`;
}
function analysis() {
  const periods=months();
  if (!periods.includes(filters.month)) filters.month=currentMonth();
  const {sum,breakdown}=totals(filters.month);
  let progress=0;
  const stops=breakdown.map(({cat,amount})=>{const start=progress;progress+=amount/sum*100;return `${cat.color} ${start}% ${Math.min(100,progress)}%`;});
  return heading('Phân tích chi tiêu','Xem tổng số tiền đã xác nhận theo từng danh mục.')+
    `<div class="filters">${selectField('Kỳ chi tiêu','month',periods.map(key=>[key,monthText(key)]),filters.month)}</div>
    <div class="inner-grid"><section class="card insight"><h2>Tổng chi theo danh mục</h2><p>${clean(monthText(filters.month))}</p>
    <div class="donut" ${stops.length?`style="--chart:conic-gradient(${stops.join(',')})"`:''}><div class="donut-center"><small>Tổng đã chi</small><strong>${vnd(sum)}</strong></div></div></section>
    <section class="card insight"><h2>Chi tiết danh mục</h2>${breakdown.length?`<ul class="breakdown">${breakdown.map(({cat,amount})=>{const pct=amount/sum*100;return `<li>${tile(cat)}<div><strong>${clean(cat.name)}</strong><div class="progress" aria-hidden="true"><i style="width:${pct}%;background:${cat.color}"></i></div></div><div><strong>${vnd(amount)}</strong><small>${money.format(Math.round(pct))}%</small></div></li>`;}).join('')}</ul>`:'<p>Chưa có khoản chi đã xác nhận trong kỳ này.</p>'}</section></div>`;
}
function history() {
  const periods=months();
  if (!periods.includes(filters.historyMonth)) filters.historyMonth='all';
  const rows=state.expenses.filter(e=>(filters.historyMonth==='all'||monthKey(e.createdAt)===filters.historyMonth)&&(filters.status==='all'||e.status===filters.status)&&(filters.category==='all'||e.category===filters.category));
  return heading('Lịch sử giao dịch','Xem lại các khoản đã ghi và xử lý khoản đang chờ.')+
    `<div class="filters">${selectField('Tháng','historyMonth',[['all','Tất cả tháng'],...periods.map(key=>[key,monthText(key)])],filters.historyMonth)}
    ${selectField('Trạng thái','status',[['all','Tất cả'],['pending','Chờ xác nhận'],['paid','Đã thanh toán']],filters.status)}
    ${selectField('Danh mục','category',[['all','Tất cả danh mục'],...categories().map(c=>[c.id,c.name])],filters.category)}</div>
    <section class="card history"><header class="section-head"><h2>${rows.length} giao dịch</h2></header>${transactionList(rows,'Không có giao dịch phù hợp','Bạn có thể đổi bộ lọc hoặc ghi một khoản chi mới.')}</section>`;
}
function categoryPage() {
  return heading('Danh mục chi tiêu','Chọn danh mục có sẵn hoặc tạo danh mục cho riêng bạn.',`<button type="button" class="primary" data-new-category>${icon('plus')} Tạo mới</button>`)+
  `<ul class="category-list">${categories().map(cat=>`<li class="card">${tile(cat)}<span>${clean(cat.name)}</span></li>`).join('')}</ul>
  <section class="card insight provider-settings" aria-labelledby="provider-settings-title">
    <h2 id="provider-settings-title">Ứng dụng thanh toán</h2>
    <p id="provider-settings-help">Chọn ứng dụng hiển thị khi ghi khoản chi mới.</p>
    <form id="provider-settings-form" aria-describedby="provider-settings-help">
      <fieldset class="providers" aria-labelledby="provider-settings-title" ${savingProviders||!canWrite()?'disabled':''}>
        <div class="provider-grid">${providerIds.map(id=>providerChoice(id,'checkbox',state.visibleProviders.includes(id))).join('')}</div>
        ${canWrite()?'<button type="submit" class="primary">Lưu lựa chọn</button>':''}
      </fieldset>
      <p class="form-error" role="alert"></p>
      ${canWrite()?'':'<button type="button" class="secondary" data-account>Đăng nhập để lưu lựa chọn</button>'}
    </form>
  </section>`;
}
function showDialog(title,body) {
  stopQrCamera();
  dialog.innerHTML=`<header class="modal-title"><h2 id="dialog-title">${title}</h2><button class="close" type="button" data-close aria-label="Đóng">${icon('close')}</button></header>${body}`;
  if (!dialog.open) dialog.showModal();
  else if (dialog.querySelector('#qr-reader, [data-qr-again]')) dialog.querySelector('[data-close]').focus();
}
function stopQrCamera() {
  qrCamera?.abort();
  qrCamera = undefined;
}

function qrDialog(message) {
  showDialog('Quét QR thanh toán',`
    <section id="qr-reader">
      <p class="modal-copy" data-qr-status role="status">${message || 'Đưa mã QR thanh toán vào khung camera.'}</p>
      <video class="qr-preview" muted playsinline aria-label="Hình ảnh từ camera"></video>
      <div class="modal-actions">
        <button type="button" class="primary" data-qr-camera>Bật camera</button>
        <label class="secondary qr-file">Chọn ảnh QR<input type="file" accept="image/*" data-qr-image></label>
      </div>
    </section>`);
  if (!message) void openQrCamera(dialog.querySelector('#qr-reader'));
}

function qrDetails(qr, bankName) {
  if (!bankName && !qr.account && !qr.amount && !qr.note) return '';
  return `<dl class="qr-details">
    ${bankName?`<div><dt>Ngân hàng nhận</dt><dd>${clean(bankName)}</dd></div>`:''}
    ${qr.account?`<div><dt>Số tài khoản</dt><dd>${clean(qr.account)}</dd></div>`:''}
    ${qr.amount?`<div><dt>Số tiền</dt><dd>${vnd(qr.amount)}</dd></div>`:''}
    ${qr.note?`<div><dt>Nội dung</dt><dd>${clean(qr.note)}</dd></div>`:''}
  </dl>`;
}

function showQrResult(value) {
  const qr = readPaymentQr(value);
  if (!qr) return qrDialog('Mã QR này không hỗ trợ thanh toán trong Sổ Chi. Hãy thử mã khác.');
  if (!canWrite()) return accountDialog();
  const rescan = `<button type="button" class="secondary" data-qr-again>${icon('qr')} Quét lại</button>`;
  const momo = qr.type==='momo';
  const bankApps = providerIds.filter(id => providers[id].newTab);
  const preferred = state.visibleProviders.filter(id => bankApps.includes(id));
  const choices = [...new Set([...preferred, ...bankApps])];
  const initialApp = preferred.includes(draft.provider) ? draft.provider
    : preferred.includes(qr.bankApp) ? qr.bankApp : preferred[0] || qr.bankApp || choices[0];
  const needsAmount = !qr.amount && Boolean(qr.bankCode);
  showDialog(momo?'Thanh toán với MoMo':'Thanh toán VietQR',`
    ${momo?qrDetails(qr):qrDetails({...qr,note:qr.note || (qr.bankCode ? defaultTransferNote : '')}, qr.bankApp ? providers[qr.bankApp].name : qr.bin)}
    <form id="qr-transfer">
      ${momo?'':`<label class="field"><span>Ứng dụng của bạn</span><select id="qr-bank-app">${choices.map(id=>`<option value="${id}" ${id===initialApp?'selected':''}>${providers[id].name}</option>`).join('')}</select></label>`}
      ${needsAmount?'<label class="field"><span>Số tiền (VNĐ)</span><input id="qr-amount" inputmode="numeric" autocomplete="off" maxlength="12" pattern="[0-9]{1,12}" required></label>':''}
      ${needsAmount?'<p class="modal-copy">Mã QR chưa có số tiền. Nhập số tiền để mở app với thông tin chuyển khoản đã quét.</p>':''}
      <p class="form-error" role="alert"></p>
      <div class="modal-actions"><button class="primary" type="submit">Lưu và mở ${momo?'MoMo':'ứng dụng'} ${icon('up')}</button>${rescan}</div>
    </form>`);
  const form = dialog.querySelector('#qr-transfer');
  const button = form.querySelector('button[type="submit"]');
  const bank = dialog.querySelector('#qr-bank-app');
  const amountField = dialog.querySelector('#qr-amount');
  let data;
  async function submitQr() {
    if (button.disabled) return;
    if (!canWrite()) return accountDialog();
    const amount = amountField ? Number(amountField.value) : qr.amount ?? null;
    if (amount!==null && !validExpenseAmount(amount)) return formError(form,amountError);
    const provider = momo?'momo':bank.value;
    data ??= {id:uuid(),amount,category:'other',note:qr.note || 'Thanh toán QR',provider};
    if (bank) bank.disabled=true;
    if (amountField) amountField.readOnly=true;
    formError(form,'');
    button.disabled=true;
    dialog.setAttribute('aria-busy','true');
    let expense;
    try {
      expense=await saveExpense(data);
    } catch(error) {
      return formError(form,error);
    } finally {
      button.disabled=false;
      dialog.removeAttribute('aria-busy');
    }
    render();
    const link=momo?(qr.link || providers.momo.link):bankPaymentLink(qr,data.provider,data.amount,location.origin+'/');
    openExpensePayment(expense,link);
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    void submitQr();
  });
  if (!needsAmount) void submitQr();
}

async function openQrCamera(reader) {
  stopQrCamera();
  const camera = new AbortController();
  qrCamera = camera;
  const button = reader.querySelector('[data-qr-camera]');
  const status = reader.querySelector('[data-qr-status]');
  button.disabled = true;
  status.textContent = 'Đưa mã QR thanh toán vào khung camera.';
  const onError = message => {
    if (camera.signal.aborted || !dialog.open) return;
    stopQrCamera();
    button.disabled = false;
    status.textContent = message;
  };
  try {
    await startQrCamera(reader.querySelector('video'), camera.signal, value => {
      if (dialog.open && reader.isConnected) showQrResult(value);
    }, () => onError('Không đọc được camera. Hãy thử lại hoặc chọn ảnh QR.'));
  } catch (error) {
    onError(error.name === 'NotAllowedError'
      ? 'Hãy cho phép Sổ Chi dùng camera hoặc chọn ảnh QR.'
      : error.name === 'Error' ? error.message : 'Không mở được camera. Bạn có thể chọn ảnh QR.');
  }
}

function categoryDialog() {
  if (!canWrite()) return accountDialog();
  showDialog('Tạo danh mục',`<form id="category-form"><label class="field"><span>Tên danh mục</span><input name="name" maxlength="40" placeholder="Ví dụ: Chăm sóc thú cưng" required autofocus></label><p class="form-error" role="alert"></p><div class="modal-actions"><button class="secondary" type="button" data-close>Hủy</button><button class="primary" type="submit">Lưu danh mục</button></div></form>`);
}
function logoutControl() {
  return state.mode==='sites'
    ?'<a class="secondary" href="/signout-with-chatgpt?return_to=%2F" target="_top">Đăng xuất</a>'
    :'<button type="button" class="secondary" data-logout>Đăng xuất</button>';
}
function accountDialog() {
  if (state.mode==='dummy') {
    showDialog('Tài khoản ảo',`<p class="modal-copy">${clean(state.user.email)}<br>Khoản chi, danh mục và cài đặt được lưu trên trình duyệt này.</p>`);
    return;
  }
  if (state.user) {
    showDialog('Tài khoản',`<p class="modal-copy"><strong>${clean(state.user.name)}</strong><br>${clean(state.user.email)}<br>Các khoản chi và danh mục được đồng bộ theo tài khoản này.</p><div class="modal-actions"><button type="button" class="secondary" data-pin-lock>Khóa Sổ Chi</button>${logoutControl()}</div>`);
    return;
  }
  const login=state.mode==='sites'
    ?'<a class="primary" href="/signin-with-chatgpt?return_to=%2F" target="_top">Đăng nhập bằng ChatGPT</a>'
    :state.mode==='google'?'<a class="primary" href="/auth/google" target="_top">Đăng nhập bằng Google</a>':'';
  showDialog('Tài khoản',`<p class="modal-copy">${state.mode==='demo'?'Bạn đang dùng dữ liệu mẫu. Các thay đổi trong chế độ dùng thử chỉ lưu trên trình duyệt này.':'Đăng nhập để lưu và xem khoản chi trên nhiều thiết bị.'}</p><div class="modal-actions">${login}${state.mode==='demo'?'<button class="secondary" data-clear-demo>Xóa giao dịch mẫu</button>':''}</div>`);
}
function pinField(label,name,autocomplete) {
  return `<label class="field"><span>${label}</span><input type="password" name="${name}" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="${autocomplete}" required></label>`;
}
function securityAnswerField() {
  return '<label class="field"><span>Câu trả lời bảo mật</span><input type="password" name="answer" minlength="4" maxlength="128" autocomplete="off" required></label>';
}
function renderPinLock(recovering=false) {
  const setup=state.pinSetupRequired;
  const action=setup?'setup':recovering?'reset':'unlock';
  let title='Mở khóa Sổ Chi', button='Mở khóa', toggle='', fields;
  if (setup) {
    title='Thiết lập mã PIN';
    button='Lưu mã PIN';
    fields=`<p class="modal-copy">Tạo mã PIN 6 số và câu hỏi bảo mật để tiếp tục sử dụng Sổ Chi.</p>
      ${pinField('Mã PIN 6 số','pin','new-password')}
      ${pinField('Nhập lại mã PIN','confirm','new-password')}
      <label class="field"><span>Câu hỏi bảo mật của bạn</span><input name="question" minlength="8" maxlength="120" autocomplete="off" required></label>
      ${securityAnswerField()}`;
  } else if (recovering) {
    title='Đặt lại mã PIN';
    button='Lưu mã PIN mới';
    fields=`<p class="modal-copy">${clean(state.question)}</p>${securityAnswerField()}${pinField('Mã PIN mới','pin','new-password')}${pinField('Nhập lại mã PIN mới','confirm','new-password')}`;
    toggle='<button type="button" class="text-button" data-pin-back>Quay lại mở khóa</button>';
  } else {
    fields=pinField('Mã PIN 6 số','pin','current-password');
    if (state.question) toggle='<button type="button" class="text-button" data-pin-forgot>Quên mã PIN?</button>';
  }
  app.innerHTML=`<main class="pin-screen" id="main" tabindex="-1">
    <section class="card form-card pin-card" aria-labelledby="pin-title">
      ${brand()}
      <h1 id="pin-title">${title}</h1>
      <form data-pin-form="${action}">
        ${fields}
        <p class="form-error" role="alert"></p>
        <button type="submit" class="primary wide">${button}</button>
      </form>
      <div class="modal-actions">${toggle}${logoutControl()}</div>
    </section>
  </main>`;
}
function paymentDialog(expense, returnPrompt=false, paymentLink) {
  const provider=providers[expense.provider];
  const cat=categoryOf(expense.category);
  const id=clean(expense.id);
  const link=paymentLink || provider.link;
  showDialog(returnPrompt?'Bạn đã thanh toán chưa?':expense.status==='pending'?'Thanh toán với '+provider.name:'Chi tiết khoản chi',`
    <div class="payment-summary"><span>${clean(cat.name)} · ${provider.name}</span><strong>${vnd(expense.amount)}</strong></div>
    ${expense.note?`<p class="modal-copy">${clean(expense.note)}</p>`:''}
    ${expense.status==='pending'?`
      <p class="modal-copy">${returnPrompt?'Xác nhận sau khi thấy thanh toán thành công trong ứng dụng.':(link===provider.link?provider.guide+' ':'')+' Kiểm tra số tiền trong app rồi quay lại đây để xác nhận.'}</p>
      ${!returnPrompt?`<a class="primary wide" data-open-provider="${id}" href="${clean(link)}" ${provider.newTab?'target="_blank" rel="noopener noreferrer"':''}>${icon('qr')} Mở ${provider.name} ${icon('up')}</a>${provider.fallback?`<div class="modal-links"><a class="text-button" href="${provider.fallback}" target="_blank" rel="noopener noreferrer">Không mở được? Xem trang chính thức</a></div>`:''}`:''}`
    :`<p class="modal-copy">Đã thanh toán · Tạo ngày ${dateText(expense.createdAt)}${expense.resolvedAt?' · Cập nhật '+dateText(expense.resolvedAt):''}</p>`}
    <p class="form-error" role="alert"></p>
    ${expense.status==='pending'?`<form id="confirm-payment" data-id="${id}">
      <label class="field"><span>Số tiền thực trả (VNĐ)</span><input name="amount" value="${expense.amount ?? ''}" inputmode="numeric" autocomplete="off" maxlength="12" pattern="[0-9]{1,12}" required></label>
      <div class="modal-actions">
        <button type="button" class="secondary" data-resolve="cancelled" data-id="${id}">Hủy khoản chi</button>
        <button type="submit" class="primary">${icon('check')} Đã thanh toán</button>
        <button type="button" class="danger" data-confirm-delete="${id}">Xóa giao dịch</button>
      </div>
      <p class="form-foot">Đóng cửa sổ này để xác nhận sau trong Lịch sử.</p>
    </form>`:`<div class="modal-actions"><button type="button" class="danger" data-confirm-delete="${id}">Xóa giao dịch</button></div>`}`);
}
function confirmDelete(expense) {
  showDialog('Xóa giao dịch?',`
    <div class="payment-summary"><span>${clean(expense.note || categoryOf(expense.category).name)}</span><strong>${vnd(expense.amount)}</strong></div>
    <p class="modal-copy">Giao dịch sẽ bị xóa vĩnh viễn khỏi Sổ Chi.${expense.status==='paid'?' Tổng chi sẽ được cập nhật.':''}</p>
    <p class="form-error" role="alert"></p>
    <div class="modal-actions">
      <button type="button" class="secondary" data-close autofocus>Giữ giao dịch</button>
      <button type="button" class="danger" data-delete-expense data-id="${clean(expense.id)}">Xóa giao dịch</button>
    </div>`);
  dialog.querySelector('[autofocus]').focus();
}
function canWrite() { return localMode(state.mode)||Boolean(state.user && !state.pinSetupRequired && !state.pinLocked); }
async function request(path,method='GET',data) {
  const version=stateVersion;
  const headers={};
  if (data) headers['Content-Type']='application/json';
  if (unlockToken) headers['X-Sochi-Unlock']=unlockToken;
  const response=await fetch(path,{method,cache:'no-store',headers,body:data?JSON.stringify(data):undefined});
  const payload=await response.json().catch(()=>({}));
  if (version!==stateVersion) throw new Error('Phiên làm việc đã thay đổi.');
  if (payload.code==='pin_locked') void lockAccount();
  if (payload.code==='pin_setup_required') void lockAccount({setupRequired:true});
  if (!response.ok) throw new Error(payload.error || 'Không thể kết nối. Vui lòng thử lại.');
  return payload;
}
function setState(result) {
  state={...result,expenses:(result.expenses || []).filter(e=>e.status!=='cancelled'),categories:result.categories || []};
  const saved=result.visibleProviders;
  setVisibleProviders(Array.isArray(saved)?providerIds.filter(id=>saved.includes(id)):defaultProviders);
}
async function loadAccountState() {
  const initial=await request('/api/state');
  if (localMode(initial.mode) || initial.pinLocked || initial.pinSetupRequired || !initial.user) clearUnlock();
  setState(localMode(initial.mode)?readLocalState(initial):initial);
  render();
}
function clearUnlock() {
  unlockToken='';
  unlockExpiresAt=0;
  clearTimeout(unlockTimer);
}
async function lockAccount({revoke=false,setupRequired=false}={}) {
  if (revoke && unlockToken) void request('/api/security/lock','POST',{}).catch(()=>{});
  stateVersion++;
  clearUnlock();
  stopQrCamera();
  if (dialog.open) dialog.close();
  dialog.innerHTML='';
  setState({mode:state.mode,user:state.user,pinSetupRequired:setupRequired,pinLocked:!setupRequired,question:state.question});
  render();
  try {
    await loadAccountState();
  } catch(error) {
    notify(error.message);
  }
}
function expireUnlock() {
  if (unlockToken && Date.now()>=unlockExpiresAt) {
    void lockAccount();
    return true;
  }
  return false;
}
async function submitPin(form) {
  const button=form.querySelector('button[type=submit]');
  if (button.disabled || savingPin) return;
  const action=form.dataset.pinForm;
  const {pin,confirm,question,answer}=Object.fromEntries(new FormData(form));
  if (action!=='unlock' && pin!==confirm) return formError(form,'Hai mã PIN chưa khớp.');
  savingPin=true;
  button.disabled=true;
  form.querySelector('.form-error').textContent='';
  try {
    const result=await request(`/api/security/${action}`,'POST',{pin,question,answer});
    if (action==='unlock') {
      unlockToken=result.token;
      unlockExpiresAt=Date.now()+result.expiresIn*1000;
      unlockTimer=setTimeout(()=>void lockAccount(),result.expiresIn*1000);
      await loadAccountState();
      if (state.pinLocked) notify('Sổ Chi đang khóa. Vui lòng nhập lại mã PIN.');
      else returnToApp();
    } else {
      await lockAccount();
      notify(action==='setup'?'Đã bật mã PIN.':'Đã đặt lại mã PIN.');
    }
  } catch(error) {
    if (action==='unlock') clearUnlock();
    formError(form,error);
  } finally {
    savingPin=false;
    button.disabled=false;
  }
}
async function logout(button) {
  button.disabled=true;
  try {
    if (unlockToken) await request('/api/security/lock','POST',{}).catch(()=>{});
    await request('/auth/logout','POST',{});
    clearUnlock();
    location.assign('/');
  } catch(error) {
    notify(error.message);
    button.disabled=false;
  }
}
function setVisibleProviders(choices) {
  state.visibleProviders=choices;
  if (!choices.includes(draft.provider)) {
    draft.provider=choices[0];
    draft.id=null;
  }
}
async function saveProviderSettings(form) {
  if (!canWrite() || savingProviders) return;
  const visibleProviders=new FormData(form).getAll('provider');
  form.querySelector('.form-error').textContent='';
  savingProviders=true;
  form.querySelector('fieldset').disabled=true;
  try {
    const result=localMode(state.mode)?{visibleProviders}:await request('/api/payment-settings','PUT',{visibleProviders});
    if (localMode(state.mode)) saveLocalState({...state,visibleProviders});
    setVisibleProviders(result.visibleProviders);
    const currentForm=app.querySelector('#provider-settings-form');
    if (currentForm!==form && ['home','categories'].includes(page())) render();
    notify('Đã lưu ứng dụng thanh toán.');
  } catch(error) {
    formError(app.querySelector('#provider-settings-form') || form,error);
  } finally {
    savingProviders=false;
    const fieldset=app.querySelector('#provider-settings-form fieldset');
    if (fieldset) fieldset.disabled=false;
  }
}
function formError(container,error) {
  const message=container.querySelector('.form-error');
  if (message) message.textContent=error instanceof Error?error.message:String(error);
}
function uuid() { return crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join(''); }
async function saveExpense(data) {
  const local=localMode(state.mode);
  if (local) {
    const existing=state.expenses.find(expense=>expense.id===data.id);
    if (existing) return existing;
  }
  const expense=local?{...data,status:'pending',createdAt:new Date().toISOString(),resolvedAt:null}
    :(await request('/api/expenses','POST',data)).expense;
  const otherExpenses=state.expenses.filter(row=>row.id!==expense.id);
  const expenses=expense.status==='cancelled'?otherExpenses:[expense,...otherExpenses];
  if (local) saveLocalState({...state,expenses});
  state.expenses=expenses;
  return expense;
}
function openExpensePayment(expense, link) {
  if (expense.status==='cancelled') {
    if (dialog.open) dialog.close();
    return notify('Khoản chi đã được hủy.');
  }
  if (expense.status!=='pending') return paymentDialog(expense);
  if (link) paymentDialog(expense,false,link);
  rememberLaunch(expense.id);
  try {
    location.assign(link || providers[expense.provider].link);
  } catch {
    clearLaunch();
    if (!link) paymentDialog(expense);
  }
}
app.addEventListener('input',event=>{
  if (event.target.form?.id!=='expense-form') return;
  if (event.target.name==='amount') {
    const digits=event.target.value.replace(/[^0-9]/g,'').slice(0,12);
    draft.amount=digits?money.format(Number(digits)):'';
    event.target.value=draft.amount;
  }
  if (event.target.name==='note') draft.note=event.target.value;
  draft.id=null;
});
app.addEventListener('change',event=>{
  if (event.target.dataset.filter) {
    const filter=event.target.dataset.filter;
    filters[filter]=event.target.value;
    render();
    app.querySelector(`[data-filter="${filter}"]`).focus();
  }
  if (event.target.name==='provider' && event.target.form?.id==='expense-form') {
    draft.provider=event.target.value;draft.id=null;
  }
});
app.addEventListener('click',event=>{
  const trigger=event.target.closest('button');
  if (!trigger) return;
  if ('logout' in trigger.dataset) return void logout(trigger);
  if ('pinForgot' in trigger.dataset || 'pinBack' in trigger.dataset) {
    if (savingPin) return;
    renderPinLock('pinForgot' in trigger.dataset);
    app.querySelector('[data-pin-form] input').focus();
    return;
  }
  if ('account' in trigger.dataset) accountDialog();
  if ('scanQr' in trigger.dataset) return canWrite()?qrDialog():accountDialog();
  if ('newCategory' in trigger.dataset) categoryDialog();
  if (trigger.dataset.expense) {
    const expense=state.expenses.find(e=>e.id===trigger.dataset.expense);
    if(expense) paymentDialog(expense);
  }
  if (trigger.dataset.category) {
    draft.category=trigger.dataset.category;
    draft.id=null;
    app.querySelectorAll('[data-category]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===trigger)));
  }
});
app.addEventListener('submit',async event=>{
  if (event.target.dataset.pinForm) {
    event.preventDefault();
    return submitPin(event.target);
  }
  if (event.target.id==='provider-settings-form') {
    event.preventDefault();
    return saveProviderSettings(event.target);
  }
  if (event.target.id!=='expense-form') return;
  event.preventDefault();
  if (!canWrite()) return accountDialog();
  const form=event.target;
  const button=form.querySelector('button[type=submit]');
  if (button.disabled || !state.visibleProviders.includes(draft.provider)) return;
  const amount=Number(draft.amount.replaceAll('.',''));
  if (!validExpenseAmount(amount)) return formError(form,amountError);
  button.disabled=true;
  const data={id:draft.id ||= uuid(),amount,category:draft.category,note:draft.note.trim(),provider:draft.provider};
  let expense;
  try {
    expense=await saveExpense(data);
  } catch(error) { return formError(form,error); }
  finally { button.disabled=false; }
  Object.assign(draft,{amount:'',note:'',id:null});
  render();
  openExpensePayment(expense);
});
dialog.addEventListener('submit',async event=>{
  if (event.target.id==='confirm-payment') {
    event.preventDefault();
    const amount=Number(new FormData(event.target).get('amount'));
    if (!validExpenseAmount(amount)) return formError(dialog,amountError);
    return resolveExpense(event.target.querySelector('button[type="submit"]'),event.target.dataset.id,'paid',amount);
  }
  if (event.target.id!=='category-form') return;
  event.preventDefault();
  const form=event.target;
  const name=String(new FormData(form).get('name')).trim().normalize('NFC');
  if (!name) return formError(form,'Nhập tên danh mục.');
  if (categories().some(c=>c.name.toLocaleLowerCase('vi')===name.toLocaleLowerCase('vi'))) return formError(form,'Danh mục này đã tồn tại.');
  const button=form.querySelector('button[type=submit]');
  if (button.disabled) return;
  button.disabled=true;
  try {
    const cat=localMode(state.mode)?{id:uuid(),name}:(await request('/api/categories','POST',{name})).category;
    const nextCategories=[...state.categories,cat];
    if (localMode(state.mode)) saveLocalState({...state,categories:nextCategories});
    state.categories=nextCategories;
    if(page()==='home') { draft.category=cat.id; draft.id=null; }
    dialog.close();
    render();
    notify('Đã tạo danh mục.');
  } catch(error) { formError(form,error); }
  finally { button.disabled=false; }
});
dialog.addEventListener('cancel',event=>{
  if (dialog.getAttribute('aria-busy')==='true') event.preventDefault();
});
dialog.addEventListener('close',()=>{
  if (!dialog.open) stopQrCamera();
});
dialog.addEventListener('change',async event=>{
  const input = event.target;
  if (!('qrImage' in input.dataset) || !input.files?.length) return;
  const reader = input.closest('#qr-reader');
  const button = reader.querySelector('[data-qr-camera]');
  const status = reader.querySelector('[data-qr-status]');
  stopQrCamera();
  const file = input.files[0];
  input.value = '';
  input.disabled = button.disabled = true;
  status.textContent = 'Đang đọc mã QR trong ảnh…';
  try {
    const value = await readQrImage(file);
    if (dialog.open && reader.isConnected) showQrResult(value);
  } catch (error) {
    status.textContent = error.message;
  } finally {
    input.disabled = button.disabled = false;
  }
});
dialog.addEventListener('click',async event=>{
  const action=event.target.closest('[data-close],[data-resolve],[data-open-provider],[data-clear-demo],[data-logout],[data-confirm-delete],[data-delete-expense],[data-pin-lock],[data-qr-camera],[data-qr-again]');
  if(!action) return;
  if (dialog.getAttribute('aria-busy')==='true') return event.preventDefault();
  if('close' in action.dataset) return dialog.close();
  if ('qrCamera' in action.dataset) return openQrCamera(action.closest('#qr-reader'));
  if ('qrAgain' in action.dataset) return qrDialog();
  if ('pinLock' in action.dataset) return lockAccount({revoke:true});
  if (action.dataset.confirmDelete) {
    const expense=state.expenses.find(e=>e.id===action.dataset.confirmDelete);
    if (expense) confirmDelete(expense);
    return;
  }
  if (action.dataset.openProvider) return rememberLaunch(action.dataset.openProvider);
  if('clearDemo' in action.dataset) {
    state.expenses=state.expenses.filter(e=>!e.id.startsWith('sample-'));
    saveLocalState();dialog.close();render();notify('Đã xóa các giao dịch mẫu.');
    return;
  }
  if('logout' in action.dataset) {
    return logout(action);
  }
  const {resolve,id}=action.dataset;
  if (resolve || 'deleteExpense' in action.dataset) return resolveExpense(action,id,resolve);
});
async function resolveExpense(action,id,status,amount) {
  if (action.disabled || dialog.getAttribute('aria-busy')==='true') return;
  const deleting=!status;
  const buttons=dialog.querySelectorAll('button');
  dialog.setAttribute('aria-busy','true');
  buttons.forEach(button=>button.disabled=true);
  try {
    const path=`/api/expenses/${encodeURIComponent(id)}`;
    const local=localMode(state.mode);
    let expense;
    if (deleting) {
      if (!local) await request(path,'DELETE',{});
    } else {
      const prior=state.expenses.find(e=>e.id===id);
      expense=local?{...prior,amount:amount ?? prior.amount,status,resolvedAt:new Date().toISOString()}
        :(await request(path,'PATCH',{status,amount})).expense;
    }
    const removed=deleting || expense.status==='cancelled';
    const expenses=removed?state.expenses.filter(e=>e.id!==id):state.expenses.map(e=>e.id===id?expense:e);
    if (local) saveLocalState({...state,expenses});
    state.expenses=expenses;
    if (launching===id) clearLaunch();
    dialog.close();
    render();
    if (removed) app.querySelector('#main').focus({preventScroll:true});
    notify(deleting?'Đã xóa giao dịch.':removed?'Đã hủy khoản chi.':'Đã xác nhận khoản chi.');
  } catch(error) {
    formError(dialog,error);
  } finally {
    dialog.removeAttribute('aria-busy');
    buttons.forEach(button=>button.disabled=false);
    if (dialog.open) action.focus();
  }
}
function rememberLaunch(id) {
  launching=id;
  try { sessionStorage.setItem('sochi.launch',id); } catch {}
}
function clearLaunch() {
  launching=false;
  try { sessionStorage.removeItem('sochi.launch'); } catch {}
}
function returnToApp() {
  if (state.pinLocked || state.pinSetupRequired || !launching || dialog.getAttribute('aria-busy')==='true') return;
  const expense=state.expenses.find(e=>e.id===launching && e.status==='pending');
  clearLaunch();
  if (expense) paymentDialog(expense,true);
}
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && qrCamera) {
    stopQrCamera();
    const reader = dialog.querySelector('#qr-reader');
    reader.querySelector('[data-qr-camera]').disabled = false;
    reader.querySelector('[data-qr-status]').textContent = 'Bật camera để tiếp tục hoặc chọn ảnh QR.';
  }
  if (document.hidden || expireUnlock()) return;
  returnToApp();
});
window.addEventListener('pageshow',event=>{ if(event.persisted && !expireUnlock()) returnToApp(); });
window.addEventListener('hashchange',()=>{render();app.querySelector('#main').focus({preventScroll:true});window.scrollTo(0,0);});
async function init() {
  try {
    await loadAccountState();
    try { launching=sessionStorage.getItem('sochi.launch'); } catch {}
    returnToApp();
    if (new URLSearchParams(location.search).has('auth_error')) {
      window.history.replaceState(null,'',location.pathname+location.hash);
      notify('Đăng nhập chưa hoàn tất. Vui lòng thử lại.');
    }
  } catch(error) {
    app.innerHTML='<div class="loading"><p>Chưa kết nối được với Sổ Chi.</p><p><a href="/">Tải lại</a></p></div>';
  }
  if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
init();
