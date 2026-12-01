function vietqr(id, name, logo, fallback, guide = `Mở ${name} và chọn chức năng quét mã QR.`) {
  return {name, logo, link:`https://dl.vietqr.io/pay?app=${id}`, newTab:true, fallback, guide};
}

export const providers = {
  momo:{name:'MoMo',logo:'MoMo',link:'momo://app',fallback:'https://www.momo.vn/tai-app',guide:'Mở MoMo và chọn Quét mã.'},
  mb:vietqr('mb','MBBank','MB','https://mbbank.onelink.me/jDLk/7b94fc9d','Mở MBBank và chọn QR Pay.'),
  vcb:vietqr('vcb','VCB Digibank','VCB','https://www.vietcombank.com.vn/KHCN/SPDV/Ngan-hang-so/Ngan-hang-so-VCB-Digibank','Mở VCB Digibank và chọn Quét QR.'),
  bidv:vietqr('bidv','BIDV SmartBanking','BIDV'),
  icb:vietqr('icb','VietinBank iPay','ICB'),
  tcb:vietqr('tcb','Techcombank Mobile','TCB'),
  acb:vietqr('acb','ACB ONE','ACB'),
  vpb:vietqr('vpb','VPBank NEO','VPB'),
  vba:vietqr('vba','Agribank Plus','VBA'),
  tpb:vietqr('tpb','TPBank Mobile','TPB'),
  ocb:vietqr('ocb','OCB OMNI','OCB'),
  'vib-2':vietqr('vib-2','MyVIB','VIB'),
  shb:vietqr('shb','SHB SAHA','SHB'),
  hdb:vietqr('hdb','HDBank','HDB'),
  lpb:vietqr('lpb','LPBank','LPB')
};

export const providerIds = Object.keys(providers);
export const defaultProviders = ['momo','mb','vcb'];
