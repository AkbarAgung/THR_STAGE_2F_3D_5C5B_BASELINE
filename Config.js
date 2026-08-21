const APP_CONFIG = {
  appName: 'SISTEM ADMIN THR — STAGE 2F DEV',
  version: '2F-dev',
  timezone: 'Asia/Jakarta',

  spreadsheetId:
    '1Kjpe5Qsec62acQDF_WnW33YEfUWrgF-gh7lLRn7IFIY',

  developerMode: true,

  // Stage 2F.3C — Runtime Adapter (LOCKED: behavior switch masih OFF)
  stage2fRuntimeEnabled: false,
  stage2fRuntimeShadowMode: true,
  stage2fRuntimeAugmentPayload: true
};

// CATATAN:
// - stage2fRuntimeEnabled=false => existing business behavior tetap legacy.
// - stage2fRuntimeShadowMode=true => resolver Stage2F boleh diuji/audit tanpa switch consumer.
// - stage2fRuntimeAugmentPayload=true => getMasterKavling/getAllTransactions menambahkan key Stage2F tanpa mengubah key legacy.
// - Adapter juga default ke konfigurasi di atas jika property ini belum ditambahkan, jadi patch ini untuk visibility/operational clarity.


