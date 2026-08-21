/**
 * =========================================================
 * 06_Report_Managerial_THS.gs
 * Export PDF Managerial THS - aman untuk Sistem Admin THS V3
 * ---------------------------------------------------------
 * Cara pakai:
 * 1) Buat file Apps Script baru: 06_Report_Managerial_THS.gs
 * 2) Copy semua isi file ini ke sana
 * 3) Buat file HTML baru: PDF_Managerial_THS.html
 * 4) Tempel tombol + JS snippet ke Index.html
 *
 * Catatan:
 * - Modul ini hanya READ data, tidak mengubah transaksi/kavling.
 * - Menggunakan fungsi V3 yang sudah ada:
 *   getMasterKavling(), getAllTransactions(), getDashboardDateRange_(),
 *   getDashboardPeriodLabel_(), isTransactionInsideRange_(),
 *   calculatePaymentStatusByProgress_(), formatDateTime_()
 * - PDF memakai inline SVG/CSS, bukan Chart.js, agar aman saat convert PDF.
 * =========================================================
 */

const REPORT_MANAGERIAL_THS_CONFIG = {
  PROJECT_NAME: 'The Halimun Salak',
  REPORT_TITLE: 'Laporan Progress Penjualan THS',
  PDF_TEMPLATE: 'PDF_Managerial_THS',
  PDF_FOLDER_NAME: 'PDF LAPORAN MANAGERIAL THS',
  TIMEZONE: Session.getScriptTimeZone() || 'Asia/Jakarta',
  MAX_DETAIL_ROWS: 80,
  MAX_FOLLOW_UP_ROWS: 30,
  MAX_AGENCY_ROWS: 25
};

/**
 * Fungsi utama dipanggil dari Index.html.
 * Return:
 * {
 *   success: true,
 *   url: 'https://drive.google.com/...',
 *   fileName: '...',
 *   periodLabel: '...'
 * }
 */
function exportManagerialPdfTHS(filterPayload) {
  const payload = filterPayload || {};
  const data = getManagerialPdfDataTHS(payload);

  const template = HtmlService.createTemplateFromFile(REPORT_MANAGERIAL_THS_CONFIG.PDF_TEMPLATE);

  // Penting: template PDF baru memakai server-side variable `data`.
  // reportJson tetap disediakan hanya untuk fallback/kompatibilitas jika masih ada template lama.
  template.data = data;
  template.reportJson = JSON.stringify(data).replace(/</g, '\u003c');

  const htmlOutput = template
    .evaluate()
    .setTitle(data.meta.fileName);

  const pdfBlob = htmlOutput
    .getBlob()
    .getAs(MimeType.PDF)
    .setName(data.meta.fileName);

  const folder = getOrCreateManagerialPdfFolderTHS_();
  const file = folder.createFile(pdfBlob);

  return {
    success: true,
    url: file.getUrl(),
    fileId: file.getId(),
    fileName: data.meta.fileName,
    periodLabel: data.meta.periodLabel
  };
}

/**
 * Dipakai kalau Akbar mau preview data dulu via Logger.
 */
function getManagerialPdfDataTHS(filterPayload) {
  const payload = filterPayload || {};
  const range = getDashboardDateRange_(payload);

  const kavling = getMasterKavling();
  const allTransactions = getAllTransactions();

  const activeKavling = kavling.filter(row => isActiveRowTHS_(row));

  const transactionsInsideRange = allTransactions.filter(trx => {
    return isTransactionInsideRange_(trx, range);
  });

  const approvedActiveTransactions = transactionsInsideRange.filter(trx => {
    return isManagerialApprovedActivePaymentTHS_(trx);
  });

  const activeAllValidationTransactions = transactionsInsideRange.filter(trx => {
    return isManagerialActivePaymentTHS_(trx);
  });

  const unitStatus = buildManagerialUnitStatusTHS_(activeKavling);
  const byType = buildManagerialByTypeTHS_(activeKavling);
  const kavlingSummary = buildManagerialKavlingSummaryTHS_(approvedActiveTransactions);
  const paymentSummary = buildManagerialPaymentSummaryTHS_(activeAllValidationTransactions);
  const validationSummary = buildManagerialValidationSummaryTHS_(activeAllValidationTransactions);
  const agencyRekap = buildManagerialAgencyRekapTHS_(kavlingSummary);
  const rekeningRekap = buildManagerialRekeningRekapTHS_(approvedActiveTransactions);
  const dailyPayment = buildManagerialDailyPaymentTHS_(approvedActiveTransactions);
  const detailTransaksi = buildManagerialDetailRowsTHS_(approvedActiveTransactions);
  const followUp = buildManagerialFollowUpRowsTHS_(activeAllValidationTransactions, kavlingSummary);
  const charts = buildManagerialChartsTHS_(unitStatus, paymentSummary, agencyRekap, dailyPayment);

  const totals = buildManagerialTotalsTHS_(activeKavling, unitStatus, kavlingSummary, paymentSummary, validationSummary);

  const now = new Date();
  const periodLabel = getDashboardPeriodLabel_(range);
  const dateCode = Utilities.formatDate(now, REPORT_MANAGERIAL_THS_CONFIG.TIMEZONE, 'yyyyMMdd-HHmmss');

  return {
    meta: {
      projectName: REPORT_MANAGERIAL_THS_CONFIG.PROJECT_NAME,
      reportTitle: REPORT_MANAGERIAL_THS_CONFIG.REPORT_TITLE,
      periodLabel: periodLabel,
      generatedAt: Utilities.formatDate(now, REPORT_MANAGERIAL_THS_CONFIG.TIMEZONE, 'dd/MM/yyyy HH:mm:ss'),
      generatedBy: Session.getActiveUser().getEmail() || 'operator',
      fileName: 'Laporan_Managerial_THS_' + dateCode + '.pdf',
      filter: payload
    },
    totals: totals,
    // Alias kpi agar template/versi lama tidak error jika masih membaca data.kpi.*
    kpi: {
      totalUnit: totals.totalUnit,
      unitTerjual: totals.soldUnit,
      unitAvailable: totals.availableUnit,
      salesProgressPercent: Math.round(Number(totals.soldPercent || 0) * 100),
      totalHargaDeal: totals.totalHargaDeal,
      totalUangMasuk: totals.totalUangMasukApproved,
      totalPiutang: totals.totalPiutang,
      pendingCount: totals.pendingCount,
      pendingAmount: totals.pendingAmount
    },
    unitStatus: unitStatus,
    byType: byType,
    paymentSummary: paymentSummary,
    validationSummary: validationSummary,
    agencyRekap: agencyRekap.slice(0, REPORT_MANAGERIAL_THS_CONFIG.MAX_AGENCY_ROWS),
    rekeningRekap: rekeningRekap,
    dailyPayment: dailyPayment,
    detailTransaksi: detailTransaksi.slice(0, REPORT_MANAGERIAL_THS_CONFIG.MAX_DETAIL_ROWS),
    followUp: followUp.slice(0, REPORT_MANAGERIAL_THS_CONFIG.MAX_FOLLOW_UP_ROWS),
    charts: charts,
    conclusion: buildManagerialConclusionTHS_(totals, unitStatus, validationSummary, followUp)
  };
}

/**
 * =========================
 * BUILDER DATA
 * =========================
 */

// function buildManagerialTotalsTHS_(kavling, unitStatus, kavlingSummary, paymentSummary, validationSummary) {
//   const totalUnit = kavling.length;
//   const soldUnit = unitStatus.bf.count + unitStatus.dp.count + unitStatus.lunas.count;
//   const availableUnit = unitStatus.available.count;
//   const holdUnit = unitStatus.hold.count;
//   const totalLuas = sumTHS_(kavling, 'luas');
//   const soldLuas = unitStatus.bf.luas + unitStatus.dp.luas + unitStatus.lunas.luas;

//   const totalHargaDeal = kavlingSummary.reduce((sum, row) => sum + Number(row.hargaDeal || 0), 0);
//   const totalUangMasukApproved = kavlingSummary.reduce((sum, row) => sum + Number(row.totalBayar || 0), 0);
//   const totalPiutang = Math.max(totalHargaDeal - totalUangMasukApproved, 0);

//   const bfMasuk = paymentSummary.bf.approvedAmount;
//   const dpMasuk = paymentSummary.dp.approvedAmount;
//   const lunasMasuk = paymentSummary.lunas.approvedAmount;

//   return {
//     totalUnit: totalUnit,
//     soldUnit: soldUnit,
//     availableUnit: availableUnit,
//     holdUnit: holdUnit,
//     totalLuas: totalLuas,
//     soldLuas: soldLuas,
//     soldPercent: totalUnit > 0 ? soldUnit / totalUnit : 0,
//     soldLuasPercent: totalLuas > 0 ? soldLuas / totalLuas : 0,
//     totalHargaDeal: totalHargaDeal,
//     totalUangMasukApproved: totalUangMasukApproved,
//     totalPiutang: totalPiutang,
//     bfMasuk: bfMasuk,
//     dpMasuk: dpMasuk,
//     lunasMasuk: lunasMasuk,
//     pendingAmount: validationSummary.pending.amount,
//     pendingCount: validationSummary.pending.count
//   };
// }

function buildManagerialTotalsTHS_(kavling, unitStatus, kavlingSummary, paymentSummary, validationSummary) {
  const totalUnit = kavling.length;
  const soldUnit = unitStatus.bf.count + unitStatus.dp.count + unitStatus.lunas.count;
  const availableUnit = unitStatus.available.count;
  const holdUnit = unitStatus.hold.count;
  const totalLuas = sumTHS_(kavling, 'luas');
  const soldLuas = unitStatus.bf.luas + unitStatus.dp.luas + unitStatus.lunas.luas;

  const totalEstimasiTagihan = kavlingSummary.reduce((sum, row) => {
    return sum + Number(row.estimasiTagihan || row.hargaDeal || 0);
  }, 0);

  const totalTagihanFinalResmi = kavlingSummary.reduce((sum, row) => {
    return sum + Number(row.tagihanFinalResmi || 0);
  }, 0);

  const totalUangMasukApproved = kavlingSummary.reduce((sum, row) => {
    return sum + Number(row.totalBayar || 0);
  }, 0);

  const totalSisaEstimasi = kavlingSummary.reduce((sum, row) => {
    return sum + Number(row.sisaEstimasi || row.sisaBayar || 0);
  }, 0);

  const totalSisaFinalResmi = kavlingSummary.reduce((sum, row) => {
    return sum + Number(row.sisaFinalResmi || 0);
  }, 0);

  const finalDealCount = kavlingSummary.filter(row => row.isHargaDealFinal).length;
  const belumFinalCount = kavlingSummary.filter(row => !row.isHargaDealFinal).length;

  const bfMasuk = paymentSummary.bf.approvedAmount;
  const dpMasuk = paymentSummary.dp.approvedAmount;
  const lunasMasuk = paymentSummary.lunas.approvedAmount;

  return {
    totalUnit: totalUnit,
    soldUnit: soldUnit,
    availableUnit: availableUnit,
    holdUnit: holdUnit,
    totalLuas: totalLuas,
    soldLuas: soldLuas,
    soldPercent: totalUnit > 0 ? soldUnit / totalUnit : 0,
    soldLuasPercent: totalLuas > 0 ? soldLuas / totalLuas : 0,

    // R10 - Final / Estimasi
    totalEstimasiTagihan: totalEstimasiTagihan,
    totalTagihanFinalResmi: totalTagihanFinalResmi,
    totalSisaEstimasi: totalSisaEstimasi,
    totalSisaFinalResmi: totalSisaFinalResmi,
    finalDealCount: finalDealCount,
    belumFinalCount: belumFinalCount,

    totalUangMasukApproved: totalUangMasukApproved,

    // Compatibility lama
    totalHargaDeal: totalEstimasiTagihan,
    totalPiutang: totalSisaEstimasi,

    bfMasuk: bfMasuk,
    dpMasuk: dpMasuk,
    lunasMasuk: lunasMasuk,
    pendingAmount: validationSummary.pending.amount,
    pendingCount: validationSummary.pending.count
  };
}

function buildManagerialUnitStatusTHS_(kavling) {
  const base = {
    available: { label: 'Available', count: 0, luas: 0, nilaiDasar: 0 },
    bf: { label: 'BF', count: 0, luas: 0, nilaiDasar: 0 },
    dp: { label: 'DP', count: 0, luas: 0, nilaiDasar: 0 },
    lunas: { label: 'Lunas', count: 0, luas: 0, nilaiDasar: 0 },
    hold: { label: 'Hold', count: 0, luas: 0, nilaiDasar: 0 },
    other: { label: 'Lainnya', count: 0, luas: 0, nilaiDasar: 0 }
  };

  kavling.forEach(row => {
    const statusRaw = String(row.statusKavling || '').trim();
    const key = normalizeStatusKeyTHS_(statusRaw);

    const target = base[key] || base.other;
    target.count += 1;
    target.luas += Number(row.luas || 0);
    target.nilaiDasar += Number(row.hargaCashDasar || row.hargaMinSetelahDiskon || 0);
  });

  return base;
}

function buildManagerialByTypeTHS_(kavling) {
  const map = {};

  kavling.forEach(row => {
    const type = String(row.type || '-').trim() || '-';

    if (!map[type]) {
      map[type] = {
        type: type,
        totalUnit: 0,
        totalLuas: 0,
        available: 0,
        bf: 0,
        dp: 0,
        lunas: 0,
        hold: 0
      };
    }

    map[type].totalUnit += 1;
    map[type].totalLuas += Number(row.luas || 0);

    const key = normalizeStatusKeyTHS_(row.statusKavling);
    if (Object.prototype.hasOwnProperty.call(map[type], key)) {
      map[type][key] += 1;
    }
  });

  return Object.values(map).sort((a, b) => String(a.type).localeCompare(String(b.type)));
}

// function buildManagerialKavlingSummaryTHS_(transactions) {
//   const map = {};

//   transactions.forEach(trx => {
//     const idKavling = String(trx.idKavling || '').trim();
//     if (!idKavling) return;

//     if (!map[idKavling]) {
//       map[idKavling] = {
//         idKavling: idKavling,
//         blokNoKavling: trx.blokNoKavling || '',
//         type: trx.type || '',
//         luas: Number(trx.luas || 0),
//         namaBuyer: trx.namaBuyer || '',
//         noHpBuyer: trx.noHpBuyer || '',
//         namaAgency: trx.namaAgency || '-',
//         namaMarketing: trx.namaMarketing || '-',
//         paymentStatus: trx.paymentStatus || '',
//         hargaDeal: Number(trx.hargaKesepakatan || 0),
//         totalBayar: 0,
//         transaksiCount: 0,
//         lastPaymentDate: trx.tanggalBayar || trx.createdAt || '',
//         lastCreatedAt: trx.createdAt || trx.tanggalBayar || '',
//         rows: []
//       };
//     }

//     map[idKavling].rows.push(trx);
//     map[idKavling].transaksiCount += 1;
//     map[idKavling].totalBayar += Number(trx.nominalBayar || 0);

//     if (Number(trx.hargaKesepakatan || 0) > 0) {
//       map[idKavling].hargaDeal = Number(trx.hargaKesepakatan || 0);
//     }

//     const currentCreated = String(trx.createdAt || trx.tanggalBayar || '');
//     if (currentCreated >= String(map[idKavling].lastCreatedAt || '')) {
//       map[idKavling].namaBuyer = trx.namaBuyer || map[idKavling].namaBuyer;
//       map[idKavling].noHpBuyer = trx.noHpBuyer || map[idKavling].noHpBuyer;
//       map[idKavling].namaAgency = trx.namaAgency || map[idKavling].namaAgency || '-';
//       map[idKavling].namaMarketing = trx.namaMarketing || map[idKavling].namaMarketing || '-';
//       map[idKavling].paymentStatus = trx.paymentStatus || map[idKavling].paymentStatus;
//       map[idKavling].lastPaymentDate = trx.tanggalBayar || trx.createdAt || map[idKavling].lastPaymentDate;
//       map[idKavling].lastCreatedAt = currentCreated;
//     }
//   });

//   return Object.values(map).map(item => {
//     item.sisaBayar = Math.max(Number(item.hargaDeal || 0) - Number(item.totalBayar || 0), 0);
//     item.progressPersen = item.hargaDeal > 0 ? item.totalBayar / item.hargaDeal : 0;
//     item.statusOtomatis = calculatePaymentStatusByProgress_(item.totalBayar, item.hargaDeal);
//     return item;
//   }).sort((a, b) => String(a.blokNoKavling || a.idKavling).localeCompare(String(b.blokNoKavling || b.idKavling)));
// }

function buildManagerialKavlingSummaryTHS_(transactions) {
  const map = {};

  transactions.forEach(trx => {
    const idKavling = String(trx.idKavling || '').trim();
    if (!idKavling) return;

    const statusHargaDeal = String(trx.statusHargaDeal || '').trim();
    const isFinalResmi = isHargaDealFinalForManagerialPdfTHS_(statusHargaDeal);

    const hargaAdjusted = Number(
      trx.hargaPricelistAdjusted ||
      trx.hargaPricelist ||
      trx.hargaKesepakatan ||
      0
    );

    const tagihanFinalResmi = isFinalResmi
      ? Number(trx.hargaDealAktif || trx.hargaKesepakatan || 0)
      : 0;

    const estimasiTagihan = tagihanFinalResmi > 0
      ? tagihanFinalResmi
      : hargaAdjusted;

    if (!map[idKavling]) {
      map[idKavling] = {
        idKavling: idKavling,
        blokNoKavling: trx.blokNoKavling || '',
        type: trx.type || '',
        luas: Number(trx.luas || 0),
        namaBuyer: trx.namaBuyer || '',
        noHpBuyer: trx.noHpBuyer || '',
        namaAgency: trx.namaAgency || '-',
        namaMarketing: trx.namaMarketing || '-',
        paymentStatus: trx.paymentStatus || '',

        // R10 - Final / Estimasi
        hargaAdjusted: hargaAdjusted,
        estimasiTagihan: estimasiTagihan,
        tagihanFinalResmi: tagihanFinalResmi,
        sisaEstimasi: 0,
        sisaFinalResmi: 0,
        statusHargaDeal: statusHargaDeal || 'Belum Final',
        isHargaDealFinal: isFinalResmi,

        // Compatibility lama
        hargaDeal: estimasiTagihan,

        totalBayar: 0,
        transaksiCount: 0,
        lastPaymentDate: trx.tanggalBayar || trx.createdAt || '',
        lastCreatedAt: trx.createdAt || trx.tanggalBayar || '',
        rows: []
      };
    }

    const item = map[idKavling];

    item.rows.push(trx);
    item.transaksiCount += 1;
    item.totalBayar += Number(trx.nominalBayar || 0);

    // Kalau ada row final, kavling dianggap final resmi.
    if (isFinalResmi && tagihanFinalResmi > 0) {
      item.isHargaDealFinal = true;
      item.statusHargaDeal = statusHargaDeal;
      item.tagihanFinalResmi = tagihanFinalResmi;
      item.estimasiTagihan = tagihanFinalResmi;
      item.hargaDeal = tagihanFinalResmi;
    } else if (!item.isHargaDealFinal) {
      item.hargaAdjusted = hargaAdjusted || item.hargaAdjusted || 0;
      item.estimasiTagihan = estimasiTagihan || item.estimasiTagihan || 0;
      item.hargaDeal = item.estimasiTagihan;
      item.statusHargaDeal = statusHargaDeal || item.statusHargaDeal || 'Belum Final';
    }

    const currentCreated = String(trx.createdAt || trx.tanggalBayar || '');

    if (currentCreated >= String(item.lastCreatedAt || '')) {
      item.namaBuyer = trx.namaBuyer || item.namaBuyer;
      item.noHpBuyer = trx.noHpBuyer || item.noHpBuyer;
      item.namaAgency = trx.namaAgency || item.namaAgency || '-';
      item.namaMarketing = trx.namaMarketing || item.namaMarketing || '-';
      item.paymentStatus = trx.paymentStatus || item.paymentStatus;
      item.lastPaymentDate = trx.tanggalBayar || trx.createdAt || item.lastPaymentDate;
      item.lastCreatedAt = currentCreated;
    }
  });

  return Object.values(map).map(item => {
    const estimasiTagihan = Number(item.estimasiTagihan || item.hargaDeal || 0);
    const tagihanFinalResmi = Number(item.tagihanFinalResmi || 0);
    const totalBayar = Number(item.totalBayar || 0);

    item.sisaEstimasi = Math.max(estimasiTagihan - totalBayar, 0);

    item.sisaFinalResmi = item.isHargaDealFinal
      ? Math.max(tagihanFinalResmi - totalBayar, 0)
      : 0;

    item.progressPersen = estimasiTagihan > 0
      ? totalBayar / estimasiTagihan
      : 0;

    item.statusOtomatis = calculatePaymentStatusByProgress_(
      totalBayar,
      estimasiTagihan
    );

    // Compatibility lama
    item.hargaDeal = estimasiTagihan;
    item.sisaBayar = item.sisaEstimasi;

    return item;
  }).sort((a, b) => {
    return String(a.blokNoKavling || a.idKavling)
      .localeCompare(String(b.blokNoKavling || b.idKavling));
  });
}

function buildManagerialPaymentSummaryTHS_(transactions) {
  const base = {
    bf: { label: 'BF', totalCount: 0, totalAmount: 0, approvedCount: 0, approvedAmount: 0, pendingCount: 0, pendingAmount: 0 },
    dp: { label: 'DP', totalCount: 0, totalAmount: 0, approvedCount: 0, approvedAmount: 0, pendingCount: 0, pendingAmount: 0 },
    lunas: { label: 'Lunas', totalCount: 0, totalAmount: 0, approvedCount: 0, approvedAmount: 0, pendingCount: 0, pendingAmount: 0 },
    other: { label: 'Lainnya', totalCount: 0, totalAmount: 0, approvedCount: 0, approvedAmount: 0, pendingCount: 0, pendingAmount: 0 }
  };

  transactions.forEach(trx => {
    const nominal = Number(trx.nominalBayar || 0);
    if (nominal <= 0) return;

    const key = normalizePaymentKeyTHS_(trx.paymentStatus);
    const target = base[key] || base.other;

    target.totalCount += 1;
    target.totalAmount += nominal;

    if (isFinanceApprovedTHS_(trx)) {
      target.approvedCount += 1;
      target.approvedAmount += nominal;
    } else if (isFinancePendingTHS_(trx)) {
      target.pendingCount += 1;
      target.pendingAmount += nominal;
    }
  });

  return base;
}

function buildManagerialValidationSummaryTHS_(transactions) {
  const base = {
    approved: { label: 'Approved', count: 0, amount: 0 },
    pending: { label: 'Pending', count: 0, amount: 0 },
    rejected: { label: 'Rejected', count: 0, amount: 0 },
    other: { label: 'Lainnya', count: 0, amount: 0 }
  };

  transactions.forEach(trx => {
    const nominal = Number(trx.nominalBayar || 0);
    if (nominal <= 0) return;

    const status = String(trx.validasiFinance || 'Pending').trim().toLowerCase();
    let key = 'other';

    if (status === 'approved') key = 'approved';
    else if (status === 'pending' || status === '') key = 'pending';
    else if (status === 'rejected') key = 'rejected';

    base[key].count += 1;
    base[key].amount += nominal;
  });

  return base;
}

// function buildManagerialAgencyRekapTHS_(kavlingSummary) {
//   const map = {};

//   kavlingSummary.forEach(item => {
//     const agencyName = String(item.namaAgency || '-').trim() || '-';

//     if (!map[agencyName]) {
//       map[agencyName] = {
//         namaAgency: agencyName,
//         jumlahKavling: 0,
//         totalLuas: 0,
//         totalHargaDeal: 0,
//         totalUangMasuk: 0,
//         totalPiutang: 0,
//         estimasiFee20: 0,
//         buyerNames: {}
//       };
//     }

//     map[agencyName].jumlahKavling += 1;
//     map[agencyName].totalLuas += Number(item.luas || 0);
//     map[agencyName].totalHargaDeal += Number(item.hargaDeal || 0);
//     map[agencyName].totalUangMasuk += Number(item.totalBayar || 0);
//     map[agencyName].totalPiutang += Number(item.sisaBayar || 0);
//     map[agencyName].estimasiFee20 += Number(item.hargaDeal || 0) * 0.20;

//     if (item.namaBuyer) {
//       map[agencyName].buyerNames[item.namaBuyer] = true;
//     }
//   });

//   return Object.values(map).map(row => {
//     row.jumlahBuyer = Object.keys(row.buyerNames || {}).length;
//     delete row.buyerNames;
//     return row;
//   }).sort((a, b) => b.totalHargaDeal - a.totalHargaDeal);
// }

function buildManagerialAgencyRekapTHS_(kavlingSummary) {
  const map = {};

  kavlingSummary.forEach(item => {
    const agencyName = String(item.namaAgency || '-').trim() || '-';

    if (!map[agencyName]) {
      map[agencyName] = {
        namaAgency: agencyName,
        jumlahKavling: 0,
        totalLuas: 0,

        // R10 - Final / Estimasi
        totalEstimasiTagihan: 0,
        totalTagihanFinalResmi: 0,
        totalUangMasuk: 0,
        totalSisaEstimasi: 0,
        totalSisaFinalResmi: 0,
        finalDealCount: 0,
        belumFinalCount: 0,

        // Compatibility lama
        totalHargaDeal: 0,
        totalPiutang: 0,
        estimasiFee20: 0,

        buyerNames: {}
      };
    }

    map[agencyName].jumlahKavling += 1;
    map[agencyName].totalLuas += Number(item.luas || 0);

    map[agencyName].totalEstimasiTagihan += Number(item.estimasiTagihan || item.hargaDeal || 0);
    map[agencyName].totalTagihanFinalResmi += Number(item.tagihanFinalResmi || 0);
    map[agencyName].totalUangMasuk += Number(item.totalBayar || 0);
    map[agencyName].totalSisaEstimasi += Number(item.sisaEstimasi || item.sisaBayar || 0);
    map[agencyName].totalSisaFinalResmi += Number(item.sisaFinalResmi || 0);

    if (item.isHargaDealFinal) {
      map[agencyName].finalDealCount += 1;
    } else {
      map[agencyName].belumFinalCount += 1;
    }

    // Compatibility lama
    map[agencyName].totalHargaDeal = map[agencyName].totalEstimasiTagihan;
    map[agencyName].totalPiutang = map[agencyName].totalSisaEstimasi;
    map[agencyName].estimasiFee20 += Number(item.estimasiTagihan || item.hargaDeal || 0) * 0.20;

    if (item.namaBuyer) {
      map[agencyName].buyerNames[item.namaBuyer] = true;
    }
  });

  return Object.values(map).map(row => {
    row.jumlahBuyer = Object.keys(row.buyerNames || {}).length;
    delete row.buyerNames;
    return row;
  }).sort((a, b) => {
    return Number(b.totalEstimasiTagihan || b.totalHargaDeal || 0) -
      Number(a.totalEstimasiTagihan || a.totalHargaDeal || 0);
  });
}

function buildManagerialRekeningRekapTHS_(transactions) {
  const map = {};

  transactions.forEach(trx => {
    const nominal = Number(trx.nominalBayar || 0);
    if (nominal <= 0) return;

    const metode = String(trx.metodeBayar || '-').trim() || '-';
    const namaRekening = String(trx.namaRekening || trx.namaBank || metode || '-').trim() || '-';
    const key = namaRekening + '|' + metode;

    if (!map[key]) {
      map[key] = {
        namaRekening: namaRekening,
        namaBank: trx.namaBank || '',
        metodeBayar: metode,
        jumlahTransaksi: 0,
        totalUangMasuk: 0
      };
    }

    map[key].jumlahTransaksi += 1;
    map[key].totalUangMasuk += nominal;
  });

  return Object.values(map).sort((a, b) => b.totalUangMasuk - a.totalUangMasuk);
}

function buildManagerialDailyPaymentTHS_(transactions) {
  const map = {};

  transactions.forEach(trx => {
    const nominal = Number(trx.nominalBayar || 0);
    if (nominal <= 0) return;

    const key = getManagerialDateKeyTHS_(trx.tanggalBayar || trx.createdAt);
    if (!key) return;

    if (!map[key]) {
      map[key] = {
        tanggal: key,
        jumlahTransaksi: 0,
        totalUangMasuk: 0
      };
    }

    map[key].jumlahTransaksi += 1;
    map[key].totalUangMasuk += nominal;
  });

  return Object.values(map).sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
}

// function buildManagerialDetailRowsTHS_(transactions) {
//   const sorted = transactions.slice().sort((a, b) => {
//     const dateA = String(a.tanggalBayar || a.createdAt || '');
//     const dateB = String(b.tanggalBayar || b.createdAt || '');
//     return dateB.localeCompare(dateA);
//   });

//   return sorted.map(trx => ({
//     tanggalBayar: trx.tanggalBayar || '',
//     namaBuyer: trx.namaBuyer || '',
//     blokNoKavling: trx.blokNoKavling || trx.idKavling || '',
//     idKavling: trx.idKavling || '',
//     type: trx.type || '',
//     luas: Number(trx.luas || 0),
//     namaAgency: trx.namaAgency || '-',
//     namaMarketing: trx.namaMarketing || '-',
//     paymentStatus: trx.paymentStatus || '',
//     nominalBayar: Number(trx.nominalBayar || 0),
//     hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
//     sisaBayar: Number(trx.sisaBayar || 0),
//     metodeBayar: trx.metodeBayar || '',
//     validasiFinance: trx.validasiFinance || 'Pending'
//   }));
// }

function buildManagerialDetailRowsTHS_(transactions) {
  const kavlingContextMap = {};

  // Pass 1: bangun konteks per kavling supaya estimasi/final/sisa konsisten.
  transactions.forEach(trx => {
    const idKavling = String(trx.idKavling || '').trim();
    if (!idKavling) return;

    const statusHargaDeal = String(trx.statusHargaDeal || '').trim();
    const isFinalResmi = isHargaDealFinalForManagerialPdfTHS_(statusHargaDeal);

    const hargaAdjusted = Number(
      trx.hargaPricelistAdjusted ||
      trx.hargaPricelist ||
      trx.hargaKesepakatan ||
      0
    );

    const tagihanFinalResmi = isFinalResmi
      ? Number(trx.hargaDealAktif || trx.hargaKesepakatan || 0)
      : 0;

    const estimasiTagihan = tagihanFinalResmi > 0
      ? tagihanFinalResmi
      : hargaAdjusted;

    if (!kavlingContextMap[idKavling]) {
      kavlingContextMap[idKavling] = {
        idKavling: idKavling,
        hargaAdjusted: hargaAdjusted,
        estimasiTagihan: estimasiTagihan,
        tagihanFinalResmi: tagihanFinalResmi,
        statusHargaDeal: statusHargaDeal || 'Belum Final',
        isHargaDealFinal: isFinalResmi,
        totalBayar: 0
      };
    }

    const ctx = kavlingContextMap[idKavling];

    ctx.totalBayar += Number(trx.nominalBayar || 0);

    // Kalau ada salah satu row final, kavling dianggap final resmi.
    if (isFinalResmi && tagihanFinalResmi > 0) {
      ctx.isHargaDealFinal = true;
      ctx.statusHargaDeal = statusHargaDeal;
      ctx.tagihanFinalResmi = tagihanFinalResmi;
      ctx.estimasiTagihan = tagihanFinalResmi;
    } else if (!ctx.isHargaDealFinal) {
      ctx.hargaAdjusted = hargaAdjusted || ctx.hargaAdjusted || 0;
      ctx.estimasiTagihan = estimasiTagihan || ctx.estimasiTagihan || 0;
      ctx.statusHargaDeal = statusHargaDeal || ctx.statusHargaDeal || 'Belum Final';
    }
  });

  Object.keys(kavlingContextMap).forEach(idKavling => {
    const ctx = kavlingContextMap[idKavling];

    ctx.sisaEstimasi = Math.max(
      Number(ctx.estimasiTagihan || 0) - Number(ctx.totalBayar || 0),
      0
    );

    ctx.sisaFinalResmi = ctx.isHargaDealFinal
      ? Math.max(Number(ctx.tagihanFinalResmi || 0) - Number(ctx.totalBayar || 0), 0)
      : 0;
  });

  const sorted = transactions.slice().sort((a, b) => {
    const dateA = String(a.tanggalBayar || a.createdAt || '');
    const dateB = String(b.tanggalBayar || b.createdAt || '');
    return dateB.localeCompare(dateA);
  });

  return sorted.map(trx => {
    const idKavling = String(trx.idKavling || '').trim();
    const ctx = kavlingContextMap[idKavling] || {};

    const estimasiTagihan = Number(
      ctx.estimasiTagihan ||
      getEstimasiTagihanManagerialPdfTHS_(trx) ||
      trx.hargaKesepakatan ||
      0
    );

    const sisaEstimasi = Number(
      ctx.sisaEstimasi !== undefined
        ? ctx.sisaEstimasi
        : Math.max(estimasiTagihan - Number(trx.nominalBayar || 0), 0)
    );

    return {
      tanggalBayar: trx.tanggalBayar || '',
      namaBuyer: trx.namaBuyer || '',
      blokNoKavling: trx.blokNoKavling || trx.idKavling || '',
      idKavling: trx.idKavling || '',
      type: trx.type || '',
      luas: Number(trx.luas || 0),
      namaAgency: trx.namaAgency || '-',
      namaMarketing: trx.namaMarketing || '-',
      paymentStatus: trx.paymentStatus || '',
      nominalBayar: Number(trx.nominalBayar || 0),

      // R10-3 - Konsisten per kavling.
      estimasiTagihan: estimasiTagihan,
      tagihanFinalResmi: Number(ctx.tagihanFinalResmi || 0),
      sisaEstimasi: sisaEstimasi,
      sisaFinalResmi: Number(ctx.sisaFinalResmi || 0),
      statusHargaDeal: ctx.statusHargaDeal || trx.statusHargaDeal || 'Belum Final',
      isHargaDealFinal: !!ctx.isHargaDealFinal,

      // Compatibility lama.
      hargaKesepakatan: estimasiTagihan,
      sisaBayar: sisaEstimasi,

      metodeBayar: trx.metodeBayar || '',
      validasiFinance: trx.validasiFinance || 'Pending'
    };
  });
}

function buildManagerialFollowUpRowsTHS_(transactions, kavlingSummary) {
  const result = [];

  transactions.forEach(trx => {
    const validasi = String(trx.validasiFinance || 'Pending').trim();
    const statusTransaksi = String(trx.statusTransaksi || '').trim();
    const nominal = Number(trx.nominalBayar || 0);

    if (statusTransaksi === 'Aktif' && validasi !== 'Approved' && nominal > 0) {
      result.push({
        priority: 1,
        kategori: 'Validasi Finance',
        buyer: trx.namaBuyer || '-',
        kavling: trx.blokNoKavling || trx.idKavling || '-',
        agency: trx.namaAgency || '-',
        nilai: nominal,
        status: validasi || 'Pending',
        catatan: 'Pembayaran belum approved. Perlu dicek finance.'
      });
    }
  });

  kavlingSummary.forEach(item => {
    const progress = Number(item.progressPersen || 0);

    if (item.statusOtomatis === 'BF' && progress > 0 && progress < 0.4) {
      result.push({
        priority: 2,
        kategori: 'Follow Up DP',
        buyer: item.namaBuyer || '-',
        kavling: item.blokNoKavling || item.idKavling || '-',
        agency: item.namaAgency || '-',
        nilai: item.sisaEstimasi || item.sisaBayar || 0,
        status: 'BF',
        catatan: 'Buyer masih BF. Dorong percepatan ke DP/SPK agar harga deal menjadi final resmi.'
      });
    }

    // if (item.statusOtomatis === 'DP' && Number(item.sisaBayar || 0) > 0) {
    //   result.push({
    //     priority: 3,
    //     kategori: 'Follow Up Pelunasan',
    //     buyer: item.namaBuyer || '-',
    //     kavling: item.blokNoKavling || item.idKavling || '-',
    //     agency: item.namaAgency || '-',
    //     nilai: item.sisaBayar || 0,
    //     status: 'DP',
    //     catatan: 'Masih ada sisa tagihan/piutang.'
    //   });
    // }

    if (item.statusOtomatis === 'DP' && Number(item.sisaEstimasi || item.sisaBayar || 0) > 0) {
      result.push({
        priority: 3,
        kategori: 'Follow Up Pelunasan',
        buyer: item.namaBuyer || '-',
        kavling: item.blokNoKavling || item.idKavling || '-',
        agency: item.namaAgency || '-',
        nilai: item.sisaEstimasi || item.sisaBayar || 0,
        status: 'DP',
        catatan: 'Masih ada sisa estimasi pembayaran yang perlu dikontrol.'
      });
    }

  });

  return result.sort((a, b) => a.priority - b.priority || b.nilai - a.nilai);
}

function buildManagerialChartsTHS_(unitStatus, paymentSummary, agencyRekap, dailyPayment) {
  const statusUnit = [
    { label: 'Available', value: unitStatus.available.count },
    { label: 'BF', value: unitStatus.bf.count },
    { label: 'DP', value: unitStatus.dp.count },
    { label: 'Lunas', value: unitStatus.lunas.count },
    { label: 'Hold', value: unitStatus.hold.count }
  ];

  const pembayaran = [
    { label: 'BF', value: paymentSummary.bf.approvedAmount },
    { label: 'DP', value: paymentSummary.dp.approvedAmount },
    { label: 'Lunas', value: paymentSummary.lunas.approvedAmount }
  ];

  const agencyTop = agencyRekap.slice(0, 8).map(row => ({
    label: row.namaAgency,
    value: row.totalUangMasuk
  }));

  const daily = dailyPayment.slice(-14).map(row => ({
    label: row.tanggal,
    value: row.totalUangMasuk
  }));

  return {
    statusUnit: addPercentForChartTHS_(statusUnit),
    pembayaran: addPercentForChartTHS_(pembayaran),
    agencyTop: addPercentForChartTHS_(agencyTop),
    daily: addPercentForChartTHS_(daily)
  };
}

// function buildManagerialConclusionTHS_(totals, unitStatus, validationSummary, followUp) {
//   const soldPct = Math.round(Number(totals.soldPercent || 0) * 100);
//   const pendingCount = Number(validationSummary.pending.count || 0);
//   const pendingAmount = Number(validationSummary.pending.amount || 0);

//   let text = 'Sampai periode laporan ini, progress penjualan THS mencapai ' +
//     totals.soldUnit + ' unit dari total ' + totals.totalUnit + ' unit (' + soldPct + '%). ' +
//     'Total harga deal aktif approved sebesar ' + formatRupiahManagerialTHS_(totals.totalHargaDeal) +
//     ', dengan uang masuk approved sebesar ' + formatRupiahManagerialTHS_(totals.totalUangMasukApproved) +
//     ' dan estimasi piutang sebesar ' + formatRupiahManagerialTHS_(totals.totalPiutang) + '.';

//   if (pendingCount > 0) {
//     text += ' Terdapat ' + pendingCount + ' transaksi pending validasi dengan nominal ' +
//       formatRupiahManagerialTHS_(pendingAmount) + ' yang perlu diprioritaskan oleh finance.';
//   }

//   if (followUp && followUp.length) {
//     text += ' Daftar follow up pada bagian akhir laporan perlu digunakan sebagai kontrol harian operator dan manager.';
//   }

//   return text;
// }

function buildManagerialConclusionTHS_(totals, unitStatus, validationSummary, followUp) {
  const soldPct = Math.round(Number(totals.soldPercent || 0) * 100);
  const pendingCount = Number(validationSummary.pending.count || 0);
  const pendingAmount = Number(validationSummary.pending.amount || 0);

  let text = 'Sampai periode laporan ini, progress penjualan THS mencapai ' +
    totals.soldUnit + ' unit dari total ' + totals.totalUnit + ' unit (' + soldPct + '%). ' +
    'Total estimasi tagihan sebesar ' + formatRupiahManagerialTHS_(totals.totalEstimasiTagihan) +
    ', terdiri dari ' + totals.finalDealCount + ' kavling final resmi dan ' +
    totals.belumFinalCount + ' kavling belum final. ' +
    'Uang masuk approved sebesar ' + formatRupiahManagerialTHS_(totals.totalUangMasukApproved) +
    ', dengan sisa estimasi sebesar ' + formatRupiahManagerialTHS_(totals.totalSisaEstimasi) + '.';

  if (Number(totals.totalTagihanFinalResmi || 0) > 0) {
    text += ' Tagihan final resmi yang sudah tercatat sebesar ' +
      formatRupiahManagerialTHS_(totals.totalTagihanFinalResmi) +
      ', dengan sisa final resmi sebesar ' +
      formatRupiahManagerialTHS_(totals.totalSisaFinalResmi) + '.';
  }

  if (pendingCount > 0) {
    text += ' Terdapat ' + pendingCount + ' transaksi pending validasi dengan nominal ' +
      formatRupiahManagerialTHS_(pendingAmount) + ' yang perlu diprioritaskan oleh finance.';
  }

  if (followUp && followUp.length) {
    text += ' Daftar follow up pada bagian akhir laporan perlu digunakan sebagai kontrol harian operator dan manager.';
  }

  return text;
}

/**
 * =========================
 * HELPER
 * =========================
 */

function isHargaDealFinalForManagerialPdfTHS_(statusHargaDeal) {
  const text = String(statusHargaDeal || '').trim();

  if (
    typeof isHargaDealFinalStatusTHS_ === 'function' &&
    isHargaDealFinalStatusTHS_(text)
  ) {
    return true;
  }

  return /final|revisi|locked/i.test(text) && !/belum/i.test(text);
}

function getEstimasiTagihanManagerialPdfTHS_(trx) {
  const statusHargaDeal = String(trx.statusHargaDeal || '').trim();
  const isFinal = isHargaDealFinalForManagerialPdfTHS_(statusHargaDeal);

  const hargaAdjusted = Number(
    trx.hargaPricelistAdjusted ||
    trx.hargaPricelist ||
    trx.hargaKesepakatan ||
    0
  );

  const hargaFinal = isFinal
    ? Number(trx.hargaDealAktif || trx.hargaKesepakatan || 0)
    : 0;

  return hargaFinal > 0 ? hargaFinal : hargaAdjusted;
}

function getOrCreateManagerialPdfFolderTHS_() {
  const name = REPORT_MANAGERIAL_THS_CONFIG.PDF_FOLDER_NAME;
  const folders = DriveApp.getFoldersByName(name);

  if (folders.hasNext()) {
    return folders.next();
  }

  return DriveApp.createFolder(name);
}

function isActiveRowTHS_(row) {
  const value = String(row.isActive || row.IS_ACTIVE || '').trim().toLowerCase();
  return value === '' || value === 'true' || value === 'ya' || value === '1';
}

function isManagerialActivePaymentTHS_(trx) {
  const status = String(trx.statusTransaksi || '').trim();
  const nominal = Number(trx.nominalBayar || 0);

  if (status !== 'Aktif') return false;
  if (!isCountedPayment_(status)) return false;
  if (nominal <= 0) return false;

  return true;
}

function isManagerialApprovedActivePaymentTHS_(trx) {
  return isManagerialActivePaymentTHS_(trx) && isFinanceApprovedTHS_(trx);
}

function isFinanceApprovedTHS_(trx) {
  return String(trx.validasiFinance || '').trim().toLowerCase() === 'approved';
}

function isFinancePendingTHS_(trx) {
  const status = String(trx.validasiFinance || 'Pending').trim().toLowerCase();
  return status === '' || status === 'pending';
}

function normalizeStatusKeyTHS_(status) {
  const text = String(status || '').trim().toLowerCase();

  if (text === 'available') return 'available';
  if (text === 'bf') return 'bf';
  if (text === 'dp') return 'dp';
  if (text === 'lunas') return 'lunas';
  if (text === 'hold') return 'hold';

  return 'other';
}

function normalizePaymentKeyTHS_(status) {
  const text = String(status || '').trim().toLowerCase();

  if (text === 'bf') return 'bf';
  if (text === 'dp') return 'dp';
  if (text === 'lunas') return 'lunas';

  return 'other';
}

function sumTHS_(rows, key) {
  return rows.reduce((sum, row) => sum + Number(row[key] || 0), 0);
}

function addPercentForChartTHS_(rows) {
  const max = rows.reduce((m, row) => Math.max(m, Number(row.value || 0)), 0);

  return rows.map(row => ({
    label: row.label,
    value: Number(row.value || 0),
    percent: max > 0 ? Math.max((Number(row.value || 0) / max) * 100, 2) : 0
  }));
}

function getManagerialDateKeyTHS_(value) {
  if (!value) return '';

  if (Object.prototype.toString.call(value) === '[object Date]') {
    return Utilities.formatDate(value, REPORT_MANAGERIAL_THS_CONFIG.TIMEZONE, 'yyyy-MM-dd');
  }

  const text = String(value).trim();

  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    return text.substring(0, 10);
  }

  const parsed = new Date(text);
  if (isNaN(parsed.getTime())) return '';

  return Utilities.formatDate(parsed, REPORT_MANAGERIAL_THS_CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

function formatRupiahManagerialTHS_(value) {
  return 'Rp ' + Number(value || 0).toLocaleString('id-ID');
}

/**
 * Test manual dari editor Apps Script:
 * Jalankan fungsi ini untuk memastikan data PDF bisa dibuat.
 */
function testGetManagerialPdfDataTHS() {
  const data = getManagerialPdfDataTHS({ filter: 'all' });
  Logger.log(JSON.stringify(data.totals, null, 2));
}

/**
 * Test manual export PDF:
 * Jalankan fungsi ini, lalu cek Logger URL PDF.
 */
function testExportManagerialPdfTHS() {
  const result = exportManagerialPdfTHS({ filter: 'all' });
  Logger.log(result.url);
}
