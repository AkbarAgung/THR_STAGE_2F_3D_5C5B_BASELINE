/**
 * =========================================================
 * 07_HargaDeal_THS.gs
 * Modul Harga Deal & Fee Agency THS
 * ---------------------------------------------------------
 * Flow:
 * - BF = harga deal boleh belum final, pakai pricelist sebagai acuan sementara.
 * - DP / Lunas = harga deal wajib final.
 * - Minimal masuk Nuansa = 80% dari Pricelist / Omset Kotor.
 * - Fee Agency Final = Harga Deal Aktif - Minimal Masuk Nuansa.
 * =========================================================
 */

const HARGA_DEAL_THS_CONFIG = {
  SHEET_LOG_REVISI: 'LOG_REVISI_HARGA_DEAL_THS',
  NUANSA_PERCENT: 0.8,
  AGENCY_PERCENT: 0.2,
  STATUS_BELUM_FINAL: 'Belum Final',
  STATUS_FINAL_SPK: 'Final SPK',
  STATUS_REVISI_DEAL: 'Revisi Deal',
  STATUS_LOCKED: 'Locked'
};

function ensureHargaDealColumnsTHS_() {
  const ss = getSpreadsheet_();
  const sheet = ensureTransaksiSheet_(ss);

  const requiredHeaders = [
    'HARGA_PRICELIST',
    'HARGA_PRICELIST_ACUAN',
    'HARGA_PRICELIST_ORIGINAL',
    'HARGA_PRICELIST_ADJUSTED',

    'SPARE_DISKON_AKTIF',
    'SPARE_DISKON_NOMINAL',
    'CATATAN_SPARE_DISKON',

    'HARGA_DEAL_AKTIF',
    'STATUS_HARGA_DEAL',
    'MINIMAL_MASUK_NUANSA',
    'FEE_AGENCY_MAKS',
    'FEE_AGENCY_FINAL',
    'DISKON_AGENCY',

    'TANGGAL_FINAL_DEAL',
    'ALASAN_DISKON',
    'APPROVED_HARGA_BY',

    'PERSEN_MINIMAL_NUANSA',
    'PERSEN_FEE_AGENCY'
  ];

  ensureColumnsByHeaderTHS_(sheet, requiredHeaders);
  ensureLogRevisiHargaDealSheetTHS_();

  return sheet;
}

function ensureColumnsByHeaderTHS_(sheet, requiredHeaders) {
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0]
    .map(header => normalizeHeader_(header));

  requiredHeaders.forEach(header => {
    if (!headers.includes(header)) {
      sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
    }
  });
}

function ensureLogRevisiHargaDealSheetTHS_() {
  const ss = getSpreadsheet_();
  let sheet = ss.getSheetByName(HARGA_DEAL_THS_CONFIG.SHEET_LOG_REVISI);

  if (!sheet) {
    sheet = ss.insertSheet(HARGA_DEAL_THS_CONFIG.SHEET_LOG_REVISI);
    // sheet.appendRow([
    //   'ID_REVISI',
    //   'TIMESTAMP',
    //   'ID_KAVLING',
    //   'ID_BUYER',
    //   'ID_TRANSAKSI_REFERENSI',
    //   'HARGA_PRICELIST',
    //   'HARGA_DEAL_LAMA',
    //   'HARGA_DEAL_BARU',
    //   'MINIMAL_MASUK_NUANSA',
    //   'FEE_LAMA',
    //   'FEE_BARU',
    //   'SELISIH_DISKON',
    //   'ALASAN_REVISI',
    //   'APPROVED_BY',
    //   'CREATED_BY'
    // ]);

    sheet.appendRow([
      'ID_REVISI',
      'TIMESTAMP',
      'ID_KAVLING',
      'ID_BUYER',
      'ID_TRANSAKSI_REFERENSI',

      'HARGA_PRICELIST',
      'HARGA_DEAL_LAMA',
      'HARGA_DEAL_BARU',
      'MINIMAL_MASUK_NUANSA',

      'FEE_LAMA',
      'FEE_BARU',
      'SELISIH_DISKON',

      'ALASAN_REVISI',
      'APPROVED_BY',
      'CREATED_BY',

      'HARGA_PRICELIST_ORIGINAL',
      'HARGA_PRICELIST_ADJUSTED',
      'SPARE_DISKON_AKTIF',
      'SPARE_DISKON_NOMINAL',
      'CATATAN_SPARE_DISKON'
    ]);
  }

  return sheet;
}

function getHargaPricelistFromMasterRowTHS_(row) {
  if (!row) return 0;

  const hargaMin = Number(row.HARGA_MIN_SETELAH_DISKON || 0);
  const hargaCashDasar = Number(row.HARGA_CASH_DASAR || 0);
  const hargaM2Cash = Number(row.HARGA_M2_CASH || 0);
  const luas = Number(row.LUAS_M2 || 0);

  if (hargaMin > 0) return hargaMin;
  if (hargaCashDasar > 0) return hargaCashDasar;
  if (hargaM2Cash > 0 && luas > 0) return hargaM2Cash * luas;

  return 0;
}

function buildHargaDealComputationTHS_(hargaPricelist, hargaDealAktif) {
  const pricelist = Number(hargaPricelist || 0);
  const deal = Number(hargaDealAktif || 0);

  const minimalNuansa = Math.round(pricelist * HARGA_DEAL_THS_CONFIG.NUANSA_PERCENT);
  const feeMaks = Math.round(pricelist * HARGA_DEAL_THS_CONFIG.AGENCY_PERCENT);

  const diskonAgency = deal > 0
    ? Math.max(pricelist - deal, 0)
    : 0;

  const feeFinal = deal > 0
    ? Math.max(deal - minimalNuansa, 0)
    : 0;

  let statusSimulasi = 'BELUM_FINAL';

  if (deal > 0 && deal < minimalNuansa) {
    statusSimulasi = 'TIDAK_AMAN';
  } else if (deal > 0 && feeFinal <= (feeMaks * 0.25)) {
    statusSimulasi = 'FEE_MENIPIS';
  } else if (deal > 0) {
    statusSimulasi = 'AMAN';
  }

  return {
    hargaPricelist: pricelist,
    hargaDealAktif: deal,
    minimalMasukNuansa: minimalNuansa,
    feeAgencyMaks: feeMaks,
    feeAgencyFinal: feeFinal,
    diskonAgency: diskonAgency,
    statusSimulasi: statusSimulasi
  };
}

function validateHargaDealFinalTHS_(hargaDealFinal, hargaPricelist) {
  const deal = Number(hargaDealFinal || 0);
  const calc = buildHargaDealComputationTHS_(hargaPricelist, deal);

  if (Number(hargaPricelist || 0) <= 0) {
    throw new Error('Harga pricelist kavling belum valid. Cek MASTER_KAVLING_THS.');
  }

  if (deal <= 0) {
    throw new Error('Harga Deal Final wajib diisi saat DP / Lunas / SPK.');
  }

  if (deal < calc.minimalMasukNuansa) {
    throw new Error(
      'Harga Deal Final tidak aman. Minimal masuk Nuansa adalah Rp ' +
      Number(calc.minimalMasukNuansa || 0).toLocaleString('id-ID') +
      '. Harga deal tidak boleh di bawah 80% dari pricelist.'
    );
  }

  return calc;
}

function isHargaDealFinalStatusTHS_(status) {
  const value = String(status || '').trim();

  return [
    HARGA_DEAL_THS_CONFIG.STATUS_FINAL_SPK,
    HARGA_DEAL_THS_CONFIG.STATUS_REVISI_DEAL,
    HARGA_DEAL_THS_CONFIG.STATUS_LOCKED
  ].includes(value);
}

function getHargaDealContextByTransactionTHS(idTransaksi) {
  if (!idTransaksi) {
    throw new Error('ID transaksi kosong.');
  }

  ensureHargaDealColumnsTHS_();

  const transactions = getAllTransactions();
  const trx = transactions.find(row => String(row.idTransaksi || '') === String(idTransaksi || ''));

  if (!trx) {
    throw new Error('Transaksi tidak ditemukan: ' + idTransaksi);
  }

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);
  const table = getSimpleSheetDataWithRowNumbers_(sheet);

  const trxRaw = table.data.find(row => String(row.ID_TRANSAKSI || '') === String(idTransaksi || ''));

  const masterSheet = getMasterKavlingSheet_();
  const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');
  const masterRow = findMasterKavlingRow_(masterSheet, masterTable, trx.idKavling);

  const hargaPricelist =
    Number(trxRaw && trxRaw.HARGA_PRICELIST || 0) ||
    getHargaPricelistFromMasterRowTHS_(masterRow ? masterRow.data : null) ||
    Number(trx.hargaKesepakatan || 0);

  const statusHargaDeal = String(
    trxRaw && trxRaw.STATUS_HARGA_DEAL ||
    HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL
  ).trim();

  const hargaDealAktif =
    Number(trxRaw && trxRaw.HARGA_DEAL_AKTIF || 0) ||
    (isHargaDealFinalStatusTHS_(statusHargaDeal) ? Number(trx.hargaKesepakatan || 0) : 0);

  const calc = buildHargaDealComputationTHS_(hargaPricelist, hargaDealAktif);

  return {
    idTransaksi: trx.idTransaksi,
    idKavling: trx.idKavling,
    blokNoKavling: trx.blokNoKavling,
    namaBuyer: trx.namaBuyer,
    namaAgency: trx.namaAgency || '',
    namaMarketing: trx.namaMarketing || '',
    paymentStatus: trx.paymentStatus || '',
    statusHargaDeal: statusHargaDeal,
    hargaPricelist: calc.hargaPricelist,
    hargaDealAktif: calc.hargaDealAktif,
    minimalMasukNuansa: calc.minimalMasukNuansa,
    feeAgencyMaks: calc.feeAgencyMaks,
    feeAgencyFinal: calc.feeAgencyFinal,
    diskonAgency: calc.diskonAgency,
    statusSimulasi: calc.statusSimulasi
  };
}

function getHargaDealContextByKavlingTHS(idKavling) {
  if (!idKavling) {
    throw new Error('ID kavling kosong.');
  }

  const masterSheet = getMasterKavlingSheet_();
  const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');
  const masterRow = findMasterKavlingRow_(masterSheet, masterTable, idKavling);

  if (!masterRow) {
    throw new Error('Kavling tidak ditemukan: ' + idKavling);
  }

  const hargaPricelist = getHargaPricelistFromMasterRowTHS_(masterRow.data);
  const calc = buildHargaDealComputationTHS_(hargaPricelist, 0);

  return {
    idKavling: idKavling,
    blokNoKavling: buildBlokNoKavling_(masterRow.data.BLOK, masterRow.data.NO_KAVLING),
    type: masterRow.data.TYPE || '',
    luas: Number(masterRow.data.LUAS_M2 || 0),
    statusHargaDeal: HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL,
    hargaPricelist: calc.hargaPricelist,
    minimalMasukNuansa: calc.minimalMasukNuansa,
    feeAgencyMaks: calc.feeAgencyMaks,
    feeAgencyFinal: 0,
    diskonAgency: 0,
    statusSimulasi: 'BELUM_FINAL'
  };
}

function generateHargaDealRevisionIdTHS_() {
  const now = new Date();
  const dateCode = Utilities.formatDate(
    now,
    Session.getScriptTimeZone(),
    'yyyyMMdd-HHmmss'
  );
  const random = Math.floor(Math.random() * 900 + 100);

  return 'REV-HARGA-THS-' + dateCode + '-' + random;
}


/**
 * =========================================================
 * DETAIL KAVLING - HARGA DEAL CONTEXT
 * ---------------------------------------------------------
 * Fungsi ini dipakai frontend Detail Kavling.
 * Sifatnya READ ONLY:
 * - Tidak update transaksi
 * - Tidak update kavling
 * - Tidak membuat log
 *
 * Tujuan:
 * Menampilkan status lifecycle harga deal di Detail Kavling:
 * Belum Final / Final SPK / Revisi Deal / Locked.
 * =========================================================
 */

function getHargaDealDetailByKavlingTHS(idKavling) {
  if (!idKavling) {
    throw new Error('ID kavling kosong.');
  }

  // Pastikan kolom harga deal stage 1 sudah tersedia.
  ensureHargaDealColumnsTHS_();

  const ss = getSpreadsheet_();

  // Ambil data master kavling untuk fallback pricelist.
  const masterSheet = getMasterKavlingSheet_();
  const masterTable = getTableDataAuto_(masterSheet, 'ID_KAVLING');
  const masterRow = findMasterKavlingRow_(masterSheet, masterTable, idKavling);

  if (!masterRow) {
    throw new Error('Kavling tidak ditemukan di MASTER_KAVLING_THS: ' + idKavling);
  }

  const transaksiSheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

  if (!transaksiSheet) {
    const hargaPricelistOnly = getHargaPricelistFromMasterRowTHS_(masterRow.data);
    const calcOnly = buildHargaDealComputationTHS_(hargaPricelistOnly, 0);

    return buildHargaDealDetailResponseTHS_({
      idKavling: idKavling,
      masterRow: masterRow.data,
      latestRow: null,
      hargaPricelist: hargaPricelistOnly,
      hargaDealAktif: 0,
      statusHargaDeal: HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL,
      calc: calcOnly,
      totalBayarApproved: 0,
      jumlahTransaksiApproved: 0
    });
  }

  const transaksiTable = getSimpleSheetDataWithRowNumbers_(transaksiSheet);

  // Ambil transaksi kavling yang masih dihitung sebagai pembayaran valid.
  // Yang ditampilkan di detail ini memakai data Approved agar konsisten dengan Detail Kavling utama.
  const rowsForKavling = transaksiTable.data.filter(row => {
    const sameKavling = String(row.ID_KAVLING || '') === String(idKavling || '');
    const validasi = String(row.VALIDASI_FINANCE || 'Pending').trim();
    const statusTransaksi = String(row.STATUS_TRANSAKSI || '').trim();

    return sameKavling &&
      isCountedPayment_(statusTransaksi) &&
      validasi === 'Approved';
  });

  const hargaPricelist =
    getLastNumberFromRowsTHS_(rowsForKavling, 'HARGA_PRICELIST') ||
    getHargaPricelistFromMasterRowTHS_(masterRow.data);

  if (!rowsForKavling.length) {
    const calcEmpty = buildHargaDealComputationTHS_(hargaPricelist, 0);

    return buildHargaDealDetailResponseTHS_({
      idKavling: idKavling,
      masterRow: masterRow.data,
      latestRow: null,
      hargaPricelist: hargaPricelist,
      hargaDealAktif: 0,
      statusHargaDeal: HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL,
      calc: calcEmpty,
      totalBayarApproved: 0,
      jumlahTransaksiApproved: 0
    });
  }

  const effectiveState = resolveEffectiveHargaDealStateTHS_(rowsForKavling, idKavling);
  const latestRow = effectiveState.referenceRow || effectiveState.latestPaymentRow;
  const statusHargaDeal = effectiveState.effectiveStatus;
  const hargaDealAktif = effectiveState.hargaDealAktif;

  const calc = buildHargaDealComputationTHS_(hargaPricelist, hargaDealAktif);

  const totalBayarApproved = rowsForKavling.reduce((sum, row) => {
    return sum + Number(row.NOMINAL_BAYAR || 0);
  }, 0);

  return buildHargaDealDetailResponseTHS_({
    idKavling: idKavling,
    masterRow: masterRow.data,
    latestRow: latestRow,
    hargaPricelist: hargaPricelist,
    hargaDealAktif: hargaDealAktif,
    statusHargaDeal: statusHargaDeal,
    calc: calc,
    totalBayarApproved: totalBayarApproved,
    jumlahTransaksiApproved: rowsForKavling.length
  });
}


/**
 * =========================================================
 * STAGE 2E.2A.2 — SHARED EFFECTIVE HARGA DEAL RESOLVER
 * ---------------------------------------------------------
 * Satu sumber kebenaran untuk menentukan lifecycle harga deal
 * pada Detail Kavling, dropdown Revisi, dan Submit Revisi.
 *
 * Aturan:
 * - Hanya transaksi Approved yang masih counted.
 * - Void / Refund / Batal / Closed / Mutasi diabaikan melalui
 *   isCountedPayment_().
 * - Urutan memakai timestamp numerik, bukan perbandingan string.
 * - Status terbaru yang eksplisit menjadi status efektif.
 * - Row pembayaran terbaru tetap tersedia sebagai latestPaymentRow.
 * - Locked dipertahankan dan tidak boleh masuk dropdown revisi.
 * =========================================================
 */

function getHargaDealTimestampTHS_(row) {
  if (!row) return 0;

  const values = [row.CREATED_AT, row.TANGGAL_BAYAR];

  for (let i = 0; i < values.length; i++) {
    const value = values[i];

    if (value instanceof Date && !isNaN(value.getTime())) {
      return value.getTime();
    }

    if (typeof value === 'number' && isFinite(value)) {
      return value;
    }

    const text = String(value || '').trim();
    if (!text) continue;

    // Format stabil dari Apps Script / Sheet: yyyy-MM-dd HH:mm:ss
    const stableMatch = text.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/
    );

    if (stableMatch) {
      const year = Number(stableMatch[1]);
      const month = Number(stableMatch[2]) - 1;
      const day = Number(stableMatch[3]);
      const hour = Number(stableMatch[4] || 0);
      const minute = Number(stableMatch[5] || 0);
      const second = Number(stableMatch[6] || 0);
      const date = new Date(year, month, day, hour, minute, second);

      if (!isNaN(date.getTime())) return date.getTime();
    }

    const parsed = new Date(text);
    if (!isNaN(parsed.getTime())) return parsed.getTime();
  }

  return 0;
}


function sortHargaDealRowsNewestTHS_(rows) {
  return (rows || []).slice().sort((a, b) => {
    const timeDiff = getHargaDealTimestampTHS_(b) - getHargaDealTimestampTHS_(a);
    if (timeDiff !== 0) return timeDiff;

    return Number(b._rowNumber || 0) - Number(a._rowNumber || 0);
  });
}


function getLatestHargaDealRowTHS_(rows) {
  const sorted = sortHargaDealRowsNewestTHS_(rows);
  return sorted.length ? sorted[0] : null;
}


function isRecognizedHargaDealStatusTHS_(status) {
  return [
    HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL,
    'Final SPK',
    'Revisi Deal',
    'Locked'
  ].includes(String(status || '').trim());
}


function resolveEffectiveHargaDealStateTHS_(rows, idKavling) {
  const normalizedId = String(idKavling || '').trim();

  const eligibleRows = (rows || []).filter(row => {
    const sameKavling = !normalizedId ||
      String(row.ID_KAVLING || '').trim() === normalizedId;
    const validasiFinance = String(row.VALIDASI_FINANCE || 'Pending').trim();
    const statusTransaksi = String(row.STATUS_TRANSAKSI || '').trim();

    return sameKavling &&
      validasiFinance === 'Approved' &&
      isCountedPayment_(statusTransaksi);
  });

  const sortedRows = sortHargaDealRowsNewestTHS_(eligibleRows);
  const latestPaymentRow = sortedRows.length ? sortedRows[0] : null;

  let effectiveStatusRow = null;
  for (let i = 0; i < sortedRows.length; i++) {
    const status = String(sortedRows[i].STATUS_HARGA_DEAL || '').trim();
    if (isRecognizedHargaDealStatusTHS_(status)) {
      effectiveStatusRow = sortedRows[i];
      break;
    }
  }

  const referenceRow = effectiveStatusRow || latestPaymentRow || null;
  const effectiveStatus = String(
    referenceRow && referenceRow.STATUS_HARGA_DEAL ||
    HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL
  ).trim();

  const hargaDealAktif = Number(
    referenceRow && referenceRow.HARGA_DEAL_AKTIF ||
    (
      isHargaDealFinalStatusTHS_(effectiveStatus)
        ? Number(referenceRow && referenceRow.HARGA_KESEPAKATAN || 0)
        : 0
    ) ||
    0
  );

  return {
    idKavling: normalizedId,
    rows: eligibleRows,
    sortedRows: sortedRows,
    latestPaymentRow: latestPaymentRow,
    effectiveStatusRow: effectiveStatusRow,
    referenceRow: referenceRow,
    effectiveStatus: effectiveStatus,
    hargaDealAktif: hargaDealAktif,
    isRevisable: ['Final SPK', 'Revisi Deal'].includes(effectiveStatus),
    isLocked: effectiveStatus === 'Locked',
    timestamp: referenceRow ? getHargaDealTimestampTHS_(referenceRow) : 0
  };
}


function getEffectiveHargaDealStateTHS_(idKavling) {
  if (!idKavling) {
    throw new Error('ID kavling kosong.');
  }

  ensureHargaDealColumnsTHS_();

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

  if (!sheet) {
    return resolveEffectiveHargaDealStateTHS_([], idKavling);
  }

  const table = getSimpleSheetDataWithRowNumbers_(sheet);
  return resolveEffectiveHargaDealStateTHS_(table.data, idKavling);
}


/**
 * Mengambil nilai angka terakhir dari list row.
 * Dipakai untuk fallback HARGA_PRICELIST kalau latest row kosong.
 */
function getLastNumberFromRowsTHS_(rows, key) {
  if (!rows || !rows.length) return 0;

  const sorted = rows.slice().sort((a, b) => {
    return Number(b._rowNumber || 0) - Number(a._rowNumber || 0);
  });

  for (let i = 0; i < sorted.length; i++) {
    const value = Number(sorted[i][key] || 0);
    if (value > 0) return value;
  }

  return 0;
}


/**
 * Builder response agar frontend lebih mudah baca.
 */
function buildHargaDealDetailResponseTHS_(params) {
  const master = params.masterRow || {};
  const latest = params.latestRow || {};
  const calc = params.calc || {};

  const hargaDealAktif = Number(params.hargaDealAktif || 0);
  const hargaPricelist = Number(params.hargaPricelist || 0);
  const totalBayarApproved = Number(params.totalBayarApproved || 0);

  const hargaPricelistOriginal = Number(
    latest.HARGA_PRICELIST_ORIGINAL ||
    latest.HARGA_PRICELIST_ACUAN ||
    hargaPricelist ||
    0
  );

  const spareDiskonAktif = String(
    latest.SPARE_DISKON_AKTIF ||
    'TIDAK'
  ).trim() === 'YA' ? 'YA' : 'TIDAK';

  const spareDiskonNominal = spareDiskonAktif === 'YA'
    ? Number(latest.SPARE_DISKON_NOMINAL || 0)
    : 0;

  const hargaPricelistAdjusted = Number(
    latest.HARGA_PRICELIST_ADJUSTED ||
    hargaPricelist ||
    Math.max(hargaPricelistOriginal - spareDiskonNominal, 0) ||
    0
  );

  const catatanSpareDiskon = latest.CATATAN_SPARE_DISKON || '';

  const sisaBayarByHargaDeal = hargaDealAktif > 0
    ? Math.max(hargaDealAktif - totalBayarApproved, 0)
    : 0;

  const progressByHargaDeal = hargaDealAktif > 0
    ? totalBayarApproved / hargaDealAktif
    : 0;

  return {
    idKavling: params.idKavling,
    blokNoKavling: buildBlokNoKavling_(master.BLOK, master.NO_KAVLING),
    type: master.TYPE || '',
    luas: Number(master.LUAS_M2 || 0),

    idTransaksiReferensi: latest.ID_TRANSAKSI || '',
    idBuyer: latest.ID_BUYER || '',
    namaBuyer: latest.NAMA_BUYER || '',
    namaAgency: latest.NAMA_AGENCY || '',
    namaMarketing: latest.NAMA_MARKETING || '',

    statusHargaDeal: params.statusHargaDeal || HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL,
    hargaPricelist: hargaPricelist,
    hargaDealAktif: hargaDealAktif,

    hargaPricelistAcuan: hargaPricelistOriginal,
    hargaPricelistOriginal: hargaPricelistOriginal,
    hargaPricelistAdjusted: hargaPricelistAdjusted,

    spareDiskonAktif: spareDiskonAktif,
    spareDiskonNominal: spareDiskonNominal,
    catatanSpareDiskon: catatanSpareDiskon,

    minimalMasukNuansa: Number(calc.minimalMasukNuansa || 0),
    feeAgencyMaks: Number(calc.feeAgencyMaks || 0),
    feeAgencyFinal: Number(calc.feeAgencyFinal || 0),
    diskonAgency: Number(calc.diskonAgency || 0),
    statusSimulasi: calc.statusSimulasi || 'BELUM_FINAL',

    totalBayarApproved: totalBayarApproved,
    sisaBayarByHargaDeal: sisaBayarByHargaDeal,
    progressByHargaDeal: progressByHargaDeal,
    jumlahTransaksiApproved: Number(params.jumlahTransaksiApproved || 0),

    tanggalFinalDeal: formatDateTime_(latest.TANGGAL_FINAL_DEAL),
    alasanDiskon: latest.ALASAN_DISKON || '',
    approvedHargaBy: latest.APPROVED_HARGA_BY || ''
  };
}

/**
 * =========================================================
 * DETAIL BUYER - HARGA DEAL CONTEXT
 * ---------------------------------------------------------
 * Fungsi ini dipakai untuk Stage 2B.
 * Tujuan:
 * - Menampilkan ringkasan harga deal per kavling milik buyer.
 * - Aman karena READ ONLY.
 * - Tidak mengubah transaksi, kavling, buyer, finance, atau log.
 *
 * Catatan:
 * - Data yang dibaca tetap berbasis transaksi Approved.
 * - Cocok untuk buyer yang punya lebih dari 1 kavling.
 * =========================================================
 */

function getHargaDealDetailByBuyerTHS(idBuyer) {
  if (!idBuyer) {
    throw new Error('ID Buyer kosong.');
  }

  ensureHargaDealColumnsTHS_();

  const buyerDetail = getBuyerDetail(idBuyer);
  const kavlings = buyerDetail.kavlings || [];

  const rows = kavlings.map(kav => {
    return getHargaDealDetailByKavlingTHS(kav.idKavling);
  });

  const summary = buildHargaDealBuyerSummaryTHS_(rows);

  return {
    buyer: buyerDetail.buyer,
    summary: summary,
    rows: rows
  };
}


/**
 * Membuat summary khusus harga deal untuk 1 buyer.
 * Ini berbeda dari summary buyer lama karena membedakan:
 * - Pricelist / Omset Kotor
 * - Harga Deal Final
 * - Fee Agency Final
 * - Diskon Agency
 * - Jumlah kavling yang belum final
 */
// function buildHargaDealBuyerSummaryTHS_(rows) {
//   const list = rows || [];

//   const totalKavling = list.length;

//   const totalPricelist = list.reduce((sum, row) => {
//     return sum + Number(row.hargaPricelist || 0);
//   }, 0);

//   const totalMinimalNuansa = list.reduce((sum, row) => {
//     return sum + Number(row.minimalMasukNuansa || 0);
//   }, 0);

//   const totalHargaDealFinal = list.reduce((sum, row) => {
//     return sum + Number(row.hargaDealAktif || 0);
//   }, 0);

//   const totalFeeMaks = list.reduce((sum, row) => {
//     return sum + Number(row.feeAgencyMaks || 0);
//   }, 0);

//   const totalFeeFinal = list.reduce((sum, row) => {
//     return sum + Number(row.feeAgencyFinal || 0);
//   }, 0);

//   const totalDiskonAgency = list.reduce((sum, row) => {
//     return sum + Number(row.diskonAgency || 0);
//   }, 0);

//   const totalMasukApproved = list.reduce((sum, row) => {
//     return sum + Number(row.totalBayarApproved || 0);
//   }, 0);

//   const belumFinalCount = list.filter(row => {
//     return String(row.statusHargaDeal || '') === HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL;
//   }).length;

//   const finalCount = list.filter(row => {
//     return isHargaDealFinalStatusTHS_(row.statusHargaDeal);
//   }).length;

//   const lockedCount = list.filter(row => {
//     return String(row.statusHargaDeal || '') === HARGA_DEAL_THS_CONFIG.STATUS_LOCKED;
//   }).length;

//   const tidakAmanCount = list.filter(row => {
//     return String(row.statusSimulasi || '') === 'TIDAK_AMAN';
//   }).length;

//   const feeMenipisCount = list.filter(row => {
//     return String(row.statusSimulasi || '') === 'FEE_MENIPIS';
//   }).length;

//   return {
//     totalKavling: totalKavling,
//     totalPricelist: totalPricelist,
//     totalMinimalNuansa: totalMinimalNuansa,
//     totalHargaDealFinal: totalHargaDealFinal,
//     totalFeeMaks: totalFeeMaks,
//     totalFeeFinal: totalFeeFinal,
//     totalDiskonAgency: totalDiskonAgency,
//     totalMasukApproved: totalMasukApproved,
//     belumFinalCount: belumFinalCount,
//     finalCount: finalCount,
//     lockedCount: lockedCount,
//     tidakAmanCount: tidakAmanCount,
//     feeMenipisCount: feeMenipisCount
//   };
// }

function buildHargaDealBuyerSummaryTHS_(rows) {
  const list = rows || [];

  const totalKavling = list.length;

  const finalRows = list.filter(row => {
    return isHargaDealFinalStatusTHS_(row.statusHargaDeal);
  });

  const belumFinalRows = list.filter(row => {
    return String(row.statusHargaDeal || '') === HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL;
  });

  const lockedRows = list.filter(row => {
    return String(row.statusHargaDeal || '') === HARGA_DEAL_THS_CONFIG.STATUS_LOCKED;
  });

  const totalPricelistOriginal = list.reduce((sum, row) => {
    return sum + Number(
      row.hargaPricelistOriginal ||
      row.hargaPricelistAcuan ||
      row.hargaPricelist ||
      0
    );
  }, 0);

  const totalSpareDiskon = list.reduce((sum, row) => {
    const aktif = String(row.spareDiskonAktif || 'TIDAK').trim() === 'YA';
    return sum + (aktif ? Number(row.spareDiskonNominal || 0) : 0);
  }, 0);

  const totalPricelistAdjusted = list.reduce((sum, row) => {
    const original = Number(
      row.hargaPricelistOriginal ||
      row.hargaPricelistAcuan ||
      row.hargaPricelist ||
      0
    );

    const spare = String(row.spareDiskonAktif || 'TIDAK').trim() === 'YA'
      ? Number(row.spareDiskonNominal || 0)
      : 0;

    return sum + Number(
      row.hargaPricelistAdjusted ||
      row.hargaPricelist ||
      Math.max(original - spare, 0) ||
      0
    );
  }, 0);

  // Hanya harga deal yang sudah resmi final
  const totalHargaDealFinal = finalRows.reduce((sum, row) => {
    return sum + Number(row.hargaDealAktif || 0);
  }, 0);

  // Estimasi tagihan semua kavling:
  // kalau sudah final pakai hargaDealAktif,
  // kalau belum final pakai adjusted sebagai estimasi sementara.
  const totalEstimasiTagihanBuyer = list.reduce((sum, row) => {
    const isFinal = isHargaDealFinalStatusTHS_(row.statusHargaDeal);
    const adjusted = Number(
      row.hargaPricelistAdjusted ||
      row.hargaPricelist ||
      0
    );

    return sum + (
      isFinal
        ? Number(row.hargaDealAktif || 0)
        : adjusted
    );
  }, 0);

  const totalMinimalNuansa = list.reduce((sum, row) => {
    return sum + Number(row.minimalMasukNuansa || 0);
  }, 0);

  const totalFeeMaks = list.reduce((sum, row) => {
    return sum + Number(row.feeAgencyMaks || 0);
  }, 0);

  // Fee final hanya untuk row final
  const totalFeeFinal = finalRows.reduce((sum, row) => {
    return sum + Number(row.feeAgencyFinal || 0);
  }, 0);

  const totalDiskonAgencyFinal = finalRows.reduce((sum, row) => {
    return sum + Number(row.diskonAgency || 0);
  }, 0);

  const totalDiskonAgencyEstimasi = Math.max(
    totalPricelistAdjusted - totalEstimasiTagihanBuyer,
    0
  );

  const totalMasukApproved = list.reduce((sum, row) => {
    return sum + Number(row.totalBayarApproved || 0);
  }, 0);

  const totalSisaFinal = totalHargaDealFinal > 0
    ? Math.max(totalHargaDealFinal - totalMasukApproved, 0)
    : 0;

  const totalSisaEstimasi = totalEstimasiTagihanBuyer > 0
    ? Math.max(totalEstimasiTagihanBuyer - totalMasukApproved, 0)
    : 0;

  const progressFinal = totalHargaDealFinal > 0
    ? Math.min(Math.round((totalMasukApproved / totalHargaDealFinal) * 100), 100)
    : 0;

  const progressEstimasi = totalEstimasiTagihanBuyer > 0
    ? Math.min(Math.round((totalMasukApproved / totalEstimasiTagihanBuyer) * 100), 100)
    : 0;

  const tidakAmanCount = list.filter(row => {
    return String(row.statusSimulasi || '') === 'TIDAK_AMAN';
  }).length;

  const feeMenipisCount = list.filter(row => {
    return String(row.statusSimulasi || '') === 'FEE_MENIPIS';
  }).length;

  return {
    totalKavling: totalKavling,

    finalCount: finalRows.length,
    belumFinalCount: belumFinalRows.length,
    lockedCount: lockedRows.length,

    totalPricelist: totalPricelistAdjusted,
    totalPricelistOriginal: totalPricelistOriginal,
    totalSpareDiskon: totalSpareDiskon,
    totalPricelistAdjusted: totalPricelistAdjusted,

    totalMinimalNuansa: totalMinimalNuansa,
    totalFeeMaks: totalFeeMaks,

    totalHargaDealFinal: totalHargaDealFinal,
    totalEstimasiTagihanBuyer: totalEstimasiTagihanBuyer,

    totalFeeFinal: totalFeeFinal,
    totalDiskonAgency: totalDiskonAgencyFinal,
    totalDiskonAgencyFinal: totalDiskonAgencyFinal,
    totalDiskonAgencyEstimasi: totalDiskonAgencyEstimasi,

    totalMasukApproved: totalMasukApproved,
    totalSisaFinal: totalSisaFinal,
    totalSisaEstimasi: totalSisaEstimasi,

    progressFinal: progressFinal,
    progressEstimasi: progressEstimasi,

    tidakAmanCount: tidakAmanCount,
    feeMenipisCount: feeMenipisCount
  };
}


/**
 * =========================================================
 * STAGE 3A - REVISI HARGA DEAL
 * ---------------------------------------------------------
 * Tujuan:
 * - Revisi harga deal setelah DP / SPK.
 * - Tidak boleh untuk Belum Final.
 * - Tidak boleh untuk Locked / Lunas pada Stage 3A.
 * - Harga deal baru tidak boleh < Minimal Masuk Nuansa 80%.
 * - Simpan log ke LOG_REVISI_HARGA_DEAL_THS.
 * =========================================================
 */


/**
 * Mengambil daftar kavling yang boleh direvisi harga deal-nya.
 * Hanya status harga:
 * - Final SPK
 * - Revisi Deal
 *
 * Locked tidak ditampilkan dulu untuk Stage 3A.
 */
function getRevisiHargaDealOptionsTHS() {
  ensureHargaDealColumnsTHS_();

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

  if (!sheet) return [];

  const table = getSimpleSheetDataWithRowNumbers_(sheet);
  const grouped = {};

  table.data.forEach(row => {
    const idKavling = String(row.ID_KAVLING || '').trim();
    if (!idKavling) return;

    if (!grouped[idKavling]) grouped[idKavling] = [];
    grouped[idKavling].push(row);
  });

  return Object.keys(grouped)
    .map(idKavling => resolveEffectiveHargaDealStateTHS_(grouped[idKavling], idKavling))
    .filter(state => state.isRevisable && state.referenceRow)
    .map(state => {
      const row = state.referenceRow;
      const hargaPricelist =
        Number(row.HARGA_PRICELIST || 0) ||
        getLastNumberFromRowsTHS_(state.rows, 'HARGA_PRICELIST');
      const hargaDealAktif = state.hargaDealAktif;
      const calc = buildHargaDealComputationTHS_(hargaPricelist, hargaDealAktif);

      return {
        idKavling: row.ID_KAVLING || state.idKavling || '',
        idBuyer: row.ID_BUYER || '',
        idTransaksi: row.ID_TRANSAKSI || '',
        blokNoKavling: buildBlokNoKavling_(row.BLOK, row.NO_KAVLING),
        namaBuyer: row.NAMA_BUYER || '',
        namaAgency: row.NAMA_AGENCY || '',
        namaMarketing: row.NAMA_MARKETING || '',
        statusHargaDeal: state.effectiveStatus,
        paymentStatus: row.PAYMENT_STATUS || '',
        hargaPricelist: hargaPricelist,
        hargaDealAktif: hargaDealAktif,
        minimalMasukNuansa: calc.minimalMasukNuansa,
        feeAgencyFinal: calc.feeAgencyFinal,
        diskonAgency: calc.diskonAgency,
        rawSearchText: [
          row.ID_KAVLING,
          buildBlokNoKavling_(row.BLOK, row.NO_KAVLING),
          row.NAMA_BUYER,
          row.NAMA_AGENCY,
          row.NAMA_MARKETING,
          state.effectiveStatus,
          row.PAYMENT_STATUS
        ].join(' ').toLowerCase()
      };
    })
    .sort((a, b) => {
      return String(a.blokNoKavling || '').localeCompare(String(b.blokNoKavling || ''));
    });
}


/**
 * Mengambil detail harga deal untuk 1 kavling sebelum direvisi.
 */
function getRevisiHargaDealContextTHS(idKavling) {
  if (!idKavling) {
    throw new Error('ID kavling kosong.');
  }

  const detail = getHargaDealDetailByKavlingTHS(idKavling);

  const statusHargaDeal = String(detail.statusHargaDeal || '').trim();

  if (!['Final SPK', 'Revisi Deal'].includes(statusHargaDeal)) {
    throw new Error(
      'Harga deal kavling ini belum bisa direvisi. Status saat ini: ' +
      (statusHargaDeal || 'Belum Final') +
      '. Revisi hanya untuk Final SPK / Revisi Deal.'
    );
  }

  return detail;
}


/**
 * Submit revisi harga deal.
 *
 * payload:
 * {
 *   idKavling,
 *   hargaDealBaru,
 *   alasanRevisi,
 *   approvedBy
 * }
 */
function submitRevisiHargaDealTHS(payload) {
  if (!payload) {
    throw new Error('Payload revisi harga deal kosong.');
  }

  const idKavling = String(payload.idKavling || '').trim();
  // const hargaDealBaru = Number(payload.hargaDealBaru || 0);
  let hargaDealBaru = Number(payload.hargaDealBaru || 0);
  const alasanRevisi = String(payload.alasanRevisi || '').trim();
  const approvedBy = String(payload.approvedBy || '').trim();

  if (!idKavling) {
    throw new Error('Kavling wajib dipilih.');
  }

  if (hargaDealBaru <= 0) {
    throw new Error('Harga deal baru wajib diisi.');
  }

  if (!alasanRevisi) {
    throw new Error('Alasan revisi wajib diisi.');
  }

  if (!approvedBy) {
    throw new Error('Approved By wajib diisi.');
  }

  ensureHargaDealColumnsTHS_();

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    const ss = getSpreadsheet_();
    const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

    if (!sheet) {
      throw new Error('Sheet transaksi belum tersedia.');
    }

    const table = getSimpleSheetDataWithRowNumbers_(sheet);

    const effectiveState = resolveEffectiveHargaDealStateTHS_(table.data, idKavling);
    const rowsForKavling = effectiveState.rows;
    const latestRow = effectiveState.referenceRow;
    const statusHargaDealLama = effectiveState.effectiveStatus;

    if (!latestRow || !rowsForKavling.length) {
      throw new Error('Data transaksi Approved aktif untuk kavling ini tidak ditemukan.');
    }

    if (effectiveState.isLocked) {
      throw new Error('Harga deal sudah Locked / Lunas. Stage 3A belum mengizinkan revisi harga setelah locked.');
    }

    if (!effectiveState.isRevisable) {
      throw new Error(
        'Tidak ada status harga Final SPK / Revisi Deal yang efektif untuk kavling ini. Status saat ini: ' +
        (statusHargaDealLama || 'Belum Final') + '.'
      );
    }

    // =====================================================
    // R8E-1C - Preserve Spare Diskon saat Revisi Harga Deal
    // =====================================================
    const hargaPricelistOriginal =
      Number(
        latestRow.HARGA_PRICELIST_ORIGINAL ||
        latestRow.HARGA_PRICELIST_ACUAN ||
        latestRow.HARGA_PRICELIST ||
        0
      );

    const hasPayloadSpareAktif = Object.prototype.hasOwnProperty.call(payload, 'spareDiskonAktif');
    const hasPayloadSpareNominal = Object.prototype.hasOwnProperty.call(payload, 'spareDiskonNominal');
    const hasPayloadCatatanSpare = Object.prototype.hasOwnProperty.call(payload, 'catatanSpareDiskon');

    const spareDiskonAktifSubmit = hasPayloadSpareAktif
      ? String(payload.spareDiskonAktif || 'TIDAK').trim()
      : String(latestRow.SPARE_DISKON_AKTIF || 'TIDAK').trim();

    const spareDiskonNominalSubmit = hasPayloadSpareNominal
      ? Number(payload.spareDiskonNominal || 0)
      : Number(latestRow.SPARE_DISKON_NOMINAL || 0);

    const catatanSpareDiskonSubmit = hasPayloadCatatanSpare
      ? String(payload.catatanSpareDiskon || '').trim()
      : String(latestRow.CATATAN_SPARE_DISKON || '').trim();

    const spareDiskonCalc = buildSpareDiskonComputationTHS_({
      hargaPricelistOriginal: hargaPricelistOriginal,
      spareDiskonAktif: spareDiskonAktifSubmit,
      spareDiskonNominal: spareDiskonNominalSubmit
    });

    // Dalam flow kita, HARGA_PRICELIST untuk hitung 80/20 = adjusted.
    // Jadi saat revisi mengubah Spare Diskon, angka adjusted wajib dihitung ulang dari payload terbaru.
    const hargaPricelist = spareDiskonCalc.hargaPricelistAdjusted;

    const hargaDealLama =
      Number(latestRow.HARGA_DEAL_AKTIF || 0) ||
      Number(latestRow.HARGA_KESEPAKATAN || 0);

    // R8E-1H - Spare Diskon wajib mengurangi Harga Deal Aktif.
    // Jika operator mengaktifkan / mengubah Spare Diskon tetapi hargaDealBaru
    // masih sama dengan harga deal lama atau masih sama dengan original,
    // sistem otomatis menurunkan harga deal baru ke adjusted.
    const hargaPricelistAdjusted = Number(spareDiskonCalc.hargaPricelistAdjusted || 0);
    const spareDiskonAktifBaru = String(spareDiskonCalc.spareDiskonAktif || 'TIDAK').trim() === 'YA';
    const spareDiskonNominalBaru = Number(spareDiskonCalc.spareDiskonNominal || 0);

    const hargaDealBaruMasihHargaLama =
      Number(hargaDealBaru || 0) === Number(hargaDealLama || 0);

    const hargaDealBaruMasihOriginal =
      Number(hargaDealBaru || 0) === Number(spareDiskonCalc.hargaPricelistOriginal || 0);

    if (
      spareDiskonAktifBaru &&
      spareDiskonNominalBaru > 0 &&
      hargaPricelistAdjusted > 0 &&
      (hargaDealBaruMasihHargaLama || hargaDealBaruMasihOriginal)
    ) {
      hargaDealBaru = hargaPricelistAdjusted;
    }

    if (hargaPricelist <= 0) {
      throw new Error('Harga pricelist tidak valid. Cek data transaksi / master kavling.');
    }

    if (hargaDealLama <= 0) {
      throw new Error('Harga deal lama tidak valid. Tidak bisa melakukan revisi.');
    }

    const calcLama = buildHargaDealComputationTHS_(hargaPricelist, hargaDealLama);

    // Validasi utama: harga baru wajib aman untuk Nuansa.
    const calcBaru = validateHargaDealFinalTHS_(hargaDealBaru, hargaPricelist);

    const feeLama = Number(calcLama.feeAgencyFinal || 0);
    const feeBaru = Number(calcBaru.feeAgencyFinal || 0);
    const selisihDiskon = Math.max(hargaDealLama - hargaDealBaru, 0);

    const headers = table.headers;

    updateTransactionHargaDealRowTHS_(sheet, headers, latestRow._rowNumber, {
      hargaKesepakatan: hargaDealBaru,

      // hargaPricelist: hargaPricelist,
      // hargaPricelistAcuan: spareDiskonCalc.hargaPricelistOriginal,
      // hargaPricelistOriginal: spareDiskonCalc.hargaPricelistOriginal,
      // hargaPricelistAdjusted: spareDiskonCalc.hargaPricelistAdjusted,

      hargaPricelist: hargaPricelist,
      hargaPricelistAcuan: spareDiskonCalc.hargaPricelistAdjusted,
      hargaPricelistOriginal: spareDiskonCalc.hargaPricelistOriginal,
      hargaPricelistAdjusted: spareDiskonCalc.hargaPricelistAdjusted,

      persenMinimalNuansa: 80,
      persenFeeAgency: 20,

      spareDiskonAktif: spareDiskonCalc.spareDiskonAktif,
      spareDiskonNominal: spareDiskonCalc.spareDiskonNominal,
      catatanSpareDiskon: catatanSpareDiskonSubmit,

      hargaDealAktif: hargaDealBaru,
      statusHargaDeal: HARGA_DEAL_THS_CONFIG.STATUS_REVISI_DEAL,
      minimalMasukNuansa: calcBaru.minimalMasukNuansa,
      feeAgencyMaks: calcBaru.feeAgencyMaks,
      feeAgencyFinal: calcBaru.feeAgencyFinal,
      diskonAgency: calcBaru.diskonAgency,
      alasanDiskon: alasanRevisi,
      approvedHargaBy: approvedBy,
      tanggalFinalDeal: new Date()
    });

    appendLogRevisiHargaDealTHS_({
      idKavling: idKavling,
      idBuyer: latestRow.ID_BUYER || '',
      idTransaksiReferensi: latestRow.ID_TRANSAKSI || '',
      hargaPricelist: hargaPricelist,
      hargaDealLama: hargaDealLama,
      hargaDealBaru: hargaDealBaru,
      minimalMasukNuansa: calcBaru.minimalMasukNuansa,
      feeLama: feeLama,
      feeBaru: feeBaru,
      selisihDiskon: selisihDiskon,
      alasanRevisi: alasanRevisi,
      approvedBy: approvedBy,

      hargaPricelistOriginal: spareDiskonCalc.hargaPricelistOriginal,
      hargaPricelistAdjusted: spareDiskonCalc.hargaPricelistAdjusted,

      spareDiskonAktif: spareDiskonCalc.spareDiskonAktif,
      spareDiskonNominal: spareDiskonCalc.spareDiskonNominal,
      catatanSpareDiskon: catatanSpareDiskonSubmit
    });

    return {
      success: true,
      message: 'Revisi harga deal berhasil disimpan.',
      idKavling: idKavling,
      idTransaksiReferensi: latestRow.ID_TRANSAKSI || '',
      hargaDealLama: hargaDealLama,
      hargaDealBaru: hargaDealBaru,
      minimalMasukNuansa: calcBaru.minimalMasukNuansa,
      feeLama: feeLama,
      feeBaru: feeBaru,
      selisihDiskon: selisihDiskon,
      // diskonAgency: calcBaru.diskonAgency

      diskonAgency: calcBaru.diskonAgency,

      hargaPricelistOriginal: spareDiskonCalc.hargaPricelistOriginal,
      hargaPricelistAdjusted: spareDiskonCalc.hargaPricelistAdjusted,
      spareDiskonAktif: spareDiskonCalc.spareDiskonAktif,
      spareDiskonNominal: spareDiskonCalc.spareDiskonNominal,
      catatanSpareDiskon: catatanSpareDiskonSubmit
    };

  } catch (err) {
    throw new Error(err.message);
  } finally {
    lock.releaseLock();
  }
}


/**
 * Update kolom harga deal pada row transaksi terbaru.
 * Sengaja dipisah agar submitRevisiHargaDealTHS lebih mudah dibaca.
 */
function updateTransactionHargaDealRowTHS_(sheet, headers, rowNumber, data) {
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_KESEPAKATAN', data.hargaKesepakatan);

  // R8E-1C - Preserve Spare Diskon & adjusted pricelist
  // setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_PRICELIST', data.hargaPricelist);
  // setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_PRICELIST_ORIGINAL', data.hargaPricelistOriginal);
  // setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_PRICELIST_ADJUSTED', data.hargaPricelistAdjusted);

  setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_PRICELIST', data.hargaPricelist);
  // setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_PRICELIST_ACUAN', data.hargaPricelistAcuan || data.hargaPricelistOriginal || data.hargaPricelist);

  setCellByHeaderTHS_(
    sheet,
    headers,
    rowNumber,
    'HARGA_PRICELIST_ACUAN',
    data.hargaPricelistAcuan ||
    data.hargaPricelistAdjusted ||
    data.hargaPricelist ||
    data.hargaPricelistOriginal
  );

  setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_PRICELIST_ORIGINAL', data.hargaPricelistOriginal);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_PRICELIST_ADJUSTED', data.hargaPricelistAdjusted);

  setCellByHeaderTHS_(sheet, headers, rowNumber, 'SPARE_DISKON_AKTIF', data.spareDiskonAktif);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'SPARE_DISKON_NOMINAL', data.spareDiskonNominal);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'CATATAN_SPARE_DISKON', data.catatanSpareDiskon);

  setCellByHeaderTHS_(sheet, headers, rowNumber, 'HARGA_DEAL_AKTIF', data.hargaDealAktif);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'STATUS_HARGA_DEAL', data.statusHargaDeal);

  // setCellByHeaderTHS_(sheet, headers, rowNumber, 'MINIMAL_MASUK_NUANSA', data.minimalMasukNuansa);
  // setCellByHeaderTHS_(sheet, headers, rowNumber, 'FEE_AGENCY_MAKS', data.feeAgencyMaks);

  setCellByHeaderTHS_(sheet, headers, rowNumber, 'MINIMAL_MASUK_NUANSA', data.minimalMasukNuansa);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'PERSEN_MINIMAL_NUANSA', data.persenMinimalNuansa || 80);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'FEE_AGENCY_MAKS', data.feeAgencyMaks);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'PERSEN_FEE_AGENCY', data.persenFeeAgency || 20);

  setCellByHeaderTHS_(sheet, headers, rowNumber, 'FEE_AGENCY_FINAL', data.feeAgencyFinal);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'DISKON_AGENCY', data.diskonAgency);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'TANGGAL_FINAL_DEAL', data.tanggalFinalDeal);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'ALASAN_DISKON', data.alasanDiskon);
  setCellByHeaderTHS_(sheet, headers, rowNumber, 'APPROVED_HARGA_BY', data.approvedHargaBy);
}


/**
 * Set cell berdasarkan nama header.
 */
function setCellByHeaderTHS_(sheet, headers, rowNumber, headerName, value) {
  const col = headers.indexOf(headerName) + 1;

  if (col <= 0) {
    throw new Error('Kolom ' + headerName + ' tidak ditemukan di sheet ' + sheet.getName());
  }

  sheet.getRange(rowNumber, col).setValue(value);
}


/**
 * Simpan log revisi ke LOG_REVISI_HARGA_DEAL_THS.
 */
function appendLogRevisiHargaDealTHS_(data) {
  const sheet = ensureLogRevisiHargaDealSheetTHS_();
  const now = new Date();

  // sheet.appendRow([
  //   generateHargaDealRevisionIdTHS_(),
  //   now,
  //   data.idKavling || '',
  //   data.idBuyer || '',
  //   data.idTransaksiReferensi || '',
  //   data.hargaPricelist || 0,
  //   data.hargaDealLama || 0,
  //   data.hargaDealBaru || 0,
  //   data.minimalMasukNuansa || 0,
  //   data.feeLama || 0,
  //   data.feeBaru || 0,
  //   data.selisihDiskon || 0,
  //   data.alasanRevisi || '',
  //   data.approvedBy || '',
  //   Session.getActiveUser().getEmail() || 'operator'
  // ]);

  sheet.appendRow([
    generateHargaDealRevisionIdTHS_(),
    now,
    data.idKavling || '',
    data.idBuyer || '',
    data.idTransaksiReferensi || '',
    data.hargaPricelist || 0,
    data.hargaDealLama || 0,
    data.hargaDealBaru || 0,
    data.minimalMasukNuansa || 0,
    data.feeLama || 0,
    data.feeBaru || 0,
    data.selisihDiskon || 0,
    data.alasanRevisi || '',
    data.approvedBy || '',
    Session.getActiveUser().getEmail() || 'operator',

    data.hargaPricelistOriginal || 0,
    data.hargaPricelistAdjusted || 0,
    data.spareDiskonAktif || 'TIDAK',
    data.spareDiskonNominal || 0,
    data.catatanSpareDiskon || ''
  ]);

}

/**
 * =========================================================
 * STAGE 4 - AGENCY FEE CONTEXT MAP
 * ---------------------------------------------------------
 * Dipakai oleh Dashboard Agency.
 *
 * Tujuan:
 * Membuat peta harga deal per kavling supaya Dashboard Agency
 * tidak lagi memakai fee 20% mentah saja.
 *
 * Output utama per kavling:
 * - hargaPricelist
 * - minimalMasukNuansa
 * - feeAgencyMaks
 * - hargaDealAktif
 * - feeAgencyFinal
 * - diskonAgency
 * - statusHargaDeal
 * =========================================================
 */

function buildAgencyFeeContextMapTHS_(idKavlingList) {
  ensureHargaDealColumnsTHS_();

  const ids = {};
  (idKavlingList || []).forEach(id => {
    if (id) ids[String(id).trim()] = true;
  });

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(TRANSACTION_CONFIG.SHEET_TRANSAKSI);

  if (!sheet) return {};

  const table = getSimpleSheetDataWithRowNumbers_(sheet);
  const map = {};

  table.data.forEach(row => {
    const idKavling = String(row.ID_KAVLING || '').trim();
    if (!idKavling) return;

    // Jika id list dikirim, hanya proses kavling yang relevan.
    if (Object.keys(ids).length && !ids[idKavling]) return;

    const statusTransaksi = String(row.STATUS_TRANSAKSI || '').trim();
    const validasiFinance = String(row.VALIDASI_FINANCE || 'Pending').trim();

    // Fee final hanya basis data resmi Approved + transaksi yang masih dihitung.
    if (!isCountedPayment_(statusTransaksi)) return;
    if (validasiFinance !== 'Approved') return;

    const currentDate = String(row.CREATED_AT || row.TANGGAL_BAYAR || '');
    const existingDate = map[idKavling]
      ? String(map[idKavling]._sourceDate || '')
      : '';

    if (!map[idKavling] || currentDate >= existingDate) {
      const hargaPricelist = Number(row.HARGA_PRICELIST || 0) || Number(row.HARGA_KESEPAKATAN || 0);
      const statusHargaDeal = String(row.STATUS_HARGA_DEAL || HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL).trim();

      const isFinal = isHargaDealFinalStatusTHS_(statusHargaDeal);
      const hargaDealAktif = isFinal
        ? (Number(row.HARGA_DEAL_AKTIF || 0) || Number(row.HARGA_KESEPAKATAN || 0))
        : 0;

      const calc = buildHargaDealComputationTHS_(hargaPricelist, hargaDealAktif);

      map[idKavling] = {
        idKavling: idKavling,
        idTransaksiReferensi: row.ID_TRANSAKSI || '',
        statusHargaDeal: statusHargaDeal,
        isHargaDealFinal: isFinal,

        hargaPricelist: Number(calc.hargaPricelist || 0),
        minimalMasukNuansa: Number(calc.minimalMasukNuansa || 0),
        feeAgencyMaks: Number(calc.feeAgencyMaks || 0),

        hargaDealAktif: isFinal ? Number(calc.hargaDealAktif || 0) : 0,
        feeAgencyFinal: isFinal ? Number(calc.feeAgencyFinal || 0) : 0,
        diskonAgency: isFinal ? Number(calc.diskonAgency || 0) : 0,

        _sourceDate: currentDate,
        _rowNumber: row._rowNumber
      };
    }
  });

  return map;
}


function getFallbackAgencyFeeContextTHS_(trx) {
  const harga = Number(trx.hargaKesepakatan || 0);
  const calc = buildHargaDealComputationTHS_(harga, 0);

  return {
    idKavling: trx.idKavling || '',
    idTransaksiReferensi: trx.idTransaksi || '',
    statusHargaDeal: HARGA_DEAL_THS_CONFIG.STATUS_BELUM_FINAL,
    isHargaDealFinal: false,

    hargaPricelist: Number(calc.hargaPricelist || 0),
    minimalMasukNuansa: Number(calc.minimalMasukNuansa || 0),
    feeAgencyMaks: Number(calc.feeAgencyMaks || 0),

    hargaDealAktif: 0,
    feeAgencyFinal: 0,
    diskonAgency: 0
  };
}


// =========================================================
// SPARE DISKON HELPER - THS
// Dipakai submitTransaksi / harga deal computation
// =========================================================

function isSpareDiskonAktifTHS_(value) {
  const text = String(value || '').trim().toLowerCase();

  return [
    'ya',
    'yes',
    'true',
    '1',
    'on',
    'aktif'
  ].includes(text);
}

function buildSpareDiskonComputationTHS_(params) {
  params = params || {};

  const hargaPricelistOriginal = Number(params.hargaPricelistOriginal || 0);
  const spareDiskonAktif = isSpareDiskonAktifTHS_(params.spareDiskonAktif);
  const spareDiskonInput = Number(params.spareDiskonNominal || 0);

  if (hargaPricelistOriginal <= 0) {
    throw new Error('Harga pricelist original belum valid. Cek data Master Kavling.');
  }

  if (spareDiskonInput < 0) {
    throw new Error('Spare Diskon tidak boleh negatif.');
  }

  const spareDiskonNominal = spareDiskonAktif ? spareDiskonInput : 0;

  if (spareDiskonNominal > hargaPricelistOriginal) {
    throw new Error('Spare Diskon tidak boleh lebih besar dari Harga Pricelist Original.');
  }

  const hargaPricelistAdjusted = Math.max(
    hargaPricelistOriginal - spareDiskonNominal,
    0
  );

  return {
    spareDiskonAktif: spareDiskonAktif ? 'YA' : 'TIDAK',
    spareDiskonNominal: spareDiskonNominal,
    hargaPricelistOriginal: hargaPricelistOriginal,
    hargaPricelistAdjusted: hargaPricelistAdjusted
  };
}

/**
 * Diagnostic read-only Stage 2E.2A.2.
 * Tidak melakukan write ke database.
 */
function diagnoseEffectiveHargaDealStateTHS(idKavling) {
  const state = getEffectiveHargaDealStateTHS_(idKavling);

  const rows = state.sortedRows.map(row => ({
    rowNumber: Number(row._rowNumber || 0),
    idTransaksi: row.ID_TRANSAKSI || '',
    createdAt: row.CREATED_AT || '',
    tanggalBayar: row.TANGGAL_BAYAR || '',
    timestamp: getHargaDealTimestampTHS_(row),
    statusTransaksi: row.STATUS_TRANSAKSI || '',
    validasiFinance: row.VALIDASI_FINANCE || '',
    paymentStatus: row.PAYMENT_STATUS || '',
    statusHargaDeal: row.STATUS_HARGA_DEAL || '',
    hargaDealAktif: Number(row.HARGA_DEAL_AKTIF || 0),
    isReferenceRow: state.referenceRow === row,
    isLatestPaymentRow: state.latestPaymentRow === row
  }));

  const result = {
    success: true,
    stage: '2E.2A.2',
    idKavling: state.idKavling,
    effectiveStatus: state.effectiveStatus,
    hargaDealAktif: state.hargaDealAktif,
    isRevisable: state.isRevisable,
    isLocked: state.isLocked,
    referenceRowNumber: state.referenceRow ? Number(state.referenceRow._rowNumber || 0) : 0,
    latestPaymentRowNumber: state.latestPaymentRow ? Number(state.latestPaymentRow._rowNumber || 0) : 0,
    rowCount: rows.length,
    rows: rows
  };

  console.log(JSON.stringify(result, null, 2));
  return result;
}


function testSharedEffectiveHargaDealResolverTHS() {
  const ids = ['E-4', 'B-16', 'B-3', 'B-4', 'A-17', 'C-10'];
  const results = ids.map(id => {
    try {
      return diagnoseEffectiveHargaDealStateTHS(id);
    } catch (error) {
      return {
        success: false,
        idKavling: id,
        error: String(error && error.message || error)
      };
    }
  });

  const summary = {
    success: results.every(item => item.success),
    stage: '2E.2A.2',
    version: '2E.2A.2-shared-effective-harga-deal-resolver-v1',
    testedIds: ids,
    results: results
  };

  console.log(JSON.stringify(summary, null, 2));
  return summary;
}

