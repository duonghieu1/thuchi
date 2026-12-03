import {providers} from './providers.js';

export const defaultTransferNote = 'Chuyen tien';

// BINs from https://www.vietqr.io/api-bank. Recipient bank codes and payer app IDs can differ.
const banks = {
  '970422':['mb','mb'], '970436':['vcb','vcb'], '970418':['bidv','bidv'],
  '970415':['icb','icb'], '970407':['tcb','tcb'], '970416':['acb','acb'],
  '970432':['vpb','vpb'], '970405':['vba','vba'], '970423':['tpb','tpb'],
  '970448':['ocb','ocb'], '970441':['vib','vib-2'], '970443':['shb','shb'],
  '970437':['hdb','hdb'], '970449':['lpb','lpb']
};

function fields(value) {
  const result = new Map();
  const chars = Array.from(value);
  for (let offset = 0; offset < chars.length;) {
    const header = chars.slice(offset, offset + 4).join('');
    if (!/^\d{4}$/.test(header)) return new Map();
    const id = header.slice(0, 2);
    const size = Number(header.slice(2));
    const end = offset + 4 + size;
    if (!size || end > chars.length || result.has(id)) return new Map();
    result.set(id, chars.slice(offset + 4, end).join(''));
    offset = end;
  }
  return result;
}

function hasValidChecksum(value) {
  if (!/6304[0-9a-f]{4}$/i.test(value)) return false;
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(value.slice(0, -4))) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc << 1) ^ ((crc & 0x8000) ? 0x1021 : 0)) & 0xffff;
    }
  }
  return crc === Number.parseInt(value.slice(-4), 16);
}

function momoLink(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.username || url.password || url.port || url.hash) return null;
  if (url.origin === 'https://payment.momo.vn') {
    const gateway = /^\/(?:v2\/gateway\/(?:pay|app)|gateway\/pay|gw_payment\/(?:payment\/qr|s\/[\w-]+))$/.test(url.pathname);
    const shortLink = !url.search && /^\/[a-z0-9_-]{4,128}\/?$/i.test(url.pathname);
    return gateway || shortLink ? url.href : null;
  }
  if (url.protocol !== 'momo:' || (url.hostname && url.hostname !== 'app') || url.pathname) return null;
  const {searchParams} = url;
  const sid = searchParams.get('sid') || '';
  if (searchParams.get('action') !== 'payWithApp' || !/^[\w+/=-]{1,512}$/.test(sid)) return null;
  const viaQr = searchParams.get('isScanQR') === 'true' && searchParams.get('serviceType') === 'qr';
  const params = new URLSearchParams({action:'payWithApp', isScanQR:String(viaQr), serviceType:viaQr?'qr':'app', sid, v:'3.0'});
  return `momo://app?${params}`;
}

export function readPaymentQr(raw) {
  const value = raw.trim();
  if (!value || value.length > 4096) return null;
  const link = momoLink(value);
  if (link) return {type:'momo', link};
  if (!value.startsWith('000201') || !hasValidChecksum(value)) return null;

  const data = fields(value);
  if (data.get('53') !== '704' || data.get('58') !== 'VN') return null;
  const rawAmount = data.get('54');
  if (rawAmount && !/^\d{1,12}(?:\.0{1,2})?$/.test(rawAmount)) return null;
  const amount = Number(rawAmount) || null;
  const note = fields(data.get('62') || '').get('08') || '';

  for (const [id, template] of data) {
    if (id >= '26' && id <= '51' && fields(template).get('00')?.toLowerCase() === 'vn.momo') {
      return {type:'momo', amount, note};
    }
  }

  const transfer = fields(data.get('38') || '');
  if (transfer.get('00') === 'A000000727' && transfer.get('02') === 'QRIBFTTA') {
    const recipient = fields(transfer.get('01') || '');
    const bin = recipient.get('00') || '';
    const account = recipient.get('01') || '';
    if (/^\d{6}$/.test(bin) && /^[a-z0-9]{1,25}$/i.test(account)) {
      // MoMo QR Nhận tiền uses its own BIN or a legacy BVBank wallet alias.
      if (bin === '971025' || (bin === '970454' && /^99MM/i.test(account))) return {type:'momo', account, amount, note};
      const [bankCode, bankApp] = banks[bin] || [];
      return {type:'bank', bin, bankCode, bankApp, account, amount, note};
    }
  }

  return null;
}

export function bankPaymentLink(qr, app, amount, returnUrl) {
  const provider = Object.hasOwn(providers, app) && providers[app];
  if (!provider?.newTab) return null;
  if (!qr.bankCode || !Number.isSafeInteger(amount) || amount < 1) return provider.link;

  const url = new URL(provider.link);
  url.searchParams.set('ba', `${qr.account}@${qr.bankCode}`);
  url.searchParams.set('am', String(amount));
  url.searchParams.set('tn', qr.note || defaultTransferNote);
  url.searchParams.set('url', returnUrl);
  return url.href;
}
