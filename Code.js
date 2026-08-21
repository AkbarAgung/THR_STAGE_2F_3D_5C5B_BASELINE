const CONFIG = {
  SHEET_MASTER_KAVLING_OPTIONS: [
    'MASTER_KAVLING_THS'
  ]
};

function doGet(e) {
  return HtmlService
    .createTemplateFromFile('Index')
    .evaluate()
    .setTitle(APP_CONFIG.appName)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}


function getSpreadsheet_() {
  if (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.spreadsheetId) {
    return SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getDashboardData() {
  return getAppData();
}

function getAppData() {
  return {
    dashboard: getDashboardSummary(),
    kavling: getMasterKavling()
  };
}

function isActiveKavling_(value) {
  if (value === true) return true;

  const text = String(value || '')
    .trim()
    .toLowerCase();

  return text === 'true' || text === 'ya' || text === '1';
}


function getDashboardSummary() {
  const sheet = getMasterKavlingSheet_();
  const table = getTableDataAuto_(sheet, 'ID_KAVLING');

  const data = table.data;

  const activeData = data.filter(row => isActiveKavling_(row.IS_ACTIVE));

  const summary = {
    totalUnit: activeData.length,
    available: countBy_(activeData, 'STATUS_KAVLING', 'Available'),
    bf: countBy_(activeData, 'STATUS_KAVLING', 'BF'),
    dp: countBy_(activeData, 'STATUS_KAVLING', 'DP'),
    lunas: countBy_(activeData, 'STATUS_KAVLING', 'Lunas'),
    hold: countBy_(activeData, 'STATUS_KAVLING', 'Hold'),
    closedRefund: countBy_(activeData, 'STATUS_KAVLING', 'Closed - Refund'),
    closedMutasi: countBy_(activeData, 'STATUS_KAVLING', 'Closed - Mutasi'),
    totalLuas: activeData.reduce((sum, row) => sum + Number(row.LUAS_M2 || 0), 0),
    type: {
      Diamond: countBy_(activeData, 'TYPE', 'Diamond'),
      Gold: countBy_(activeData, 'TYPE', 'Gold'),
      Silver: countBy_(activeData, 'TYPE', 'Silver')
    }
  };

  summary.rataLuas = summary.totalUnit > 0
    ? summary.totalLuas / summary.totalUnit
    : 0;

  return summary;
}

// function getMasterKavling() {
//   const sheet = getMasterKavlingSheet_();
//   const table = getTableDataAuto_(sheet, 'ID_KAVLING');

//   return table.data
//     .filter(row => isActiveKavling_(row.IS_ACTIVE))
//     .map(row => ({
//       idProject: row.ID_PROJECT || '',
//       idKavling: row.ID_KAVLING || '',
//       blok: row.BLOK || '',
//       noKavling: row.NO_KAVLING || '',
//       blokNoKavling: buildBlokNoKavling_(row.BLOK, row.NO_KAVLING),
//       blokNoSearch: buildBlokNoSearch_(row.BLOK, row.NO_KAVLING),
//       noSiteplan: row.NO_SITEPLAN || '',
//       type: row.TYPE || '',
//       luas: Number(row.LUAS_M2 || 0),
//       hargaM2Cash: Number(row.HARGA_M2_CASH || 0),
//       hargaCashDasar: Number(row.HARGA_CASH_DASAR || 0),
//       hargaM2Cicilan: Number(row.HARGA_M2_CICILAN || 0),
//       hargaCicilanDasar: Number(row.HARGA_CICILAN_DASAR || 0),
//       spareDiskonDev: Number(row.SPARE_DISKON_DEV || 0),
//       hargaMinSetelahDiskon: Number(row.HARGA_MIN_SETELAH_DISKON || 0),
//       statusKavling: row.STATUS_KAVLING || '',
//       statusLahan: row.STATUS_LAHAN || '',
//       statusValidasi: row.STATUS_VALIDASI_DIMENSI || '',
//       view: row.VIEW || '',
//       akses: row.AKSES || '',
//       kategoriArea: row.KATEGORI_AREA || '',
//       catatanPosisi: row.CATATAN_POSISI || '',
//       sumberValidasi: row.SUMBER_VALIDASI || '',
//       lastUpdate: formatDate_(row.LAST_UPDATE),


//       rawSearchText: (
//         Object.values(row)
//           .map(value => String(value || ''))
//           .join(' ') +
//         ' ' +
//         buildBlokNoSearch_(row.BLOK, row.NO_KAVLING)
//       ).toLowerCase()
//     }));
// }

function getMasterKavling() {
  const sheet = getMasterKavlingSheet_();
  const table = getTableDataAuto_(sheet, 'ID_KAVLING');

  // Stage 2F.3C — non-breaking runtime augmentation.
  // Jika adapter belum tersedia / catalog gagal load, legacy payload tetap jalan.
  const stage2fCatalogs = typeof safeLoadStage2FRuntimeCatalogBundleTHR_ === 'function'
    ? safeLoadStage2FRuntimeCatalogBundleTHR_()
    : null;

  return table.data
    .filter(row => isActiveKavling_(row.IS_ACTIVE))
    .map(row => {
      const legacyPayload = {
      idProject: row.ID_PROJECT || '',
      idKavling: row.ID_KAVLING || '',
      blok: row.BLOK || '',
      noKavling: row.NO_KAVLING || '',
      blokNoKavling: buildBlokNoKavling_(row.BLOK, row.NO_KAVLING),
      blokNoSearch: buildBlokNoSearch_(row.BLOK, row.NO_KAVLING),
      noSiteplan: row.NO_SITEPLAN || '',
      type: row.TYPE || '',
      luas: Number(row.LUAS_M2 || 0),
      hargaM2Cash: Number(row.HARGA_M2_CASH || 0),
      hargaCashDasar: Number(row.HARGA_CASH_DASAR || 0),
      hargaM2Cicilan: Number(row.HARGA_M2_CICILAN || 0),
      hargaCicilanDasar: Number(row.HARGA_CICILAN_DASAR || 0),
      spareDiskonDev: Number(row.SPARE_DISKON_DEV || 0),
      hargaMinSetelahDiskon: Number(row.HARGA_MIN_SETELAH_DISKON || 0),
      statusKavling: row.STATUS_KAVLING || '',
      statusLahan: row.STATUS_LAHAN || '',
      statusValidasi: row.STATUS_VALIDASI_DIMENSI || '',
      view: row.VIEW || '',
      akses: row.AKSES || '',
      kategoriArea: row.KATEGORI_AREA || '',
      catatanPosisi: row.CATATAN_POSISI || '',
      sumberValidasi: row.SUMBER_VALIDASI || '',
      lastUpdate: formatDate_(row.LAST_UPDATE),


      rawSearchText: (
        Object.values(row)
          .map(value => String(value || ''))
          .join(' ') +
        ' ' +
        buildBlokNoSearch_(row.BLOK, row.NO_KAVLING)
      ).toLowerCase()
      };

      return typeof augmentMasterKavlingRuntimePayloadTHR_ === 'function'
        ? augmentMasterKavlingRuntimePayloadTHR_(legacyPayload, row, stage2fCatalogs)
        : legacyPayload;
    });
}


function getMasterKavlingSheet_() {
  const ss = getSpreadsheet_();

  for (const sheetName of CONFIG.SHEET_MASTER_KAVLING_OPTIONS) {
    const sheet = ss.getSheetByName(sheetName);
    if (sheet) return sheet;
  }

  const availableSheets = ss.getSheets().map(sheet => sheet.getName()).join(', ');

  throw new Error(
    'Sheet Master Kavling tidak ditemukan. Nama sheet yang tersedia: ' + availableSheets
  );
}

function getTableDataAuto_(sheet, requiredHeader) {
  const values = sheet.getDataRange().getValues();

  let headerRowIndex = -1;

  for (let i = 0; i < values.length; i++) {
    const row = values[i].map(cell => normalizeHeader_(cell));
    if (row.includes(requiredHeader)) {
      headerRowIndex = i;
      break;
    }
  }

  if (headerRowIndex === -1) {
    throw new Error(
      'Header ' + requiredHeader + ' tidak ditemukan di sheet ' + sheet.getName()
    );
  }

  const headers = values[headerRowIndex].map(cell => normalizeHeader_(cell));

  const dataRows = values.slice(headerRowIndex + 1);

  const data = dataRows
    .filter(row => {
      return row.some(cell => String(cell).trim() !== '');
    })
    .map(row => {
      const obj = {};

      headers.forEach((header, index) => {
        if (header) {
          obj[header] = row[index];
        }
      });

      return obj;
    })
    .filter(row => row.ID_KAVLING);

  return {
    headerRow: headerRowIndex + 1,
    headers: headers,
    data: data
  };
}

function normalizeHeader_(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/\n/g, '_')
    .replace(/__+/g, '_');
}

function countBy_(data, key, value) {
  return data.filter(row => {
    return String(row[key] || '').trim().toLowerCase() === String(value).toLowerCase();
  }).length;
}

function formatDate_(value) {
  if (!value) return '';

  if (Object.prototype.toString.call(value) === '[object Date]') {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      'yyyy-MM-dd'
    );
  }

  return String(value);
}

function buildBlokNoKavling_(blok, noKavling) {
  const blokText = String(blok || '').trim();
  const noText = String(noKavling || '').trim();

  if (!blokText && !noText) return '';
  if (!blokText) return noText;
  if (!noText) return blokText;

  return blokText + '-' + noText;
}

function buildBlokNoSearch_(blok, noKavling) {
  const blokText = String(blok || '').trim();
  const noText = String(noKavling || '').trim();

  if (!blokText && !noText) return '';

  const paddedNo = noText.padStart(3, '0');

  return [
    blokText + noText,
    blokText + '-' + noText,
    blokText + '-' + paddedNo,
    'blok ' + blokText + ' no ' + noText,
    'blok ' + blokText + ' nomor ' + noText,
    blokText + ' ' + noText
  ].join(' ').toLowerCase();
}

const TRANSACTION_CONFIG = {
  SHEET_TRANSAKSI: 'TRANSAKSI_BUYER_THS',
  SHEET_LOG: 'LOG_HISTORY_KAVLING_THS',
  MASTER_SHEET: 'MASTER_KAVLING_THS'
};

function getTransactionFormData() {
  const kavling = getMasterKavling();

  const availableKavling = kavling
    .filter(row => {
      const status = String(row.statusKavling || '').toLowerCase();
      return status === 'available' || status === 'hold';
    })
    .map(row => ({
      idKavling: row.idKavling,
      blokNoKavling: row.blokNoKavling || (row.blok + '-' + row.noKavling),
      type: row.type,
      luas: row.luas,
      statusKavling: row.statusKavling,

      // Tambahan untuk default harga kesepakatan
      hargaCashDasar: Number(row.hargaCashDasar || 0),
      hargaMinSetelahDiskon: Number(row.hargaMinSetelahDiskon || 0),
      hargaM2Cash: Number(row.hargaM2Cash || 0)
    }));

  return {
    kavling: availableKavling,
    paymentStatus: ['BF', 'DP', 'Lunas'],
    metodeBayar: ['Cash', 'Transfer', 'Debit', 'QRIS'],
    sumberBuyer: ['Agency', 'Walk In', 'Referral', 'Owner', 'Iklan', 'Lainnya'],
    rekeningDeveloper: getMasterRekeningDeveloper()
  };
}

// POST TRANSAKSI BARU
function submitTransaksi(payload) {
  validateTransactionPayload_(payload);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();

    const masterSheet = getMasterKavlingSheet_();
    const transaksiSheet = ensureTransaksiSheet_(ss);
    // ensureTransactionColumns_();
    // ensureFinanceValidationColumns_();
    // const logSheet = ensureLogSheet_(ss);

    ensureTransactionColumns_();
    ensureFinanceValidationColumns_();
    ensureHargaDealColumnsTHS_();
    const logSheet = ensureLogSheet_(ss);

    const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');
    const target = findMasterKavlingRow_(masterSheet, masterTable, payload.idKavling);

    if (!target) {
      throw new Error('ID Kavling tidak ditemukan: ' + payload.idKavling);
    }

    const currentStatus = String(target.data.STATUS_KAVLING || '').trim();

    if (!['Available', 'Hold'].includes(currentStatus)) {
      throw new Error(
        'Kavling ' + payload.idKavling + ' tidak bisa ditransaksikan karena status saat ini: ' + currentStatus
      );
    }

    if (hasActiveTransactionForKavling_(payload.idKavling)) {
      throw new Error(
        'Kavling ' + payload.idKavling + ' sudah memiliki transaksi aktif. Gunakan menu Tambah Pembayaran, bukan Input Transaksi baru.'
      );
    }

    const now = new Date();
    const idTransaksi = generateTransactionId_();
    const newStatus = payload.paymentStatus;

    ensureBuyerColumnInTransaction_();

    const buyer = getOrCreateBuyer_(payload);

    const hargaPricelistOriginal = getHargaPricelistFromMasterRowTHS_(target.data);

    const spareDiskonCalc = buildSpareDiskonComputationTHS_({
      hargaPricelistOriginal: hargaPricelistOriginal,
      spareDiskonAktif: payload.spareDiskonAktif,
      spareDiskonNominal: payload.spareDiskonNominal
    });

    // PENTING:
    // HARGA_PRICELIST di flow Harga Deal v4 kita jadikan harga adjusted,
    // supaya 80% Nuansa dan 20% fee agency mengikuti pricelist setelah spare diskon.
    const hargaPricelist = spareDiskonCalc.hargaPricelistAdjusted;

    const inputHargaKesepakatan = Number(payload.hargaKesepakatan || 0);
    const isFinalOnInput = ['DP', 'Lunas'].includes(String(payload.paymentStatus || '').trim());

    const hargaKesepakatan = isFinalOnInput
      ? inputHargaKesepakatan
      : (inputHargaKesepakatan > 0 ? inputHargaKesepakatan : hargaPricelist);

    if (isFinalOnInput) {
      validateHargaDealFinalTHS_(hargaKesepakatan, hargaPricelist);
    }

    const hargaDealCalc = buildHargaDealComputationTHS_(
      hargaPricelist,
      isFinalOnInput ? hargaKesepakatan : 0
    );

    const statusHargaDeal = isFinalOnInput
      ? (payload.paymentStatus === 'Lunas'
          ? HARGA_DEAL_THS_CONFIG.STATUS_LOCKED
          : HARGA_DEAL_THS_CONFIG.STATUS_FINAL_SPK)
      : HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL;

    const nominalBayar = Number(payload.nominalBayar || 0);
    const sisaBayar = Math.max(hargaKesepakatan - nominalBayar, 0);
    const rekening = getSelectedRekening_(payload.idRekening, payload.metodeBayar);

    const transaksiRow = {
      ID_TRANSAKSI: idTransaksi,
      ID_BUYER: buyer.idBuyer,
      NIK_BUYER: buyer.nikBuyer,
      ID_KAVLING: payload.idKavling,
      BLOK: target.data.BLOK || '',
      NO_KAVLING: target.data.NO_KAVLING || '',
      TYPE: target.data.TYPE || '',
      LUAS_M2: target.data.LUAS_M2 || '',

      NAMA_BUYER: payload.namaBuyer,
      NO_HP_BUYER: payload.noHpBuyer,
      ALAMAT_BUYER: payload.alamatBuyer || '',
      SUMBER_BUYER: payload.sumberBuyer || '',
      NAMA_AGENCY: payload.namaAgency || '',
      NAMA_MARKETING: payload.namaMarketing || '',

      PAYMENT_STATUS: payload.paymentStatus,
      METODE_BAYAR: payload.metodeBayar,

      ID_REKENING: rekening.idRekening,
      NAMA_REKENING: rekening.namaRekening,
      NAMA_BANK: rekening.namaBank,
      NO_REKENING: rekening.noRekening,
      ATAS_NAMA: rekening.atasNama,
      NAMA_PT: rekening.namaPt,

      TANGGAL_BAYAR: payload.tanggalBayar || formatDateInput_(now),

      // HARGA_KESEPAKATAN: hargaKesepakatan,
      // NOMINAL_BAYAR: nominalBayar,

      HARGA_KESEPAKATAN: hargaKesepakatan,

      // HARGA_PRICELIST: hargaPricelist,
      // HARGA_PRICELIST_ORIGINAL: spareDiskonCalc.hargaPricelistOriginal,
      // HARGA_PRICELIST_ADJUSTED: spareDiskonCalc.hargaPricelistAdjusted,
      // SPARE_DISKON_AKTIF: spareDiskonCalc.spareDiskonAktif,

      HARGA_PRICELIST: hargaPricelist,

      HARGA_PRICELIST_ACUAN:
        Number(payload.hargaPricelistAcuan || 0) ||
        spareDiskonCalc.hargaPricelistOriginal,

      // HARGA_PRICELIST_ACUAN:
      //   Number(payload.hargaPricelistAcuan || 0) ||
      //   spareDiskonCalc.hargaPricelistAdjusted,

      HARGA_PRICELIST_ORIGINAL:
        Number(payload.hargaPricelistOriginal || 0) ||
        spareDiskonCalc.hargaPricelistOriginal,

      HARGA_PRICELIST_ADJUSTED:
        Number(payload.hargaPricelistAdjusted || 0) ||
        spareDiskonCalc.hargaPricelistAdjusted,


      SPARE_DISKON_AKTIF: spareDiskonCalc.spareDiskonAktif,

      SPARE_DISKON_NOMINAL: spareDiskonCalc.spareDiskonNominal,
      CATATAN_SPARE_DISKON: payload.catatanSpareDiskon || '',

      HARGA_DEAL_AKTIF: isFinalOnInput ? hargaKesepakatan : '',
      STATUS_HARGA_DEAL: statusHargaDeal,

      // MINIMAL_MASUK_NUANSA: hargaDealCalc.minimalMasukNuansa,

      // FEE_AGENCY_MAKS: hargaDealCalc.feeAgencyMaks,

      MINIMAL_MASUK_NUANSA:
        Number(payload.minimalMasukNuansa || 0) ||
        hargaDealCalc.minimalMasukNuansa,

      PERSEN_MINIMAL_NUANSA:
        Number(payload.persenMinimalNuansa || 80),

      FEE_AGENCY_MAKS:
        Number(payload.feeAgencyMaks || 0) ||
        hargaDealCalc.feeAgencyMaks,

      PERSEN_FEE_AGENCY:
        Number(payload.persenFeeAgency || 20),

      FEE_AGENCY_FINAL: isFinalOnInput ? hargaDealCalc.feeAgencyFinal : '',
      DISKON_AGENCY: isFinalOnInput ? hargaDealCalc.diskonAgency : '',
      TANGGAL_FINAL_DEAL: isFinalOnInput ? now : '',
      ALASAN_DISKON: payload.alasanDiskon || '',
      APPROVED_HARGA_BY: payload.approvedHargaBy || '',

      NOMINAL_BAYAR: nominalBayar,

      SISA_BAYAR: sisaBayar,
      CATATAN: payload.catatan || '',
      STATUS_TRANSAKSI: 'Aktif',

      VALIDASI_FINANCE: 'Pending',
      VALIDASI_BY: '',
      VALIDASI_AT: '',
      CATATAN_VALIDASI: '',

      CREATED_BY: Session.getActiveUser().getEmail() || 'operator',
      CREATED_AT: now
    };


    // APPEND ROW BY HEADER
    appendObjectRowByHeader_(transaksiSheet, transaksiRow);

    updateMasterKavlingStatus_(masterSheet, masterTable.headers, target.rowNumber, newStatus, now);

    const logRow = [
      generateLogId_(),
      now,
      payload.idKavling,
      'INPUT_TRANSAKSI',
      currentStatus,
      newStatus,
      idTransaksi,
      payload.namaBuyer,
      payload.paymentStatus,
      nominalBayar,
      payload.catatan || '',
      Session.getActiveUser().getEmail() || 'operator'
    ];

    logSheet.appendRow(logRow);

    return {
      success: true,
      message: 'Transaksi berhasil disimpan.',
      idTransaksi: idTransaksi,
      idKavling: payload.idKavling,
      statusBaru: newStatus
    };

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}

function validateTransactionPayload_(payload) {
  if (!payload) throw new Error('Data transaksi kosong.');
  if (!payload.idKavling) throw new Error('Kavling wajib dipilih.');
  if (!payload.namaBuyer) throw new Error('Nama buyer wajib diisi.');
  if (!payload.noHpBuyer) throw new Error('No HP buyer wajib diisi.');
  if (!payload.paymentStatus) throw new Error('Status pembayaran wajib dipilih.');
  if (!payload.metodeBayar) throw new Error('Metode bayar wajib dipilih.');

  const nominalBayar = Number(payload.nominalBayar || 0);
  if (nominalBayar <= 0) throw new Error('Nominal bayar harus lebih dari 0.');

  const hargaKesepakatan = Number(payload.hargaKesepakatan || 0);
  if (hargaKesepakatan < 0) throw new Error('Harga kesepakatan tidak valid.');
}



function ensureTransaksiSheet_(ss) {
  let sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

  if (!sheet) {
    sheet = ss.insertSheet(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

    sheet.appendRow([
      'ID_TRANSAKSI',
      'ID_KAVLING',
      'BLOK',
      'NO_KAVLING',
      'TYPE',
      'LUAS_M2',
      'NAMA_BUYER',
      'NO_HP_BUYER',
      'ALAMAT_BUYER',
      'SUMBER_BUYER',
      'NAMA_AGENCY',
      'NAMA_MARKETING',
      'PAYMENT_STATUS',
      'METODE_BAYAR',
      'ID_REKENING',
      'NAMA_REKENING',
      'NAMA_BANK',
      'NO_REKENING',
      'ATAS_NAMA',
      'NAMA_PT',
      'TANGGAL_BAYAR',
      'HARGA_KESEPAKATAN',
      'NOMINAL_BAYAR',
      'SISA_BAYAR',
      'CATATAN',
      'STATUS_TRANSAKSI',
      'CREATED_BY',
      'CREATED_AT'
    ]);
  }

  return sheet;
}

function ensureTransactionColumns_() {
  const ss = getSpreadsheet_();
  const sheet = ensureTransaksiSheet_(ss);

  const requiredHeaders = [
    'ID_REKENING',
    'NAMA_REKENING',
    'NAMA_BANK',
    'NO_REKENING',
    'ATAS_NAMA',
    'NAMA_PT'
  ];

  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    .map(header => normalizeHeader_(header));

  requiredHeaders.forEach(header => {
    if (!headers.includes(header)) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
    }
  });

  return sheet;
}

// SELECT REKENING
function getSelectedRekening_(idRekening, metodeBayar) {
  const metode = String(metodeBayar || '').toLowerCase();

  if (['transfer', 'debit', 'qris'].includes(metode) && !idRekening) {
    throw new Error('Rekening tujuan wajib dipilih untuk metode ' + metodeBayar + '.');
  }

  if (!idRekening) {
    return {
      idRekening: '',
      namaRekening: '',
      namaBank: '',
      noRekening: '',
      atasNama: '',
      namaPt: ''
    };
  }

  const rekeningList = getMasterRekeningDeveloper();
  const rekening = rekeningList.find(row => row.idRekening === idRekening);

  if (!rekening) {
    throw new Error('Rekening developer tidak ditemukan atau tidak aktif.');
  }

  return rekening;
}

function ensureLogSheet_(ss) {
  let sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_LOG);

  if (!sheet) {
    sheet = ss.insertSheet(TRANSACTION_CONFIG.SHEET_LOG);
    sheet.appendRow([
      'ID_LOG',
      'TIMESTAMP',
      'ID_KAVLING',
      'JENIS_AKSI',
      'STATUS_LAMA',
      'STATUS_BARU',
      'ID_TRANSAKSI',
      'NAMA_BUYER',
      'PAYMENT_STATUS',
      'NOMINAL',
      'CATATAN',
      'CREATED_BY'
    ]);
  }

  return sheet;
}

function findMasterKavlingRow_(sheet, table, idKavling) {
  const idTarget = String(idKavling || '').trim();

  for (let i = 0; i < table.data.length; i++) {
    const row = table.data[i];

    if (String(row.ID_KAVLING || '').trim() === idTarget) {
      return {
        rowNumber: table.headerRow + 1 + i,
        data: row
      };
    }
  }

  return null;
}

function updateMasterKavlingStatus_(sheet, headers, rowNumber, newStatus, now) {
  const statusCol = headers.indexOf('STATUS_KAVLING') + 1;
  const lastUpdateCol = headers.indexOf('LAST_UPDATE') + 1;

  if (statusCol <= 0) {
    throw new Error('Kolom STATUS_KAVLING tidak ditemukan di MASTER_KAVLING_THS.');
  }

  sheet.getRange(rowNumber, statusCol).setValue(newStatus);

  if (lastUpdateCol > 0) {
    sheet.getRange(rowNumber, lastUpdateCol).setValue(now);
  }
}

function generateTransactionId_() {
  const now = new Date();

  const dateCode = Utilities.formatDate(
    now,
    Session.getScriptTimeZone(),
    'yyyyMMdd-HHmmss'
  );

  const random = Math.floor(Math.random() * 900 + 100);

  return 'TRX-THS-' + dateCode + '-' + random;
}

function generateLogId_() {
  const now = new Date();

  const dateCode = Utilities.formatDate(
    now,
    Session.getScriptTimeZone(),
    'yyyyMMdd-HHmmss'
  );

  const random = Math.floor(Math.random() * 900 + 100);

  return 'LOG-THS-' + dateCode + '-' + random;
}

function formatDateInput_(value) {
  return Utilities.formatDate(
    value,
    Session.getScriptTimeZone(),
    'yyyy-MM-dd'
  );
}

// DETAIL TRANSAKSI //
// function getAllTransactions() {
//   const ss = getSpreadsheet_();
//   const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

//   if (!sheet) {
//     return [];
//   }

//   const table = getSimpleSheetData_(sheet);

//   return table.data.map(row => {
//     const hargaKesepakatan = Number(row.HARGA_KESEPAKATAN || 0);

//     // const hargaPricelistOriginal = Number(
//     //   row.HARGA_PRICELIST_ORIGINAL ||
//     //   row.HARGA_PRICELIST ||
//     //   hargaKesepakatan ||
//     //   0
//     // );

//     const hargaPricelistOriginal = Number(
//       row.HARGA_PRICELIST_ORIGINAL ||
//       row.HARGA_PRICELIST_ACUAN ||
//       row.HARGA_PRICELIST ||
//       hargaKesepakatan ||
//       0
//     );

//     const spareDiskonNominal = Number(row.SPARE_DISKON_NOMINAL || 0);

//     const hargaPricelistAdjusted = Number(
//       row.HARGA_PRICELIST_ADJUSTED ||
//       row.HARGA_PRICELIST ||
//       Math.max(hargaPricelistOriginal - spareDiskonNominal, 0) ||
//       hargaKesepakatan ||
//       0
//     );

//     const hargaDealAktif = Number(
//       row.HARGA_DEAL_AKTIF ||
//       hargaKesepakatan ||
//       0
//     );

//     const minimalMasukNuansa = Number(
//       row.MINIMAL_MASUK_NUANSA ||
//       Math.round(hargaPricelistAdjusted * 0.8) ||
//       0
//     );

//     const feeAgencyMaks = Number(
//       row.FEE_AGENCY_MAKS ||
//       Math.round(hargaPricelistAdjusted * 0.2) ||
//       0
//     );

//     const feeAgencyFinal = Number(
//       row.FEE_AGENCY_FINAL ||
//       (
//         hargaDealAktif > 0 && minimalMasukNuansa > 0
//           ? Math.max(hargaDealAktif - minimalMasukNuansa, 0)
//           : 0
//       )
//     );

//     const diskonAgency = Number(
//       row.DISKON_AGENCY ||
//       (
//         hargaPricelistAdjusted > 0 && hargaDealAktif > 0
//           ? Math.max(hargaPricelistAdjusted - hargaDealAktif, 0)
//           : 0
//       )
//     );

//     const statusHargaDeal = row.STATUS_HARGA_DEAL || 'Belum Final';

//     return {
//       idTransaksi: row.ID_TRANSAKSI || '',
//       idBuyer: row.ID_BUYER || '',
//       nikBuyer: row.NIK_BUYER || '',
//       idKavling: row.ID_KAVLING || '',

//       blok: row.BLOK || '',
//       noKavling: row.NO_KAVLING || '',
//       blokNoKavling: buildBlokNoKavling_(row.BLOK, row.NO_KAVLING),
//       type: row.TYPE || '',
//       luas: Number(row.LUAS_M2 || 0),

//       namaBuyer: row.NAMA_BUYER || '',
//       noHpBuyer: row.NO_HP_BUYER || '',
//       alamatBuyer: row.ALAMAT_BUYER || '',
//       sumberBuyer: row.SUMBER_BUYER || '',
//       namaAgency: row.NAMA_AGENCY || '',
//       namaMarketing: row.NAMA_MARKETING || '',

//       paymentStatus: row.PAYMENT_STATUS || '',
//       metodeBayar: row.METODE_BAYAR || '',

//       idRekening: row.ID_REKENING || '',
//       namaRekening: row.NAMA_REKENING || '',
//       namaBank: row.NAMA_BANK || '',
//       noRekening: row.NO_REKENING || '',
//       atasNama: row.ATAS_NAMA || '',
//       namaPt: row.NAMA_PT || '',

//       tanggalBayar: formatDateTime_(row.TANGGAL_BAYAR),
//       nominalBayar: Number(row.NOMINAL_BAYAR || 0),
//       hargaKesepakatan: hargaKesepakatan,
//       sisaBayar: Number(row.SISA_BAYAR || 0),

//       // R8B-1 fallback harga deal & fee
//       hargaPricelist: hargaPricelistAdjusted,
//       hargaPricelistOriginal: hargaPricelistOriginal,
//       hargaPricelistAdjusted: hargaPricelistAdjusted,

//       // hargaPricelistAcuan: Number(row.HARGA_PRICELIST_ACUAN || hargaPricelistOriginal || 0),

//       // hargaPricelistAcuan: Number(
//       //   row.HARGA_PRICELIST_ACUAN ||
//       //   hargaPricelistAdjusted ||
//       //   hargaPricelistOriginal ||
//       //   0
//       // ),

//       hargaPricelistAcuan: Number(
//         row.HARGA_PRICELIST_ACUAN ||
//         hargaPricelistOriginal ||
//         hargaPricelistAdjusted ||
//         0
//       ),

//       persenMinimalNuansa: Number(row.PERSEN_MINIMAL_NUANSA || 80),
//       persenFeeAgency: Number(row.PERSEN_FEE_AGENCY || 20),
    
//       hargaDealAktif: hargaDealAktif,
//       statusHargaDeal: statusHargaDeal,
//       minimalMasukNuansa: minimalMasukNuansa,
//       feeAgencyMaks: feeAgencyMaks,
//       feeAgencyFinal: feeAgencyFinal,
//       diskonAgency: diskonAgency,

//       spareDiskonAktif: row.SPARE_DISKON_AKTIF || 'TIDAK',
//       spareDiskonNominal: spareDiskonNominal,
//       catatanSpareDiskon: row.CATATAN_SPARE_DISKON || '',

//       tanggalFinalDeal: formatDateTime_(row.TANGGAL_FINAL_DEAL),
//       alasanDiskon: row.ALASAN_DISKON || '',
//       approvedHargaBy: row.APPROVED_HARGA_BY || '',

//       catatan: row.CATATAN || '',
//       statusTransaksi: row.STATUS_TRANSAKSI || '',
//       validasiFinance: row.VALIDASI_FINANCE || '',
//       validasiBy: row.VALIDASI_BY || '',
//       validasiAt: formatDateTime_(row.VALIDASI_AT),
//       catatanValidasi: row.CATATAN_VALIDASI || '',

//       createdBy: row.CREATED_BY || '',
//       createdAt: formatDateTime_(row.CREATED_AT),
//       rawSearchText: Object.values(row)
//       .map(value => String(value || ''))
//       .join(' ')
//       .toLowerCase()
//     };
//   });

//   // return table.data.map(row => ({
//   //   idTransaksi: row.ID_TRANSAKSI || '',
//   //   idBuyer: row.ID_BUYER || '',
//   //   nikBuyer: row.NIK_BUYER || '',
//   //   idKavling: row.ID_KAVLING || '',
//   //   blok: row.BLOK || '',
//   //   noKavling: row.NO_KAVLING || '',
//   //   blokNoKavling: buildBlokNoKavling_(row.BLOK, row.NO_KAVLING),
//   //   type: row.TYPE || '',
//   //   luas: Number(row.LUAS_M2 || 0),

//   //   namaBuyer: row.NAMA_BUYER || '',
//   //   noHpBuyer: row.NO_HP_BUYER || '',
//   //   alamatBuyer: row.ALAMAT_BUYER || '',
//   //   sumberBuyer: row.SUMBER_BUYER || '',
//   //   namaAgency: row.NAMA_AGENCY || '',
//   //   namaMarketing: row.NAMA_MARKETING || '',

//   //   paymentStatus: row.PAYMENT_STATUS || '',
//   //   metodeBayar: row.METODE_BAYAR || '',

//   //   idRekening: row.ID_REKENING || '',
//   //   namaRekening: row.NAMA_REKENING || '',
//   //   namaBank: row.NAMA_BANK || '',
//   //   noRekening: row.NO_REKENING || '',
//   //   atasNama: row.ATAS_NAMA || '',
//   //   namaPt: row.NAMA_PT || '',

//   //   tanggalBayar: formatDate_(row.TANGGAL_BAYAR),
//   //   hargaKesepakatan: Number(row.HARGA_KESEPAKATAN || 0),
//   //   nominalBayar: Number(row.NOMINAL_BAYAR || 0),
//   //   sisaBayar: Number(row.SISA_BAYAR || 0),
//   //   catatan: row.CATATAN || '',
//   //   statusTransaksi: row.STATUS_TRANSAKSI || '',

//   //   // BARU
//   //   hargaPricelist: Number(row.HARGA_PRICELIST || 0),
//   //   hargaPricelistOriginal: Number(row.HARGA_PRICELIST_ORIGINAL || row.HARGA_PRICELIST || 0),
//   //   hargaPricelistAdjusted: Number(row.HARGA_PRICELIST_ADJUSTED || row.HARGA_PRICELIST || 0),

//   //   spareDiskonAktif: row.SPARE_DISKON_AKTIF || 'TIDAK',
//   //   spareDiskonNominal: Number(row.SPARE_DISKON_NOMINAL || 0),
//   //   catatanSpareDiskon: row.CATATAN_SPARE_DISKON || '',

//   //   hargaDealAktif: Number(row.HARGA_DEAL_AKTIF || row.HARGA_KESEPAKATAN || 0),
//   //   statusHargaDeal: row.STATUS_HARGA_DEAL || 'Belum Final',

//   //   minimalMasukNuansa: Number(row.MINIMAL_MASUK_NUANSA || 0),
//   //   feeAgencyMaks: Number(row.FEE_AGENCY_MAKS || 0),
//   //   feeAgencyFinal: Number(row.FEE_AGENCY_FINAL || 0),
//   //   diskonAgency: Number(row.DISKON_AGENCY || 0),

//   //   tanggalFinalDeal: formatDateTime_(row.TANGGAL_FINAL_DEAL),

//   //   alasanDiskon: row.ALASAN_DISKON || '',
//   //   alasanHargaDeal: row.ALASAN_DISKON || '',

//   //   approvedHargaBy: row.APPROVED_HARGA_BY || '',
//   //   approvedHargaDealBy: row.APPROVED_HARGA_BY || '',
//   //   // END BARU

//   //   // hargaPricelist: Number(row.HARGA_PRICELIST || 0),
//   //   // hargaPricelistOriginal: Number(row.HARGA_PRICELIST_ORIGINAL || 0),
//   //   // hargaPricelistAdjusted: Number(row.HARGA_PRICELIST_ADJUSTED || 0),
//   //   // spareDiskonAktif: row.SPARE_DISKON_AKTIF || 'TIDAK',
//   //   // spareDiskonNominal: Number(row.SPARE_DISKON_NOMINAL || 0),
//   //   // catatanSpareDiskon: row.CATATAN_SPARE_DISKON || '',

//   //   // hargaDealAktif: Number(row.HARGA_DEAL_AKTIF || 0),
//   //   // statusHargaDeal: row.STATUS_HARGA_DEAL || '',
//   //   // minimalMasukNuansa: Number(row.MINIMAL_MASUK_NUANSA || 0),
//   //   // feeAgencyMaks: Number(row.FEE_AGENCY_MAKS || 0),
//   //   // feeAgencyFinal: Number(row.FEE_AGENCY_FINAL || 0),
//   //   // diskonAgency: Number(row.DISKON_AGENCY || 0),
//   //   // tanggalFinalDeal: formatDateTime_(row.TANGGAL_FINAL_DEAL),
//   //   // alasanDiskon: row.ALASAN_DISKON || '',
//   //   // approvedHargaBy: row.APPROVED_HARGA_BY || '',

//   //   validasiFinance: row.VALIDASI_FINANCE || '',
//   //   validasiBy: row.VALIDASI_BY || '',
//   //   validasiAt: formatDateTime_(row.VALIDASI_AT),
//   //   catatanValidasi: row.CATATAN_VALIDASI || '',

//   //   createdBy: row.CREATED_BY || '',
//   //   createdAt: formatDateTime_(row.CREATED_AT),

//   //   rawSearchText: Object.values(row)
//   //     .map(value => String(value || ''))
//   //     .join(' ')
//   //     .toLowerCase()
//   // }));

// }

function getAllTransactions() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

  if (!sheet) {
    return [];
  }

  const table = getSimpleSheetData_(sheet);

  // Stage 2F.3C — augment historical snapshot context without changing legacy fields.
  const stage2fCatalogs = typeof safeLoadStage2FRuntimeCatalogBundleTHR_ === 'function'
    ? safeLoadStage2FRuntimeCatalogBundleTHR_()
    : null;

  return table.data.map(row => {
    const hargaKesepakatan = Number(row.HARGA_KESEPAKATAN || 0);

    // const hargaPricelistOriginal = Number(
    //   row.HARGA_PRICELIST_ORIGINAL ||
    //   row.HARGA_PRICELIST ||
    //   hargaKesepakatan ||
    //   0
    // );

    const hargaPricelistOriginal = Number(
      row.HARGA_PRICELIST_ORIGINAL ||
      row.HARGA_PRICELIST_ACUAN ||
      row.HARGA_PRICELIST ||
      hargaKesepakatan ||
      0
    );

    const spareDiskonNominal = Number(row.SPARE_DISKON_NOMINAL || 0);

    const hargaPricelistAdjusted = Number(
      row.HARGA_PRICELIST_ADJUSTED ||
      row.HARGA_PRICELIST ||
      Math.max(hargaPricelistOriginal - spareDiskonNominal, 0) ||
      hargaKesepakatan ||
      0
    );

    const hargaDealAktif = Number(
      row.HARGA_DEAL_AKTIF ||
      hargaKesepakatan ||
      0
    );

    const minimalMasukNuansa = Number(
      row.MINIMAL_MASUK_NUANSA ||
      Math.round(hargaPricelistAdjusted * 0.8) ||
      0
    );

    const feeAgencyMaks = Number(
      row.FEE_AGENCY_MAKS ||
      Math.round(hargaPricelistAdjusted * 0.2) ||
      0
    );

    const feeAgencyFinal = Number(
      row.FEE_AGENCY_FINAL ||
      (
        hargaDealAktif > 0 && minimalMasukNuansa > 0
          ? Math.max(hargaDealAktif - minimalMasukNuansa, 0)
          : 0
      )
    );

    const diskonAgency = Number(
      row.DISKON_AGENCY ||
      (
        hargaPricelistAdjusted > 0 && hargaDealAktif > 0
          ? Math.max(hargaPricelistAdjusted - hargaDealAktif, 0)
          : 0
      )
    );

    const statusHargaDeal = row.STATUS_HARGA_DEAL || 'Belum Final';

    const legacyPayload = {
      idTransaksi: row.ID_TRANSAKSI || '',
      idBuyer: row.ID_BUYER || '',
      nikBuyer: row.NIK_BUYER || '',
      idKavling: row.ID_KAVLING || '',

      blok: row.BLOK || '',
      noKavling: row.NO_KAVLING || '',
      blokNoKavling: buildBlokNoKavling_(row.BLOK, row.NO_KAVLING),
      type: row.TYPE || '',
      luas: Number(row.LUAS_M2 || 0),

      namaBuyer: row.NAMA_BUYER || '',
      noHpBuyer: row.NO_HP_BUYER || '',
      alamatBuyer: row.ALAMAT_BUYER || '',
      sumberBuyer: row.SUMBER_BUYER || '',
      namaAgency: row.NAMA_AGENCY || '',
      namaMarketing: row.NAMA_MARKETING || '',

      paymentStatus: row.PAYMENT_STATUS || '',
      metodeBayar: row.METODE_BAYAR || '',

      idRekening: row.ID_REKENING || '',
      namaRekening: row.NAMA_REKENING || '',
      namaBank: row.NAMA_BANK || '',
      noRekening: row.NO_REKENING || '',
      atasNama: row.ATAS_NAMA || '',
      namaPt: row.NAMA_PT || '',

      tanggalBayar: formatDateTime_(row.TANGGAL_BAYAR),
      nominalBayar: Number(row.NOMINAL_BAYAR || 0),
      hargaKesepakatan: hargaKesepakatan,
      sisaBayar: Number(row.SISA_BAYAR || 0),

      // R8B-1 fallback harga deal & fee
      hargaPricelist: hargaPricelistAdjusted,
      hargaPricelistOriginal: hargaPricelistOriginal,
      hargaPricelistAdjusted: hargaPricelistAdjusted,

      // hargaPricelistAcuan: Number(row.HARGA_PRICELIST_ACUAN || hargaPricelistOriginal || 0),

      // hargaPricelistAcuan: Number(
      //   row.HARGA_PRICELIST_ACUAN ||
      //   hargaPricelistAdjusted ||
      //   hargaPricelistOriginal ||
      //   0
      // ),

      hargaPricelistAcuan: Number(
        row.HARGA_PRICELIST_ACUAN ||
        hargaPricelistOriginal ||
        hargaPricelistAdjusted ||
        0
      ),

      persenMinimalNuansa: Number(row.PERSEN_MINIMAL_NUANSA || 80),
      persenFeeAgency: Number(row.PERSEN_FEE_AGENCY || 20),
    
      hargaDealAktif: hargaDealAktif,
      statusHargaDeal: statusHargaDeal,
      minimalMasukNuansa: minimalMasukNuansa,
      feeAgencyMaks: feeAgencyMaks,
      feeAgencyFinal: feeAgencyFinal,
      diskonAgency: diskonAgency,

      spareDiskonAktif: row.SPARE_DISKON_AKTIF || 'TIDAK',
      spareDiskonNominal: spareDiskonNominal,
      catatanSpareDiskon: row.CATATAN_SPARE_DISKON || '',

      tanggalFinalDeal: formatDateTime_(row.TANGGAL_FINAL_DEAL),
      alasanDiskon: row.ALASAN_DISKON || '',
      approvedHargaBy: row.APPROVED_HARGA_BY || '',

      catatan: row.CATATAN || '',
      statusTransaksi: row.STATUS_TRANSAKSI || '',
      validasiFinance: row.VALIDASI_FINANCE || '',
      validasiBy: row.VALIDASI_BY || '',
      validasiAt: formatDateTime_(row.VALIDASI_AT),
      catatanValidasi: row.CATATAN_VALIDASI || '',

      createdBy: row.CREATED_BY || '',
      createdAt: formatDateTime_(row.CREATED_AT),
      rawSearchText: Object.values(row)
      .map(value => String(value || ''))
      .join(' ')
      .toLowerCase()
    };

    return typeof augmentTransactionRuntimePayloadTHR_ === 'function'
      ? augmentTransactionRuntimePayloadTHR_(legacyPayload, row, stage2fCatalogs)
      : legacyPayload;
  });
}

function getTransactionDetail(idTransaksi) {
  if (!idTransaksi) {
    throw new Error('ID transaksi kosong.');
  }

  const transactions = getAllTransactions();
  const trx = transactions.find(row => row.idTransaksi === idTransaksi);

  if (!trx) {
    throw new Error('Transaksi tidak ditemukan: ' + idTransaksi);
  }

  const logs = getKavlingLogs_(trx.idKavling);

  return {
    transaksi: trx,
    logs: logs
  };
}

function getKavlingLogs_(idKavling) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_LOG);

  if (!sheet) {
    return [];
  }

  const table = getSimpleSheetData_(sheet);

  return table.data
    .filter(row => String(row.ID_KAVLING || '') === String(idKavling || ''))
    .map(row => ({
      idLog: row.ID_LOG || '',
      timestamp: formatDateTime_(row.TIMESTAMP),
      idKavling: row.ID_KAVLING || '',
      jenisAksi: row.JENIS_AKSI || '',
      statusLama: row.STATUS_LAMA || '',
      statusBaru: row.STATUS_BARU || '',
      idTransaksi: row.ID_TRANSAKSI || '',
      namaBuyer: row.NAMA_BUYER || '',
      paymentStatus: row.PAYMENT_STATUS || '',
      nominal: Number(row.NOMINAL || 0),
      catatan: row.CATATAN || '',
      createdBy: row.CREATED_BY || ''
    }))
    .reverse();
}

function getSimpleSheetData_(sheet) {
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return {
      headers: [],
      data: []
    };
  }

  const headers = values[0].map(header => normalizeHeader_(header));
  const rows = values.slice(1);

  const data = rows
    .filter(row => row.some(cell => String(cell).trim() !== ''))
    .map(row => {
      const obj = {};

      headers.forEach((header, index) => {
        if (header) {
          obj[header] = row[index];
        }
      });

      return obj;
    });

  return {
    headers,
    data
  };
}

function formatDateTime_(value) {
  if (!value) return '';

  if (Object.prototype.toString.call(value) === '[object Date]') {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      'yyyy-MM-dd HH:mm:ss'
    );
  }

  return String(value);
}

// GET UPGRADE PEMBAYARAN
function getUpgradeableTransactions() {
  const transactionsRaw = getAllTransactions();

  const transactions = dedupeTransactionsById_(
    transactionsRaw.filter(trx => {
      return isCountedPayment_(trx.statusTransaksi) &&
        String(trx.statusTransaksi || '') === 'Aktif' &&
        String(trx.validasiFinance || '') === 'Approved';
    })
  );

  const kavlingMap = {};

  transactions.forEach(trx => {
    const idKavling = String(trx.idKavling || '').trim();
    if (!idKavling) return;

    if (!kavlingMap[idKavling]) {
      kavlingMap[idKavling] = {
        latestTransaction: trx,
        allPayments: [],
        hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
        totalBayar: 0
      };
    }

    kavlingMap[idKavling].allPayments.push(trx);
    kavlingMap[idKavling].totalBayar += Number(trx.nominalBayar || 0);

    if (Number(trx.hargaKesepakatan || 0) > 0) {
      kavlingMap[idKavling].hargaKesepakatan = Number(trx.hargaKesepakatan || 0);
    }

    const currentCreated = String(trx.createdAt || trx.tanggalBayar || '');
    const latestCreated = String(kavlingMap[idKavling].latestTransaction.createdAt || kavlingMap[idKavling].latestTransaction.tanggalBayar || '');

    if (currentCreated >= latestCreated) {
      kavlingMap[idKavling].latestTransaction = trx;
    }
  });

  return Object.values(kavlingMap)
    .map(item => {
      const trx = item.latestTransaction;
      const harga = Number(item.hargaKesepakatan || 0);
      const totalBayar = Number(item.totalBayar || 0);
      const sisaBayar = Math.max(harga - totalBayar, 0);
      const statusOtomatis = calculatePaymentStatusByProgress_(totalBayar, harga);

      return {
        idTransaksi: trx.idTransaksi,
        idBuyer: trx.idBuyer || '',
        nikBuyer: trx.nikBuyer || '',
        idKavling: trx.idKavling,
        blokNoKavling: trx.blokNoKavling,
        namaBuyer: trx.namaBuyer,
        noHpBuyer: trx.noHpBuyer,

        paymentStatus: statusOtomatis,
        paymentStatusAsli: trx.paymentStatus,

        hargaKesepakatan: harga,
        totalBayarSebelumnya: totalBayar,
        sisaBayar: sisaBayar,
        progressPersen: harga > 0 ? totalBayar / harga : 0,


        hargaPricelist: Number(trx.hargaPricelist || 0),
        hargaPricelistOriginal: Number(trx.hargaPricelistOriginal || trx.hargaPricelist || 0),
        hargaPricelistAdjusted: Number(trx.hargaPricelistAdjusted || trx.hargaPricelist || 0),
        spareDiskonAktif: trx.spareDiskonAktif || 'TIDAK',
        spareDiskonNominal: Number(trx.spareDiskonNominal || 0),
        catatanSpareDiskon: trx.catatanSpareDiskon || '',
        minimalMasukNuansa: Number(trx.minimalMasukNuansa || 0),
        feeAgencyMaks: Number(trx.feeAgencyMaks || 0),
        feeAgencyFinal: Number(trx.feeAgencyFinal || 0),
        statusHargaDeal: trx.statusHargaDeal || '',

        type: trx.type,
        luas: trx.luas,
        validasiFinance: trx.validasiFinance || 'Pending'
      };
    })
    .filter(row => {
      return Number(row.sisaBayar || 0) > 0 &&
        String(row.paymentStatus || '') !== 'Lunas';
    })
    .sort((a, b) => {
      return String(a.blokNoKavling || '').localeCompare(String(b.blokNoKavling || ''));
    });
}

function submitUpgradeTransaksi(payload) {
  validateUpgradePayload_(payload);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();
    const transaksiSheet = ensureTransaksiSheet_(ss);

    ensureTransactionColumns_();
    ensureFinanceValidationColumns_();
    ensureHargaDealColumnsTHS_();
    const logSheet = ensureLogSheet_(ss);

    const masterSheet = getMasterKavlingSheet_();

    const transaksiTable = getSimpleSheetDataWithRowNumbers_(transaksiSheet);

    const oldTransaction = transaksiTable.data.find(row => {
      return String(row.ID_TRANSAKSI || '') === String(payload.idTransaksi || '');
    });

    if (!oldTransaction) {
      throw new Error('Transaksi lama tidak ditemukan.');
    }

    const oldValidasiFinance = String(oldTransaction.VALIDASI_FINANCE || 'Pending').trim();

    if (oldValidasiFinance !== 'Approved') {
      throw new Error(
        'Pembayaran sebelumnya belum di-approve Finance. ' +
        'Silakan approve pembayaran sebelumnya terlebih dahulu sebelum menambah pembayaran baru.'
      );
    }

    const oldStatusTransaksi = String(oldTransaction.STATUS_TRANSAKSI || '').trim();
    const oldPaymentStatus = String(oldTransaction.PAYMENT_STATUS || '').trim();

    if (oldStatusTransaksi !== 'Aktif') {
      throw new Error('Transaksi ini tidak aktif, tidak bisa ditambah pembayaran.');
    }



    const idKavling = String(oldTransaction.ID_KAVLING || '').trim();
    const nominalTambah = Number(payload.nominalBayar || 0);
    const rekening = getSelectedRekening_(payload.idRekening, payload.metodeBayar);

    const masterTableForHarga = getTableDataAuto_(masterSheet, 'ID_KAVLING');
    const masterRowForHarga = findMasterKavlingRow_(masterSheet, masterTableForHarga, idKavling);

    if (!masterRowForHarga) {
      throw new Error('Kavling tidak ditemukan di MASTER_KAVLING_THS.');
    }

    // const hargaPricelistOriginal =
    //   Number(oldTransaction.HARGA_PRICELIST_ORIGINAL || 0) ||
    //   getHargaPricelistFromMasterRowTHS_(masterRowForHarga.data);

    const hargaPricelistOriginal =
      Number(
        oldTransaction.HARGA_PRICELIST_ORIGINAL ||
        oldTransaction.HARGA_PRICELIST_ACUAN ||
        0
      ) ||
      getHargaPricelistFromMasterRowTHS_(masterRowForHarga.data);

    const spareDiskonCalc = buildSpareDiskonComputationTHS_({
      hargaPricelistOriginal: hargaPricelistOriginal,

      // Tambah pembayaran mewarisi Spare Diskon dari transaksi sebelumnya.
      // Nanti kalau ingin mengubah spare diskon, masuknya lewat Revisi Harga Deal.
      spareDiskonAktif: oldTransaction.SPARE_DISKON_AKTIF || 'TIDAK',
      spareDiskonNominal: Number(oldTransaction.SPARE_DISKON_NOMINAL || 0)
    });

    // Di flow Harga Deal v4, HARGA_PRICELIST dipakai sebagai basis 80%/20%.
    // Jadi saat ada Spare Diskon, yang dipakai adalah adjusted.
    const hargaPricelist = spareDiskonCalc.hargaPricelistAdjusted;

    const statusHargaDealLama = String(
      oldTransaction.STATUS_HARGA_DEAL ||
      HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL
    ).trim();

    let hargaKesepakatan =
      Number(oldTransaction.HARGA_DEAL_AKTIF || 0) ||
      Number(oldTransaction.HARGA_KESEPAKATAN || 0) ||
      hargaPricelist;

    if (hargaKesepakatan <= 0) {
      throw new Error('Harga acuan belum valid. Tidak bisa menghitung status otomatis.');
    }

    const totalBayarSebelumnya = getTotalPaidByKavling_(idKavling);
    const totalBayarSementara = totalBayarSebelumnya + nominalTambah;

    let newPaymentStatus = calculatePaymentStatusByProgress_(
      totalBayarSementara,
      hargaKesepakatan
    );

    const mustFinalizeHargaDeal =
      ['DP', 'Lunas'].includes(String(newPaymentStatus || '').trim()) &&
      !isHargaDealFinalStatusTHS_(statusHargaDealLama);

    // if (mustFinalizeHargaDeal) {
    //   hargaKesepakatan = Number(payload.hargaDealFinal || 0);
    //   validateHargaDealFinalTHS_(hargaKesepakatan, hargaPricelist);

    if (mustFinalizeHargaDeal) {
      hargaKesepakatan = Number(
        payload.hargaDealFinal ||
        payload.hargaKesepakatan ||
        payload.hargaDealAktif ||
        0
      );

      validateHargaDealFinalTHS_(hargaKesepakatan, hargaPricelist);

      newPaymentStatus = calculatePaymentStatusByProgress_(
        totalBayarSementara,
        hargaKesepakatan
      );
    }



    const totalBayarBaru = totalBayarSementara;
    const sisaBayarBaru = Math.max(hargaKesepakatan - totalBayarBaru, 0);

    const sisaSebelumnya = Math.max(hargaKesepakatan - totalBayarSebelumnya, 0);

    if (sisaSebelumnya <= 0) {
      throw new Error('Kavling ini sudah lunas / tidak memiliki sisa bayar. Tidak bisa tambah pembayaran lagi.');
    }

    const hargaDealCalc = buildHargaDealComputationTHS_(
      hargaPricelist,
      isHargaDealFinalStatusTHS_(statusHargaDealLama) || mustFinalizeHargaDeal
        ? hargaKesepakatan
        : 0
    );

    let statusHargaDealBaru = statusHargaDealLama;

    if (mustFinalizeHargaDeal) {
      statusHargaDealBaru = newPaymentStatus === 'Lunas'
        ? HARGA_DEAL_THS_CONFIG.STATUS_LOCKED
        : HARGA_DEAL_THS_CONFIG.STATUS_FINAL_SPK;
    } else if (isHargaDealFinalStatusTHS_(statusHargaDealLama) && newPaymentStatus === 'Lunas') {
      statusHargaDealBaru = HARGA_DEAL_THS_CONFIG.STATUS_LOCKED;
    }

    const hargaDealAktif =
      isHargaDealFinalStatusTHS_(statusHargaDealBaru)
        ? hargaKesepakatan
        : (
            oldTransaction.HARGA_DEAL_AKTIF ||
            oldTransaction.hargaDealAktif ||
            oldTransaction.HARGA_KESEPAKATAN ||
            oldTransaction.hargaKesepakatan ||
            ''
          );

    const statusHargaDeal =
      statusHargaDealBaru ||
      oldTransaction.STATUS_HARGA_DEAL ||
      oldTransaction.statusHargaDeal ||
      'Belum Final';

    const now = new Date();
    const newIdTransaksi = generateTransactionId_();

    // Jangan close transaksi lama di sini.
    // Transaksi lama tetap Aktif sampai pembayaran tambahan di-approve Finance.
    // closeOldTransaction_(transaksiSheet, transaksiTable.headers, oldTransaction._rowNumber);

    const newRow = {
      ID_TRANSAKSI: newIdTransaksi,
      ID_BUYER: oldTransaction.ID_BUYER || '',
      NIK_BUYER: oldTransaction.NIK_BUYER || '',
      ID_KAVLING: idKavling,
      BLOK: oldTransaction.BLOK || '',
      NO_KAVLING: oldTransaction.NO_KAVLING || '',
      TYPE: oldTransaction.TYPE || '',
      LUAS_M2: oldTransaction.LUAS_M2 || '',

      NO_HP_BUYER: oldTransaction.NO_HP_BUYER || '',
      ALAMAT_BUYER: oldTransaction.ALAMAT_BUYER || '',

      SUMBER_BUYER: oldTransaction.SUMBER_BUYER || '',
      NAMA_BUYER: oldTransaction.NAMA_BUYER || '',
      NAMA_AGENCY: oldTransaction.NAMA_AGENCY || '',
      NAMA_MARKETING: oldTransaction.NAMA_MARKETING || '',

      PAYMENT_STATUS: newPaymentStatus,
      METODE_BAYAR: payload.metodeBayar || '',

      ID_REKENING: rekening.idRekening,
      NAMA_REKENING: rekening.namaRekening,
      NAMA_BANK: rekening.namaBank,
      NO_REKENING: rekening.noRekening,
      ATAS_NAMA: rekening.atasNama,
      NAMA_PT: rekening.namaPt,

      TANGGAL_BAYAR: payload.tanggalBayar || formatDateInput_(now),

      HARGA_KESEPAKATAN: hargaKesepakatan,

      HARGA_PRICELIST: hargaPricelist,
      // HARGA_PRICELIST_ACUAN:
      //   spareDiskonCalc.hargaPricelistAdjusted,

      HARGA_PRICELIST_ACUAN:
        Number(
          oldTransaction.HARGA_PRICELIST_ACUAN ||
          oldTransaction.hargaPricelistAcuan ||
          oldTransaction.HARGA_PRICELIST_ORIGINAL ||
          oldTransaction.hargaPricelistOriginal ||
          spareDiskonCalc.hargaPricelistOriginal ||
          0
        ),

      // HARGA_PRICELIST_ORIGINAL:
      //   spareDiskonCalc.hargaPricelistOriginal,

      HARGA_PRICELIST_ORIGINAL:
        Number(
          oldTransaction.HARGA_PRICELIST_ORIGINAL ||
          oldTransaction.hargaPricelistOriginal ||
          oldTransaction.HARGA_PRICELIST_ACUAN ||
          oldTransaction.hargaPricelistAcuan ||
          spareDiskonCalc.hargaPricelistOriginal ||
          0
        ),

      HARGA_PRICELIST_ADJUSTED:
        spareDiskonCalc.hargaPricelistAdjusted,
      // end baru

      SPARE_DISKON_AKTIF:
        spareDiskonCalc.spareDiskonAktif,

      SPARE_DISKON_NOMINAL:
        spareDiskonCalc.spareDiskonNominal,

      CATATAN_SPARE_DISKON:
        oldTransaction.CATATAN_SPARE_DISKON ||
        oldTransaction.catatanSpareDiskon ||
        '',

      HARGA_DEAL_AKTIF:
        hargaDealAktif ||
        oldTransaction.HARGA_DEAL_AKTIF ||
        oldTransaction.hargaDealAktif ||
        '',

      STATUS_HARGA_DEAL:
        statusHargaDeal ||
        oldTransaction.STATUS_HARGA_DEAL ||
        oldTransaction.statusHargaDeal ||
        'Belum Final',

      MINIMAL_MASUK_NUANSA:
        hargaDealCalc.minimalMasukNuansa ||
        oldTransaction.MINIMAL_MASUK_NUANSA ||
        oldTransaction.minimalMasukNuansa ||
        0,

      PERSEN_MINIMAL_NUANSA:
        oldTransaction.PERSEN_MINIMAL_NUANSA ||
        oldTransaction.persenMinimalNuansa ||
        80,

      FEE_AGENCY_MAKS:
        hargaDealCalc.feeAgencyMaks ||
        oldTransaction.FEE_AGENCY_MAKS ||
        oldTransaction.feeAgencyMaks ||
        0,

      PERSEN_FEE_AGENCY:
        oldTransaction.PERSEN_FEE_AGENCY ||
        oldTransaction.persenFeeAgency ||
        20,

      FEE_AGENCY_FINAL:
        isHargaDealFinalStatusTHS_(statusHargaDealBaru)
          ? hargaDealCalc.feeAgencyFinal
          : (
              oldTransaction.FEE_AGENCY_FINAL ||
              oldTransaction.feeAgencyFinal ||
              ''
            ),

      DISKON_AGENCY:
        isHargaDealFinalStatusTHS_(statusHargaDealBaru)
          ? hargaDealCalc.diskonAgency
          : (
              oldTransaction.DISKON_AGENCY ||
              oldTransaction.diskonAgency ||
              ''
            ),

      TANGGAL_FINAL_DEAL: mustFinalizeHargaDeal
        ? now
        : (oldTransaction.TANGGAL_FINAL_DEAL || oldTransaction.tanggalFinalDeal || ''),

      ALASAN_DISKON: mustFinalizeHargaDeal
        ? (payload.alasanDiskon || '')
        : (oldTransaction.ALASAN_DISKON || oldTransaction.alasanDiskon || ''),

      APPROVED_HARGA_BY: mustFinalizeHargaDeal
        ? (payload.approvedHargaBy || '')
        : (oldTransaction.APPROVED_HARGA_BY || oldTransaction.approvedHargaBy || ''),

      NOMINAL_BAYAR: nominalTambah,

      SISA_BAYAR: sisaBayarBaru,
      CATATAN: payload.catatan || '',
      STATUS_TRANSAKSI: 'Pending Upgrade',
      VALIDASI_FINANCE: 'Pending',
      VALIDASI_BY: '',
      VALIDASI_AT: '',
      CATATAN_VALIDASI: '',

      CREATED_BY: Session.getActiveUser().getEmail() || 'operator',
      CREATED_AT: now
    };

    appendObjectRowByHeader_(transaksiSheet, newRow);

    const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');
    const masterRow = findMasterKavlingRow_(masterSheet, masterTable, idKavling);

    if (!masterRow) {
      throw new Error('Kavling tidak ditemukan di MASTER_KAVLING_THS.');
    }

    updateMasterKavlingStatus_(masterSheet, masterTable.headers, masterRow.rowNumber, newPaymentStatus, now);

    const logRow = [
      generateLogId_(),
      now,
      idKavling,
      'TAMBAH_PEMBAYARAN',
      oldPaymentStatus,
      newPaymentStatus,
      newIdTransaksi,
      oldTransaction.NAMA_BUYER || '',
      newPaymentStatus,
      nominalTambah,
      payload.catatan || '',
      Session.getActiveUser().getEmail() || 'operator'
    ];

    logSheet.appendRow(logRow);

    return {
      success: true,
      message: 'Pembayaran tambahan berhasil disimpan.',
      oldIdTransaksi: payload.idTransaksi,
      newIdTransaksi: newIdTransaksi,
      idKavling: idKavling,
      statusLama: oldPaymentStatus,
      statusBaru: newPaymentStatus,
      hargaKesepakatan: hargaKesepakatan,
      totalBayarSebelumnya: totalBayarSebelumnya,
      nominalTambah: nominalTambah,
      totalBayar: totalBayarBaru,
      sisaBayar: sisaBayarBaru,
      progressPersen: totalBayarBaru / hargaKesepakatan,
      
      spareDiskonAktif: spareDiskonCalc.spareDiskonAktif,
      spareDiskonNominal: spareDiskonCalc.spareDiskonNominal,
      hargaPricelistOriginal: spareDiskonCalc.hargaPricelistOriginal,
      hargaPricelistAdjusted: spareDiskonCalc.hargaPricelistAdjusted,
      minimalMasukNuansa: hargaDealCalc.minimalMasukNuansa,
      feeAgencyMaks: hargaDealCalc.feeAgencyMaks,
      feeAgencyFinal: isHargaDealFinalStatusTHS_(statusHargaDealBaru)
        ? hargaDealCalc.feeAgencyFinal
        : (
            oldTransaction.FEE_AGENCY_FINAL ||
            oldTransaction.feeAgencyFinal ||
            ''
          ),
      diskonAgency: isHargaDealFinalStatusTHS_(statusHargaDealBaru)
        ? hargaDealCalc.diskonAgency
        : (
            oldTransaction.DISKON_AGENCY ||
            oldTransaction.diskonAgency ||
            ''
          )
    };

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}

function calculatePaymentStatusByProgress_(totalBayar, hargaKesepakatan) {
  const total = Number(totalBayar || 0);
  const harga = Number(hargaKesepakatan || 0);

  if (harga <= 0) {
    return 'BF';
  }

  const progress = total / harga;

  if (progress >= 1) {
    return 'Lunas';
  }

  if (progress >= 0.4) {
    return 'DP';
  }

  return 'BF';
}

function validateUpgradePayload_(payload) {
  if (!payload) throw new Error('Data pembayaran kosong.');
  if (!payload.idTransaksi) throw new Error('Transaksi wajib dipilih.');
  if (!payload.metodeBayar) throw new Error('Metode bayar wajib dipilih.');

  const nominal = Number(payload.nominalBayar || 0);
  if (nominal <= 0) {
    throw new Error('Nominal bayar tambahan harus lebih dari 0.');
  }
}

function isValidUpgrade_(oldStatus, newStatus) {
  const rules = {
    BF: ['DP', 'Lunas'],
    DP: ['Lunas']
  };

  return rules[oldStatus] && rules[oldStatus].includes(newStatus);
}


function getTotalPaidByKavling_(idKavling) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

  if (!sheet) return 0;

  const table = getSimpleSheetData_(sheet);

  return table.data
    .filter(row => {
      const statusTransaksi = String(row.STATUS_TRANSAKSI || '').trim();
      const validasiFinance = String(row.VALIDASI_FINANCE || 'Pending').trim();

      return String(row.ID_KAVLING || '') === String(idKavling || '') &&
        isCountedPayment_(statusTransaksi) &&
        validasiFinance === 'Approved';
    })
    .reduce((sum, row) => sum + Number(row.NOMINAL_BAYAR || 0), 0);
}

function closeOldTransaction_(sheet, headers, rowNumber) {
  const statusCol = headers.indexOf('STATUS_TRANSAKSI') + 1;

  if (statusCol <= 0) {
    throw new Error('Kolom STATUS_TRANSAKSI tidak ditemukan.');
  }

  sheet.getRange(rowNumber, statusCol).setValue('Closed - Upgrade');
}

function getSimpleSheetDataWithRowNumbers_(sheet) {
  const values = sheet.getDataRange().getValues();

  if (values.length < 2) {
    return {
      headers: [],
      data: []
    };
  }

  const headers = values[0].map(header => normalizeHeader_(header));
  const rows = values.slice(1);

  const data = rows
    .map((row, index) => {
      const obj = {
        _rowNumber: index + 2
      };

      headers.forEach((header, colIndex) => {
        if (header) {
          obj[header] = row[colIndex];
        }
      });

      return obj;
    })
    .filter(row => {
      return Object.keys(row).some(key => {
        return key !== '_rowNumber' && String(row[key]).trim() !== '';
      });
    });

  return {
    headers,
    data
  };
}

function formatRupiahText_(value) {
  return Number(value || 0).toLocaleString('id-ID');
}

// =========================================================
// STAGE 2F.3D.2 — REPLACE ONLY getKavlingDetailOptions()
// Detail Kavling Consumer Payload Augmentation
// READ-ONLY payload change; no DB write.
// =========================================================

function getKavlingDetailOptions() {
  const kavling = getMasterKavling();
  const transactions = getAllTransactions();

  return kavling.map(kav => {
    const trxForKavling = transactions.filter(
      trx => trx.idKavling === kav.idKavling
    );

    const approvedCountedTransactions = trxForKavling.filter(trx => {
      return isCountedPayment_(trx.statusTransaksi) &&
        String(trx.validasiFinance || 'Pending') === 'Approved';
    });

    const activeTrx = approvedCountedTransactions
      .slice()
      .sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      )[0] || null;

    const totalBayar = approvedCountedTransactions.reduce(
      (sum, trx) => sum + Number(trx.nominalBayar || 0),
      0
    );

    const buyerNames = trxForKavling
      .map(trx => trx.namaBuyer)
      .filter(Boolean)
      .join(' ');

    const phoneNumbers = trxForKavling
      .map(trx => trx.noHpBuyer)
      .filter(Boolean)
      .join(' ');

    const runtimeContext =
      kav && kav.stage2fRuntimeContext
        ? kav.stage2fRuntimeContext
        : null;

    const unitKind = String(kav.unitKind || '').trim().toUpperCase();
    const domain =
      runtimeContext && runtimeContext.domain
        ? String(runtimeContext.domain)
        : (
            unitKind === 'NUP'
              ? 'NUP_PRESALES'
              : (
                  unitKind === 'KAVLING'
                    ? 'PHYSICAL_KAVLING'
                    : 'LEGACY'
                )
          );

    const canonicalPriceM2 =
      runtimeContext &&
      runtimeContext.priceScheme &&
      runtimeContext.priceScheme.hargaM2Cash !== null &&
      runtimeContext.priceScheme.hargaM2Cash !== undefined
        ? Number(runtimeContext.priceScheme.hargaM2Cash)
        : null;

    const productDisplayName =
      runtimeContext &&
      runtimeContext.product
        ? (
            runtimeContext.product.displayName ||
            runtimeContext.product.typeName ||
            ''
          )
        : '';

    const priceSchemeDisplayName =
      runtimeContext &&
      runtimeContext.priceScheme
        ? (
            runtimeContext.priceScheme.displayName ||
            runtimeContext.priceScheme.priceSchemeId ||
            ''
          )
        : '';

    return {
      // Existing legacy option fields — preserved.
      idKavling: kav.idKavling,
      blokNoKavling:
        kav.blokNoKavling ||
        buildBlokNoKavling_(kav.blok, kav.noKavling),
      blok: kav.blok,
      noKavling: kav.noKavling,
      type: kav.type,
      luas: kav.luas,
      statusKavling: kav.statusKavling,
      buyerAktif: activeTrx ? activeTrx.namaBuyer : '',
      noHpBuyer: activeTrx ? activeTrx.noHpBuyer : '',
      totalBayar: totalBayar,

      // Stage 2F.3D.2 consumer fields — additive only.
      unitKind: kav.unitKind || '',
      runtimeDomain: domain,

      typeCode: kav.typeCode || '',
      typeName: kav.typeName || '',
      productDisplayName: productDisplayName,

      legalStatusCode: kav.legalStatusCode || '',
      legalStatusName: kav.legalStatusName || '',
      legalStatusDisplayName: kav.legalStatusDisplayName || '',

      priceSchemeId: kav.priceSchemeId || '',
      priceSchemeDisplayName: priceSchemeDisplayName,
      canonicalHargaM2Cash: canonicalPriceM2,

      stage2fMigrationStatus:
        kav.stage2fMigrationStatus || '',
      stage2fMigratedAt:
        kav.stage2fMigratedAt || '',
      stage2fResolutionSource:
        kav.stage2fResolutionSource || '',
      stage2fContractValid:
        kav.stage2fContractValid === true,
      stage2fContractErrors:
        kav.stage2fContractErrors || [],

      rawSearchText: [
        kav.idKavling,
        kav.blokNoKavling,
        kav.blok,
        kav.noKavling,

        // Legacy search compatibility.
        kav.type,
        kav.statusKavling,

        // Stage 2F search context.
        kav.unitKind,
        domain,
        kav.typeCode,
        kav.typeName,
        productDisplayName,
        kav.legalStatusCode,
        kav.legalStatusName,
        kav.legalStatusDisplayName,
        kav.priceSchemeId,
        priceSchemeDisplayName,
        kav.stage2fMigrationStatus,
        kav.stage2fResolutionSource,

        buyerNames,
        phoneNumbers,
        buildBlokNoSearch_(kav.blok, kav.noKavling)
      ].join(' ').toLowerCase()
    };
  });
}


// DETAIL KAVLING - FUNCTION
function getKavlingDetail(idKavling) {
  if (!idKavling) {
    throw new Error('ID kavling kosong.');
  }

  const kavlingList = getMasterKavling();
  const kavling = kavlingList.find(row => row.idKavling === idKavling);

  if (!kavling) {
    throw new Error('Kavling tidak ditemukan: ' + idKavling);
  }

  const allTransactions = getAllTransactions();

  const transactionsRaw = allTransactions
    .filter(row => row.idKavling === idKavling)
    .sort((a, b) => {
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });


  const allKavlingTransactions = dedupeTransactionsById_(transactionsRaw);

  const validTransactions = allKavlingTransactions.filter(row => {
    const validasi = String(row.validasiFinance || 'Pending').trim();

    return isCountedPayment_(row.statusTransaksi) &&
      validasi === 'Approved';
  });

  const activeTransaction = validTransactions.find(row => {
    return String(row.statusTransaksi || '') === 'Aktif';
  }) || null;

  const hargaKesepakatan = validTransactions.length > 0
    ? getLastHargaKesepakatan_(validTransactions)
    : 0;

  const totalBayar = validTransactions.reduce((sum, row) => {
    return sum + Number(row.nominalBayar || 0);
  }, 0);

  const sisaBayar = validTransactions.length > 0
    ? Math.max(Number(hargaKesepakatan || 0) - totalBayar, 0)
    : 0;

  const progressPersen = hargaKesepakatan > 0
    ? totalBayar / hargaKesepakatan
    : 0;

  let statusOtomatis = kavling.statusKavling;

  if (validTransactions.length > 0 && hargaKesepakatan > 0 && totalBayar > 0) {
    statusOtomatis = calculatePaymentStatusByProgress_(totalBayar, hargaKesepakatan);
  }

  const logs = getKavlingLogs_(idKavling);

  return {
    kavling: kavling,
    buyerAktif: activeTransaction ? {
      namaBuyer: activeTransaction.namaBuyer,
      noHpBuyer: activeTransaction.noHpBuyer,
      alamatBuyer: activeTransaction.alamatBuyer,
      sumberBuyer: activeTransaction.sumberBuyer,
      namaAgency: activeTransaction.namaAgency,
      namaMarketing: activeTransaction.namaMarketing
    } : null,
    summary: {
      hargaKesepakatan: hargaKesepakatan,
      totalBayar: totalBayar,
      sisaBayar: sisaBayar,
      progressPersen: progressPersen,
      statusOtomatis: statusOtomatis,
      jumlahTransaksi: validTransactions.length
    },

    // Penting: timeline hanya transaksi valid, bukan void/refund/test
    transactions: validTransactions,

    // Log tetap semua, supaya history void tetap terlihat
    logs: logs
  };
}

function getLastHargaKesepakatan_(transactions) {
  if (!transactions || !transactions.length) return 0;

  for (let i = transactions.length - 1; i >= 0; i--) {
    const harga = Number(transactions[i].hargaKesepakatan || 0);
    if (harga > 0) return harga;
  }

  return 0;
}

// MASTER REKENING PT NUANSA
const REKENING_CONFIG = {
  SHEET_REKENING: 'MASTER_REKENING_DEV_THS'
};

function ensureRekeningSheet_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(REKENING_CONFIG.SHEET_REKENING);

  if (!sheet) {
    sheet = ss.insertSheet(REKENING_CONFIG.SHEET_REKENING);
    sheet.appendRow([
      'ID_REKENING',
      'NAMA_REKENING',
      'NAMA_BANK',
      'NO_REKENING',
      'ATAS_NAMA',
      'NAMA_PT',
      'JENIS_REKENING',
      'STATUS_REKENING',
      'CATATAN',
      'IS_ACTIVE'
    ]);

    sheet.appendRow([
      'REK-001',
      'Rekening Utama Developer',
      'BCA',
      '',
      'PT Nuansa Alam',
      'PT Nuansa Alam',
      'Transfer',
      'Aktif',
      'Silakan lengkapi nomor rekening',
      true
    ]);

    sheet.appendRow([
      'REK-002',
      'Rekening QRIS Developer',
      'QRIS',
      '',
      'PT Nuansa Alam',
      'PT Nuansa Alam',
      'QRIS',
      'Aktif',
      'Silakan lengkapi kode QRIS',
      true
    ]);
  }

  return sheet;
}

function getMasterRekeningDeveloper() {
  const sheet = ensureRekeningSheet_();
  const table = getSimpleSheetData_(sheet);

  return table.data
    .filter(row => {
      const isActive = String(row.IS_ACTIVE || '').toLowerCase();
      const status = String(row.STATUS_REKENING || '').toLowerCase();

      return (isActive === 'true' || isActive === 'ya' || isActive === '1') &&
        status === 'aktif';
    })
    .map(row => ({
      idRekening: row.ID_REKENING || '',
      namaRekening: row.NAMA_REKENING || '',
      namaBank: row.NAMA_BANK || '',
      noRekening: row.NO_REKENING || '',
      atasNama: row.ATAS_NAMA || '',
      namaPt: row.NAMA_PT || '',
      jenisRekening: row.JENIS_REKENING || '',
      catatan: row.CATATAN || ''
    }));
}

function setupRekeningAndTransactionColumns() {
  ensureRekeningSheet_();
  ensureTransactionColumns_();
}

// APPEND OBJECT ROW BY HEADER
function appendObjectRowByHeader_(sheet, rowObject) {
  const lastCol = sheet.getLastColumn();

  const headers = sheet
    .getRange(1, 1, 1, lastCol)
    .getValues()[0]
    .map(header => normalizeHeader_(header));

  const rowValues = headers.map(header => {
    return Object.prototype.hasOwnProperty.call(rowObject, header)
      ? rowObject[header]
      : '';
  });

  sheet.appendRow(rowValues);
}

// MASTER BUYER THS
const BUYER_CONFIG = {
  SHEET_BUYER: 'MASTER_BUYER_THS'
};

function ensureBuyerSheet_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(BUYER_CONFIG.SHEET_BUYER);

  if (!sheet) {
    sheet = ss.insertSheet(BUYER_CONFIG.SHEET_BUYER);
    sheet.appendRow([
      'ID_BUYER',
      'NIK_BUYER',
      'NAMA_BUYER',
      'NO_HP_BUYER',
      'ALAMAT_BUYER',
      'SUMBER_BUYER',
      'NAMA_AGENCY',
      'NAMA_MARKETING',
      'CATATAN_BUYER',
      'CREATED_AT',
      'UPDATED_AT',
      'IS_ACTIVE'
    ]);
  }

  return sheet;
}

function ensureBuyerColumns_() {
  const sheet = ensureBuyerSheet_();

  const requiredHeaders = [
    'ID_BUYER',
    'NIK_BUYER',
    'NAMA_BUYER',
    'NO_HP_BUYER',
    'ALAMAT_BUYER',
    'SUMBER_BUYER',
    'NAMA_AGENCY',
    'NAMA_MARKETING',
    'CATATAN_BUYER',
    'CREATED_AT',
    'UPDATED_AT',
    'IS_ACTIVE'
  ];

  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    .map(header => normalizeHeader_(header));

  requiredHeaders.forEach(header => {
    if (!headers.includes(header)) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
    }
  });

  return sheet;
}

// ENSURE BUYER COLUMN IN TRANSACTION THS
function ensureBuyerColumnInTransaction_() {
  const ss = getSpreadsheet_();
  const sheet = ensureTransaksiSheet_(ss);

  const requiredHeaders = [
    'ID_BUYER',
    'NIK_BUYER',
  ];

  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    .map(header => normalizeHeader_(header));

  requiredHeaders.forEach(header => {
    if (!headers.includes(header)) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
    }
  });

  return sheet;
}

// NORMALIZE PHONE
function normalizePhone_(phone) {
  let value = String(phone || '').replace(/\D/g, '');

  if (value.startsWith('62')) {
    value = '0' + value.slice(2);
  }

  return value;
}

function setupBuyerSystem() {
  ensureBuyerColumns_();
  ensureBuyerColumnInTransaction_();
}

// GET OR CREATE BUYER
function getOrCreateBuyer_(payload) {
  const sheet = ensureBuyerColumns_();
  const table = getSimpleSheetDataWithRowNumbers_(sheet);

  const normalizedNik = validateNik_(payload.nikBuyer);
  const normalizedPhone = normalizePhone_(payload.noHpBuyer);

  const existingBuyer = table.data.find(row => {
    return normalizeNik_(row.NIK_BUYER) === normalizedNik;
  });

  const now = new Date();

  if (existingBuyer) {
    updateBuyerIfNeeded_(sheet, table.headers, existingBuyer._rowNumber, payload, now);

    return {
      idBuyer: existingBuyer.ID_BUYER || generateBuyerIdFromNik_(normalizedNik),
      nikBuyer: normalizedNik,
      isNew: false
    };

  }

  const newIdBuyer = generateBuyerIdFromNik_(normalizedNik);

  const buyerRow = {
    ID_BUYER: newIdBuyer,
    NIK_BUYER: normalizedNik,
    NAMA_BUYER: payload.namaBuyer || '',
    NO_HP_BUYER: normalizedPhone,
    ALAMAT_BUYER: payload.alamatBuyer || '',
    SUMBER_BUYER: payload.sumberBuyer || '',
    NAMA_AGENCY: payload.namaAgency || '',
    NAMA_MARKETING: payload.namaMarketing || '',
    CATATAN_BUYER: payload.catatanBuyer || '',
    CREATED_AT: now,
    UPDATED_AT: now,
    IS_ACTIVE: true
  };

  appendObjectRowByHeader_(sheet, buyerRow);

  return {
    idBuyer: newIdBuyer,
    nikBuyer: normalizedNik,
    isNew: true
  };
}

// UPDATE BUYER
// function updateBuyerIfNeeded_(sheet, headers, rowNumber, payload, now) {
//   const updates = {
//     NAMA_BUYER: payload.namaBuyer || '',
//     NO_HP_BUYER: normalizePhone_(payload.noHpBuyer),
//     ALAMAT_BUYER: payload.alamatBuyer || '',
//     SUMBER_BUYER: payload.sumberBuyer || '',
//     NAMA_AGENCY: payload.namaAgency || '',
//     NAMA_MARKETING: payload.namaMarketing || '',
//     UPDATED_AT: now,
//     IS_ACTIVE: true
//   };

//   Object.keys(updates).forEach(key => {
//     const colIndex = headers.indexOf(key) + 1;

//     if (colIndex > 0 && updates[key] !== '') {
//       sheet.getRange(rowNumber, colIndex).setValue(updates[key]);
//     }
//   });
// }

function updateBuyerIfNeeded_(sheet, headers, rowNumber, payload, now) {
  const updates = {
    NAMA_BUYER: payload.namaBuyer || '',
    NO_HP_BUYER: normalizePhone_(payload.noHpBuyer),
    ALAMAT_BUYER: payload.alamatBuyer || '',
    UPDATED_AT: now,
    IS_ACTIVE: true
  };

  Object.keys(updates).forEach(key => {
    const colIndex = headers.indexOf(key) + 1;

    if (colIndex > 0 && updates[key] !== '') {
      sheet.getRange(rowNumber, colIndex).setValue(updates[key]);
    }
  });
}

function generateBuyerId_() {
  const sheet = ensureBuyerSheet_();
  const lastRow = sheet.getLastRow();

  const nextNumber = Math.max(lastRow, 1);

  return 'BYR-THS-' + String(nextNumber).padStart(5, '0');
}


// NORMALIZE NIK
function normalizeNik_(nik) {
  return String(nik || '').replace(/\D/g, '');
}

function validateNik_(nik) {
  const normalizedNik = normalizeNik_(nik);

  if (!normalizedNik) {
    throw new Error('NIK buyer wajib diisi.');
  }

  if (normalizedNik.length !== 16) {
    throw new Error('NIK buyer harus 16 digit.');
  }

  return normalizedNik;
}

function generateBuyerIdFromNik_(nik) {
  const normalizedNik = validateNik_(nik);
  return 'BYR-THS-' + normalizedNik;
}

// DETAIL BUYER
function getBuyerDetailOptions() {
  const sheet = ensureBuyerColumns_();
  const table = getSimpleSheetData_(sheet);

  return table.data
    .filter(row => {
      const isActive = String(row.IS_ACTIVE || '').toLowerCase();
      return isActive === 'true' || isActive === 'ya' || isActive === '1' || isActive === '';
    })
    .map(row => ({
      idBuyer: row.ID_BUYER || '',
      nikBuyer: row.NIK_BUYER || '',
      namaBuyer: row.NAMA_BUYER || '',
      noHpBuyer: row.NO_HP_BUYER || '',
      alamatBuyer: row.ALAMAT_BUYER || '',
      sumberBuyer: row.SUMBER_BUYER || '',
      namaAgency: row.NAMA_AGENCY || '',
      namaMarketing: row.NAMA_MARKETING || '',
      catatanBuyer: row.CATATAN_BUYER || '',
      rawSearchText: [
        row.ID_BUYER,
        row.NIK_BUYER,
        row.NAMA_BUYER,
        row.NO_HP_BUYER,
        row.ALAMAT_BUYER,
        row.SUMBER_BUYER,
        row.NAMA_AGENCY,
        row.NAMA_MARKETING,
        row.CATATAN_BUYER
      ].join(' ').toLowerCase()
      
    }));
}

// DETAIL BUYER - OPTIONS AKTIF
// FIX: totalKavling dihitung berdasarkan UNIQUE ID_KAVLING,
// bukan jumlah baris transaksi / pembayaran.
// =========================================================
// STAGE 2F.3D.3 — DETAIL BUYER / TRANSACTION CONSUMER
// REPLACE ONLY:
//   1) getBuyerDetailOptions()
//   2) getBuyerDetail(idBuyer)
//
// ADD helper functions below them.
//
// NOTE:
// - getTransactionDetail() DOES NOT NEED PATCH.
//   It already reads getAllTransactions(), which is Stage2F-augmented.
// - READ consumer payload change only.
// - No database write.
// =========================================================

function getStage2FTransactionUnitKindForConsumerTHR_(trx) {
  const snapshotKind = String(
    trx && trx.unitKindSnapshot || ''
  ).trim().toUpperCase();

  if (snapshotKind === 'NUP' || snapshotKind === 'KAVLING') {
    return snapshotKind;
  }

  // Compatibility fallback only for read semantics.
  const legacyType = String(trx && trx.type || '').trim().toUpperCase();
  const blok = String(trx && trx.blok || '').trim().toUpperCase();
  const idKavling = String(trx && trx.idKavling || '').trim().toUpperCase();

  if (
    legacyType === 'NUP' ||
    blok === 'NUP' ||
    /^THR-NUP-\d+$/i.test(idKavling)
  ) {
    return 'NUP';
  }

  return 'KAVLING';
}

function getStage2FTransactionDomainForConsumerTHR_(trx) {
  const explicitDomain = String(
    trx && trx.transactionDomain || ''
  ).trim();

  if (explicitDomain) {
    return explicitDomain;
  }

  const kind = getStage2FTransactionUnitKindForConsumerTHR_(trx);

  if (kind === 'NUP') return 'NUP_PRESALES';
  if (kind === 'KAVLING') return 'PHYSICAL_KAVLING';

  return 'LEGACY';
}

function getBuyerDetailOptions() {
  const transactions = getAllTransactions();

  const activeTransactions = transactions.filter(trx => {
    const validasiFinance = String(
      trx.validasiFinance || 'Pending'
    ).trim();

    if (!isCountedPayment_(trx.statusTransaksi)) return false;
    if (validasiFinance !== 'Approved') return false;

    const idKavling = String(trx.idKavling || '').trim();
    const nikBuyer = String(trx.nikBuyer || '').trim();
    const namaBuyer = String(trx.namaBuyer || '').trim();

    if (!idKavling) return false;
    if (!nikBuyer && !namaBuyer) return false;

    return true;
  });

  const buyerMap = {};

  activeTransactions.forEach(trx => {
    const nik = String(trx.nikBuyer || '').trim();
    const nama = String(trx.namaBuyer || '').trim();
    const hp = String(trx.noHpBuyer || '').trim();

    const key = nik || hp || nama;
    if (!key) return;

    if (!buyerMap[key]) {
      buyerMap[key] = {
        idBuyer: trx.idBuyer || '',
        namaBuyer: nama,
        nikBuyer: nik,
        noHpBuyer: hp,

        // Legacy compatibility:
        totalKavling: 0,

        // Stage 2F semantic counts:
        totalAssetReferences: 0,
        totalNupRights: 0,
        totalPhysicalKavling: 0,
        totalUnknownReferences: 0,

        assetRefSet: {},
        nupRefSet: {},
        physicalRefSet: {},
        unknownRefSet: {},

        agencySet: {},
        marketingSet: {},

        namaAgency: '',
        namaMarketing: '',
        rawSearchText: ''
      };
    }

    const buyer = buyerMap[key];

    if (!buyer.idBuyer && trx.idBuyer) buyer.idBuyer = trx.idBuyer;
    if (!buyer.namaBuyer && nama) buyer.namaBuyer = nama;
    if (!buyer.nikBuyer && nik) buyer.nikBuyer = nik;
    if (!buyer.noHpBuyer && hp) buyer.noHpBuyer = hp;

    const idKavling = String(trx.idKavling || '').trim();

    if (idKavling) {
      buyer.assetRefSet[idKavling] = true;

      const kind = getStage2FTransactionUnitKindForConsumerTHR_(trx);

      if (kind === 'NUP') {
        buyer.nupRefSet[idKavling] = true;
      } else if (kind === 'KAVLING') {
        buyer.physicalRefSet[idKavling] = true;
      } else {
        buyer.unknownRefSet[idKavling] = true;
      }
    }

    const agency = String(trx.namaAgency || '').trim();
    if (agency) {
      buyer.agencySet[agency] = true;
    }

    const marketing = String(trx.namaMarketing || '').trim();
    if (marketing) {
      buyer.marketingSet[marketing] = true;
    }
  });

  return Object.values(buyerMap)
    .map(buyer => {
      const agencies = Object.keys(buyer.agencySet || {});
      const marketings = Object.keys(buyer.marketingSet || {});

      buyer.totalAssetReferences =
        Object.keys(buyer.assetRefSet || {}).length;

      buyer.totalNupRights =
        Object.keys(buyer.nupRefSet || {}).length;

      buyer.totalPhysicalKavling =
        Object.keys(buyer.physicalRefSet || {}).length;

      buyer.totalUnknownReferences =
        Object.keys(buyer.unknownRefSet || {}).length;

      // Legacy key preserved intentionally.
      // IMPORTANT: consumer baru tidak boleh memberi label ini "Kavling".
      buyer.totalKavling = buyer.totalAssetReferences;

      buyer.namaAgency = agencies.join(', ');
      buyer.namaMarketing = marketings.join(', ');

      buyer.rawSearchText = [
        buyer.namaBuyer,
        buyer.nikBuyer,
        buyer.noHpBuyer,
        buyer.idBuyer,
        buyer.namaAgency,
        buyer.namaMarketing,

        buyer.totalAssetReferences,
        buyer.totalNupRights,
        buyer.totalPhysicalKavling,

        'hak pilih nup',
        'nup presales',
        'kavling fisik'
      ].join(' ').toLowerCase();

      delete buyer.assetRefSet;
      delete buyer.nupRefSet;
      delete buyer.physicalRefSet;
      delete buyer.unknownRefSet;
      delete buyer.agencySet;
      delete buyer.marketingSet;

      return buyer;
    })
    .sort((a, b) =>
      String(a.namaBuyer || '').localeCompare(
        String(b.namaBuyer || '')
      )
    );
}

function getBuyerDetail(idBuyer) {
  if (!idBuyer) {
    throw new Error('ID Buyer kosong.');
  }

  const buyerSheet = ensureBuyerColumns_();
  const buyerTable = getSimpleSheetData_(buyerSheet);

  const buyer = buyerTable.data.find(row => {
    return String(row.ID_BUYER || '') === String(idBuyer || '');
  });

  if (!buyer) {
    throw new Error('Buyer tidak ditemukan: ' + idBuyer);
  }

  const transactionsRaw = getAllTransactions()
    .filter(trx =>
      String(trx.idBuyer || '') === String(idBuyer || '')
    )
    .filter(trx => {
      const validasi = String(
        trx.validasiFinance || 'Pending'
      ).trim();

      return isCountedPayment_(trx.statusTransaksi) &&
        validasi === 'Approved';
    });

  const transactions = dedupeTransactionsById_(transactionsRaw);

  const assetMap = {};

  transactions.forEach(trx => {
    const idKavling = String(trx.idKavling || '').trim();
    if (!idKavling) return;

    const unitKind =
      getStage2FTransactionUnitKindForConsumerTHR_(trx);

    const runtimeDomain =
      getStage2FTransactionDomainForConsumerTHR_(trx);

    if (!assetMap[idKavling]) {
      assetMap[idKavling] = {
        idBuyer: trx.idBuyer,
        nikBuyer: trx.nikBuyer,

        idKavling: trx.idKavling,
        blokNoKavling: trx.blokNoKavling,
        blok: trx.blok,
        noKavling: trx.noKavling,

        // Legacy compatibility fields preserved.
        type: trx.type,
        luas: Number(trx.luas || 0),
        hargaKesepakatan: Number(
          trx.hargaKesepakatan || 0
        ),

        sumberBuyer: trx.sumberBuyer || '',
        namaAgency: trx.namaAgency || '',
        namaMarketing: trx.namaMarketing || '',

        // ===============================
        // STAGE 2F HISTORICAL CONTEXT
        // ===============================
        unitKind: unitKind,
        unitKindSnapshot:
          trx.unitKindSnapshot || '',
        runtimeDomain: runtimeDomain,
        transactionDomain:
          trx.transactionDomain || runtimeDomain,

        typeCodeSnapshot:
          trx.typeCodeSnapshot || '',
        typeNameSnapshot:
          trx.typeNameSnapshot || '',

        legalStatusCodeSnapshot:
          trx.legalStatusCodeSnapshot || '',
        legalStatusNameSnapshot:
          trx.legalStatusNameSnapshot || '',

        priceSchemeIdSnapshot:
          trx.priceSchemeIdSnapshot || '',

        hargaM2MasterSnapshot:
          trx.hargaM2MasterSnapshot == null
            ? null
            : Number(trx.hargaM2MasterSnapshot),

        hargaCashDasarSnapshot:
          trx.hargaCashDasarSnapshot == null
            ? null
            : Number(trx.hargaCashDasarSnapshot),

        stage2fSnapshotStatus:
          trx.stage2fSnapshotStatus || '',

        stage2fSnapshotAt:
          trx.stage2fSnapshotAt || '',

        stage2fResolutionSource:
          trx.stage2fResolutionSource || '',

        stage2fContractValid:
          trx.stage2fContractValid === true,

        stage2fContractErrors:
          trx.stage2fContractErrors || [],

        totalBayar: 0,
        sisaBayar: 0,
        progressPersen: 0,
        statusOtomatis: '',
        transaksi: []
      };
    }

    const asset = assetMap[idKavling];

    // Guard context consistency inside one grouped reference.
    const currentKind =
      getStage2FTransactionUnitKindForConsumerTHR_(trx);

    if (
      asset.unitKind &&
      currentKind &&
      asset.unitKind !== currentKind
    ) {
      asset.stage2fContractValid = false;

      asset.stage2fContractErrors =
        (asset.stage2fContractErrors || []).concat([{
          code:
            'BUYER_ASSET_SNAPSHOT_UNIT_KIND_MISMATCH',
          idKavling: idKavling,
          expected: asset.unitKind,
          actual: currentKind
        }]);
    }

    asset.transaksi.push(trx);
    asset.totalBayar += Number(trx.nominalBayar || 0);

    if (String(trx.statusTransaksi || '') === 'Aktif') {
      asset.sumberBuyer =
        trx.sumberBuyer || asset.sumberBuyer;

      asset.namaAgency =
        trx.namaAgency || asset.namaAgency;

      asset.namaMarketing =
        trx.namaMarketing || asset.namaMarketing;
    }

    if (Number(trx.hargaKesepakatan || 0) > 0) {
      asset.hargaKesepakatan =
        Number(trx.hargaKesepakatan || 0);
    }
  });

  const kavlings = Object.values(assetMap).map(asset => {
    asset.sisaBayar = Math.max(
      Number(asset.hargaKesepakatan || 0) -
      Number(asset.totalBayar || 0),
      0
    );

    asset.progressPersen =
      asset.hargaKesepakatan > 0
        ? asset.totalBayar / asset.hargaKesepakatan
        : 0;

    asset.statusOtomatis =
      calculatePaymentStatusByProgress_(
        asset.totalBayar,
        asset.hargaKesepakatan
      );

    if (!asset.transaksi) {
      asset.transaksi = [];
    }

    return asset;
  });

  const totalHargaDeal = kavlings.reduce((sum, asset) => {
    return sum + Number(asset.hargaKesepakatan || 0);
  }, 0);

  const totalBayar = kavlings.reduce((sum, asset) => {
    return sum + Number(asset.totalBayar || 0);
  }, 0);

  const totalSisa = Math.max(
    totalHargaDeal - totalBayar,
    0
  );

  const progressTotal =
    totalHargaDeal > 0
      ? totalBayar / totalHargaDeal
      : 0;

  const totalNupRights = kavlings.filter(asset => {
    return String(asset.unitKind || '').toUpperCase() === 'NUP';
  }).length;

  const totalPhysicalKavling = kavlings.filter(asset => {
    return String(asset.unitKind || '').toUpperCase() === 'KAVLING';
  }).length;

  const totalUnknownReferences =
    Math.max(
      kavlings.length -
      totalNupRights -
      totalPhysicalKavling,
      0
    );

  return {
    buyer: {
      idBuyer: buyer.ID_BUYER || '',
      nikBuyer: buyer.NIK_BUYER || '',
      namaBuyer: buyer.NAMA_BUYER || '',
      noHpBuyer: buyer.NO_HP_BUYER || '',
      alamatBuyer: buyer.ALAMAT_BUYER || '',
      sumberBuyer: buyer.SUMBER_BUYER || '',
      namaAgency: buyer.NAMA_AGENCY || '',
      namaMarketing: buyer.NAMA_MARKETING || '',
      catatanBuyer: buyer.CATATAN_BUYER || '',
      createdAt: formatDateTime_(buyer.CREATED_AT),
      updatedAt: formatDateTime_(buyer.UPDATED_AT)
    },

    summary: {
      // Legacy key preserved.
      totalKavling: kavlings.length,

      // Stage 2F semantic counters.
      totalAssetReferences: kavlings.length,
      totalNupRights: totalNupRights,
      totalPhysicalKavling: totalPhysicalKavling,
      totalUnknownReferences: totalUnknownReferences,

      totalTransaksi: transactions.length,
      totalHargaDeal: totalHargaDeal,
      totalBayar: totalBayar,
      totalSisa: totalSisa,
      progressTotal: progressTotal
    },

    // Legacy key `kavlings` preserved to avoid breaking Harga Deal card.
    // Items are now Stage2F-augmented.
    kavlings: kavlings,

    transactions: transactions
  };
}


// anti double data
function dedupeTransactionsById_(transactions) {
  const seen = {};
  const result = [];

  transactions.forEach(trx => {
    const id = String(trx.idTransaksi || trx.ID_TRANSAKSI || '').trim();

    if (!id) return;

    if (!seen[id]) {
      seen[id] = true;
      result.push(trx);
    }
  });

  return result;
}

// VOID SELECTION

function isCountedPayment_(statusTransaksi) {
  const status = String(statusTransaksi || '').toLowerCase();

  if (status.includes('refund')) return false;
  if (status.includes('void')) return false;
  if (status.includes('batal')) return false;
  if (status.includes('error')) return false;
  if (status.includes('test')) return false;
  if (status.includes('duplicate')) return false;
  if (status.includes('closed')) return false;
  if (status.includes('mutasi')) return false;

  return true;
}

function hasActiveTransactionForKavling_(idKavling) {
  const transactions = getAllTransactions();

  return transactions.some(trx => {
    return String(trx.idKavling || '') === String(idKavling || '') &&
      String(trx.statusTransaksi || '') === 'Aktif' &&
      isCountedPayment_(trx.statusTransaksi);
  });
}


// CODING DASHBOARD MANAGER
function getManagerDashboardData(filterPayload) {
  const kavling = getMasterKavling();
  const transactionsRaw = getAllTransactions();

  const range = getDashboardDateRange_(filterPayload || 'all');

  // FILTER DATA YANG DI TAMPILKAN
  // let transactions = dedupeTransactionsById_(
  //   transactionsRaw.filter(trx => isCountedPayment_(trx.statusTransaksi))
  // );

  let transactions = dedupeTransactionsById_(
    transactionsRaw.filter(trx => isApprovedPayment_(trx))
  );

  transactions = transactions.filter(trx => {
    return isTransactionInsideRange_(trx, range);
  });

  const dailyPaymentRekap = buildDailyPaymentRekap_(transactions);

  const activeTransactions = transactions.filter(trx => {
    return String(trx.statusTransaksi || '') === 'Aktif';
  });

  const kavlingSoldMap = {};
  const kavlingSummaryMap = {};

  // lanjutkan kode lama di bawah sini

  // transactions.forEach(trx => {
  //   const idKavling = String(trx.idKavling || '').trim();
  //   if (!idKavling) return;

  //   if (!kavlingSummaryMap[idKavling]) {
  //     kavlingSummaryMap[idKavling] = {
  //       idKavling: idKavling,
  //       hargaDeal: Number(trx.hargaKesepakatan || 0),
  //       totalBayar: 0,
  //       agency: trx.namaAgency || '-',
  //       marketing: trx.namaMarketing || '-',
  //       paymentStatus: trx.paymentStatus || '',
  //       statusTransaksi: trx.statusTransaksi || '',
  //       type: trx.type || '',
  //       luas: Number(trx.luas || 0)
  //     };
  //   }

  //   if (Number(trx.hargaKesepakatan || 0) > 0) {
  //     kavlingSummaryMap[idKavling].hargaDeal = Number(trx.hargaKesepakatan || 0);
  //   }

  //   if (String(trx.statusTransaksi || '') === 'Aktif') {
  //     kavlingSummaryMap[idKavling].agency = trx.namaAgency || kavlingSummaryMap[idKavling].agency || '-';
  //     kavlingSummaryMap[idKavling].marketing = trx.namaMarketing || kavlingSummaryMap[idKavling].marketing || '-';
  //     kavlingSummaryMap[idKavling].paymentStatus = trx.paymentStatus || kavlingSummaryMap[idKavling].paymentStatus;
  //     kavlingSummaryMap[idKavling].statusTransaksi = trx.statusTransaksi || kavlingSummaryMap[idKavling].statusTransaksi;
  //   }

  //   kavlingSummaryMap[idKavling].totalBayar += Number(trx.nominalBayar || 0);
  //   kavlingSoldMap[idKavling] = true;
  // });

  transactions.forEach(trx => {
    const idKavling = String(trx.idKavling || '').trim();
    if (!idKavling) return;

    const statusHargaDeal = String(trx.statusHargaDeal || '').trim();

    const isFinalResmi =
      (
        typeof isHargaDealFinalStatusTHS_ === 'function'
          ? isHargaDealFinalStatusTHS_(statusHargaDeal)
          : (/final|locked/i.test(statusHargaDeal) && !/belum/i.test(statusHargaDeal))
      );

    const hargaAdjusted = Number(
      trx.hargaPricelistAdjusted ||
      trx.hargaPricelist ||
      trx.hargaKesepakatan ||
      0
    );

    const hargaDealFinal = isFinalResmi
      ? Number(trx.hargaDealAktif || trx.hargaKesepakatan || 0)
      : 0;

    const estimasiTagihan = hargaDealFinal > 0
      ? hargaDealFinal
      : hargaAdjusted;

    if (!kavlingSummaryMap[idKavling]) {
      kavlingSummaryMap[idKavling] = {
        idKavling: idKavling,

        // Compatibility lama.
        hargaDeal: estimasiTagihan,

        // R9 - Final / Estimasi.
        hargaAdjusted: hargaAdjusted,
        estimasiTagihan: estimasiTagihan,
        tagihanFinalResmi: hargaDealFinal,
        sisaEstimasi: 0,
        sisaFinalResmi: 0,
        statusHargaDeal: statusHargaDeal || 'Belum Final',
        isHargaDealFinal: isFinalResmi,

        totalBayar: 0,
        agency: trx.namaAgency || '-',
        marketing: trx.namaMarketing || '-',
        paymentStatus: trx.paymentStatus || '',
        statusTransaksi: trx.statusTransaksi || '',
        type: trx.type || '',
        luas: Number(trx.luas || 0)
      };
    }

    const item = kavlingSummaryMap[idKavling];

    // Kalau salah satu row sudah final, kavling dianggap final resmi.
    if (isFinalResmi && hargaDealFinal > 0) {
      item.isHargaDealFinal = true;
      item.statusHargaDeal = statusHargaDeal;
      item.tagihanFinalResmi = hargaDealFinal;
      item.estimasiTagihan = hargaDealFinal;
      item.hargaDeal = hargaDealFinal;
    } else if (!item.isHargaDealFinal) {
      item.hargaAdjusted = hargaAdjusted || item.hargaAdjusted || 0;
      item.estimasiTagihan = estimasiTagihan || item.estimasiTagihan || 0;
      item.hargaDeal = item.estimasiTagihan;
      item.statusHargaDeal = statusHargaDeal || item.statusHargaDeal || 'Belum Final';
    }

    if (String(trx.statusTransaksi || '') === 'Aktif') {
      item.agency = trx.namaAgency || item.agency || '-';
      item.marketing = trx.namaMarketing || item.marketing || '-';
      item.paymentStatus = trx.paymentStatus || item.paymentStatus;
      item.statusTransaksi = trx.statusTransaksi || item.statusTransaksi;
    }

    item.totalBayar += Number(trx.nominalBayar || 0);
    kavlingSoldMap[idKavling] = true;
  });

  // const kavlingSummaries = Object.values(kavlingSummaryMap).map(item => {
  //   const sisa = Math.max(Number(item.hargaDeal || 0) - Number(item.totalBayar || 0), 0);
  //   const statusOtomatis = calculatePaymentStatusByProgress_(item.totalBayar, item.hargaDeal);

  //   return {
  //     ...item,
  //     sisaBayar: sisa,
  //     statusOtomatis: statusOtomatis
  //   };
  // });

  const kavlingSummaries = Object.values(kavlingSummaryMap).map(item => {
    const estimasiTagihan = Number(item.estimasiTagihan || item.hargaDeal || 0);
    const tagihanFinalResmi = Number(item.tagihanFinalResmi || 0);
    const totalBayar = Number(item.totalBayar || 0);

    const sisaEstimasi = Math.max(estimasiTagihan - totalBayar, 0);

    const sisaFinalResmi = item.isHargaDealFinal
      ? Math.max(tagihanFinalResmi - totalBayar, 0)
      : 0;

    const statusOtomatis = calculatePaymentStatusByProgress_(
      totalBayar,
      estimasiTagihan
    );

    return {
      ...item,

      estimasiTagihan: estimasiTagihan,
      tagihanFinalResmi: tagihanFinalResmi,
      sisaEstimasi: sisaEstimasi,
      sisaFinalResmi: sisaFinalResmi,

      // Compatibility lama.
      hargaDeal: estimasiTagihan,
      sisaBayar: sisaEstimasi,

      statusOtomatis: statusOtomatis
    };
  });

  // const totalHargaDeal = kavlingSummaries.reduce((sum, item) => {
  //   return sum + Number(item.hargaDeal || 0);
  // }, 0);

  // const totalUangMasuk = kavlingSummaries.reduce((sum, item) => {
  //   return sum + Number(item.totalBayar || 0);
  // }, 0);

  // const totalPiutang = Math.max(totalHargaDeal - totalUangMasuk, 0);

  const totalEstimasiTagihan = kavlingSummaries.reduce((sum, item) => {
    return sum + Number(item.estimasiTagihan || item.hargaDeal || 0);
  }, 0);

  const totalTagihanFinalResmi = kavlingSummaries.reduce((sum, item) => {
    return sum + Number(item.tagihanFinalResmi || 0);
  }, 0);

  const totalUangMasuk = kavlingSummaries.reduce((sum, item) => {
    return sum + Number(item.totalBayar || 0);
  }, 0);

  const totalSisaEstimasi = kavlingSummaries.reduce((sum, item) => {
    return sum + Number(item.sisaEstimasi || item.sisaBayar || 0);
  }, 0);

  const totalSisaFinalResmi = kavlingSummaries.reduce((sum, item) => {
    return sum + Number(item.sisaFinalResmi || 0);
  }, 0);

  const finalDealCount = kavlingSummaries.filter(item => item.isHargaDealFinal).length;
  const belumFinalCount = kavlingSummaries.filter(item => !item.isHargaDealFinal).length;

  // Compatibility lama.
  const totalHargaDeal = totalEstimasiTagihan;
  const totalPiutang = totalSisaEstimasi;

  const statusUnit = {
    available: kavling.filter(row => row.statusKavling === 'Available').length,
    bf: kavling.filter(row => row.statusKavling === 'BF').length,
    dp: kavling.filter(row => row.statusKavling === 'DP').length,
    lunas: kavling.filter(row => row.statusKavling === 'Lunas').length,
    hold: kavling.filter(row => row.statusKavling === 'Hold').length
  };

  const agencyMap = {};

  kavlingSummaries.forEach(item => {
    const agencyName = String(item.agency || '-').trim() || '-';

    if (!agencyMap[agencyName]) {
      // agencyMap[agencyName] = {
      //   namaAgency: agencyName,
      //   jumlahKavling: 0,
      //   totalHargaDeal: 0,
      //   totalUangMasuk: 0,
      //   totalPiutang: 0
      // };

      agencyMap[agencyName] = {
        namaAgency: agencyName,
        jumlahKavling: 0,

        // Compatibility lama.
        totalHargaDeal: 0,
        totalPiutang: 0,

        // R9 - Final / Estimasi.
        totalEstimasiTagihan: 0,
        totalTagihanFinalResmi: 0,
        totalUangMasuk: 0,
        totalSisaEstimasi: 0,
        totalSisaFinalResmi: 0,
        finalDealCount: 0,
        belumFinalCount: 0
      };
    }

    // agencyMap[agencyName].jumlahKavling += 1;
    // agencyMap[agencyName].totalHargaDeal += Number(item.hargaDeal || 0);
    // agencyMap[agencyName].totalUangMasuk += Number(item.totalBayar || 0);
    // agencyMap[agencyName].totalPiutang += Number(item.sisaBayar || 0);

    agencyMap[agencyName].jumlahKavling += 1;

    agencyMap[agencyName].totalEstimasiTagihan += Number(item.estimasiTagihan || item.hargaDeal || 0);
    agencyMap[agencyName].totalTagihanFinalResmi += Number(item.tagihanFinalResmi || 0);
    agencyMap[agencyName].totalUangMasuk += Number(item.totalBayar || 0);
    agencyMap[agencyName].totalSisaEstimasi += Number(item.sisaEstimasi || item.sisaBayar || 0);
    agencyMap[agencyName].totalSisaFinalResmi += Number(item.sisaFinalResmi || 0);

    if (item.isHargaDealFinal) {
      agencyMap[agencyName].finalDealCount += 1;
    } else {
      agencyMap[agencyName].belumFinalCount += 1;
    }

    // Compatibility lama.
    agencyMap[agencyName].totalHargaDeal = agencyMap[agencyName].totalEstimasiTagihan;
    agencyMap[agencyName].totalPiutang = agencyMap[agencyName].totalSisaEstimasi;
  });

  const agencyRekap = Object.values(agencyMap)
    .sort((a, b) => b.totalHargaDeal - a.totalHargaDeal);

  const rekeningMap = {};

  transactions.forEach(trx => {
    const metode = trx.metodeBayar || '-';
    const namaRekening = trx.namaRekening || trx.namaBank || metode || '-';
    const key = namaRekening + '|' + metode;

    if (!rekeningMap[key]) {
      rekeningMap[key] = {
        namaRekening: namaRekening,
        namaBank: trx.namaBank || '',
        metodeBayar: metode,
        jumlahTransaksi: 0,
        totalUangMasuk: 0
      };
    }

    rekeningMap[key].jumlahTransaksi += 1;
    rekeningMap[key].totalUangMasuk += Number(trx.nominalBayar || 0);
  });

  const rekeningRekap = Object.values(rekeningMap)
    .sort((a, b) => b.totalUangMasuk - a.totalUangMasuk);

  return {
    periodLabel: getDashboardPeriodLabel_(range),
    // kpi: {
    //   totalHargaDeal: totalHargaDeal,
    //   totalUangMasuk: totalUangMasuk,
    //   totalPiutang: totalPiutang,
    //   unitTerjual: Object.keys(kavlingSoldMap).length
    // },
    kpi: {
      // Compatibility lama.
      totalHargaDeal: totalHargaDeal,
      totalPiutang: totalPiutang,

      // R9 - Final / Estimasi.
      totalEstimasiTagihan: totalEstimasiTagihan,
      totalTagihanFinalResmi: totalTagihanFinalResmi,
      totalUangMasuk: totalUangMasuk,
      totalSisaEstimasi: totalSisaEstimasi,
      totalSisaFinalResmi: totalSisaFinalResmi,
      finalDealCount: finalDealCount,
      belumFinalCount: belumFinalCount,

      unitTerjual: Object.keys(kavlingSoldMap).length
    },
    statusUnit: statusUnit,
    agencyRekap: agencyRekap,
    rekeningRekap: rekeningRekap,
    dailyPaymentRekap: dailyPaymentRekap
  };
}

// FILTER DASHBOARD MANAGER
function getDashboardDateRange_(filterPayload) {
  const tz = Session.getScriptTimeZone();
  const now = new Date();

  const today = new Date(
    Utilities.formatDate(now, tz, 'yyyy-MM-dd') + 'T00:00:00'
  );

  let dateFilter = 'all';
  let customStart = '';
  let customEnd = '';

  if (typeof filterPayload === 'string') {
    dateFilter = filterPayload || 'all';
  } else if (filterPayload && typeof filterPayload === 'object') {
    dateFilter = filterPayload.filter || 'all';
    customStart = filterPayload.startDate || '';
    customEnd = filterPayload.endDate || '';
  }

  let start = null;
  let end = null;

  if (dateFilter === 'today') {
    start = new Date(today);
    end = addDays_(today, 1);
  }

  if (dateFilter === 'yesterday') {
    start = addDays_(today, -1);
    end = new Date(today);
  }

  if (dateFilter === 'last7') {
    start = addDays_(today, -6);
    end = addDays_(today, 1);
  }

  if (dateFilter === 'last30') {
    start = addDays_(today, -29);
    end = addDays_(today, 1);
  }

  if (dateFilter === 'lastMonth') {
    const year = today.getFullYear();
    const month = today.getMonth();

    start = new Date(year, month - 1, 1);
    end = new Date(year, month, 1);
  }

  if (dateFilter === 'custom') {
    if (!customStart || !customEnd) {
      throw new Error('Tanggal awal dan tanggal akhir wajib diisi untuk filter custom.');
    }

    start = new Date(customStart + 'T00:00:00');
    end = addDays_(new Date(customEnd + 'T00:00:00'), 1);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new Error('Format tanggal custom tidak valid.');
    }

    if (start >= end) {
      throw new Error('Tanggal awal tidak boleh lebih besar dari tanggal akhir.');
    }
  }

  return {
    filter: dateFilter || 'all',
    start: start,
    end: end
  };
}

function addDays_(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function isTransactionInsideRange_(trx, range) {
  if (!range || range.filter === 'all') {
    return true;
  }

  const trxDate = parseTransactionDate_(trx.tanggalBayar || trx.createdAt);

  if (!trxDate) {
    return false;
  }

  return trxDate >= range.start && trxDate < range.end;
}

function parseTransactionDate_(value) {
  if (!value) return null;

  if (Object.prototype.toString.call(value) === '[object Date]') {
    return value;
  }

  const text = String(value).trim();

  // Format umum dari input date: yyyy-MM-dd
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return new Date(text + 'T00:00:00');
  }

  // Format dari formatDateTime_: yyyy-MM-dd HH:mm:ss
  if (/^\d{4}-\d{2}-\d{2}\s/.test(text)) {
    return new Date(text.substring(0, 10) + 'T00:00:00');
  }

  const parsed = new Date(text);
  if (isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

// FILTER DASHBOARD BY PERIODE LABEL
function getDashboardPeriodLabel_(range) {
  if (!range || range.filter === 'all') {
    return 'Semua Data';
  }

  const tz = Session.getScriptTimeZone();

  const startText = Utilities.formatDate(range.start, tz, 'dd/MM/yyyy');
  const endMinusOne = addDays_(range.end, -1);
  const endText = Utilities.formatDate(endMinusOne, tz, 'dd/MM/yyyy');

  if (range.filter === 'today') return 'Hari Ini - ' + startText;
  if (range.filter === 'yesterday') return 'Kemarin - ' + startText;
  if (range.filter === 'last7') return '7 Hari Terakhir - ' + startText + ' s/d ' + endText;
  if (range.filter === 'last30') return '30 Hari Terakhir - ' + startText + ' s/d ' + endText;
  if (range.filter === 'lastMonth') return 'Bulan Lalu - ' + startText + ' s/d ' + endText;
  if (range.filter === 'custom') return 'Custom - ' + startText + ' s/d ' + endText;

  return startText + ' s/d ' + endText;
}

// Helper Daily Payment
function buildDailyPaymentRekap_(transactions) {
  const map = {};

  transactions.forEach(trx => {
    const dateKey = getTransactionDateKey_(trx);

    if (!dateKey) return;

    if (!map[dateKey]) {
      map[dateKey] = {
        tanggal: dateKey,
        totalUangMasuk: 0,
        jumlahTransaksi: 0
      };
    }

    map[dateKey].totalUangMasuk += Number(trx.nominalBayar || 0);
    map[dateKey].jumlahTransaksi += 1;
  });

  return Object.values(map).sort((a, b) => {
    return String(a.tanggal).localeCompare(String(b.tanggal));
  });
}

function getTransactionDateKey_(trx) {
  const value = trx.tanggalBayar || trx.createdAt;

  if (!value) return '';

  if (Object.prototype.toString.call(value) === '[object Date]') {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      'yyyy-MM-dd'
    );
  }

  const text = String(value).trim();

  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    return text.substring(0, 10);
  }

  const parsed = new Date(text);

  if (isNaN(parsed.getTime())) {
    return '';
  }

  return Utilities.formatDate(
    parsed,
    Session.getScriptTimeZone(),
    'yyyy-MM-dd'
  );
}

// VOID & REFUND
function getVoidableTransactions() {
  const transactions = getAllTransactions();

  return transactions
    .filter(trx => {
      const status = String(trx.statusTransaksi || '').trim();

      return isCountedPayment_(status);
    })
    .sort((a, b) => {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    })
    .map(trx => ({
      idTransaksi: trx.idTransaksi,
      idBuyer: trx.idBuyer || '',
      nikBuyer: trx.nikBuyer || '',
      idKavling: trx.idKavling,
      blokNoKavling: trx.blokNoKavling,
      namaBuyer: trx.namaBuyer,
      noHpBuyer: trx.noHpBuyer,
      paymentStatus: trx.paymentStatus,
      metodeBayar: trx.metodeBayar,
      namaRekening: trx.namaRekening || '',
      namaBank: trx.namaBank || '',
      tanggalBayar: trx.tanggalBayar,
      hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
      nominalBayar: Number(trx.nominalBayar || 0),
      sisaBayar: Number(trx.sisaBayar || 0),
      statusTransaksi: trx.statusTransaksi,
      catatan: trx.catatan || '',
      createdAt: trx.createdAt || ''
    }));
}

function submitVoidTransaksi(payload) {
  validateVoidPayload_(payload);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();
    const transaksiSheet = ensureTransaksiSheet_(ss);
    const logSheet = ensureLogSheet_(ss);
    const masterSheet = getMasterKavlingSheet_();

    const transaksiTable = getSimpleSheetDataWithRowNumbers_(transaksiSheet);

    const target = transaksiTable.data.find(row => {
      return String(row.ID_TRANSAKSI || '') === String(payload.idTransaksi || '');
    });

    if (!target) {
      throw new Error('Transaksi tidak ditemukan: ' + payload.idTransaksi);
    }

    const currentStatusTransaksi = String(target.STATUS_TRANSAKSI || '').trim();

    if (!isCountedPayment_(currentStatusTransaksi)) {
      throw new Error('Transaksi ini sudah tidak aktif/valid, tidak bisa di-void lagi.');
    }

    const idKavling = String(target.ID_KAVLING || '').trim();
    const oldPaymentStatus = String(target.PAYMENT_STATUS || '').trim();
    const voidStatus = String(payload.voidReason || '').trim();
    const now = new Date();

    updateTransactionStatusByRow_(
      transaksiSheet,
      transaksiTable.headers,
      target._rowNumber,
      voidStatus
    );

    const newKavlingStatus = recalculateAndUpdateKavlingStatus_(idKavling);

    const logRow = [
      generateLogId_(),
      now,
      idKavling,
      'VOID_TRANSAKSI',
      oldPaymentStatus,
      newKavlingStatus,
      target.ID_TRANSAKSI || '',
      target.NAMA_BUYER || '',
      oldPaymentStatus,
      Number(target.NOMINAL_BAYAR || 0) * -1,
      payload.catatan || '',
      Session.getActiveUser().getEmail() || 'operator'
    ];

    logSheet.appendRow(logRow);

    return {
      success: true,
      message: 'Transaksi berhasil di-void.',
      idTransaksi: target.ID_TRANSAKSI || '',
      idKavling: idKavling,
      voidStatus: voidStatus,
      statusKavlingBaru: newKavlingStatus
    };

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}

function validateVoidPayload_(payload) {
  if (!payload) throw new Error('Data void kosong.');
  if (!payload.idTransaksi) throw new Error('Transaksi wajib dipilih.');
  if (!payload.voidReason) throw new Error('Alasan void wajib dipilih.');
  if (!payload.catatan) throw new Error('Catatan void wajib diisi.');

  const allowedReasons = [
    'Void - Error',
    'Void - Test',
    'Void - Duplicate',
    'Void - Lainnya'
  ];

  if (!allowedReasons.includes(payload.voidReason)) {
    throw new Error('Alasan void tidak valid.');
  }
}

function updateTransactionStatusByRow_(sheet, headers, rowNumber, newStatus) {
  const statusCol = headers.indexOf('STATUS_TRANSAKSI') + 1;

  if (statusCol <= 0) {
    throw new Error('Kolom STATUS_TRANSAKSI tidak ditemukan.');
  }

  sheet.getRange(rowNumber, statusCol).setValue(newStatus);
}

function recalculateAndUpdateKavlingStatus_(idKavling) {
  const ss = getSpreadsheet_();
  const masterSheet = getMasterKavlingSheet_();
  const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');

  const masterRow = findMasterKavlingRow_(masterSheet, masterTable, idKavling);

  if (!masterRow) {
    throw new Error('Kavling tidak ditemukan di Master Kavling: ' + idKavling);
  }

  const allTransactions = getAllTransactions();

  const validTransactions = dedupeTransactionsById_(
    allTransactions.filter(trx => {
      return String(trx.idKavling || '') === String(idKavling || '') &&
        isCountedPayment_(trx.statusTransaksi);
    })
  );

  let newStatus = 'Available';

  if (validTransactions.length > 0) {
    const hargaKesepakatan = getLastHargaKesepakatanFromTransactionList_(validTransactions);

    const totalBayar = validTransactions.reduce((sum, trx) => {
      return sum + Number(trx.nominalBayar || 0);
    }, 0);

    if (hargaKesepakatan > 0 && totalBayar > 0) {
      newStatus = calculatePaymentStatusByProgress_(totalBayar, hargaKesepakatan);
    } else {
      newStatus = 'BF';
    }
  }

  updateMasterKavlingStatus_(
    masterSheet,
    masterTable.headers,
    masterRow.rowNumber,
    newStatus,
    new Date()
  );

  return newStatus;
}

function getLastHargaKesepakatanFromTransactionList_(transactions) {
  if (!transactions || !transactions.length) return 0;

  for (let i = transactions.length - 1; i >= 0; i--) {
    const harga = Number(transactions[i].hargaKesepakatan || 0);
    if (harga > 0) return harga;
  }

  return 0;
}

// SETUP FINANCE MVP
function ensureFinanceValidationColumns_() {
  const ss = getSpreadsheet_();
  const sheet = ensureTransaksiSheet_(ss);

  const requiredHeaders = [
    'VALIDASI_FINANCE',
    'VALIDASI_BY',
    'VALIDASI_AT',
    'CATATAN_VALIDASI'
  ];

  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    .map(header => normalizeHeader_(header));

  requiredHeaders.forEach(header => {
    if (!headers.includes(header)) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
    }
  });

  return sheet;
}

function setupFinanceValidationSystem() {
  ensureFinanceValidationColumns_();
}

// HELPER FILTER DASHBOARD MANAGER BARU = LAPORAN TRANSAKSI UANG MASUK
function isApprovedPayment_(trx) {
  const status = String(trx.statusTransaksi || trx.STATUS_TRANSAKSI || '').toLowerCase().trim();
  const validasi = String(trx.validasiFinance || trx.VALIDASI_FINANCE || '').trim();
  const nominal = Number(trx.nominalBayar || trx.NOMINAL_BAYAR || 0);

  if (validasi !== 'Approved') return false;

  if (status.includes('void')) return false;
  if (status.includes('batal')) return false;
  if (status.includes('error')) return false;
  if (status.includes('test')) return false;
  if (status.includes('duplicate')) return false;
  if (status.includes('closed')) return false;

  // Mutasi keluar / transaksi lama jangan dihitung.
  // Mutasi masuk boleh dihitung kalau memang statusnya Aktif.
  if (status.includes('mutasi')) return false;

  // Refund sebagian nominal negatif tetap boleh dihitung sebagai pengurang,
  // selama status transaksi masih Aktif + Approved.
  if (status !== 'aktif') return false;

  return true;
}

// HELPER FILTER DAHSBOARD MANAGER LAMA
// function isApprovedPayment_(trx) {
//   const validasi = String(trx.validasiFinance || trx.VALIDASI_FINANCE || '').trim();

//   return isCountedPayment_(trx.statusTransaksi || trx.STATUS_TRANSAKSI) &&
//     validasi === 'Approved';
// }
// END HELPER FILTER

// GET VALIDASI FINANCE
function getFinanceValidationTransactions() {
  ensureFinanceValidationColumns_();

  const transactions = getAllTransactions();

  return transactions
    .filter(trx => {
      return isCountedPayment_(trx.statusTransaksi);
    })
    .sort((a, b) => {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    })
    .map(trx => ({
      idTransaksi: trx.idTransaksi,
      idBuyer: trx.idBuyer || '',
      nikBuyer: trx.nikBuyer || '',
      idKavling: trx.idKavling,
      blokNoKavling: trx.blokNoKavling,
      namaBuyer: trx.namaBuyer,
      noHpBuyer: trx.noHpBuyer,
      namaAgency: trx.namaAgency || '',
      namaMarketing: trx.namaMarketing || '',
      paymentStatus: trx.paymentStatus,
      metodeBayar: trx.metodeBayar,
      namaRekening: trx.namaRekening || '',
      namaBank: trx.namaBank || '',
      noRekening: trx.noRekening || '',
      atasNama: trx.atasNama || '',
      tanggalBayar: trx.tanggalBayar,
      hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
      nominalBayar: Number(trx.nominalBayar || 0),
      sisaBayar: Number(trx.sisaBayar || 0),
      statusTransaksi: trx.statusTransaksi,
      validasiFinance: trx.validasiFinance || 'Pending',
      validasiBy: trx.validasiBy || '',
      validasiAt: trx.validasiAt || '',
      catatanValidasi: trx.catatanValidasi || '',
      catatan: trx.catatan || '',
      createdAt: trx.createdAt || '',
      rawSearchText: [
        trx.idTransaksi,
        trx.idKavling,
        trx.blokNoKavling,
        trx.namaBuyer,
        trx.noHpBuyer,
        trx.namaAgency,
        trx.namaMarketing,
        trx.metodeBayar,
        trx.namaRekening,
        trx.namaBank,
        trx.noRekening,
        trx.paymentStatus,
        trx.validasiFinance
      ].join(' ').toLowerCase()
    }));
}

function submitFinanceValidation(payload) {
  validateFinanceValidationPayload_(payload);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();
    const transaksiSheet = ensureTransaksiSheet_(ss);
    ensureFinanceValidationColumns_();

    const transaksiTable = getSimpleSheetDataWithRowNumbers_(transaksiSheet);

    const target = transaksiTable.data.find(row => {
      return String(row.ID_TRANSAKSI || '') === String(payload.idTransaksi || '');
    });

    if (!target) {
      throw new Error('Transaksi tidak ditemukan: ' + payload.idTransaksi);
    }

    const statusTransaksi = String(target.STATUS_TRANSAKSI || '').trim();

    if (!isCountedPayment_(statusTransaksi)) {
      throw new Error('Transaksi ini sudah void/refund/batal, tidak bisa divalidasi.');
    }

    const currentValidasiFinance = String(target.VALIDASI_FINANCE || 'Pending').trim();

    if (currentValidasiFinance === 'Approved') {
      throw new Error('Transaksi ini sudah Approved. Tidak bisa di-approve ulang.');
    }

    if (currentValidasiFinance === 'Rejected') {
      throw new Error('Transaksi ini sudah Rejected. Tidak bisa divalidasi ulang.');
    }

    const validationStatus = String(payload.validationStatus || '').trim();
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'finance';

    updateFinanceValidationByRow_(
      transaksiSheet,
      transaksiTable.headers,
      target._rowNumber,
      validationStatus,
      user,
      now,
      payload.catatanValidasi || ''
    );

    // if (String(target.STATUS_TRANSAKSI || '') === 'Pending Upgrade') {
    //   approvePendingUpgrade_(transaksiSheet, transaksiTable, target, now);
    // }

    // Jika transaksi ini adalah pembayaran tambahan / pending upgrade,
    // maka setelah Finance Approved, transaksi baru menjadi Aktif
    // dan transaksi lama boleh ditutup.
    if (
      validationStatus === 'Approved' &&
      String(target.STATUS_TRANSAKSI || '') === 'Pending Upgrade'
    ) {
      approvePendingUpgrade_(transaksiSheet, transaksiTable, target, now);
    }

    const logSheet = ensureLogSheet_(ss);

    const logRow = [
      generateLogId_(),
      now,
      target.ID_KAVLING || '',
      'VALIDASI_FINANCE',
      target.VALIDASI_FINANCE || 'Pending',
      validationStatus,
      target.ID_TRANSAKSI || '',
      target.NAMA_BUYER || '',
      target.PAYMENT_STATUS || '',
      Number(target.NOMINAL_BAYAR || 0),
      payload.catatanValidasi || '',
      user
    ];

    logSheet.appendRow(logRow);

    return {
      success: true,
      message: 'Validasi finance berhasil disimpan.',
      idTransaksi: target.ID_TRANSAKSI || '',
      validationStatus: validationStatus
    };

    

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}

function validateFinanceValidationPayload_(payload) {
  if (!payload) throw new Error('Data validasi kosong.');
  if (!payload.idTransaksi) throw new Error('Transaksi wajib dipilih.');
  if (!payload.validationStatus) throw new Error('Status validasi wajib dipilih.');

  const allowed = ['Approved', 'Rejected'];

  if (!allowed.includes(payload.validationStatus)) {
    throw new Error('Status validasi tidak valid.');
  }

  if (payload.validationStatus === 'Rejected' && !payload.catatanValidasi) {
    throw new Error('Catatan wajib diisi jika transaksi Rejected.');
  }
}

function updateFinanceValidationByRow_(sheet, headers, rowNumber, validationStatus, user, now, catatan) {
  const colValidasi = headers.indexOf('VALIDASI_FINANCE') + 1;
  const colBy = headers.indexOf('VALIDASI_BY') + 1;
  const colAt = headers.indexOf('VALIDASI_AT') + 1;
  const colCatatan = headers.indexOf('CATATAN_VALIDASI') + 1;

  if (colValidasi <= 0) throw new Error('Kolom VALIDASI_FINANCE tidak ditemukan.');

  sheet.getRange(rowNumber, colValidasi).setValue(validationStatus);

  if (colBy > 0) sheet.getRange(rowNumber, colBy).setValue(user);
  if (colAt > 0) sheet.getRange(rowNumber, colAt).setValue(now);
  if (colCatatan > 0) sheet.getRange(rowNumber, colCatatan).setValue(catatan || '');
}

function approvePendingUpgrade_(sheet, table, newTransaction, now) {
  const headers = table.headers;

  const colStatus = headers.indexOf('STATUS_TRANSAKSI') + 1;
  const colUpdatedAt = headers.indexOf('UPDATED_AT') + 1;

  if (colStatus <= 0) {
    throw new Error('Kolom STATUS_TRANSAKSI tidak ditemukan.');
  }

  // V4 MVP memakai payment ledger:
  // pembayaran lama tetap Aktif, pembayaran tambahan yang sudah Approved menjadi Aktif juga.

  sheet.getRange(newTransaction._rowNumber, colStatus).setValue('Aktif');

  if (colUpdatedAt > 0) {
    sheet.getRange(newTransaction._rowNumber, colUpdatedAt).setValue(now);
  }

  const parentId = String(newTransaction.ID_TRANSAKSI_PARENT || '').trim();

  // Kalau belum ada kolom parent, jangan tutup transaksi lama dulu.
  // Tapi transaksi pembayaran baru tetap diaktifkan agar dashboard manager menghitung setelah Approved.
  if (!parentId) {
    sheet.getRange(newTransaction._rowNumber, colStatus).setValue('Aktif');

    if (colUpdatedAt > 0) {
      sheet.getRange(newTransaction._rowNumber, colUpdatedAt).setValue(now);
    }

    return;
  }

  const oldTransaction = table.data.find(row => {
    return String(row.ID_TRANSAKSI || '').trim() === parentId;
  });

  if (oldTransaction) {
    sheet.getRange(oldTransaction._rowNumber, colStatus).setValue('Closed - Upgrade');

    if (colUpdatedAt > 0) {
      sheet.getRange(oldTransaction._rowNumber, colUpdatedAt).setValue(now);
    }
  }
}

// BATCH APPROVAL
function submitBatchFinanceApproval(payload) {
  if (!payload || !payload.ids || !payload.ids.length) {
    throw new Error('Belum ada transaksi yang dipilih.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();
    const transaksiSheet = ensureTransaksiSheet_(ss);
    ensureFinanceValidationColumns_();

    const transaksiTable = getSimpleSheetDataWithRowNumbers_(transaksiSheet);
    const logSheet = ensureLogSheet_(ss);

    const ids = payload.ids.map(id => String(id || '').trim()).filter(Boolean);
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'finance';
    const catatan = payload.catatanValidasi || 'Batch approval finance';

    let successCount = 0;
    const skipped = [];

    ids.forEach(idTransaksi => {
      const target = transaksiTable.data.find(row => {
        return String(row.ID_TRANSAKSI || '') === idTransaksi;
      });

      if (!target) {
        skipped.push(idTransaksi + ' tidak ditemukan');
        return;
      }

      const statusTransaksi = String(target.STATUS_TRANSAKSI || '').trim();
      const validasiFinance = String(target.VALIDASI_FINANCE || 'Pending').trim() || 'Pending';

      if (!isCountedPayment_(statusTransaksi)) {
        skipped.push(idTransaksi + ' sudah void/refund/batal');
        return;
      }

      if (validasiFinance === 'Approved') {
        skipped.push(idTransaksi + ' sudah Approved');
        return;
      }

      if (validasiFinance === 'Rejected') {
        skipped.push(idTransaksi + ' sudah Rejected');
        return;
      }

      updateFinanceValidationByRow_(
        transaksiSheet,
        transaksiTable.headers,
        target._rowNumber,
        'Approved',
        user,
        now,
        catatan
      );

      if (String(target.STATUS_TRANSAKSI || '') === 'Pending Upgrade') {
        approvePendingUpgrade_(transaksiSheet, transaksiTable, target, now);
      }

      const logRow = [
        generateLogId_(),
        now,
        target.ID_KAVLING || '',
        'BATCH_VALIDASI_FINANCE',
        validasiFinance,
        'Approved',
        target.ID_TRANSAKSI || '',
        target.NAMA_BUYER || '',
        target.PAYMENT_STATUS || '',
        Number(target.NOMINAL_BAYAR || 0),
        catatan,
        user
      ];

      logSheet.appendRow(logRow);
      successCount += 1;
    });

    return {
      success: true,
      message: 'Batch approval selesai.',
      successCount: successCount,
      skipped: skipped
    };

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}



// REFUND TOTAL
function getRefundTotalOptions() {
  const transactionsRaw = getAllTransactions();

  const transactions = dedupeTransactionsById_(
    transactionsRaw.filter(trx => {
      return isCountedPayment_(trx.statusTransaksi) &&
        String(trx.statusTransaksi || '') === 'Aktif' &&
        String(trx.validasiFinance || '') === 'Approved';
    })
  );

  const kavlingMap = {};

  transactions.forEach(trx => {
    const idKavling = String(trx.idKavling || '').trim();
    if (!idKavling) return;

    if (!kavlingMap[idKavling]) {
      kavlingMap[idKavling] = {
        idKavling: idKavling,
        idBuyer: trx.idBuyer || '',
        nikBuyer: trx.nikBuyer || '',
        blokNoKavling: trx.blokNoKavling || '',
        namaBuyer: trx.namaBuyer || '',
        noHpBuyer: trx.noHpBuyer || '',
        namaAgency: trx.namaAgency || '',
        namaMarketing: trx.namaMarketing || '',
        hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
        totalBayar: 0,
        jumlahTransaksi: 0,
        latestTransactionId: trx.idTransaksi || '',
        rawSearchText: ''
      };
    }

    kavlingMap[idKavling].totalBayar += Number(trx.nominalBayar || 0);
    kavlingMap[idKavling].jumlahTransaksi += 1;

    if (Number(trx.hargaKesepakatan || 0) > 0) {
      kavlingMap[idKavling].hargaKesepakatan = Number(trx.hargaKesepakatan || 0);
    }

    kavlingMap[idKavling].latestTransactionId = trx.idTransaksi || kavlingMap[idKavling].latestTransactionId;
  });

  return Object.values(kavlingMap)
    .filter(row => Number(row.totalBayar || 0) > 0)
    .map(row => {
      row.rawSearchText = [
        row.idKavling,
        row.blokNoKavling,
        row.namaBuyer,
        row.noHpBuyer,
        row.namaAgency,
        row.namaMarketing,
        row.nikBuyer
      ].join(' ').toLowerCase();

      return row;
    })
    .sort((a, b) => String(a.blokNoKavling || '').localeCompare(String(b.blokNoKavling || '')));
}

function submitRefundTotal(payload) {
  validateRefundTotalPayload_(payload);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();
    const transaksiSheet = ensureTransaksiSheet_(ss);
    const masterSheet = getMasterKavlingSheet_();
    const logSheet = ensureLogSheet_(ss);

    const transaksiTable = getSimpleSheetDataWithRowNumbers_(transaksiSheet);

    const idKavling = String(payload.idKavling || '').trim();
    const refundNominal = Number(payload.nominalRefund || 0);
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'operator';

    const targetTransactions = transaksiTable.data.filter(row => {
      return String(row.ID_KAVLING || '') === idKavling &&
        String(row.STATUS_TRANSAKSI || '') === 'Aktif' &&
        isCountedPayment_(row.STATUS_TRANSAKSI) &&
        String(row.VALIDASI_FINANCE || '') === 'Approved';
    });

    if (!targetTransactions.length) {
      throw new Error('Tidak ada transaksi aktif approved untuk kavling ini.');
    }

    const totalBayarApproved = targetTransactions.reduce((sum, row) => {
      return sum + Number(row.NOMINAL_BAYAR || 0);
    }, 0);

    if (refundNominal <= 0) {
      throw new Error('Nominal refund harus lebih dari 0.');
    }

    if (refundNominal > totalBayarApproved) {
      throw new Error('Nominal refund tidak boleh lebih besar dari total bayar valid.');
    }

    const firstTransaction = targetTransactions[0];
    const oldStatus = String(firstTransaction.PAYMENT_STATUS || '').trim();

    targetTransactions.forEach(row => {
      updateTransactionStatusByRow_(
        transaksiSheet,
        transaksiTable.headers,
        row._rowNumber,
        'Closed - Refund Total'
      );
    });

    const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');
    const masterRow = findMasterKavlingRow_(masterSheet, masterTable, idKavling);

    if (!masterRow) {
      throw new Error('Kavling tidak ditemukan di Master Kavling: ' + idKavling);
    }

    updateMasterKavlingStatus_(
      masterSheet,
      masterTable.headers,
      masterRow.rowNumber,
      'Available',
      now
    );

    const refundLogId = generateLogId_();

    const logRow = [
      refundLogId,
      now,
      idKavling,
      'REFUND_TOTAL',
      oldStatus,
      'Available',
      firstTransaction.ID_TRANSAKSI || '',
      firstTransaction.NAMA_BUYER || '',
      'Refund Total',
      refundNominal * -1,
      [
        'Alasan: ' + payload.refundReason,
        'Metode: ' + payload.metodeRefund,
        'Tanggal refund: ' + payload.tanggalRefund,
        'Total bayar approved: Rp ' + totalBayarApproved,
        'Catatan: ' + payload.catatan
      ].join(' | '),
      user
    ];

    logSheet.appendRow(logRow);

    return {
      success: true,
      message: 'Refund total berhasil diproses.',
      idKavling: idKavling,
      totalBayarApproved: totalBayarApproved,
      nominalRefund: refundNominal,
      statusKavlingBaru: 'Available',
      jumlahTransaksiDitutup: targetTransactions.length
    };

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}

function validateRefundTotalPayload_(payload) {
  if (!payload) throw new Error('Data refund kosong.');
  if (!payload.idKavling) throw new Error('Kavling wajib dipilih.');
  if (!payload.nominalRefund) throw new Error('Nominal refund wajib diisi.');
  if (!payload.metodeRefund) throw new Error('Metode refund wajib dipilih.');
  if (!payload.tanggalRefund) throw new Error('Tanggal refund wajib diisi.');
  if (!payload.refundReason) throw new Error('Alasan refund wajib dipilih.');
  if (!payload.catatan) throw new Error('Catatan refund wajib diisi.');
}

// REFUND SEBAGIAN
function getRefundPartialOptions() {
  return getRefundTotalOptions();
}

function submitRefundPartial(payload) {
  validateRefundPartialPayload_(payload);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();
    const transaksiSheet = ensureTransaksiSheet_(ss);
    const masterSheet = getMasterKavlingSheet_();
    const logSheet = ensureLogSheet_(ss);

    ensureFinanceValidationColumns_();
    ensureTransactionColumns_();
    ensureBuyerColumnInTransaction_();

    const transaksiTable = getSimpleSheetDataWithRowNumbers_(transaksiSheet);

    const idKavling = String(payload.idKavling || '').trim();
    const refundNominal = Number(payload.nominalRefund || 0);
    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'operator';

    const targetTransactions = transaksiTable.data.filter(row => {
      return String(row.ID_KAVLING || '') === idKavling &&
        String(row.STATUS_TRANSAKSI || '') === 'Aktif' &&
        isCountedPayment_(row.STATUS_TRANSAKSI) &&
        String(row.VALIDASI_FINANCE || '') === 'Approved';
    });

    if (!targetTransactions.length) {
      throw new Error('Tidak ada transaksi aktif approved untuk kavling ini.');
    }

    const totalBayarApproved = targetTransactions.reduce((sum, row) => {
      return sum + Number(row.NOMINAL_BAYAR || 0);
    }, 0);

    if (refundNominal <= 0) {
      throw new Error('Nominal refund harus lebih dari 0.');
    }

    if (refundNominal > totalBayarApproved) {
      throw new Error('Nominal refund sebagian tidak boleh lebih besar dari total bayar valid.');
    }

    const latestTransaction = getLatestTransactionRow_(targetTransactions);
    const hargaKesepakatan = getLastHargaKesepakatanFromSheetRows_(targetTransactions);
    const totalBayarBaru = totalBayarApproved - refundNominal;
    const sisaBayarBaru = Math.max(hargaKesepakatan - totalBayarBaru, 0);

    let newPaymentStatus = 'Available';

    if (totalBayarBaru > 0 && hargaKesepakatan > 0) {
      newPaymentStatus = calculatePaymentStatusByProgress_(totalBayarBaru, hargaKesepakatan);
    } else {
      newPaymentStatus = 'Available';
    }

    const refundTransactionId = generateTransactionId_();

    const refundRow = {
      ID_TRANSAKSI: refundTransactionId,
      ID_BUYER: latestTransaction.ID_BUYER || '',
      NIK_BUYER: latestTransaction.NIK_BUYER || '',
      ID_KAVLING: idKavling,

      BLOK: latestTransaction.BLOK || '',
      NO_KAVLING: latestTransaction.NO_KAVLING || '',
      TYPE: latestTransaction.TYPE || '',
      LUAS_M2: latestTransaction.LUAS_M2 || '',

      NAMA_BUYER: latestTransaction.NAMA_BUYER || '',
      NO_HP_BUYER: latestTransaction.NO_HP_BUYER || '',
      ALAMAT_BUYER: latestTransaction.ALAMAT_BUYER || '',
      SUMBER_BUYER: latestTransaction.SUMBER_BUYER || '',
      NAMA_AGENCY: latestTransaction.NAMA_AGENCY || '',
      NAMA_MARKETING: latestTransaction.NAMA_MARKETING || '',

      PAYMENT_STATUS: newPaymentStatus,
      METODE_BAYAR: payload.metodeRefund || '',

      ID_REKENING: '',
      NAMA_REKENING: 'REFUND SEBAGIAN',
      NAMA_BANK: '',
      NO_REKENING: '',
      ATAS_NAMA: '',
      NAMA_PT: '',

      TANGGAL_BAYAR: payload.tanggalRefund || formatDateInput_(now),
      HARGA_KESEPAKATAN: hargaKesepakatan,
      NOMINAL_BAYAR: refundNominal * -1,
      SISA_BAYAR: sisaBayarBaru,
      CATATAN: [
        'REFUND SEBAGIAN',
        'Alasan: ' + payload.refundReason,
        'Metode: ' + payload.metodeRefund,
        'Catatan: ' + payload.catatan
      ].join(' | '),

      STATUS_TRANSAKSI: 'Aktif',

      VALIDASI_FINANCE: 'Approved',
      VALIDASI_BY: user,
      VALIDASI_AT: now,
      CATATAN_VALIDASI: 'Refund sebagian otomatis approved',

      CREATED_BY: user,
      CREATED_AT: now
    };

    appendObjectRowByHeader_(transaksiSheet, refundRow);

    const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');
    const masterRow = findMasterKavlingRow_(masterSheet, masterTable, idKavling);

    if (!masterRow) {
      throw new Error('Kavling tidak ditemukan di Master Kavling: ' + idKavling);
    }

    const oldPaymentStatus = String(latestTransaction.PAYMENT_STATUS || '').trim();

    updateMasterKavlingStatus_(
      masterSheet,
      masterTable.headers,
      masterRow.rowNumber,
      newPaymentStatus,
      now
    );

    const logRow = [
      generateLogId_(),
      now,
      idKavling,
      'REFUND_SEBAGIAN',
      oldPaymentStatus,
      newPaymentStatus,
      refundTransactionId,
      latestTransaction.NAMA_BUYER || '',
      'Refund Sebagian',
      refundNominal * -1,
      [
        'Alasan: ' + payload.refundReason,
        'Metode: ' + payload.metodeRefund,
        'Tanggal refund: ' + payload.tanggalRefund,
        'Total bayar sebelum: Rp ' + totalBayarApproved,
        'Total bayar setelah: Rp ' + totalBayarBaru,
        'Catatan: ' + payload.catatan
      ].join(' | '),
      user
    ];

    logSheet.appendRow(logRow);

    return {
      success: true,
      message: 'Refund sebagian berhasil diproses.',
      idKavling: idKavling,
      idTransaksiRefund: refundTransactionId,
      totalBayarSebelum: totalBayarApproved,
      nominalRefund: refundNominal,
      totalBayarSetelah: totalBayarBaru,
      statusKavlingBaru: newPaymentStatus
    };

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}

function validateRefundPartialPayload_(payload) {
  if (!payload) throw new Error('Data refund sebagian kosong.');
  if (!payload.idKavling) throw new Error('Kavling wajib dipilih.');
  if (!payload.nominalRefund) throw new Error('Nominal refund wajib diisi.');
  if (!payload.metodeRefund) throw new Error('Metode refund wajib dipilih.');
  if (!payload.tanggalRefund) throw new Error('Tanggal refund wajib diisi.');
  if (!payload.refundReason) throw new Error('Alasan refund wajib dipilih.');
  if (!payload.catatan) throw new Error('Catatan refund wajib diisi.');
}

function getLatestTransactionRow_(rows) {
  if (!rows || !rows.length) return null;

  return rows.slice().sort((a, b) => {
    return String(b.CREATED_AT || b.TANGGAL_BAYAR || '')
      .localeCompare(String(a.CREATED_AT || a.TANGGAL_BAYAR || ''));
  })[0];
}

function getLastHargaKesepakatanFromSheetRows_(rows) {
  if (!rows || !rows.length) return 0;

  for (let i = rows.length - 1; i >= 0; i--) {
    const harga = Number(rows[i].HARGA_KESEPAKATAN || 0);
    if (harga > 0) return harga;
  }

  return 0;
}

// MUTASI UNIT
function getMutasiUnitOptions() {
  return {
    oldKavling: getMutasiOldKavlingOptions_(),
    newKavling: getMutasiNewKavlingOptions_()
  };
}

function getMutasiOldKavlingOptions_() {
  const transactionsRaw = getAllTransactions();

  const transactions = dedupeTransactionsById_(
    transactionsRaw.filter(trx => {
      return isCountedPayment_(trx.statusTransaksi) &&
        String(trx.statusTransaksi || '') === 'Aktif' &&
        String(trx.validasiFinance || '') === 'Approved';
    })
  );

  const kavlingMap = {};

  transactions.forEach(trx => {
    const idKavling = String(trx.idKavling || '').trim();
    if (!idKavling) return;

    if (!kavlingMap[idKavling]) {
      kavlingMap[idKavling] = {
        idKavling: idKavling,
        idBuyer: trx.idBuyer || '',
        nikBuyer: trx.nikBuyer || '',
        blokNoKavling: trx.blokNoKavling || '',
        namaBuyer: trx.namaBuyer || '',
        noHpBuyer: trx.noHpBuyer || '',
        alamatBuyer: trx.alamatBuyer || '',
        sumberBuyer: trx.sumberBuyer || '',
        namaAgency: trx.namaAgency || '',
        namaMarketing: trx.namaMarketing || '',
        hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
        totalBayar: 0,
        jumlahTransaksi: 0,
        latestTransactionId: trx.idTransaksi || '',
        rawSearchText: ''
      };
    }

    kavlingMap[idKavling].totalBayar += Number(trx.nominalBayar || 0);
    kavlingMap[idKavling].jumlahTransaksi += 1;

    if (Number(trx.hargaKesepakatan || 0) > 0) {
      kavlingMap[idKavling].hargaKesepakatan = Number(trx.hargaKesepakatan || 0);
    }

    kavlingMap[idKavling].latestTransactionId = trx.idTransaksi || kavlingMap[idKavling].latestTransactionId;
  });

  return Object.values(kavlingMap)
    .filter(row => Number(row.totalBayar || 0) > 0)
    .map(row => {
      row.sisaBayar = Math.max(Number(row.hargaKesepakatan || 0) - Number(row.totalBayar || 0), 0);
      row.statusOtomatis = calculatePaymentStatusByProgress_(row.totalBayar, row.hargaKesepakatan);

      row.rawSearchText = [
        row.idKavling,
        row.blokNoKavling,
        row.namaBuyer,
        row.noHpBuyer,
        row.namaAgency,
        row.namaMarketing,
        row.nikBuyer
      ].join(' ').toLowerCase();

      return row;
    })
    .sort((a, b) => String(a.blokNoKavling || '').localeCompare(String(b.blokNoKavling || '')));
}

function getMutasiNewKavlingOptions_() {
  const kavling = getMasterKavling();

  return kavling
    .filter(row => {
      const status = String(row.statusKavling || '').trim();
      return status === 'Available' || status === 'Hold';
    })
    .map(row => ({
      idKavling: row.idKavling,
      blokNoKavling: row.blokNoKavling || buildBlokNoKavling_(row.blok, row.noKavling),
      blok: row.blok,
      noKavling: row.noKavling,
      type: row.type,
      luas: Number(row.luas || 0),
      hargaCashDasar: Number(row.hargaCashDasar || 0),
      hargaM2Cash: Number(row.hargaM2Cash || 0),
      statusKavling: row.statusKavling,
      rawSearchText: [
        row.idKavling,
        row.blokNoKavling,
        row.blok,
        row.noKavling,
        row.type,
        row.statusKavling
      ].join(' ').toLowerCase()
    }))
    .sort((a, b) => String(a.blokNoKavling || '').localeCompare(String(b.blokNoKavling || '')));
}

function submitMutasiUnit(payload) {
  validateMutasiPayload_(payload);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();

    const transaksiSheet = ensureTransaksiSheet_(ss);
    const masterSheet = getMasterKavlingSheet_();
    const logSheet = ensureLogSheet_(ss);

    ensureFinanceValidationColumns_();
    ensureTransactionColumns_();
    ensureBuyerColumnInTransaction_();

    const oldKavlingId = String(payload.oldKavlingId || '').trim();
    const newKavlingId = String(payload.newKavlingId || '').trim();
    const newHargaDeal = Number(payload.newHargaDeal || 0);

    if (oldKavlingId === newKavlingId) {
      throw new Error('Kavling lama dan kavling baru tidak boleh sama.');
    }

    const transaksiTable = getSimpleSheetDataWithRowNumbers_(transaksiSheet);

    const oldTransactions = transaksiTable.data.filter(row => {
      return String(row.ID_KAVLING || '') === oldKavlingId &&
        String(row.STATUS_TRANSAKSI || '') === 'Aktif' &&
        isCountedPayment_(row.STATUS_TRANSAKSI) &&
        String(row.VALIDASI_FINANCE || '') === 'Approved';
    });

    if (!oldTransactions.length) {
      throw new Error('Tidak ada transaksi aktif approved untuk kavling lama.');
    }

    const totalBayar = oldTransactions.reduce((sum, row) => {
      return sum + Number(row.NOMINAL_BAYAR || 0);
    }, 0);

    if (totalBayar <= 0) {
      throw new Error('Total pembayaran kavling lama tidak valid untuk dimutasi.');
    }

    const latestTransaction = getLatestTransactionRow_(oldTransactions);

    if (!latestTransaction) {
      throw new Error('Transaksi terakhir kavling lama tidak ditemukan.');
    }

    const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');
    const oldMasterRow = findMasterKavlingRow_(masterSheet, masterTable, oldKavlingId);
    const newMasterRow = findMasterKavlingRow_(masterSheet, masterTable, newKavlingId);

    if (!oldMasterRow) {
      throw new Error('Kavling lama tidak ditemukan di Master Kavling.');
    }

    if (!newMasterRow) {
      throw new Error('Kavling baru tidak ditemukan di Master Kavling.');
    }

    const newKavlingStatusBefore = String(newMasterRow.data.STATUS_KAVLING || '').trim();

    if (!['Available', 'Hold'].includes(newKavlingStatusBefore)) {
      throw new Error('Kavling baru tidak tersedia. Status sekarang: ' + newKavlingStatusBefore);
    }

    if (hasActiveTransactionForKavling_(newKavlingId)) {
      throw new Error('Kavling baru sudah memiliki transaksi aktif. Pilih kavling lain.');
    }

    const now = new Date();
    const user = Session.getActiveUser().getEmail() || 'operator';

    oldTransactions.forEach(row => {
      updateTransactionStatusByRow_(
        transaksiSheet,
        transaksiTable.headers,
        row._rowNumber,
        'Closed - Mutasi'
      );
    });

    updateMasterKavlingStatus_(
      masterSheet,
      masterTable.headers,
      oldMasterRow.rowNumber,
      'Available',
      now
    );

    const newStatus = calculatePaymentStatusByProgress_(totalBayar, newHargaDeal);
    const newSisaBayar = Math.max(newHargaDeal - totalBayar, 0);
    const newIdTransaksi = generateTransactionId_();

    const newRow = {
      ID_TRANSAKSI: newIdTransaksi,
      ID_BUYER: latestTransaction.ID_BUYER || '',
      NIK_BUYER: latestTransaction.NIK_BUYER || '',
      ID_KAVLING: newKavlingId,

      BLOK: newMasterRow.data.BLOK || '',
      NO_KAVLING: newMasterRow.data.NO_KAVLING || '',
      TYPE: newMasterRow.data.TYPE || '',
      LUAS_M2: newMasterRow.data.LUAS_M2 || '',

      NAMA_BUYER: latestTransaction.NAMA_BUYER || '',
      NO_HP_BUYER: latestTransaction.NO_HP_BUYER || '',
      ALAMAT_BUYER: latestTransaction.ALAMAT_BUYER || '',
      SUMBER_BUYER: latestTransaction.SUMBER_BUYER || '',
      NAMA_AGENCY: latestTransaction.NAMA_AGENCY || '',
      NAMA_MARKETING: latestTransaction.NAMA_MARKETING || '',

      PAYMENT_STATUS: newStatus,
      METODE_BAYAR: 'Mutasi Unit',

      ID_REKENING: '',
      NAMA_REKENING: 'MUTASI UNIT',
      NAMA_BANK: '',
      NO_REKENING: '',
      ATAS_NAMA: '',
      NAMA_PT: '',

      TANGGAL_BAYAR: payload.tanggalMutasi || formatDateInput_(now),
      HARGA_KESEPAKATAN: newHargaDeal,
      NOMINAL_BAYAR: totalBayar,
      SISA_BAYAR: newSisaBayar,
      CATATAN: [
        'MUTASI UNIT',
        'Dari: ' + oldKavlingId,
        'Ke: ' + newKavlingId,
        'Alasan: ' + payload.mutasiReason,
        'Catatan: ' + payload.catatan
      ].join(' | '),

      STATUS_TRANSAKSI: 'Aktif',

      VALIDASI_FINANCE: 'Approved',
      VALIDASI_BY: user,
      VALIDASI_AT: now,
      CATATAN_VALIDASI: 'Mutasi unit otomatis approved',

      CREATED_BY: user,
      CREATED_AT: now
    };

    appendObjectRowByHeader_(transaksiSheet, newRow);

    updateMasterKavlingStatus_(
      masterSheet,
      masterTable.headers,
      newMasterRow.rowNumber,
      newStatus,
      now
    );

    const oldLogRow = [
      generateLogId_(),
      now,
      oldKavlingId,
      'MUTASI_KELUAR',
      latestTransaction.PAYMENT_STATUS || '',
      'Available',
      latestTransaction.ID_TRANSAKSI || '',
      latestTransaction.NAMA_BUYER || '',
      'Closed - Mutasi',
      totalBayar * -1,
      [
        'Pindah ke: ' + newKavlingId,
        'Alasan: ' + payload.mutasiReason,
        'Catatan: ' + payload.catatan
      ].join(' | '),
      user
    ];

    const newLogRow = [
      generateLogId_(),
      now,
      newKavlingId,
      'MUTASI_MASUK',
      newKavlingStatusBefore,
      newStatus,
      newIdTransaksi,
      latestTransaction.NAMA_BUYER || '',
      newStatus,
      totalBayar,
      [
        'Pindahan dari: ' + oldKavlingId,
        'Harga deal baru: Rp ' + newHargaDeal,
        'Sisa bayar baru: Rp ' + newSisaBayar,
        'Alasan: ' + payload.mutasiReason,
        'Catatan: ' + payload.catatan
      ].join(' | '),
      user
    ];

    logSheet.appendRow(oldLogRow);
    logSheet.appendRow(newLogRow);

    return {
      success: true,
      message: 'Mutasi unit berhasil diproses.',
      oldKavlingId: oldKavlingId,
      newKavlingId: newKavlingId,
      newIdTransaksi: newIdTransaksi,
      totalBayar: totalBayar,
      newHargaDeal: newHargaDeal,
      newSisaBayar: newSisaBayar,
      newStatus: newStatus
    };

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}

function validateMutasiPayload_(payload) {
  if (!payload) throw new Error('Data mutasi kosong.');
  if (!payload.oldKavlingId) throw new Error('Kavling lama wajib dipilih.');
  if (!payload.newKavlingId) throw new Error('Kavling baru wajib dipilih.');
  if (!payload.newHargaDeal) throw new Error('Harga deal baru wajib diisi.');
  if (!payload.tanggalMutasi) throw new Error('Tanggal mutasi wajib diisi.');
  if (!payload.mutasiReason) throw new Error('Alasan mutasi wajib dipilih.');
  if (!payload.catatan) throw new Error('Catatan mutasi wajib diisi.');

  const harga = Number(payload.newHargaDeal || 0);

  if (harga <= 0) {
    throw new Error('Harga deal baru harus lebih dari 0.');
  }
}


// LAPORAN TRANSAKSI
function getLaporanTransaksiData(payload) {
  const filter = payload || {};

  const startDate = String(filter.startDate || '').trim();
  const endDate = String(filter.endDate || '').trim();

  const range = getLaporanDateRange_(startDate, endDate);

  const transactions = getAllTransactions()
    .filter(trx => {
      return isLaporanTransactionInsideRange_(trx, range);
    })
    .sort((a, b) => {
      const dateA = String(a.tanggalBayar || a.createdAt || '');
      const dateB = String(b.tanggalBayar || b.createdAt || '');

      if (dateA === dateB) {
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      }

      return dateB.localeCompare(dateA);
    });

  const rows = transactions.map(trx => {
    const nominal = Number(trx.nominalBayar || 0);

    return {
      idTransaksi: trx.idTransaksi || '',
      idBuyer: trx.idBuyer || '',
      nikBuyer: trx.nikBuyer || '',
      idKavling: trx.idKavling || '',
      blokNoKavling: trx.blokNoKavling || '',
      type: trx.type || '',
      luas: Number(trx.luas || 0),

      namaBuyer: trx.namaBuyer || '',
      noHpBuyer: trx.noHpBuyer || '',
      alamatBuyer: trx.alamatBuyer || '',

      sumberBuyer: trx.sumberBuyer || '',
      namaAgency: trx.namaAgency || '',
      namaMarketing: trx.namaMarketing || '',

      paymentStatus: trx.paymentStatus || '',
      statusTransaksi: trx.statusTransaksi || '',
      validasiFinance: trx.validasiFinance || 'Pending',

      metodeBayar: trx.metodeBayar || '',
      namaRekening: trx.namaRekening || '',
      namaBank: trx.namaBank || '',
      noRekening: trx.noRekening || '',
      atasNama: trx.atasNama || '',
      namaPt: trx.namaPt || '',

      tanggalBayar: trx.tanggalBayar || '',
      hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
      nominalBayar: nominal,
      sisaBayar: Number(trx.sisaBayar || 0),

      catatan: trx.catatan || '',
      validasiBy: trx.validasiBy || '',
      validasiAt: trx.validasiAt || '',
      catatanValidasi: trx.catatanValidasi || '',
      createdBy: trx.createdBy || '',
      createdAt: trx.createdAt || '',

      rawSearchText: [
        trx.idTransaksi,
        trx.idBuyer,
        trx.nikBuyer,
        trx.idKavling,
        trx.blokNoKavling,
        trx.type,
        trx.luas,
        trx.namaBuyer,
        trx.noHpBuyer,
        trx.alamatBuyer,
        trx.sumberBuyer,
        trx.namaAgency,
        trx.namaMarketing,
        trx.paymentStatus,
        trx.statusTransaksi,
        trx.validasiFinance,
        trx.metodeBayar,
        trx.namaRekening,
        trx.namaBank,
        trx.noRekening,
        trx.atasNama,
        trx.namaPt,
        trx.tanggalBayar,
        trx.hargaKesepakatan,
        trx.nominalBayar,
        trx.sisaBayar,
        trx.catatan,
        trx.validasiBy,
        trx.validasiAt,
        trx.catatanValidasi,
        trx.createdBy,
        trx.createdAt
      ].join(' ').toLowerCase()
    };
  });

  return {
    periodLabel: getLaporanPeriodLabel_(range),
    rows: rows
  };
}

function getLaporanDateRange_(startDate, endDate) {
  let start = null;
  let end = null;

  if (startDate) {
    start = new Date(startDate + 'T00:00:00');
  }

  if (endDate) {
    end = addDays_(new Date(endDate + 'T00:00:00'), 1);
  }

  if (start && isNaN(start.getTime())) {
    throw new Error('Tanggal awal laporan tidak valid.');
  }

  if (end && isNaN(end.getTime())) {
    throw new Error('Tanggal akhir laporan tidak valid.');
  }

  if (start && end && start >= end) {
    throw new Error('Tanggal awal tidak boleh lebih besar dari tanggal akhir.');
  }

  return {
    start: start,
    end: end,
    startDate: startDate,
    endDate: endDate
  };
}

function isLaporanTransactionInsideRange_(trx, range) {
  if (!range || (!range.start && !range.end)) {
    return true;
  }

  const trxDate = parseTransactionDate_(trx.tanggalBayar || trx.createdAt);

  if (!trxDate) {
    return false;
  }

  if (range.start && trxDate < range.start) return false;
  if (range.end && trxDate >= range.end) return false;

  return true;
}

function getLaporanPeriodLabel_(range) {
  if (!range || (!range.start && !range.end)) {
    return 'Semua Data';
  }

  const tz = Session.getScriptTimeZone();

  if (range.start && range.end) {
    const startText = Utilities.formatDate(range.start, tz, 'dd/MM/yyyy');
    const endText = Utilities.formatDate(addDays_(range.end, -1), tz, 'dd/MM/yyyy');
    return startText + ' s/d ' + endText;
  }

  if (range.start && !range.end) {
    return 'Mulai ' + Utilities.formatDate(range.start, tz, 'dd/MM/yyyy');
  }

  if (!range.start && range.end) {
    return 'Sampai ' + Utilities.formatDate(addDays_(range.end, -1), tz, 'dd/MM/yyyy');
  }

  return 'Semua Data';
}

// AGENCY MVP
function getAgencyPageData(payload) {
  payload = payload || {};

  const basis = payload.basis ? String(payload.basis) : 'approved';
  const period = payload.period ? String(payload.period) : 'all';
  const startDate = payload.startDate ? String(payload.startDate) : '';
  const endDate = payload.endDate ? String(payload.endDate) : '';

  const dateRange = getAgencyDateRange_(period, startDate, endDate);

  const transactionsRaw = getAllTransactions();

  // FILTER TRANSAKSI 
  const transactions = dedupeTransactionsById_(
    transactionsRaw.filter(trx => {
      const statusTransaksi = String(trx.statusTransaksi || '').toLowerCase();
      const validasiFinance = String(trx.validasiFinance || 'Pending');

      const isAktif = statusTransaksi === 'aktif' && isCountedPayment_(trx.statusTransaksi);

      if (!isAktif) return false;

      if (!isAgencyTransactionInsideRange_(trx, dateRange)) return false;

      if (basis === 'approved') {
        return validasiFinance === 'Approved';
      }

      if (basis === 'pending') {
        return validasiFinance === 'Pending';
      }

      if (basis === 'aktif') {
        return true;
      }

      return validasiFinance === 'Approved';
    })
  );

  // STAGE 4 - Ambil konteks fee agency final per kavling.
  // Ini dipakai agar Dashboard Agency tidak lagi hanya memakai estimasi 20% mentah.
  const agencyFeeContextMapTHS = buildAgencyFeeContextMapTHS_(
    transactions.map(trx => trx.idKavling)
  );

  const agencyMap = {};

  transactions.forEach(trx => {
    const agencyName = String(trx.namaAgency || 'Tanpa Agency').trim() || 'Tanpa Agency';
    const idBuyer = String(trx.idBuyer || trx.nikBuyer || trx.noHpBuyer || trx.namaBuyer || '').trim();
    const idKavling = String(trx.idKavling || '').trim();

    if (!agencyMap[agencyName]) {
      // agencyMap[agencyName] = {
      //   namaAgency: agencyName,
      //   totalBuyer: 0,
      //   totalKavling: 0,
      //   totalHargaDeal: 0,
      //   totalUangMasuk: 0,
      //   totalSisaBayar: 0,
      //   estimasiFee: 0,
      //   buyersMap: {},
      //   rawSearchText: ''
      // };
      
      agencyMap[agencyName] = {
        namaAgency: agencyName,
        totalBuyer: 0,
        totalKavling: 0,
        totalHargaDeal: 0,
        totalUangMasuk: 0,
        totalSisaBayar: 0,

        // Lama, tetap disediakan agar UI lama tidak error.
        estimasiFee: 0,

        // STAGE 4 - Fee agency lifecycle.
        totalPricelist: 0,
        totalMinimalNuansa: 0,
        totalFeeAgencyMaks: 0,
        totalFeeAgencyFinal: 0,
        totalDiskonAgency: 0,
        totalDealFinal: 0,
        finalDealCount: 0,
        belumFinalCount: 0,

        buyersMap: {},
        rawSearchText: ''
      };

    }

    const agency = agencyMap[agencyName];

    if (!agency.buyersMap[idBuyer]) {
      // agency.buyersMap[idBuyer] = {
      //   idBuyer: trx.idBuyer || '',
      //   nikBuyer: trx.nikBuyer || '',
      //   namaBuyer: trx.namaBuyer || '',
      //   noHpBuyer: trx.noHpBuyer || '',
      //   alamatBuyer: trx.alamatBuyer || '',
      //   namaAgency: agencyName,
      //   marketingSet: {},
      //   kavlingMap: {},
      //   totalHargaDeal: 0,
      //   totalUangMasuk: 0,
      //   totalSisaBayar: 0,
      //   rawSearchText: ''
      // };

      agency.buyersMap[idBuyer] = {
        idBuyer: trx.idBuyer || '',
        nikBuyer: trx.nikBuyer || '',
        namaBuyer: trx.namaBuyer || '',
        noHpBuyer: trx.noHpBuyer || '',
        alamatBuyer: trx.alamatBuyer || '',
        namaAgency: agencyName,
        marketingSet: {},
        kavlingMap: {},

        totalHargaDeal: 0,
        totalUangMasuk: 0,
        totalSisaBayar: 0,

        // STAGE 4 - Fee agency lifecycle.
        totalPricelist: 0,
        totalMinimalNuansa: 0,
        totalFeeAgencyMaks: 0,
        totalFeeAgencyFinal: 0,
        totalDiskonAgency: 0,
        totalDealFinal: 0,
        finalDealCount: 0,
        belumFinalCount: 0,

        rawSearchText: ''
      };

    }

    const buyer = agency.buyersMap[idBuyer];

    if (trx.namaMarketing) {
      buyer.marketingSet[trx.namaMarketing] = true;
    }

    // if (!buyer.kavlingMap[idKavling]) {
    //   buyer.kavlingMap[idKavling] = {
    //     idKavling: idKavling,
    //     blokNoKavling: trx.blokNoKavling || '',
    //     type: trx.type || '',
    //     luas: Number(trx.luas || 0),
    //     hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
    //     totalBayar: 0,
    //     sisaBayar: 0,
    //     statusBayar: trx.paymentStatus || ''
    //   };
    // }

    if (!buyer.kavlingMap[idKavling]) {
      const feeCtx = agencyFeeContextMapTHS[idKavling] || getFallbackAgencyFeeContextTHS_(trx);

      buyer.kavlingMap[idKavling] = {
        idKavling: idKavling,
        blokNoKavling: trx.blokNoKavling || '',
        type: trx.type || '',
        luas: Number(trx.luas || 0),

        // Tetap untuk kompatibilitas UI lama.
        hargaKesepakatan: Number(trx.hargaKesepakatan || 0),

        totalBayar: 0,
        sisaBayar: 0,
        statusBayar: trx.paymentStatus || '',

        // STAGE 4 - Data fee agency final.
        statusHargaDeal: feeCtx.statusHargaDeal || HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL,
        isHargaDealFinal: !!feeCtx.isHargaDealFinal,
        hargaPricelist: Number(feeCtx.hargaPricelist || 0),
        minimalMasukNuansa: Number(feeCtx.minimalMasukNuansa || 0),
        hargaDealAktif: Number(feeCtx.hargaDealAktif || 0),
        feeAgencyMaks: Number(feeCtx.feeAgencyMaks || 0),
        feeAgencyFinal: Number(feeCtx.feeAgencyFinal || 0),
        // diskonAgency: Number(feeCtx.diskonAgency || 0),

        diskonAgency: Number(feeCtx.diskonAgency || 0),

        // R8F - Label final vs estimasi untuk Dashboard Agency.
        tagihanFinalResmi: feeCtx.isHargaDealFinal
          ? Number(feeCtx.hargaDealAktif || 0)
          : 0,

        estimasiTagihan: feeCtx.isHargaDealFinal
          ? Number(feeCtx.hargaDealAktif || 0)
          : Number(feeCtx.hargaPricelist || trx.hargaKesepakatan || 0),

        sisaFinalResmi: 0,
        sisaEstimasi: 0,

        feeBelumResmi: feeCtx.isHargaDealFinal
          ? 0
          : Number(feeCtx.feeAgencyMaks || 0)
      };
    }

    const kav = buyer.kavlingMap[idKavling];

    if (Number(trx.hargaKesepakatan || 0) > 0) {
      kav.hargaKesepakatan = Number(trx.hargaKesepakatan || 0);
    }

    // STAGE 4 - Jika harga deal sudah final, gunakan deal aktif sebagai harga utama.
    // Kalau belum final, tetap pakai hargaKesepakatan lama sebagai harga acuan.
    // if (kav.isHargaDealFinal && Number(kav.hargaDealAktif || 0) > 0) {
    //   kav.hargaKesepakatan = Number(kav.hargaDealAktif || 0);
    // }

    // kav.totalBayar += Number(trx.nominalBayar || 0);
    // kav.sisaBayar = Math.max(Number(kav.hargaKesepakatan || 0) - Number(kav.totalBayar || 0), 0);
    // kav.statusBayar = calculatePaymentStatusByProgress_(kav.totalBayar, kav.hargaKesepakatan);

    const tagihanAcuanAgency =
      kav.isHargaDealFinal && Number(kav.hargaDealAktif || 0) > 0
        ? Number(kav.hargaDealAktif || 0)
        : (
            Number(kav.hargaPricelist || 0) ||
            Number(kav.hargaKesepakatan || 0)
          );

    // Compatibility untuk UI lama: hargaKesepakatan tetap ada,
    // tapi isinya kita jadikan tagihan acuan yang benar.
    kav.hargaKesepakatan = tagihanAcuanAgency;

    kav.tagihanFinalResmi = kav.isHargaDealFinal
      ? Number(kav.hargaDealAktif || tagihanAcuanAgency || 0)
      : 0;

    kav.estimasiTagihan = tagihanAcuanAgency;

    kav.totalBayar += Number(trx.nominalBayar || 0);

    kav.sisaFinalResmi = kav.isHargaDealFinal
      ? Math.max(Number(kav.tagihanFinalResmi || 0) - Number(kav.totalBayar || 0), 0)
      : 0;

    kav.sisaEstimasi = Math.max(
      Number(kav.estimasiTagihan || 0) - Number(kav.totalBayar || 0),
      0
    );

    // Compatibility untuk UI lama.
    kav.sisaBayar = kav.sisaEstimasi;

    kav.statusBayar = calculatePaymentStatusByProgress_(
      kav.totalBayar,
      kav.estimasiTagihan
    );

  });

  Object.values(agencyMap).forEach(agency => {
    const buyers = Object.values(agency.buyersMap).map(buyer => {
      const kavlings = Object.values(buyer.kavlingMap);

      // buyer.totalHargaDeal = kavlings.reduce((sum, kav) => {
      //   return sum + Number(kav.hargaKesepakatan || 0);
      // }, 0);

      // buyer.totalUangMasuk = kavlings.reduce((sum, kav) => {
      //   return sum + Number(kav.totalBayar || 0);
      // }, 0);

      // buyer.totalSisaBayar = kavlings.reduce((sum, kav) => {
      //   return sum + Number(kav.sisaBayar || 0);
      // }, 0);

      buyer.totalEstimasiTagihan = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.estimasiTagihan || kav.hargaKesepakatan || 0);
      }, 0);

      buyer.totalTagihanFinalResmi = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.tagihanFinalResmi || 0);
      }, 0);

      buyer.totalUangMasuk = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.totalBayar || 0);
      }, 0);

      buyer.totalSisaEstimasi = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.sisaEstimasi || kav.sisaBayar || 0);
      }, 0);

      buyer.totalSisaFinalResmi = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.sisaFinalResmi || 0);
      }, 0);

      // Compatibility UI lama.
      buyer.totalHargaDeal = buyer.totalEstimasiTagihan;
      buyer.totalSisaBayar = buyer.totalSisaEstimasi;

      // STAGE 4 - Summary fee agency per buyer.
      buyer.totalPricelist = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.hargaPricelist || 0);
      }, 0);

      buyer.totalMinimalNuansa = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.minimalMasukNuansa || 0);
      }, 0);

      buyer.totalFeeAgencyMaks = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.feeAgencyMaks || 0);
      }, 0);

      buyer.totalFeeAgencyFinal = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.feeAgencyFinal || 0);
      }, 0);

      buyer.totalFeeBelumResmi = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.feeBelumResmi || 0);
      }, 0);

      buyer.totalDiskonAgency = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.diskonAgency || 0);
      }, 0);

      buyer.totalDealFinal = kavlings.reduce((sum, kav) => {
        return sum + Number(kav.hargaDealAktif || 0);
      }, 0);

      buyer.finalDealCount = kavlings.filter(kav => kav.isHargaDealFinal).length;
      buyer.belumFinalCount = kavlings.filter(kav => !kav.isHargaDealFinal).length;

      buyer.totalKavling = kavlings.length;
      buyer.marketings = Object.keys(buyer.marketingSet);
      buyer.kavlings = kavlings;

      buyer.rawSearchText = [
        buyer.namaBuyer,
        buyer.nikBuyer,
        buyer.noHpBuyer,
        buyer.alamatBuyer,
        buyer.namaAgency,
        buyer.marketings.join(' '),
        kavlings.map(kav => kav.blokNoKavling + ' ' + kav.idKavling).join(' ')
      ].join(' ').toLowerCase();

      delete buyer.marketingSet;
      delete buyer.kavlingMap;

      return buyer;
    });

    agency.buyers = buyers;

    agency.totalBuyer = buyers.length;
    agency.totalKavling = buyers.reduce((sum, buyer) => sum + Number(buyer.totalKavling || 0), 0);

    agency.totalLuas = buyers.reduce((sum, buyer) => {
      return sum + (buyer.kavlings || []).reduce((subSum, kav) => {
        return subSum + Number(kav.luas || 0);
      }, 0);
    }, 0);

    // agency.totalHargaDeal = buyers.reduce((sum, buyer) => sum + Number(buyer.totalHargaDeal || 0), 0);
    // agency.totalUangMasuk = buyers.reduce((sum, buyer) => sum + Number(buyer.totalUangMasuk || 0), 0);
    // agency.totalSisaBayar = buyers.reduce((sum, buyer) => sum + Number(buyer.totalSisaBayar || 0), 0);

    agency.totalEstimasiTagihan = buyers.reduce((sum, buyer) => {
      return sum + Number(buyer.totalEstimasiTagihan || buyer.totalHargaDeal || 0);
    }, 0);

    agency.totalTagihanFinalResmi = buyers.reduce((sum, buyer) => {
      return sum + Number(buyer.totalTagihanFinalResmi || 0);
    }, 0);

    agency.totalUangMasuk = buyers.reduce((sum, buyer) => {
      return sum + Number(buyer.totalUangMasuk || 0);
    }, 0);

    agency.totalSisaEstimasi = buyers.reduce((sum, buyer) => {
      return sum + Number(buyer.totalSisaEstimasi || buyer.totalSisaBayar || 0);
    }, 0);

    agency.totalSisaFinalResmi = buyers.reduce((sum, buyer) => {
      return sum + Number(buyer.totalSisaFinalResmi || 0);
    }, 0);

    // Compatibility UI lama.
    agency.totalHargaDeal = agency.totalEstimasiTagihan;
    agency.totalSisaBayar = agency.totalSisaEstimasi;

    // STAGE 4 - Summary fee agency final.
    agency.totalPricelist = buyers.reduce((sum, buyer) => sum + Number(buyer.totalPricelist || 0), 0);
    agency.totalMinimalNuansa = buyers.reduce((sum, buyer) => sum + Number(buyer.totalMinimalNuansa || 0), 0);
    agency.totalFeeAgencyMaks = buyers.reduce((sum, buyer) => sum + Number(buyer.totalFeeAgencyMaks || 0), 0);
    agency.totalFeeAgencyFinal = buyers.reduce((sum, buyer) => sum + Number(buyer.totalFeeAgencyFinal || 0), 0);
    
    agency.totalFeeBelumResmi = buyers.reduce((sum, buyer) => {
      return sum + Number(buyer.totalFeeBelumResmi || 0);
    }, 0);

    agency.totalDiskonAgency = buyers.reduce((sum, buyer) => sum + Number(buyer.totalDiskonAgency || 0), 0);
    agency.totalDealFinal = buyers.reduce((sum, buyer) => sum + Number(buyer.totalDealFinal || 0), 0);
    agency.finalDealCount = buyers.reduce((sum, buyer) => sum + Number(buyer.finalDealCount || 0), 0);
    agency.belumFinalCount = buyers.reduce((sum, buyer) => sum + Number(buyer.belumFinalCount || 0), 0);

    // Lama tetap ada sebagai fallback.
    // agency.estimasiFee = agency.totalFeeAgencyFinal > 0
    //   ? agency.totalFeeAgencyFinal
    //   : agency.totalHargaDeal * 0.2;

    agency.estimasiFee =
      Number(agency.totalFeeAgencyFinal || 0) +
      Number(agency.totalFeeBelumResmi || 0);

    agency.rawSearchText = [
      agency.namaAgency,
      buyers.map(buyer => buyer.rawSearchText).join(' ')
    ].join(' ').toLowerCase();

    delete agency.buyersMap;
  });

  return Object.values(agencyMap)
    .map(agency => {
      agency.periodLabel = dateRange.label || 'Semua Data';
      agency.basis = basis;
      return agency;
    })
    .sort((a, b) => b.totalHargaDeal - a.totalHargaDeal);
}

// FILTER TANGGAL
function getAgencyDateRange_(period, startDate, endDate) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let start = null;
  let end = null;

  if (period === 'today') {
    start = today;
    end = addDays_(today, 1);
  }

  if (period === 'yesterday') {
    start = addDays_(today, -1);
    end = today;
  }

  if (period === 'last7') {
    start = addDays_(today, -6);
    end = addDays_(today, 1);
  }

  if (period === 'last30') {
    start = addDays_(today, -29);
    end = addDays_(today, 1);
  }

  if (period === 'lastMonth') {
    start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    end = new Date(today.getFullYear(), today.getMonth(), 1);
  }

  if (period === 'custom') {
    if (!startDate || !endDate) {
      return {
        start: null,
        end: null,
        label: 'Custom belum lengkap'
      };
    }

    start = new Date(startDate + 'T00:00:00');
    end = addDays_(new Date(endDate + 'T00:00:00'), 1);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new Error('Tanggal custom agency tidak valid.');
    }

    if (start >= end) {
      throw new Error('Tanggal awal agency tidak boleh lebih besar dari tanggal akhir.');
    }
  }

  return {
    start: start,
    end: end,
    label: getAgencyPeriodLabel_(period, start, end)
  };
}

function isAgencyTransactionInsideRange_(trx, range) {
  if (!range || (!range.start && !range.end)) {
    return true;
  }

  const trxDate = parseTransactionDate_(trx.tanggalBayar || trx.createdAt);

  if (!trxDate) return false;

  if (range.start && trxDate < range.start) return false;
  if (range.end && trxDate >= range.end) return false;

  return true;
}

function getAgencyPeriodLabel_(period, start, end) {
  const tz = Session.getScriptTimeZone();

  if (period === 'all') return 'Semua Data';
  if (period === 'today') return 'Hari Ini';
  if (period === 'yesterday') return 'Kemarin';
  if (period === 'last7') return '7 Hari Terakhir';
  if (period === 'last30') return '30 Hari Terakhir';
  if (period === 'lastMonth') return 'Bulan Lalu';

  if (period === 'custom' && start && end) {
    return Utilities.formatDate(start, tz, 'dd/MM/yyyy') +
      ' s/d ' +
      Utilities.formatDate(addDays_(end, -1), tz, 'dd/MM/yyyy');
  }

  return 'Semua Data';
}


// Sheet MASTER_TYPE_HARGA_THS
const TYPE_HARGA_CONFIG = {
  sheetName: 'MASTER_TYPE_HARGA_THS',
  headers: [
    'TYPE',
    'HARGA_M2_CASH',
    'HARGA_M2_CICILAN',
    'SPARE_DISKON_DEV',
    'STATUS',
    'CATATAN',
    'UPDATED_AT',
    'UPDATED_BY'
  ]
};

// SETUP SHEET MASTER_TYPE_HARGA_THS
function ensureTypeHargaSheet_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(TYPE_HARGA_CONFIG.sheetName);

  if (!sheet) {
    sheet = ss.insertSheet(TYPE_HARGA_CONFIG.sheetName);
  }

  const firstRow = sheet.getRange(1, 1, 1, TYPE_HARGA_CONFIG.headers.length).getValues()[0];
  const hasHeader = firstRow.some(v => String(v || '').trim());

  if (!hasHeader) {
    sheet.getRange(1, 1, 1, TYPE_HARGA_CONFIG.headers.length)
      .setValues([TYPE_HARGA_CONFIG.headers]);
  }

  return sheet;
}

function setupTypeHargaSystem() {
  ensureTypeHargaSheet_();
}


// CRUD MASTER_TYPE_HARGA_THS
function getMasterTypeHarga() {
  const sheet = ensureTypeHargaSheet_();
  const table = getSimpleSheetDataWithRowNumbers_(sheet);

  return table.data
    .filter(row => String(row.TYPE || '').trim())
    .map(row => ({
      rowNumber: row._rowNumber,
      type: row.TYPE || '',
      hargaM2Cash: Number(row.HARGA_M2_CASH || 0),
      hargaM2Cicilan: Number(row.HARGA_M2_CICILAN || 0),
      spareDiskonDev: Number(row.SPARE_DISKON_DEV || 0),
      status: row.STATUS || 'Aktif',
      catatan: row.CATATAN || '',
      updatedAt: row.UPDATED_AT || '',
      updatedBy: row.UPDATED_BY || ''
    }))
    .sort((a, b) => String(a.type).localeCompare(String(b.type)));
}



function saveMasterTypeHarga(payload) {
  payload = payload || {};

  const type = String(payload.type || '').trim();
  if (!type) throw new Error('Type kavling wajib diisi.');

  const hargaM2Cash = Number(payload.hargaM2Cash || 0);
  const hargaM2Cicilan = Number(payload.hargaM2Cicilan || 0);
  const spareDiskonDev = Number(payload.spareDiskonDev || 0);
  const status = String(payload.status || 'Aktif').trim();
  const catatan = String(payload.catatan || '').trim();

  if (hargaM2Cash <= 0) throw new Error('Harga / m² cash wajib lebih dari 0.');
  if (hargaM2Cicilan < 0) throw new Error('Harga / m² cicilan tidak valid.');
  if (spareDiskonDev < 0) throw new Error('Spare diskon tidak valid.');

  const sheet = ensureTypeHargaSheet_();
  const table = getSimpleSheetDataWithRowNumbers_(sheet);

  const existing = table.data.find(row => {
    return String(row.TYPE || '').toLowerCase().trim() === type.toLowerCase();
  });

  const email = Session.getActiveUser().getEmail() || 'system';
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');

  const values = [
    type,
    hargaM2Cash,
    hargaM2Cicilan,
    spareDiskonDev,
    status,
    catatan,
    now,
    email
  ];

  if (existing && existing._rowNumber) {
    sheet.getRange(existing._rowNumber, 1, 1, TYPE_HARGA_CONFIG.headers.length).setValues([values]);
    return { success: true, message: 'Type harga berhasil diperbarui.' };
  }

  sheet.appendRow(values);
  return { success: true, message: 'Type harga berhasil ditambahkan.' };
}

function deleteMasterTypeHarga(type) {
  const targetType = String(type || '').trim();
  if (!targetType) throw new Error('Type tidak valid.');

  const sheet = ensureTypeHargaSheet_();
  const table = getSimpleSheetDataWithRowNumbers_(sheet);

  const existing = table.data.find(row => {
    return String(row.TYPE || '').toLowerCase().trim() === targetType.toLowerCase();
  });

  if (!existing || !existing._rowNumber) {
    throw new Error('Type harga tidak ditemukan.');
  }

  sheet.deleteRow(existing._rowNumber);

  return { success: true, message: 'Type harga berhasil dihapus.' };
}



function parseNumber_(value) {
  if (typeof value === 'number') return value;

  const cleaned = String(value || '')
    .replace(/[^\d,-]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');

  return Number(cleaned || 0);
}


function deleteMasterKavling(idKavling) {
  idKavling = String(idKavling || '').trim();
  if (!idKavling) throw new Error('ID Kavling tidak valid.');

  const transactions = getAllTransactions();

  const hasTransaction = transactions.some(trx => {
    return String(trx.idKavling || trx.ID_KAVLING || '').trim() === idKavling;
  });

  if (hasTransaction) {
    throw new Error('Kavling tidak bisa dihapus karena sudah memiliki histori transaksi.');
  }

  const sheet = getMasterKavlingSheet_();
  const table = getSimpleSheetDataWithRowNumbers_(sheet);

  const row = table.data.find(item => {
    return String(item.ID_KAVLING || item.idKavling || '').trim() === idKavling;
  });

  if (!row || !row._rowNumber) {
    throw new Error('Kavling tidak ditemukan di master.');
  }

  sheet.deleteRow(row._rowNumber);

  return {
    success: true,
    message: 'Kavling berhasil dihapus dari master.'
  };
}


