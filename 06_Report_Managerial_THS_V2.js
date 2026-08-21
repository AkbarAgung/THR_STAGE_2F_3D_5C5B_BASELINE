/**
 * =========================================================
 * 06_Report_Managerial_THS_V2.gs
 * SHARED MANAGERIAL DATA ENGINE - SISTEM ADMIN THS
 * =========================================================
 *
 * TUJUAN UTAMA
 * 1. Menjadi satu sumber data untuk Dashboard Manager, PDF Executive,
 *    PDF Mobile, CSV/Spreadsheet, dan integrasi Super Admin.
 * 2. Memisahkan:
 *    - posisi portofolio saat ini;
 *    - arus kas riil pada periode;
 *    - saldo pembayaran yang dialokasikan ke unit;
 *    - transaksi non-cash seperti mutasi;
 *    - refund, pending, rejected, void, dan closed history.
 * 3. Tidak mengubah data transaksi atau master kavling (READ ONLY).
 *
 * FILE LAMA TETAP DIPERTAHANKAN SEBAGAI FALLBACK.
 * Modul V2 ini memakai nama fungsi baru dan tidak menimpa fungsi export lama.
 *
 * DEPENDENSI CORE YANG SUDAH ADA DI Code.gs:
 * - getMasterKavling()
 * - getAllTransactions()
 * - getSpreadsheet_()
 * - getSimpleSheetData_()
 * - getDashboardDateRange_()
 * - getDashboardPeriodLabel_()
 * - parseTransactionDate_()
 * - formatDateTime_()
 * =========================================================
 */

const MANAGERIAL_REPORT_V2_CONFIG = {
  VERSION: "2.0.2-stage2A",
  PROJECT_NAME: "The Halimun Salak",
  REPORT_TITLE: "Executive Managerial Report THS V2",

  PDF_TEMPLATE: "PDF_Managerial_THS_V2",
  PDF_FOLDER_NAME: "PDF LAPORAN MANAGERIAL THS V2",
  PDF_FILE_PREFIX: "Laporan_Managerial_THS_V2",

  TIMEZONE: Session.getScriptTimeZone() || "Asia/Jakarta",
  LOG_SHEET_NAME: "LOG_HISTORY_KAVLING_THS",
  MAX_TRANSACTION_ROWS: 250,
  MAX_AGENCY_ROWS: 100,
  MAX_REKENING_ROWS: 100,
  MAX_WARNING_ROWS: 100,
};

const MANAGERIAL_LEDGER_CLASS_V2 = {
  CASH_IN: "CASH_IN",
  CASH_REFUND: "CASH_REFUND",
  NON_CASH_MUTATION: "NON_CASH_MUTATION",
  PENDING_PAYMENT: "PENDING_PAYMENT",
  REJECTED_PAYMENT: "REJECTED_PAYMENT",
  VOIDED_PAYMENT: "VOIDED_PAYMENT",
  OTHER: "OTHER",
};

/**
 * =========================================================
 * PUBLIC API - SUMBER DATA UTAMA STAGE 2
 * =========================================================
 *
 * Payload utama:
 * {
 *   metadata,
 *   period,
 *   summary,
 *   finalEstimate,
 *   unitStatus,
 *   dailyPayments,
 *   agencyRows,
 *   rekeningRows,
 *   transactionRows,
 *   notes
 * }
 */
function getManagerialExportPayloadTHS(filterPayload) {
  const generatedAt = new Date();
  const filters = normalizeManagerialFiltersV2_(filterPayload || {});
  const range = getDashboardDateRange_(filters);

  /**
   * STAGE 2F.3D.5C.1
   *
   * Injection only.
   * Belum mengubah behavior legacy Managerial Engine.
   */
  const stage2fSemanticContext = getManagerialStage2FSemanticContextV2_();

  const masterRows = (getMasterKavling() || []).filter(
    isManagerialActiveMasterRowV2_,
  );

  const rawTransactions = getAllTransactions() || [];

  const transactions = dedupeManagerialTransactionsV2_(rawTransactions);

  const logs = getManagerialAuditLogsV2_();

  const classifiedTransactions = transactions.map(function (trx) {
    return classifyManagerialLedgerRowTHS_(trx);
  });

  const logEvents = buildManagerialLogEventsV2_(
    logs,
    classifiedTransactions,
    masterRows,
  );

  // Portfolio memakai transaksi normal + fallback saldo mutasi dari log.
  // Hanya log MUTASI_MASUK yang benar-benar kehilangan row transaksi
  // dan masih aktif di Master yang boleh menjadi saldo unit saat ini.
  const portfolioLedgerRows = classifiedTransactions.concat(
    logEvents.filter(function (row) {
      return !!row.countsCurrentAppliedBalance;
    }),
  );

  /**
   * =========================================================
   * STAGE 2F.3D.5C.3R1
   * GLOBAL CURRENT PORTFOLIO — INTEGRITY AUTHORITY
   * =========================================================
   *
   * Reporting portfolio tetap mengikuti filters.
   *
   * Global portfolio tidak mengikuti dimension filters dan
   * hanya digunakan untuk semantic integrity / reconciliation.
   */
  const globalPortfolioRows = buildManagerialCurrentPortfolioV2_(
    masterRows,
    portfolioLedgerRows,
    normalizeManagerialFiltersV2_({
      filter: "all",
    }),
  );

  const portfolioRows = buildManagerialCurrentPortfolioV2_(
    masterRows,
    portfolioLedgerRows,
    filters,
  );

  const periodTransactionEvents = classifiedTransactions.filter(function (row) {
    return (
      isManagerialEventInsideRangeV2_(row.eventDate, range) &&
      matchesManagerialDimensionFiltersV2_(row, filters)
    );
  });

  const periodLogEvents = logEvents.filter(function (row) {
    return (
      isManagerialEventInsideRangeV2_(row.eventDate, range) &&
      matchesManagerialDimensionFiltersV2_(row, filters)
    );
  });

  const periodEvents = periodTransactionEvents
    .concat(periodLogEvents)
    .sort(sortManagerialEventsDescV2_);

  const unitStatus = buildManagerialUnitStatusV2_(
    masterRows,
    portfolioRows,
    globalPortfolioRows,
    stage2fSemanticContext,
  );

  const finalEstimate = buildManagerialFinalEstimateV2_(portfolioRows);
  const periodSummary = buildManagerialPeriodSummaryV2_(periodEvents);
  const currentSummary = buildManagerialCurrentSummaryV2_(
    masterRows,
    portfolioRows,
    unitStatus,
    finalEstimate,
    stage2fSemanticContext,
  );

  const dailyPayments = buildManagerialDailyPaymentsV2_(periodEvents);
  const agencyRows = buildManagerialAgencyRowsV2_(
    portfolioRows,
    periodEvents,
    stage2fSemanticContext,
  ).slice(0, MANAGERIAL_REPORT_V2_CONFIG.MAX_AGENCY_ROWS);
  const rekeningRows = buildManagerialRekeningRowsV2_(periodEvents).slice(
    0,
    MANAGERIAL_REPORT_V2_CONFIG.MAX_REKENING_ROWS,
  );
  const transactionRows = buildManagerialTransactionRowsV2_(
    periodEvents,
    stage2fSemanticContext,
  ).slice(0, MANAGERIAL_REPORT_V2_CONFIG.MAX_TRANSACTION_ROWS);

  const dataQuality = buildManagerialDataQualityV2_(
    masterRows,
    rawTransactions,
    classifiedTransactions,
    logEvents,
    portfolioRows,
    globalPortfolioRows,
    unitStatus,
    stage2fSemanticContext,
  );

  return {
    metadata: {
      engine: "Shared Managerial Data Engine THS",
      version: MANAGERIAL_REPORT_V2_CONFIG.VERSION,
      projectName: MANAGERIAL_REPORT_V2_CONFIG.PROJECT_NAME,
      reportTitle: MANAGERIAL_REPORT_V2_CONFIG.REPORT_TITLE,
      generatedAt: Utilities.formatDate(
        generatedAt,
        MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
        "dd/MM/yyyy HH:mm:ss",
      ),
      generatedBy: Session.getActiveUser().getEmail() || "operator",
      source: "Sistem Admin THS",
      readOnly: true,
      filter: filters,
    },

    period: {
      filter: range.filter || "all",
      label: getDashboardPeriodLabel_(range),
      startDate: range.start
        ? Utilities.formatDate(
            range.start,
            MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
            "yyyy-MM-dd",
          )
        : "",
      endDate: range.end
        ? Utilities.formatDate(
            addDaysManagerialV2_(range.end, -1),
            MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
            "yyyy-MM-dd",
          )
        : "",
      scopeRule:
        "Arus kas memakai tanggal kejadian. Posisi portofolio memakai kondisi data saat laporan dibuat.",
    },

    stage2f: {
      stage: "2F.3D.5C.5B",

      integrationMode: "CANONICAL_DATA_QUALITY_GATE_INTEGRATED",

      contractValid: stage2fSemanticContext.contractValid === true,

      semanticVersion: stage2fSemanticContext.semanticVersion,

      inventory: stage2fSemanticContext.semantic.inventory,

      catalog: stage2fSemanticContext.semantic.catalog,

      productTypes: stage2fSemanticContext.semantic.productTypes,

      historical: {
        totalTransactions:
          stage2fSemanticContext.semantic.historical.totalTransactions,

        nupTransactions:
          stage2fSemanticContext.semantic.historical.nupTransactions,

        physicalTransactions:
          stage2fSemanticContext.semantic.historical.physicalTransactions,

        unknownTransactions:
          stage2fSemanticContext.semantic.historical.unknownTransactions,

        historicalSafeCount:
          stage2fSemanticContext.semantic.historical.historicalSafeCount,

        historicalUnsafeCount:
          stage2fSemanticContext.semantic.historical.historicalUnsafeCount,

        legacyFallbackCount:
          stage2fSemanticContext.semantic.historical.legacyFallbackCount,
      },

      migration: stage2fSemanticContext.semantic.migration,

      reconciliation:
        stage2fSemanticContext.semantic.diagnostics.reconciliation,

      injectionDiagnostics: {
        currentRows: stage2fSemanticContext.counts.currentRows,

        currentLookupKeys: stage2fSemanticContext.counts.currentLookupKeys,

        historicalRows: stage2fSemanticContext.counts.historicalRows,

        historicalTransactionLookupKeys:
          stage2fSemanticContext.counts.historicalTransactionLookupKeys,

        historicalKavlingLookupKeys:
          stage2fSemanticContext.counts.historicalKavlingLookupKeys,
      },
    },

    summary: {
      current: currentSummary,
      period: periodSummary,
    },

    finalEstimate: finalEstimate,
    unitStatus: unitStatus,
    dailyPayments: dailyPayments,
    agencyRows: agencyRows,
    rekeningRows: rekeningRows,
    transactionRows: transactionRows,

    notes: {
      definitions: buildManagerialDefinitionsV2_(),
      dataQuality: dataQuality,
      executiveNotes: buildManagerialExecutiveNotesV2_(
        currentSummary,
        periodSummary,
        finalEstimate,
        dataQuality,
      ),
    },
  };
}

/**
 * Preview ringkas untuk Logger Apps Script.
 */
function testManagerialExportPayloadTHS() {
  const payload = getManagerialExportPayloadTHS({ filter: "all" });

  Logger.log(
    JSON.stringify(
      {
        version: payload.metadata.version,
        period: payload.period.label,
        current: payload.summary.current,
        periodSummary: payload.summary.period,
        finalEstimate: payload.finalEstimate,
        dataQuality: payload.notes.dataQuality,
      },
      null,
      2,
    ),
  );

  return payload;
}

/**
 * Endpoint khusus untuk mengecek hasil payload tanpa generate PDF.
 */
function previewManagerialExportPayloadTHS(filterPayload) {
  return getManagerialExportPayloadTHS(filterPayload || { filter: "all" });
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.1
 * SHARED MANAGERIAL SEMANTIC CONTEXT INJECTION
 * =========================================================
 *
 * READ ONLY.
 *
 * PURPOSE:
 * - Consume locked Stage 2F.3D.5B semantic read model.
 * - Build lookup maps for later Managerial migration.
 * - DO NOT change legacy Managerial calculation behavior.
 *
 * IMPORTANT:
 * 5C.1 is injection-only.
 * No financial / inventory builder is changed here.
 * =========================================================
 */
function getManagerialStage2FSemanticContextV2_() {
  if (typeof getStage2FManagerialSemanticReadModelTHR !== "function") {
    throw new Error(
      "Stage 2F.3D.5B Managerial Semantic Read Model tidak tersedia.",
    );
  }

  const semantic = getStage2FManagerialSemanticReadModelTHR();

  if (!semantic) {
    throw new Error(
      "Stage 2F Managerial Semantic Read Model menghasilkan payload kosong.",
    );
  }

  if (semantic.contractValid !== true) {
    throw new Error(
      "Stage 2F Managerial Semantic Read Model tidak lolos contract.",
    );
  }

  const currentRows =
    semantic.current && Array.isArray(semantic.current.rows)
      ? semantic.current.rows
      : [];

  const historicalRows =
    semantic.historical && Array.isArray(semantic.historical.rows)
      ? semantic.historical.rows
      : [];

  const currentByKavling = {};
  const historicalByTransaction = {};
  const historicalByKavling = {};

  currentRows.forEach(function (row) {
    const idKavling = String(row.idKavling || "").trim();

    if (!idKavling) return;

    currentByKavling[idKavling] = row;
  });

  historicalRows.forEach(function (row) {
    const idTransaksi = String(row.idTransaksi || "").trim();

    const idKavling = String(row.idKavling || "").trim();

    if (idTransaksi) {
      historicalByTransaction[idTransaksi] = row;
    }

    if (idKavling) {
      if (!historicalByKavling[idKavling]) {
        historicalByKavling[idKavling] = [];
      }

      historicalByKavling[idKavling].push(row);
    }
  });

  return {
    stage: "2F.3D.5C.1",
    semanticVersion: String(semantic.version || ""),

    contractValid: semantic.contractValid === true,

    semantic: semantic,

    lookup: {
      currentByKavling: currentByKavling,

      historicalByTransaction: historicalByTransaction,

      historicalByKavling: historicalByKavling,
    },

    counts: {
      currentRows: currentRows.length,

      currentLookupKeys: Object.keys(currentByKavling).length,

      historicalRows: historicalRows.length,

      historicalTransactionLookupKeys: Object.keys(historicalByTransaction)
        .length,

      historicalKavlingLookupKeys: Object.keys(historicalByKavling).length,
    },
  };
}

/**
 * =========================================================
 * DASHBOARD MANAGER V2 ADAPTER - STAGE 2C.2
 * =========================================================
 *
 * Endpoint khusus Dashboard Manager.
 * Tidak menghitung ulang angka dan tidak mengubah database.
 * Seluruh data tetap berasal dari Shared Managerial Engine V2.
 *
 * Function legacy getManagerDashboardData() tetap dipertahankan
 * sebagai fallback sampai integrasi frontend Stage 2C selesai.
 */
function getManagerDashboardDataV2(filterPayload) {
  const filters =
    filterPayload && typeof filterPayload === "object"
      ? filterPayload
      : { filter: "all" };

  try {
    return getManagerialExportPayloadTHS(filters);
  } catch (error) {
    const message =
      error && error.message ? error.message : String(error || "Unknown error");

    throw new Error("Gagal memuat Dashboard Manager V2: " + message);
  }
}

/**
 * Test adapter Dashboard Manager V2 menggunakan database aktif.
 * Read-only dan aman dijalankan dari dropdown Apps Script.
 */
function testManagerDashboardDataV2() {
  const payload = getManagerDashboardDataV2({
    filter: "all",
  });

  Logger.log(
    JSON.stringify(
      {
        success: true,
        engineVersion: payload.metadata && payload.metadata.version,
        period: payload.period && payload.period.label,
        current: payload.summary && payload.summary.current,
        periodSummary: payload.summary && payload.summary.period,
        agencyCount: (payload.agencyRows || []).length,
        rekeningCount: (payload.rekeningRows || []).length,
        dailyPaymentCount: (payload.dailyPayments || []).length,
        mismatchCount:
          payload.summary && payload.summary.current
            ? Number(
                payload.summary.current.operationalFinancialMismatchCount || 0,
              )
            : 0,
      },
      null,
      2,
    ),
  );

  return payload;
}

/**
 * =========================================================
 * PDF EXPORT ADAPTER V2 - STAGE 2B
 * =========================================================
 *
 * Dipanggil dari frontend atau langsung dari Apps Script editor.
 * Bila dijalankan tanpa parameter, default-nya adalah Semua Data.
 *
 * Fungsi ini hanya:
 * 1. membaca payload Shared Managerial Engine V2;
 * 2. merender template PDF_Managerial_THS_V2.html;
 * 3. membuat file PDF di Google Drive.
 *
 * Tidak mengubah transaksi, Master Kavling, atau log database.
 */
function exportManagerialPdfTHSV2(filterPayload) {
  const filters =
    filterPayload && typeof filterPayload === "object"
      ? filterPayload
      : { filter: "all" };

  try {
    const data = getManagerialExportPayloadTHS(filters);
    const now = new Date();

    const dateCode = Utilities.formatDate(
      now,
      MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
      "yyyyMMdd-HHmmss",
    );

    const fileName =
      MANAGERIAL_REPORT_V2_CONFIG.PDF_FILE_PREFIX + "_" + dateCode + ".pdf";

    // Metadata export hanya ditambahkan pada payload render ini.
    // Data sumber dari Shared Engine tetap read-only.
    data.metadata.fileName = fileName;
    data.metadata.exportFormat = "PDF";
    data.metadata.exportedAt = Utilities.formatDate(
      now,
      MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
      "dd/MM/yyyy HH:mm:ss",
    );

    const template = HtmlService.createTemplateFromFile(
      MANAGERIAL_REPORT_V2_CONFIG.PDF_TEMPLATE,
    );

    template.data = data;

    const htmlOutput = template.evaluate().setTitle(fileName);

    const pdfBlob = htmlOutput.getBlob().getAs(MimeType.PDF).setName(fileName);

    if (!pdfBlob || pdfBlob.getBytes().length === 0) {
      throw new Error("Blob PDF kosong setelah template dirender.");
    }

    const folder = getOrCreateManagerialPdfFolderTHSV2_();
    const file = folder.createFile(pdfBlob);

    return {
      success: true,
      message: "PDF Managerial THS V2 berhasil dibuat.",
      engineVersion: data.metadata.version,
      fileId: file.getId(),
      fileName: file.getName(),
      fileSize: file.getSize(),
      url: file.getUrl(),
      folderId: folder.getId(),
      folderUrl: folder.getUrl(),
      periodLabel: data.period.label,
      generatedAt: data.metadata.generatedAt,
      exportedAt: data.metadata.exportedAt,
      summary: {
        soldUnit: Number(data.summary.current.soldUnit || 0),
        currentAppliedBalance: Number(
          data.summary.current.currentAppliedBalance || 0,
        ),
        totalFinalOfficial: Number(
          data.summary.current.totalFinalOfficial || 0,
        ),
        netCash: Number(data.summary.period.netCash || 0),
        pendingAmount: Number(data.summary.period.pendingAmount || 0),
      },
    };
  } catch (error) {
    const message =
      error && error.message ? error.message : String(error || "Unknown error");

    throw new Error("Gagal export PDF Managerial THS V2: " + message);
  }
}

/**
 * Membuat atau mengambil folder Drive khusus PDF Managerial V2.
 */
function getOrCreateManagerialPdfFolderTHSV2_() {
  const folderName = MANAGERIAL_REPORT_V2_CONFIG.PDF_FOLDER_NAME;

  const folders = DriveApp.getFoldersByName(folderName);

  if (folders.hasNext()) {
    return folders.next();
  }

  return DriveApp.createFolder(folderName);
}

/**
 * Test export nyata ke Google Drive.
 * Aman dijalankan dari dropdown Apps Script tanpa parameter.
 */
function testExportManagerialPdfTHSV2() {
  const result = exportManagerialPdfTHSV2({
    filter: "all",
  });

  Logger.log(JSON.stringify(result, null, 2));

  return result;
}

function testManagerialMutationFallbackTHSV2() {
  const masterRows = [
    {
      idKavling: "THS-E-004",
      blokNoKavling: "E-4",
      type: "Gold",
      luas: 100,
      hargaCashDasar: 250000000,
      hargaMinSetelahDiskon: 250000000,
      statusKavling: "BF",
    },
  ];

  const transactions = [
    {
      source: "TRANSACTION",
      sourceId: "TRX-LAMA",
      idTransaksi: "TRX-LAMA",
      idBuyer: "BYR-1",
      nikBuyer: "1234567890123456",
      idKavling: "THS-A-001",
      blokNoKavling: "A-1",
      namaBuyer: "Buyer Simulasi",
      namaAgency: "Agency Simulasi",
      namaMarketing: "Marketing Simulasi",
      financialClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_IN,
      countsCurrentAppliedBalance: false,
      currentAppliedAmount: 0,
      eventDate: "2026-07-01 10:00:00",
      eventTimestamp: parseManagerialEventTimestampV2_("2026-07-01 10:00:00"),
    },
  ];

  const logs = [
    {
      idLog: "LOG-MUTASI-MASUK-1",
      timestamp: "2026-07-10 12:00:00",
      idKavling: "THS-E-004",
      jenisAksi: "MUTASI_MASUK",
      statusLama: "Available",
      statusBaru: "BF",
      idTransaksi: "TRX-MUTASI-HILANG",
      namaBuyer: "Buyer Simulasi",
      paymentStatus: "BF",
      nominal: 100000000,
      catatan:
        "Pindahan dari: THS-A-001 | Harga deal baru: Rp 250000000 | Sisa bayar baru: Rp 150000000",
      createdBy: "tester",
    },
  ];

  const events = buildManagerialLogEventsV2_(logs, transactions, masterRows);
  const fallback = events.filter(function (row) {
    return row.mutationFallback;
  })[0];

  if (!fallback) {
    throw new Error("FAIL: fallback MUTASI_MASUK tidak terbentuk.");
  }

  if (Number(fallback.currentAppliedAmount || 0) !== 100000000) {
    throw new Error("FAIL: saldo fallback mutasi tidak sesuai.");
  }

  if (Number(fallback.signedPeriodCash || 0) !== 0) {
    throw new Error("FAIL: mutasi fallback tidak boleh menjadi arus kas.");
  }

  Logger.log(
    JSON.stringify(
      {
        success: true,
        test: "MUTATION_LOG_FALLBACK",
        currentAppliedAmount: fallback.currentAppliedAmount,
        signedPeriodCash: fallback.signedPeriodCash,
        estimatedPrice: fallback.hargaKesepakatan,
        recordState: fallback.recordState,
      },
      null,
      2,
    ),
  );

  return fallback;
}

/**
 * =========================================================
 * KLASIFIKASI LEDGER
 * =========================================================
 *
 * PENTING:
 * - financialClass menjelaskan jenis kejadian finansial asli.
 * - recordState menjelaskan kondisi row saat ini.
 * - closed payment tetap dapat menjadi historical CASH_IN pada tanggal bayar.
 * - currentAppliedAmount hanya menghitung saldo yang masih melekat ke unit aktif.
 */
function classifyManagerialLedgerRowTHS_(trx) {
  const statusRaw = String(trx.statusTransaksi || "").trim();
  const status = statusRaw.toLowerCase();
  const financeRaw =
    String(trx.validasiFinance || "Pending").trim() || "Pending";
  const finance = financeRaw.toLowerCase();
  const nominal = Number(trx.nominalBayar || 0);

  const metode = String(trx.metodeBayar || "").toLowerCase();
  const rekening = String(trx.namaRekening || "").toLowerCase();
  const catatan = String(trx.catatan || "").toLowerCase();

  const isApproved = finance === "approved";
  const isPending = finance === "" || finance === "pending";
  const isRejected = finance === "rejected";

  const isVoidState = containsAnyManagerialV2_(status, [
    "void",
    "batal",
    "error",
    "test",
    "duplicate",
    "duplikat",
  ]);

  const isClosed = status.indexOf("closed") !== -1;
  const isPendingUpgrade = status === "pending upgrade";
  const isActive = status === "aktif";

  // Jangan memakai status "Closed - Mutasi" sebagai penanda mutasi masuk.
  // Row lama yang ditutup karena mutasi tetap merupakan cash-in historis asli.
  const isExplicitMutationRow =
    metode.indexOf("mutasi") !== -1 ||
    rekening.indexOf("mutasi") !== -1 ||
    catatan.indexOf("mutasi unit") !== -1;

  // Refund sebagian dibuat sebagai row nominal negatif.
  // Refund total dibaca dari LOG_HISTORY_KAVLING_THS agar tidak double count.
  const isExplicitRefundRow =
    nominal < 0 ||
    metode.indexOf("refund") !== -1 ||
    rekening.indexOf("refund") !== -1 ||
    catatan.indexOf("refund sebagian") !== -1;

  const isClosedUpgrade = isClosed && status.indexOf("upgrade") !== -1;
  const isClosedRefund = isClosed && status.indexOf("refund") !== -1;
  const isClosedMutation = isClosed && status.indexOf("mutasi") !== -1;

  let recordState = "OTHER";
  if (isVoidState) recordState = "VOIDED";
  else if (isPendingUpgrade) recordState = "PENDING_UPGRADE";
  else if (isActive) recordState = "ACTIVE";
  else if (isClosedUpgrade) recordState = "CLOSED_UPGRADE";
  else if (isClosedRefund) recordState = "CLOSED_REFUND";
  else if (isClosedMutation) recordState = "CLOSED_MUTATION";
  else if (isClosed) recordState = "CLOSED";

  let financialClass = MANAGERIAL_LEDGER_CLASS_V2.OTHER;

  if (isVoidState) {
    financialClass = MANAGERIAL_LEDGER_CLASS_V2.VOIDED_PAYMENT;
  } else if (isRejected) {
    financialClass = MANAGERIAL_LEDGER_CLASS_V2.REJECTED_PAYMENT;
  } else if (isPending && nominal !== 0) {
    financialClass = MANAGERIAL_LEDGER_CLASS_V2.PENDING_PAYMENT;
  } else if (isApproved && isExplicitMutationRow) {
    financialClass = MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION;
  } else if (isApproved && isExplicitRefundRow) {
    financialClass = MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND;
  } else if (isApproved && nominal > 0) {
    financialClass = MANAGERIAL_LEDGER_CLASS_V2.CASH_IN;
  }

  const countsPeriodCashIn =
    financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_IN;

  const countsPeriodRefund =
    financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND;

  const isCurrentBalanceState = isActive || isClosedUpgrade;

  const countsCurrentAppliedBalance =
    isCurrentBalanceState &&
    isApproved &&
    !isVoidState &&
    !isClosedRefund &&
    !isClosedMutation &&
    (financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_IN ||
      financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND ||
      financialClass === MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION);

  const signedPeriodCash = countsPeriodCashIn
    ? Math.abs(nominal)
    : countsPeriodRefund
      ? -Math.abs(nominal)
      : 0;

  const currentAppliedAmount = countsCurrentAppliedBalance ? nominal : 0;

  return {
    source: "TRANSACTION",
    sourceId: trx.idTransaksi || "",
    idTransaksi: trx.idTransaksi || "",
    idBuyer: trx.idBuyer || "",
    nikBuyer: trx.nikBuyer || "",
    idKavling: trx.idKavling || "",
    blokNoKavling: trx.blokNoKavling || "",
    type: trx.type || "",
    luas: Number(trx.luas || 0),

    namaBuyer: trx.namaBuyer || "",
    noHpBuyer: trx.noHpBuyer || "",
    namaAgency: trx.namaAgency || "",
    namaMarketing: trx.namaMarketing || "",

    paymentStatus: trx.paymentStatus || "",
    statusTransaksi: statusRaw,
    validasiFinance: financeRaw,
    recordState: recordState,
    financialClass: financialClass,

    metodeBayar: trx.metodeBayar || "",
    idRekening: trx.idRekening || "",
    namaRekening: trx.namaRekening || "",
    namaBank: trx.namaBank || "",
    noRekening: trx.noRekening || "",
    atasNama: trx.atasNama || "",
    namaPt: trx.namaPt || "",

    nominalBayar: nominal,
    signedPeriodCash: signedPeriodCash,
    currentAppliedAmount: currentAppliedAmount,

    countsPeriodCashIn: countsPeriodCashIn,
    countsPeriodRefund: countsPeriodRefund,
    countsCurrentAppliedBalance: countsCurrentAppliedBalance,
    isExplicitMutationRow: isExplicitMutationRow,
    isExplicitRefundRow: isExplicitRefundRow,
    isHistoricalClosed: isClosed,

    hargaKesepakatan: Number(trx.hargaKesepakatan || 0),
    hargaPricelist: Number(trx.hargaPricelist || 0),
    hargaPricelistOriginal: Number(trx.hargaPricelistOriginal || 0),
    hargaPricelistAdjusted: Number(trx.hargaPricelistAdjusted || 0),
    hargaDealAktif: Number(trx.hargaDealAktif || 0),
    statusHargaDeal: trx.statusHargaDeal || "",
    minimalMasukNuansa: Number(trx.minimalMasukNuansa || 0),
    feeAgencyMaks: Number(trx.feeAgencyMaks || 0),
    feeAgencyFinal: Number(trx.feeAgencyFinal || 0),
    diskonAgency: Number(trx.diskonAgency || 0),
    spareDiskonAktif: trx.spareDiskonAktif || "TIDAK",
    spareDiskonNominal: Number(trx.spareDiskonNominal || 0),

    tanggalBayar: trx.tanggalBayar || "",
    createdAt: trx.createdAt || "",
    eventDate: trx.tanggalBayar || trx.createdAt || "",
    eventTimestamp: parseManagerialEventTimestampV2_(
      trx.tanggalBayar || trx.createdAt || "",
    ),

    catatan: trx.catatan || "",
    validasiBy: trx.validasiBy || "",
    validasiAt: trx.validasiAt || "",
    catatanValidasi: trx.catatanValidasi || "",
    createdBy: trx.createdBy || "",
  };
}

/**
 * =========================================================
 * CURRENT PORTFOLIO
 * =========================================================
 */
function buildManagerialCurrentPortfolioV2_(
  masterRows,
  classifiedRows,
  filters,
) {
  const masterMap = {};
  const allRowsByUnit = {};
  const currentRowsByUnit = {};

  masterRows.forEach(function (row) {
    masterMap[String(row.idKavling || "").trim()] = row;
  });

  classifiedRows.forEach(function (row) {
    const idKavling = String(row.idKavling || "").trim();
    if (!idKavling) return;

    if (!allRowsByUnit[idKavling]) allRowsByUnit[idKavling] = [];
    allRowsByUnit[idKavling].push(row);

    if (row.countsCurrentAppliedBalance) {
      if (!currentRowsByUnit[idKavling]) currentRowsByUnit[idKavling] = [];
      currentRowsByUnit[idKavling].push(row);
    }
  });

  const result = [];

  Object.keys(currentRowsByUnit).forEach(function (idKavling) {
    const currentRows = currentRowsByUnit[idKavling]
      .slice()
      .sort(sortManagerialEventsAscV2_);
    const allRows = (allRowsByUnit[idKavling] || [])
      .slice()
      .sort(sortManagerialEventsAscV2_);
    const master = masterMap[idKavling] || {};

    const totalApplied = currentRows.reduce(function (sum, row) {
      return sum + Number(row.currentAppliedAmount || 0);
    }, 0);

    // Saldo 0 atau negatif tidak dianggap portofolio terjual aktif.
    if (totalApplied <= 0) return;

    const latestCurrent = currentRows[currentRows.length - 1] || {};
    const priceContext = resolveManagerialPriceContextV2_(allRows);

    const estimatedBilling = Number(priceContext.estimatedBilling || 0);
    const finalOfficial = Number(priceContext.finalOfficial || 0);
    const outstandingEstimate = Math.max(estimatedBilling - totalApplied, 0);
    const outstandingFinal = priceContext.isFinal
      ? Math.max(finalOfficial - totalApplied, 0)
      : 0;

    const financialStatus = deriveManagerialFinancialStatusV2_(
      totalApplied,
      estimatedBilling,
    );

    const row = {
      idKavling: idKavling,
      blokNoKavling: latestCurrent.blokNoKavling || master.blokNoKavling || "",
      type: latestCurrent.type || master.type || "",
      luas: Number(latestCurrent.luas || master.luas || 0),

      idBuyer: latestCurrent.idBuyer || "",
      nikBuyer: latestCurrent.nikBuyer || "",
      namaBuyer: latestCurrent.namaBuyer || "",
      noHpBuyer: latestCurrent.noHpBuyer || "",
      namaAgency: latestCurrent.namaAgency || "",
      namaMarketing: latestCurrent.namaMarketing || "",

      operationalStatus: master.statusKavling || "",
      financialStatus: financialStatus,

      isHargaDealFinal: priceContext.isFinal,
      statusHargaDeal: priceContext.statusHargaDeal,
      hargaPricelistOriginal: priceContext.hargaPricelistOriginal,
      hargaPricelistAdjusted: priceContext.hargaPricelistAdjusted,
      spareDiskonNominal: priceContext.spareDiskonNominal,
      estimatedBilling: estimatedBilling,
      finalOfficial: finalOfficial,
      totalAppliedBalance: totalApplied,
      outstandingEstimate: outstandingEstimate,
      outstandingFinal: outstandingFinal,
      progressPercent:
        estimatedBilling > 0 ? Math.min(totalApplied / estimatedBilling, 1) : 0,

      transferredBalance: currentRows.reduce(function (sum, item) {
        return (
          sum +
          (item.financialClass === MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION
            ? Number(item.currentAppliedAmount || 0)
            : 0)
        );
      }, 0),

      currentCashLedgerBalance: currentRows.reduce(function (sum, item) {
        return (
          sum +
          (item.financialClass !== MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION
            ? Number(item.currentAppliedAmount || 0)
            : 0)
        );
      }, 0),

      feeAgencyMaks: Number(priceContext.feeAgencyMaks || 0),
      feeAgencyFinal: Number(priceContext.feeAgencyFinal || 0),
      minimalMasukNuansa: Number(priceContext.minimalMasukNuansa || 0),
      diskonAgency: Number(priceContext.diskonAgency || 0),

      activeLedgerRows: currentRows.length,
      latestPaymentDate: latestCurrent.eventDate || "",
      latestTransactionId: latestCurrent.idTransaksi || "",
    };

    if (matchesManagerialDimensionFiltersV2_(row, filters)) {
      result.push(row);
    }
  });

  return result.sort(function (a, b) {
    return String(a.blokNoKavling || a.idKavling).localeCompare(
      String(b.blokNoKavling || b.idKavling),
    );
  });
}

function resolveManagerialPriceContextV2_(rows) {
  const sorted = (rows || []).slice().sort(sortManagerialEventsAscV2_);

  const eligibleRows = sorted.filter(function (row) {
    const finance = String(row.validasiFinance || "")
      .trim()
      .toLowerCase();
    const hasPrice =
      Number(
        row.hargaDealAktif ||
          row.hargaKesepakatan ||
          row.hargaPricelistAdjusted ||
          row.hargaPricelist ||
          row.hargaPricelistOriginal ||
          0,
      ) > 0;

    return (
      finance === "approved" &&
      row.financialClass !== MANAGERIAL_LEDGER_CLASS_V2.VOIDED_PAYMENT &&
      row.financialClass !== MANAGERIAL_LEDGER_CLASS_V2.REJECTED_PAYMENT &&
      row.financialClass !== MANAGERIAL_LEDGER_CLASS_V2.PENDING_PAYMENT &&
      hasPrice
    );
  });

  const usableRows = eligibleRows.length
    ? eligibleRows
    : sorted.filter(function (row) {
        return (
          Number(
            row.hargaDealAktif ||
              row.hargaKesepakatan ||
              row.hargaPricelistAdjusted ||
              row.hargaPricelist ||
              row.hargaPricelistOriginal ||
              0,
          ) > 0
        );
      });

  let latestAny = null;
  let latestFinal = null;

  usableRows.forEach(function (row) {
    latestAny = row;
    if (isManagerialFinalDealStatusV2_(row.statusHargaDeal)) {
      latestFinal = row;
    }
  });

  const source = latestFinal || latestAny || {};
  const isFinal = !!latestFinal;

  const original = Number(
    source.hargaPricelistOriginal ||
      source.hargaPricelist ||
      source.hargaKesepakatan ||
      0,
  );

  const adjusted = Number(
    source.hargaPricelistAdjusted ||
      source.hargaPricelist ||
      Math.max(original - Number(source.spareDiskonNominal || 0), 0) ||
      source.hargaKesepakatan ||
      0,
  );

  const finalOfficial = isFinal
    ? Number(source.hargaDealAktif || source.hargaKesepakatan || 0)
    : 0;

  const estimatedBilling = finalOfficial > 0 ? finalOfficial : adjusted;

  return {
    isFinal: isFinal,
    statusHargaDeal: source.statusHargaDeal || "Belum Final",
    hargaPricelistOriginal: original,
    hargaPricelistAdjusted: adjusted,
    spareDiskonNominal: Number(source.spareDiskonNominal || 0),
    estimatedBilling: estimatedBilling,
    finalOfficial: finalOfficial,
    minimalMasukNuansa: Number(source.minimalMasukNuansa || 0),
    feeAgencyMaks: Number(source.feeAgencyMaks || 0),
    feeAgencyFinal: Number(source.feeAgencyFinal || 0),
    diskonAgency: Number(source.diskonAgency || 0),
  };
}

/**
 * =========================================================
 * LOG EVENTS
 * =========================================================
 */
function getManagerialAuditLogsV2_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(MANAGERIAL_REPORT_V2_CONFIG.LOG_SHEET_NAME);

  if (!sheet) return [];

  const table = getSimpleSheetData_(sheet);

  return (table.data || []).map(function (row) {
    return {
      idLog: row.ID_LOG || "",
      timestamp: formatDateTime_(row.TIMESTAMP),
      idKavling: row.ID_KAVLING || "",
      jenisAksi: row.JENIS_AKSI || "",
      statusLama: row.STATUS_LAMA || "",
      statusBaru: row.STATUS_BARU || "",
      idTransaksi: row.ID_TRANSAKSI || "",
      namaBuyer: row.NAMA_BUYER || "",
      paymentStatus: row.PAYMENT_STATUS || "",
      nominal: Number(row.NOMINAL || 0),
      catatan: row.CATATAN || "",
      createdBy: row.CREATED_BY || "",
    };
  });
}

function buildManagerialLogEventsV2_(logs, classifiedTransactions, masterRows) {
  const result = [];
  const transactionRows = classifiedTransactions || [];
  const sourceLogs = logs || [];
  const masterMap = {};

  (masterRows || []).forEach(function (row) {
    const id = String(row.idKavling || "").trim();
    if (id) masterMap[id] = row;
  });

  function findLatestContextByUnit(idKavling) {
    const rows = transactionRows.filter(function (row) {
      return (
        idKavling && String(row.idKavling || "") === String(idKavling || "")
      );
    });

    return rows.slice().sort(sortManagerialEventsAscV2_).pop() || {};
  }

  function findContext(log) {
    const sameTransaction = transactionRows.filter(function (row) {
      return (
        log.idTransaksi &&
        String(row.idTransaksi || "") === String(log.idTransaksi || "")
      );
    });

    const sameUnit = transactionRows.filter(function (row) {
      return (
        log.idKavling &&
        String(row.idKavling || "") === String(log.idKavling || "")
      );
    });

    const candidates = sameTransaction.length ? sameTransaction : sameUnit;
    const directContext =
      candidates.slice().sort(sortManagerialEventsAscV2_).pop() || {};

    if (
      directContext.idKavling ||
      directContext.idBuyer ||
      directContext.namaBuyer
    ) {
      return directContext;
    }

    // MUTASI_MASUK kadang kehilangan row transaksi baru.
    // Ambil konteks buyer/agency dari kavling asal yang tertulis di catatan log.
    const sourceUnitId = extractManagerialLogValueV2_(
      log.catatan,
      "Pindahan dari",
    );
    return findLatestContextByUnit(sourceUnitId);
  }

  function hasMatchingTransaction(log) {
    const idTransaksi = String(log.idTransaksi || "").trim();
    if (!idTransaksi) return false;

    return transactionRows.some(function (row) {
      return String(row.idTransaksi || "").trim() === idTransaksi;
    });
  }

  function hasLaterClosingEvent(log) {
    const idKavling = String(log.idKavling || "").trim();
    const currentTime = parseManagerialEventTimestampV2_(log.timestamp || "");

    if (!idKavling || !currentTime) return false;

    return sourceLogs.some(function (other) {
      if (String(other.idKavling || "").trim() !== idKavling) return false;

      const action = String(other.jenisAksi || "")
        .trim()
        .toUpperCase();
      if (action !== "MUTASI_KELUAR" && action !== "REFUND_TOTAL") return false;

      const otherTime = parseManagerialEventTimestampV2_(other.timestamp || "");
      return otherTime > currentTime;
    });
  }

  function isMasterStillSold(idKavling) {
    const master = masterMap[String(idKavling || "").trim()] || {};
    const status = String(master.statusKavling || "")
      .trim()
      .toLowerCase();
    return status === "bf" || status === "dp" || status === "lunas";
  }

  sourceLogs.forEach(function (log) {
    const context = findContext(log);
    const master = masterMap[String(log.idKavling || "").trim()] || {};
    const action = String(log.jenisAksi || "")
      .trim()
      .toUpperCase();

    // Refund total tidak memiliki row transaksi negatif,
    // sehingga wajib dibentuk dari log sebagai cash-out nyata.
    if (action === "REFUND_TOTAL") {
      result.push({
        source: "LOG",
        sourceId: log.idLog || "",
        idTransaksi: log.idTransaksi || "",
        idBuyer: context.idBuyer || "",
        nikBuyer: context.nikBuyer || "",
        idKavling: log.idKavling || "",
        blokNoKavling: context.blokNoKavling || master.blokNoKavling || "",
        type: context.type || master.type || "",
        luas: Number(context.luas || master.luas || 0),
        namaBuyer: log.namaBuyer || context.namaBuyer || "",
        noHpBuyer: context.noHpBuyer || "",
        namaAgency: context.namaAgency || "",
        namaMarketing: context.namaMarketing || "",
        paymentStatus: log.paymentStatus || "Refund Total",
        statusTransaksi: "LOG - REFUND TOTAL",
        validasiFinance: "Approved",
        recordState: "LOG_EVENT",
        financialClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND,
        metodeBayar: extractManagerialLogValueV2_(log.catatan, "Metode"),
        idRekening: "",
        namaRekening: "REFUND TOTAL",
        namaBank: "",
        noRekening: "",
        atasNama: "",
        namaPt: "",
        nominalBayar: -Math.abs(Number(log.nominal || 0)),
        signedPeriodCash: -Math.abs(Number(log.nominal || 0)),
        currentAppliedAmount: 0,
        countsPeriodCashIn: false,
        countsPeriodRefund: true,
        countsCurrentAppliedBalance: false,
        isExplicitMutationRow: false,
        isExplicitRefundRow: true,
        isHistoricalClosed: false,
        mutationDirection: "",
        mutationFallback: false,
        fallbackReason: "",
        eventDate: log.timestamp || "",
        eventTimestamp: parseManagerialEventTimestampV2_(log.timestamp || ""),
        tanggalBayar: log.timestamp || "",
        createdAt: log.timestamp || "",
        catatan: log.catatan || "",
        validasiBy: log.createdBy || "",
        validasiAt: log.timestamp || "",
        catatanValidasi: "Refund total tercatat melalui log history",
        createdBy: log.createdBy || "",
      });
      return;
    }

    // Mutasi tetap audit non-cash.
    // Jika MUTASI_MASUK kehilangan row transaksi, log menjadi fallback saldo unit.
    if (action === "MUTASI_KELUAR" || action === "MUTASI_MASUK") {
      const nominal = Math.abs(Number(log.nominal || 0));
      const paymentStatus = String(log.paymentStatus || "").trim();
      const paymentKey = paymentStatus.toLowerCase();
      const mutationPrice = parseManagerialCurrencyV2_(
        extractManagerialLogValueV2_(log.catatan, "Harga deal baru"),
      );

      const matchingTransactionExists = hasMatchingTransaction(log);
      const laterClosingEventExists = hasLaterClosingEvent(log);
      const masterStillSold = isMasterStillSold(log.idKavling);

      const useAsCurrentBalanceFallback =
        action === "MUTASI_MASUK" &&
        nominal > 0 &&
        !matchingTransactionExists &&
        !laterClosingEventExists &&
        masterStillSold;

      const inferredFinal = paymentKey === "dp" || paymentKey === "lunas";
      const inferredDealStatus =
        paymentKey === "lunas"
          ? "Locked"
          : paymentKey === "dp"
            ? "Final SPK"
            : "Belum Final";

      const originalPrice = Number(
        master.hargaCashDasar ||
          master.hargaMinSetelahDiskon ||
          mutationPrice ||
          context.hargaPricelistOriginal ||
          context.hargaKesepakatan ||
          0,
      );

      const adjustedPrice = Number(
        master.hargaMinSetelahDiskon ||
          mutationPrice ||
          context.hargaPricelistAdjusted ||
          originalPrice ||
          0,
      );

      const effectivePrice = Number(
        mutationPrice || adjustedPrice || context.hargaKesepakatan || 0,
      );

      result.push({
        source: "LOG",
        sourceId: log.idLog || "",
        idTransaksi: log.idTransaksi || "",
        idBuyer: context.idBuyer || "",
        nikBuyer: context.nikBuyer || "",
        idKavling: log.idKavling || "",
        blokNoKavling: context.blokNoKavling || master.blokNoKavling || "",
        type: context.type || master.type || "",
        luas: Number(context.luas || master.luas || 0),
        namaBuyer: log.namaBuyer || context.namaBuyer || "",
        noHpBuyer: context.noHpBuyer || "",
        namaAgency: context.namaAgency || "",
        namaMarketing: context.namaMarketing || "",
        paymentStatus: paymentStatus,
        statusTransaksi: "LOG - " + action,
        validasiFinance: "Approved",
        recordState: useAsCurrentBalanceFallback
          ? "MUTATION_LOG_FALLBACK"
          : "LOG_EVENT",
        financialClass: MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION,
        metodeBayar: "Mutasi Unit",
        idRekening: "",
        namaRekening: "MUTASI UNIT",
        namaBank: "",
        noRekening: "",
        atasNama: "",
        namaPt: "",
        nominalBayar: action === "MUTASI_KELUAR" ? -nominal : nominal,
        signedPeriodCash: 0,
        currentAppliedAmount: useAsCurrentBalanceFallback ? nominal : 0,
        countsPeriodCashIn: false,
        countsPeriodRefund: false,
        countsCurrentAppliedBalance: useAsCurrentBalanceFallback,
        isExplicitMutationRow: true,
        isExplicitRefundRow: false,
        isHistoricalClosed: false,
        mutationDirection: action === "MUTASI_MASUK" ? "IN" : "OUT",
        mutationFallback: useAsCurrentBalanceFallback,
        fallbackReason: useAsCurrentBalanceFallback
          ? "Row transaksi mutasi masuk tidak ditemukan; saldo dipulihkan dari LOG_HISTORY_KAVLING_THS."
          : "",

        hargaKesepakatan: effectivePrice,
        hargaPricelist: adjustedPrice,
        hargaPricelistOriginal: originalPrice,
        hargaPricelistAdjusted: adjustedPrice,
        hargaDealAktif: inferredFinal ? effectivePrice : 0,
        statusHargaDeal: inferredDealStatus,
        minimalMasukNuansa: 0,
        feeAgencyMaks: 0,
        feeAgencyFinal: 0,
        diskonAgency: 0,
        spareDiskonAktif: "TIDAK",
        spareDiskonNominal: 0,

        eventDate: log.timestamp || "",
        eventTimestamp: parseManagerialEventTimestampV2_(log.timestamp || ""),
        tanggalBayar: log.timestamp || "",
        createdAt: log.timestamp || "",
        catatan: log.catatan || "",
        validasiBy: log.createdBy || "",
        validasiAt: log.timestamp || "",
        catatanValidasi: useAsCurrentBalanceFallback
          ? "Fallback saldo mutasi dari log; bukan uang masuk baru."
          : "Mutasi adalah perpindahan saldo, bukan uang masuk baru",
        createdBy: log.createdBy || "",
      });
    }
  });

  return result;
}

/**
 * =========================================================
 * SUMMARY BUILDERS
 * =========================================================
 */

/**
 * =========================================================
 * STAGE 2F.3D.5C.2
 * CURRENT SUMMARY — DUAL SURFACE MIGRATION
 * =========================================================
 *
 * Legacy surface:
 * - dipertahankan EXACT untuk backward compatibility.
 *
 * Semantic surface:
 * - canonical Stage 2F truth;
 * - NUP != physical asset;
 * - physical area only from KAVLING;
 * - financial position != sold physical unit.
 *
 * Consumer switch BELUM dilakukan pada stage ini.
 * =========================================================
 */
function buildManagerialCurrentSummaryV2_(
  masterRows,
  portfolioRows,
  unitStatus,
  finalEstimate,
  stage2fSemanticContext,
) {
  const legacy = buildManagerialLegacyCurrentSummaryV2_(
    masterRows,
    portfolioRows,
    unitStatus,
    finalEstimate,
  );

  const semanticContext =
    stage2fSemanticContext || getManagerialStage2FSemanticContextV2_();

  const semantic = buildManagerialCurrentSemanticSummaryStage2FV2_(
    portfolioRows,
    finalEstimate,
    semanticContext,
  );

  return Object.assign({}, legacy, {
    semantic: semantic,
  });
}

/**
 * =========================================================
 * LEGACY CURRENT SUMMARY
 * =========================================================
 *
 * IMPORTANT:
 * Isi function ini sengaja merupakan behavior existing.
 * Jangan "dibetulkan" pada 5C.2.
 *
 * Tujuan:
 * memberi compatibility surface yang identik sampai
 * downstream consumer dimigrasikan.
 * =========================================================
 */
function buildManagerialLegacyCurrentSummaryV2_(
  masterRows,
  portfolioRows,
  unitStatus,
  finalEstimate,
) {
  return {
    totalUnit: masterRows.length,

    soldUnit: portfolioRows.length,

    availableUnit: Number(unitStatus.financial.available.count || 0),

    holdUnit: Number(unitStatus.financial.hold.count || 0),

    totalLuas: sumManagerialV2_(masterRows, "luas"),

    soldLuas: sumManagerialV2_(portfolioRows, "luas"),

    soldPercent:
      masterRows.length > 0 ? portfolioRows.length / masterRows.length : 0,

    soldLuasPercent:
      sumManagerialV2_(masterRows, "luas") > 0
        ? sumManagerialV2_(portfolioRows, "luas") /
          sumManagerialV2_(masterRows, "luas")
        : 0,

    currentAppliedBalance: sumManagerialV2_(
      portfolioRows,
      "totalAppliedBalance",
    ),

    transferredBalance: sumManagerialV2_(portfolioRows, "transferredBalance"),

    currentCashLedgerBalance: sumManagerialV2_(
      portfolioRows,
      "currentCashLedgerBalance",
    ),

    totalEstimatedBilling: finalEstimate.totalEstimatedBilling,

    totalFinalOfficial: finalEstimate.totalFinalOfficial,

    totalOutstandingEstimate: finalEstimate.totalOutstandingEstimate,

    totalOutstandingFinal: finalEstimate.totalOutstandingFinal,

    finalDealCount: finalEstimate.finalDealCount,

    belumFinalCount: finalEstimate.belumFinalCount,

    operationalFinancialMismatchCount: unitStatus.mismatches.length,
  };
}

/**
 * =========================================================
 * CANONICAL STAGE 2F CURRENT SUMMARY
 * =========================================================
 */
function buildManagerialCurrentSemanticSummaryStage2FV2_(
  portfolioRows,
  finalEstimate,
  stage2fSemanticContext,
) {
  const context = stage2fSemanticContext || {};

  const semantic = context.semantic || {};

  const inventory = semantic.inventory || {};

  const presales = inventory.presales || {};

  const physical = inventory.physical || {};

  const presalesStatus = presales.status || {};

  const physicalStatus = physical.status || {};

  const physicalAreaByStatus = physical.areaByStatus || {};

  const lookup = context.lookup || {};

  const currentByKavling = lookup.currentByKavling || {};

  /**
   * -------------------------------------------------------
   * FINANCIAL POSITION SUBJECT BREAKDOWN
   * -------------------------------------------------------
   *
   * Portfolio tetap financial concept.
   * Di sini kita hanya klasifikasikan subject-nya.
   */
  let presalesPositionCount = 0;
  let physicalPositionCount = 0;
  let unknownPositionCount = 0;

  (portfolioRows || []).forEach(function (row) {
    const idKavling = String(row.idKavling || "").trim();

    const currentContext = currentByKavling[idKavling] || {};

    const unitKind = String(currentContext.unitKind || "")
      .trim()
      .toUpperCase();

    if (unitKind === "NUP") {
      presalesPositionCount += 1;
    } else if (unitKind === "KAVLING") {
      physicalPositionCount += 1;
    } else {
      unknownPositionCount += 1;
    }
  });

  /**
   * -------------------------------------------------------
   * PRESALES SEMANTICS
   * -------------------------------------------------------
   */
  const presalesTotal = Number(presales.total || 0);

  const presalesAvailable = Number(presalesStatus.available || 0);

  const presalesBF = Number(presalesStatus.bf || 0);

  const presalesDP = Number(presalesStatus.dp || 0);

  const presalesLunas = Number(presalesStatus.lunas || 0);

  const presalesHold = Number(presalesStatus.hold || 0);

  const presalesActivated = presalesBF + presalesDP + presalesLunas;

  /**
   * -------------------------------------------------------
   * PHYSICAL SEMANTICS
   * -------------------------------------------------------
   *
   * BF = reserved / keep.
   *
   * DP + Lunas = sold physical.
   *
   * committed = BF + DP + Lunas.
   */
  const physicalTotal = Number(physical.total || 0);

  const physicalAvailable = Number(physicalStatus.available || 0);

  const physicalBF = Number(physicalStatus.bf || 0);

  const physicalDP = Number(physicalStatus.dp || 0);

  const physicalLunas = Number(physicalStatus.lunas || 0);

  const physicalHold = Number(physicalStatus.hold || 0);

  const physicalReservedUnits = physicalBF;

  const physicalSoldUnits = physicalDP + physicalLunas;

  const physicalCommittedUnits = physicalBF + physicalDP + physicalLunas;

  const physicalTotalArea = Number(physical.totalLuas || 0);

  const physicalReservedArea = Number(physicalAreaByStatus.bf || 0);

  const physicalSoldArea =
    Number(physicalAreaByStatus.dp || 0) +
    Number(physicalAreaByStatus.lunas || 0);

  const physicalCommittedArea =
    Number(physicalAreaByStatus.bf || 0) +
    Number(physicalAreaByStatus.dp || 0) +
    Number(physicalAreaByStatus.lunas || 0);

  /**
   * -------------------------------------------------------
   * FINAL CANONICAL SURFACE
   * -------------------------------------------------------
   */
  return {
    stage: "2F.3D.5C.2",

    version: "2F.3D.5C.2-v1.0.0",

    mode: "DUAL_SURFACE_CURRENT_SUMMARY",

    authority: "STAGE2F_MANAGERIAL_SEMANTIC_READ_MODEL",

    legacyCompatibility: {
      enabled: true,

      legacyKeysPreserved: true,

      consumerSwitchApplied: false,
    },

    /**
     * -------------------------------------------
     * NUP / PRESALES RIGHTS
     * -------------------------------------------
     */
    presales: {
      domain: "NUP_PRESALES",

      totalRights: presalesTotal,

      availableRights: presalesAvailable,

      bfRights: presalesBF,

      dpRights: presalesDP,

      lunasRights: presalesLunas,

      holdRights: presalesHold,

      activatedRights: presalesActivated,

      activatedPercent:
        presalesTotal > 0 ? presalesActivated / presalesTotal : 0,

      physicalArea: 0,

      legacyPlaceholderAreaIgnored: Number(
        presales.legacyPlaceholderAreaIgnored || 0,
      ),
    },

    /**
     * -------------------------------------------
     * PHYSICAL ASSET
     * -------------------------------------------
     */
    physical: {
      domain: "PHYSICAL_KAVLING",

      totalUnits: physicalTotal,

      availableUnits: physicalAvailable,

      reservedUnits: physicalReservedUnits,

      dpUnits: physicalDP,

      lunasUnits: physicalLunas,

      soldUnits: physicalSoldUnits,

      committedUnits: physicalCommittedUnits,

      holdUnits: physicalHold,

      totalArea: physicalTotalArea,

      reservedArea: physicalReservedArea,

      soldArea: physicalSoldArea,

      committedArea: physicalCommittedArea,

      soldPercent: physicalTotal > 0 ? physicalSoldUnits / physicalTotal : 0,

      committedPercent:
        physicalTotal > 0 ? physicalCommittedUnits / physicalTotal : 0,

      soldAreaPercent:
        physicalTotalArea > 0 ? physicalSoldArea / physicalTotalArea : 0,

      committedAreaPercent:
        physicalTotalArea > 0 ? physicalCommittedArea / physicalTotalArea : 0,
    },

    /**
     * -------------------------------------------
     * FINANCIAL POSITIONS
     * -------------------------------------------
     *
     * TIDAK disebut "soldUnit".
     */
    financialPositions: {
      activePositionCount: (portfolioRows || []).length,

      presalesPositionCount: presalesPositionCount,

      physicalPositionCount: physicalPositionCount,

      unknownPositionCount: unknownPositionCount,

      currentAppliedBalance: sumManagerialV2_(
        portfolioRows,
        "totalAppliedBalance",
      ),

      transferredBalance: sumManagerialV2_(portfolioRows, "transferredBalance"),

      currentCashLedgerBalance: sumManagerialV2_(
        portfolioRows,
        "currentCashLedgerBalance",
      ),

      totalEstimatedBilling: Number(finalEstimate.totalEstimatedBilling || 0),

      totalFinalOfficial: Number(finalEstimate.totalFinalOfficial || 0),

      totalOutstandingEstimate: Number(
        finalEstimate.totalOutstandingEstimate || 0,
      ),

      totalOutstandingFinal: Number(finalEstimate.totalOutstandingFinal || 0),

      finalDealCount: Number(finalEstimate.finalDealCount || 0),

      belumFinalCount: Number(finalEstimate.belumFinalCount || 0),
    },

    /**
     * -------------------------------------------
     * SEMANTIC DECLARATION
     * -------------------------------------------
     */
    definitions: {
      nup: "Hak pilih presales; bukan kavling fisik.",

      physical: "Aset kavling fisik aktif.",

      reserved:
        "BF / keep physical unit; belum dihitung sebagai sold physical.",

      sold: "Physical unit dengan status DP atau Lunas.",

      financialPosition:
        "Subject dengan saldo Approved aktif; tidak identik dengan kavling fisik terjual.",
    },
  };
}

function buildManagerialPeriodSummaryV2_(events) {
  const cashInRows = events.filter(function (row) {
    return row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_IN;
  });

  const refundRows = events.filter(function (row) {
    return row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND;
  });

  const pendingRows = events.filter(function (row) {
    return row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.PENDING_PAYMENT;
  });

  const rejectedRows = events.filter(function (row) {
    return row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.REJECTED_PAYMENT;
  });

  const voidRows = events.filter(function (row) {
    return row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.VOIDED_PAYMENT;
  });

  const mutationRows = events.filter(function (row) {
    return row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION;
  });

  const grossCashIn = cashInRows.reduce(function (sum, row) {
    return (
      sum + Math.abs(Number(row.signedPeriodCash || row.nominalBayar || 0))
    );
  }, 0);

  const refundOut = refundRows.reduce(function (sum, row) {
    return (
      sum + Math.abs(Number(row.signedPeriodCash || row.nominalBayar || 0))
    );
  }, 0);

  const pendingAmount = pendingRows.reduce(function (sum, row) {
    return sum + Math.abs(Number(row.nominalBayar || 0));
  }, 0);

  const rejectedAmount = rejectedRows.reduce(function (sum, row) {
    return sum + Math.abs(Number(row.nominalBayar || 0));
  }, 0);

  const voidAmount = voidRows.reduce(function (sum, row) {
    return sum + Math.abs(Number(row.nominalBayar || 0));
  }, 0);

  const uniqueUnits = {};
  const uniqueBuyers = {};
  const uniqueAgencies = {};

  events.forEach(function (row) {
    if (row.idKavling) uniqueUnits[row.idKavling] = true;

    const buyerKey = row.idBuyer || row.nikBuyer || row.namaBuyer;
    if (buyerKey) uniqueBuyers[buyerKey] = true;

    if (row.namaAgency) uniqueAgencies[row.namaAgency] = true;
  });

  const mutationPrimaryMap = {};
  mutationRows.forEach(function (row) {
    const key =
      row.idTransaksi ||
      row.sourceId ||
      [row.idKavling, row.eventDate].join("|");
    if (!mutationPrimaryMap[key] || row.source === "TRANSACTION") {
      mutationPrimaryMap[key] = row;
    }
  });
  const mutationPrimaryRows = Object.values(mutationPrimaryMap);

  return {
    eventCount: events.length,
    grossCashIn: grossCashIn,
    refundOut: refundOut,
    netCash: grossCashIn - refundOut,
    cashInCount: cashInRows.length,
    refundCount: refundRows.length,

    pendingAmount: pendingAmount,
    pendingCount: pendingRows.length,
    rejectedAmount: rejectedAmount,
    rejectedCount: rejectedRows.length,
    voidAmount: voidAmount,
    voidCount: voidRows.length,

    mutationAuditAmount: mutationPrimaryRows.reduce(function (sum, row) {
      return sum + Math.abs(Number(row.nominalBayar || 0));
    }, 0),
    mutationEventCount: mutationPrimaryRows.length,

    uniqueUnitCount: Object.keys(uniqueUnits).length,
    uniqueBuyerCount: Object.keys(uniqueBuyers).length,
    uniqueAgencyCount: Object.keys(uniqueAgencies).length,
  };
}

function buildManagerialFinalEstimateV2_(portfolioRows) {
  const finalRows = portfolioRows.filter(function (row) {
    return row.isHargaDealFinal;
  });

  const estimateRows = portfolioRows.filter(function (row) {
    return !row.isHargaDealFinal;
  });

  return {
    totalEstimatedBilling: sumManagerialV2_(portfolioRows, "estimatedBilling"),
    totalFinalOfficial: sumManagerialV2_(portfolioRows, "finalOfficial"),
    totalAppliedBalance: sumManagerialV2_(portfolioRows, "totalAppliedBalance"),
    totalOutstandingEstimate: sumManagerialV2_(
      portfolioRows,
      "outstandingEstimate",
    ),
    totalOutstandingFinal: sumManagerialV2_(portfolioRows, "outstandingFinal"),

    finalDealCount: finalRows.length,
    belumFinalCount: estimateRows.length,
    finalDealValue: sumManagerialV2_(finalRows, "finalOfficial"),
    estimatedDealValue: sumManagerialV2_(estimateRows, "estimatedBilling"),

    bfEstimateCount: estimateRows.filter(function (row) {
      return row.financialStatus === "BF";
    }).length,
    dpFinalCount: finalRows.filter(function (row) {
      return row.financialStatus === "DP";
    }).length,
    lunasFinalCount: finalRows.filter(function (row) {
      return row.financialStatus === "Lunas";
    }).length,
  };
}

/**
 * =========================================================
 * UNIT STATUS
 * =========================================================
 */
/**
 * =========================================================
 * STAGE 2F.3D.5C.3
 * UNIT STATUS — DUAL SURFACE SEMANTIC MIGRATION
 * =========================================================
 *
 * LEGACY:
 * - operational / financial / mismatches tetap dipertahankan.
 *
 * CANONICAL:
 * - Presales Operational Status
 * - Physical Operational Status
 * - Financial Position Funding Band
 *
 * CRITICAL:
 * Operational status TIDAK dibandingkan langsung dengan
 * funding progress sebagai status bisnis yang sama.
 * =========================================================
 */
function buildManagerialUnitStatusV2_(
  masterRows,
  portfolioRows,
  globalPortfolioRows,
  stage2fSemanticContext,
) {
  const legacy = buildManagerialLegacyUnitStatusV2_(masterRows, portfolioRows);

  const semanticContext =
    stage2fSemanticContext || getManagerialStage2FSemanticContextV2_();

  const semantic = buildManagerialUnitStatusSemanticStage2FV2_(
    portfolioRows,
    globalPortfolioRows,
    semanticContext,
    legacy,
  );

  return {
    operational: legacy.operational,
    financial: legacy.financial,
    mismatches: legacy.mismatches,

    semantic: semantic,
  };
}

/**
 * =========================================================
 * LEGACY UNIT STATUS
 * =========================================================
 *
 * EXACT compatibility behavior.
 *
 * Jangan diperbaiki di C.3 karena downstream legacy
 * masih bergantung pada shape ini.
 * =========================================================
 */
function buildManagerialLegacyUnitStatusV2_(masterRows, portfolioRows) {
  const operational = createManagerialStatusBucketV2_();

  const financial = createManagerialStatusBucketV2_();

  const portfolioMap = {};
  const mismatches = [];

  (portfolioRows || []).forEach(function (row) {
    portfolioMap[row.idKavling] = row;
  });

  (masterRows || []).forEach(function (master) {
    addManagerialStatusBucketV2_(
      operational,
      normalizeManagerialUnitStatusV2_(master.statusKavling),
      master,
    );

    const portfolio = portfolioMap[master.idKavling];

    let financialStatus = "Available";

    if (portfolio) {
      financialStatus = portfolio.financialStatus;
    } else if (
      String(master.statusKavling || "")
        .trim()
        .toLowerCase() === "hold"
    ) {
      financialStatus = "Hold";
    }

    addManagerialStatusBucketV2_(
      financial,
      normalizeManagerialUnitStatusV2_(financialStatus),
      master,
    );

    const operationalStatus = normalizeManagerialUnitStatusV2_(
      master.statusKavling,
    );

    const normalizedFinancialStatus =
      normalizeManagerialUnitStatusV2_(financialStatus);

    if (operationalStatus !== normalizedFinancialStatus) {
      mismatches.push({
        idKavling: master.idKavling || "",

        blokNoKavling: master.blokNoKavling || "",

        operationalStatus: master.statusKavling || "",

        financialStatus: financialStatus,

        reason: portfolio
          ? "Status finance diturunkan dari saldo Approved aktif."
          : "Master menunjukkan status penjualan tetapi belum ada saldo Approved aktif.",
      });
    }
  });

  return {
    operational: operational,
    financial: financial,

    mismatches: mismatches.slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),
  };
}

/**
 * =========================================================
 * CANONICAL STAGE 2F UNIT STATUS
 * =========================================================
 */
function buildManagerialUnitStatusSemanticStage2FV2_(
  portfolioRows,
  globalPortfolioRows,
  stage2fSemanticContext,
  legacyUnitStatus,
) {
  const context = stage2fSemanticContext || {};

  const semantic = context.semantic || {};

  const inventory = semantic.inventory || {};

  const presales = inventory.presales || {};

  const physical = inventory.physical || {};

  const presalesStatus = presales.status || {};

  const physicalStatus = physical.status || {};

  const physicalAreaByStatus = physical.areaByStatus || {};

  const currentRows =
    semantic.current && Array.isArray(semantic.current.rows)
      ? semantic.current.rows
      : [];

  const lookup = context.lookup || {};

  const currentByKavling = lookup.currentByKavling || {};

  /**
   * -------------------------------------------------------
   * FINANCIAL POSITION FUNDING BANDS
   * -------------------------------------------------------
   *
   * These are NOT BF / DP business statuses.
   *
   * They only describe how much Approved balance has
   * funded the current estimated/final billing position.
   */
  const fundingBands = createManagerialFundingBandBucketStage2FV2_();

  const subjectDomain = {
    presales: 0,
    physical: 0,
    unknown: 0,
  };

  /**
   * -------------------------------------------------------
   * FILTERED FINANCIAL POSITIONS
   * -------------------------------------------------------
   *
   * Funding bands mengikuti Managerial reporting scope.
   */
  const filteredPortfolioMap = {};

  (portfolioRows || []).forEach(function (row) {
    const idKavling = String(row.idKavling || "").trim();

    if (idKavling) {
      filteredPortfolioMap[idKavling] = row;
    }

    const currentContext = currentByKavling[idKavling] || {};

    const unitKind = String(currentContext.unitKind || "")
      .trim()
      .toUpperCase();

    if (unitKind === "NUP") {
      subjectDomain.presales += 1;
    } else if (unitKind === "KAVLING") {
      subjectDomain.physical += 1;
    } else {
      subjectDomain.unknown += 1;
    }

    const fundingBand = deriveManagerialFundingBandStage2FV2_(
      row.totalAppliedBalance,
      row.estimatedBilling,
    );

    addManagerialFundingBandStage2FV2_(fundingBands, fundingBand, row);
  });

  /**
   * -------------------------------------------------------
   * GLOBAL FINANCIAL POSITION MAP
   * -------------------------------------------------------
   *
   * CRITICAL:
   * Dipakai hanya sebagai current integrity authority.
   *
   * Reporting filters TIDAK BOLEH menentukan apakah sebuah
   * subject benar-benar mempunyai saldo Approved aktif.
   */
  const globalPortfolioMap = {};

  (globalPortfolioRows || []).forEach(function (row) {
    const idKavling = String(row.idKavling || "").trim();

    if (!idKavling) return;

    globalPortfolioMap[idKavling] = row;
  });

  /**
   * -------------------------------------------------------
   * SEMANTIC RECONCILIATION
   * -------------------------------------------------------
   *
   * We no longer compare:
   *
   * operational BF
   *     vs
   * financial progress DP
   *
   * because those are different dimensions.
   *
   * Instead we flag true business anomalies:
   *
   * - committed operational status with no active balance;
   * - active balance while operational status is Available;
   * - Hold with active balance;
   * - unknown operational status;
   * - unknown UNIT_KIND.
   */
  const semanticAnomalies = [];

  currentRows.forEach(function (row) {
    const idKavling = String(row.idKavling || "").trim();

    const unitKind = String(row.unitKind || "")
      .trim()
      .toUpperCase();

    const operationalStatus = normalizeManagerialUnitStatusV2_(
      row.statusKavling,
    );

    const portfolio = globalPortfolioMap[idKavling];

    const hasActiveBalance =
      !!portfolio && Number(portfolio.totalAppliedBalance || 0) > 0;

    const committedOperational =
      operationalStatus === "bf" ||
      operationalStatus === "dp" ||
      operationalStatus === "lunas";

    if (unitKind !== "NUP" && unitKind !== "KAVLING") {
      semanticAnomalies.push({
        code: "UNKNOWN_UNIT_KIND",

        idKavling: idKavling,

        unitKind: unitKind,

        operationalStatus: row.statusKavling || "",

        hasActiveBalance: hasActiveBalance,
      });

      return;
    }

    if (committedOperational && !hasActiveBalance) {
      semanticAnomalies.push({
        code: "OPERATIONAL_COMMITTED_WITHOUT_ACTIVE_BALANCE",

        idKavling: idKavling,

        unitKind: unitKind,

        operationalStatus: row.statusKavling || "",

        hasActiveBalance: false,
      });
    }

    if (operationalStatus === "available" && hasActiveBalance) {
      semanticAnomalies.push({
        code: "ACTIVE_BALANCE_ON_AVAILABLE",

        idKavling: idKavling,

        unitKind: unitKind,

        operationalStatus: row.statusKavling || "",

        appliedBalance: Number(portfolio.totalAppliedBalance || 0),
      });
    }

    if (operationalStatus === "hold" && hasActiveBalance) {
      semanticAnomalies.push({
        code: "ACTIVE_BALANCE_ON_HOLD",

        idKavling: idKavling,

        unitKind: unitKind,

        operationalStatus: row.statusKavling || "",

        appliedBalance: Number(portfolio.totalAppliedBalance || 0),
      });
    }

    if (operationalStatus === "other") {
      semanticAnomalies.push({
        code: "UNKNOWN_OPERATIONAL_STATUS",

        idKavling: idKavling,

        unitKind: unitKind,

        operationalStatus: row.statusKavling || "",
      });
    }
  });

  const legacyMismatchCount =
    legacyUnitStatus && Array.isArray(legacyUnitStatus.mismatches)
      ? legacyUnitStatus.mismatches.length
      : 0;

  return {
    stage: "2F.3D.5C.3",

    version: "2F.3D.5C.3-v1.0.0",

    mode: "DUAL_SURFACE_UNIT_STATUS",

    authority: "STAGE2F_MANAGERIAL_SEMANTIC_READ_MODEL",

    hardening: {
      stage: "2F.3D.5C.3R1",

      filterScopeIntegrity: true,

      integrityAuthority: "GLOBAL_CURRENT_PORTFOLIO",

      reportingAuthority: "MANAGERIAL_FILTERED_CURRENT_PORTFOLIO",

      contractPersistent: true,
    },

    scope: {
      presalesOperational: "GLOBAL_CURRENT_INVENTORY",

      physicalOperational: "GLOBAL_CURRENT_INVENTORY",

      financialPositions: "MANAGERIAL_FILTERED_CURRENT_PORTFOLIO",

      fundingBands: "MANAGERIAL_FILTERED_CURRENT_PORTFOLIO",

      reconciliation: "GLOBAL_CURRENT_INTEGRITY",
    },

    legacyCompatibility: {
      enabled: true,

      legacyOperationalPreserved: true,

      legacyFinancialPreserved: true,

      legacyMismatchPreserved: true,

      consumerSwitchApplied: false,
    },

    /**
     * -------------------------------------------
     * PRESALES OPERATIONAL STATUS
     * -------------------------------------------
     */
    presalesOperational: {
      domain: "NUP_PRESALES",

      totalRights: Number(presales.total || 0),

      availableRights: Number(presalesStatus.available || 0),

      bfRights: Number(presalesStatus.bf || 0),

      dpRights: Number(presalesStatus.dp || 0),

      lunasRights: Number(presalesStatus.lunas || 0),

      holdRights: Number(presalesStatus.hold || 0),

      closedRefundRights: Number(presalesStatus.closedRefund || 0),

      closedMutasiRights: Number(presalesStatus.closedMutasi || 0),

      otherRights: Number(presalesStatus.other || 0),

      physicalArea: 0,

      legacyPlaceholderAreaIgnored: Number(
        presales.legacyPlaceholderAreaIgnored || 0,
      ),
    },

    /**
     * -------------------------------------------
     * PHYSICAL OPERATIONAL STATUS
     * -------------------------------------------
     */
    physicalOperational: {
      domain: "PHYSICAL_KAVLING",

      totalUnits: Number(physical.total || 0),

      availableUnits: Number(physicalStatus.available || 0),

      bfUnits: Number(physicalStatus.bf || 0),

      dpUnits: Number(physicalStatus.dp || 0),

      lunasUnits: Number(physicalStatus.lunas || 0),

      holdUnits: Number(physicalStatus.hold || 0),

      otherUnits: Number(physicalStatus.other || 0),

      totalArea: Number(physical.totalLuas || 0),

      areaByStatus: {
        available: Number(physicalAreaByStatus.available || 0),

        bf: Number(physicalAreaByStatus.bf || 0),

        dp: Number(physicalAreaByStatus.dp || 0),

        lunas: Number(physicalAreaByStatus.lunas || 0),

        hold: Number(physicalAreaByStatus.hold || 0),

        other: Number(physicalAreaByStatus.other || 0),
      },
    },

    /**
     * -------------------------------------------
     * FINANCIAL POSITION STATUS
     * -------------------------------------------
     *
     * Funding bands intentionally do NOT use
     * BF/DP/Lunas business labels.
     */
    financialPositions: {
      totalActivePositions: (portfolioRows || []).length,

      globalActivePositions: (globalPortfolioRows || []).length,

      filteredActivePositions: (portfolioRows || []).length,

      subjectDomain: subjectDomain,

      fundingBands: fundingBands,

      fundingBandDefinitions: {
        noBalance: "Tidak ada saldo Approved aktif.",

        unknownBilling: "Ada saldo aktif tetapi billing basis belum tersedia.",

        partialLt40: "Saldo aktif kurang dari 40% billing.",

        partial40To99: "Saldo aktif minimal 40% tetapi belum 100% billing.",

        fullyFunded: "Saldo aktif minimal 100% dari billing.",
      },
    },

    /**
     * -------------------------------------------
     * SEMANTIC RECONCILIATION
     * -------------------------------------------
     */
    reconciliation: {
      integrityScope: "GLOBAL_CURRENT_INTEGRITY",

      globalActivePositionCount: (globalPortfolioRows || []).length,

      filteredActivePositionCount: (portfolioRows || []).length,

      reportingFilterMayReducePositions: true,

      reportingFilterAffectsIntegrityTruth: false,

      semanticAnomalyCount: semanticAnomalies.length,

      semanticAnomalies: semanticAnomalies.slice(
        0,
        MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
      ),

      legacyComparatorMismatchCount: legacyMismatchCount,

      legacyComparatorPolicy: "DEPRECATED_CROSS_DIMENSION_COMPARISON",

      crossDimensionComparisonAllowed: false,

      rule: "Operational sales status and financial funding progress are separate dimensions and must not be compared as equivalent statuses.",
    },

    definitions: {
      presalesOperational: "Status operasional Hak Pilih NUP.",

      physicalOperational: "Status operasional kavling fisik.",

      financialPosition: "Posisi saldo Approved aktif terhadap billing.",

      fundingBand:
        "Progress pendanaan; bukan BF/DP/Lunas sebagai status transaksi.",

      semanticAnomaly:
        "Kontradiksi nyata antara operational state dan keberadaan saldo aktif, bukan perbedaan label lintas dimensi.",
    },
  };
}

/**
 * =========================================================
 * FUNDING BAND HELPERS — STAGE 2F
 * =========================================================
 */
function createManagerialFundingBandBucketStage2FV2_() {
  return {
    noBalance: {
      label: "No Active Balance",
      count: 0,
      appliedBalance: 0,
      billing: 0,
      outstanding: 0,
    },

    unknownBilling: {
      label: "Unknown Billing",
      count: 0,
      appliedBalance: 0,
      billing: 0,
      outstanding: 0,
    },

    partialLt40: {
      label: "Partial < 40%",
      count: 0,
      appliedBalance: 0,
      billing: 0,
      outstanding: 0,
    },

    partial40To99: {
      label: "Partial 40–99%",
      count: 0,
      appliedBalance: 0,
      billing: 0,
      outstanding: 0,
    },

    fullyFunded: {
      label: "Fully Funded",
      count: 0,
      appliedBalance: 0,
      billing: 0,
      outstanding: 0,
    },
  };
}

function deriveManagerialFundingBandStage2FV2_(totalApplied, billing) {
  const applied = Number(totalApplied || 0);

  const billingValue = Number(billing || 0);

  if (applied <= 0) {
    return "noBalance";
  }

  if (billingValue <= 0) {
    return "unknownBilling";
  }

  if (applied >= billingValue) {
    return "fullyFunded";
  }

  const progress = applied / billingValue;

  if (progress >= 0.4) {
    return "partial40To99";
  }

  return "partialLt40";
}

function addManagerialFundingBandStage2FV2_(bucket, key, row) {
  const target = bucket[key] || bucket.unknownBilling;

  const applied = Number(row.totalAppliedBalance || 0);

  const billing = Number(row.estimatedBilling || 0);

  const outstanding = Math.max(billing - applied, 0);

  target.count += 1;

  target.appliedBalance += applied;

  target.billing += billing;

  target.outstanding += outstanding;
}

function createManagerialStatusBucketV2_() {
  return {
    available: { label: "Available", count: 0, luas: 0, nilaiDasar: 0 },
    bf: { label: "BF", count: 0, luas: 0, nilaiDasar: 0 },
    dp: { label: "DP", count: 0, luas: 0, nilaiDasar: 0 },
    lunas: { label: "Lunas", count: 0, luas: 0, nilaiDasar: 0 },
    hold: { label: "Hold", count: 0, luas: 0, nilaiDasar: 0 },
    other: { label: "Lainnya", count: 0, luas: 0, nilaiDasar: 0 },
  };
}

function addManagerialStatusBucketV2_(bucket, key, row) {
  const target = bucket[key] || bucket.other;
  target.count += 1;
  target.luas += Number(row.luas || 0);
  target.nilaiDasar += Number(
    row.hargaMinSetelahDiskon || row.hargaCashDasar || 0,
  );
}

/**
 * =========================================================
 * DAILY, AGENCY, REKENING, TRANSACTION ROWS
 * =========================================================
 */
function buildManagerialDailyPaymentsV2_(events) {
  const map = {};

  events.forEach(function (row) {
    if (
      row.financialClass !== MANAGERIAL_LEDGER_CLASS_V2.CASH_IN &&
      row.financialClass !== MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND
    ) {
      return;
    }

    const dateKey = getManagerialDateKeyV2_(row.eventDate);
    if (!dateKey) return;

    if (!map[dateKey]) {
      map[dateKey] = {
        tanggal: dateKey,
        grossCashIn: 0,
        refundOut: 0,
        netCash: 0,
        cashInCount: 0,
        refundCount: 0,
      };
    }

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_IN) {
      map[dateKey].grossCashIn += Math.abs(Number(row.signedPeriodCash || 0));
      map[dateKey].cashInCount += 1;
    } else {
      map[dateKey].refundOut += Math.abs(Number(row.signedPeriodCash || 0));
      map[dateKey].refundCount += 1;
    }

    map[dateKey].netCash = map[dateKey].grossCashIn - map[dateKey].refundOut;
  });

  return Object.values(map).sort(function (a, b) {
    return String(a.tanggal).localeCompare(String(b.tanggal));
  });
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.4
 * AGENCY CONTEXT — DUAL SURFACE MIGRATION
 * =========================================================
 *
 * Legacy:
 * - currentUnitCount
 * - totalLuas
 * tetap dipertahankan.
 *
 * Canonical:
 * - financial position != physical unit;
 * - NUP physical area = 0;
 * - current semantic authority = Stage 2F current context.
 * =========================================================
 */
function buildManagerialAgencyRowsV2_(
  portfolioRows,
  periodEvents,
  stage2fSemanticContext,
) {
  const semanticContext =
    stage2fSemanticContext || getManagerialStage2FSemanticContextV2_();

  const currentByKavling =
    semanticContext && semanticContext.lookup
      ? semanticContext.lookup.currentByKavling || {}
      : {};

  const map = {};

  function ensure(name) {
    const agencyName = String(name || "-").trim() || "-";

    if (!map[agencyName]) {
      map[agencyName] = {
        namaAgency: agencyName,

        /**
         * Legacy compatibility internals.
         */
        buyerSet: {},
        unitSet: {},

        currentUnitCount: 0,
        currentBuyerCount: 0,
        totalLuas: 0,

        totalEstimatedBilling: 0,
        totalFinalOfficial: 0,
        totalAppliedBalance: 0,
        totalOutstandingEstimate: 0,
        totalOutstandingFinal: 0,

        finalDealCount: 0,
        belumFinalCount: 0,

        periodGrossCashIn: 0,
        periodRefundOut: 0,
        periodNetCash: 0,
        periodCashInCount: 0,
        periodRefundCount: 0,

        pendingAmount: 0,
        pendingCount: 0,

        /**
         * Stage 2F internals.
         */
        semanticPresalesSet: {},
        semanticPhysicalSet: {},
        semanticUnknownSet: {},

        semanticPhysicalArea: 0,
        semanticLegacyPlaceholderAreaIgnored: 0,
      };
    }

    return map[agencyName];
  }

  /**
   * -------------------------------------------------------
   * CURRENT FINANCIAL POSITIONS
   * -------------------------------------------------------
   */
  (portfolioRows || []).forEach(function (row) {
    const target = ensure(row.namaAgency);

    const idKavling = String(row.idKavling || "").trim();

    /**
     * Legacy behavior preserved.
     */
    target.unitSet[idKavling] = true;

    const buyerKey = row.idBuyer || row.nikBuyer || row.namaBuyer;

    if (buyerKey) {
      target.buyerSet[buyerKey] = true;
    }

    target.totalLuas += Number(row.luas || 0);

    target.totalEstimatedBilling += Number(row.estimatedBilling || 0);

    target.totalFinalOfficial += Number(row.finalOfficial || 0);

    target.totalAppliedBalance += Number(row.totalAppliedBalance || 0);

    target.totalOutstandingEstimate += Number(row.outstandingEstimate || 0);

    target.totalOutstandingFinal += Number(row.outstandingFinal || 0);

    if (row.isHargaDealFinal) {
      target.finalDealCount += 1;
    } else {
      target.belumFinalCount += 1;
    }

    /**
     * -----------------------------------------
     * Canonical Stage 2F current context
     * -----------------------------------------
     */
    const currentContext = currentByKavling[idKavling] || {};

    const unitKind = String(currentContext.unitKind || "")
      .trim()
      .toUpperCase();

    if (unitKind === "NUP") {
      target.semanticPresalesSet[idKavling] = true;

      target.semanticLegacyPlaceholderAreaIgnored += Number(row.luas || 0);
    } else if (unitKind === "KAVLING") {
      target.semanticPhysicalSet[idKavling] = true;

      target.semanticPhysicalArea += Number(
        currentContext.physicalAreaContribution || 0,
      );
    } else {
      target.semanticUnknownSet[idKavling] = true;
    }
  });

  /**
   * -------------------------------------------------------
   * PERIOD FINANCIAL EVENTS
   * -------------------------------------------------------
   *
   * Financial math remains untouched.
   */
  (periodEvents || []).forEach(function (row) {
    const target = ensure(row.namaAgency);

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_IN) {
      target.periodGrossCashIn += Math.abs(Number(row.signedPeriodCash || 0));

      target.periodCashInCount += 1;
    }

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND) {
      target.periodRefundOut += Math.abs(Number(row.signedPeriodCash || 0));

      target.periodRefundCount += 1;
    }

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.PENDING_PAYMENT) {
      target.pendingAmount += Math.abs(Number(row.nominalBayar || 0));

      target.pendingCount += 1;
    }
  });

  return Object.values(map)
    .map(function (row) {
      /**
       * Legacy surface.
       */
      row.currentUnitCount = Object.keys(row.unitSet || {}).length;

      row.currentBuyerCount = Object.keys(row.buyerSet || {}).length;

      row.periodNetCash = row.periodGrossCashIn - row.periodRefundOut;

      /**
       * Canonical Stage 2F surface.
       */
      const presalesPositionCount = Object.keys(
        row.semanticPresalesSet || {},
      ).length;

      const physicalPositionCount = Object.keys(
        row.semanticPhysicalSet || {},
      ).length;

      const unknownPositionCount = Object.keys(
        row.semanticUnknownSet || {},
      ).length;

      const canonicalPositionCount =
        presalesPositionCount + physicalPositionCount + unknownPositionCount;

      row.semantic = {
        stage: "2F.3D.5C.4",

        mode: "DUAL_SURFACE_AGENCY_CONTEXT",

        authority: "STAGE2F_CURRENT_SEMANTIC_CONTEXT",

        scope: {
          currentPositions: "MANAGERIAL_FILTERED_CURRENT_PORTFOLIO",

          currentAssetContext: "STAGE2F_CURRENT_INVENTORY",

          periodFinancial: "MANAGERIAL_FILTERED_PERIOD_EVENTS",
        },

        currentPositions: {
          totalPositionCount: canonicalPositionCount,

          presalesPositionCount: presalesPositionCount,

          physicalPositionCount: physicalPositionCount,

          unknownPositionCount: unknownPositionCount,

          physicalArea: Number(row.semanticPhysicalArea || 0),

          legacyPlaceholderAreaIgnored: Number(
            row.semanticLegacyPlaceholderAreaIgnored || 0,
          ),

          buyerCount: row.currentBuyerCount,
        },

        periodFinancial: {
          grossCashIn: Number(row.periodGrossCashIn || 0),

          refundOut: Number(row.periodRefundOut || 0),

          netCash: Number(row.periodNetCash || 0),

          cashInCount: Number(row.periodCashInCount || 0),

          refundCount: Number(row.periodRefundCount || 0),

          pendingAmount: Number(row.pendingAmount || 0),

          pendingCount: Number(row.pendingCount || 0),
        },

        reconciliation: {
          canonicalPositionMatchesLegacyCount:
            canonicalPositionCount === row.currentUnitCount,

          legacyArea: Number(row.totalLuas || 0),

          canonicalPhysicalArea: Number(row.semanticPhysicalArea || 0),

          legacyAreaIsCanonicalPhysicalArea:
            Number(row.totalLuas || 0) ===
            Number(row.semanticPhysicalArea || 0),
        },

        legacyCompatibility: {
          currentUnitCountPreserved: true,
          totalLuasPreserved: true,
          financialValuesPreserved: true,
          consumerSwitchApplied: false,
        },
      };

      delete row.unitSet;
      delete row.buyerSet;

      delete row.semanticPresalesSet;
      delete row.semanticPhysicalSet;
      delete row.semanticUnknownSet;

      delete row.semanticPhysicalArea;
      delete row.semanticLegacyPlaceholderAreaIgnored;

      return row;
    })
    .sort(function (a, b) {
      return (
        Number(b.totalAppliedBalance || 0) - Number(a.totalAppliedBalance || 0)
      );
    });
}

function buildManagerialRekeningRowsV2_(periodEvents) {
  const map = {};

  periodEvents.forEach(function (row) {
    if (
      row.financialClass !== MANAGERIAL_LEDGER_CLASS_V2.CASH_IN &&
      row.financialClass !== MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND
    ) {
      return;
    }

    const key = [
      row.idRekening || "",
      row.namaRekening || row.namaBank || row.metodeBayar || "-",
      row.metodeBayar || "-",
    ].join("|");

    if (!map[key]) {
      map[key] = {
        idRekening: row.idRekening || "",
        namaRekening:
          row.namaRekening || row.namaBank || row.metodeBayar || "-",
        namaBank: row.namaBank || "",
        metodeBayar: row.metodeBayar || "-",
        cashInCount: 0,
        refundCount: 0,
        grossCashIn: 0,
        refundOut: 0,
        netCash: 0,

        // Compatibility untuk tabel lama.
        jumlahTransaksi: 0,
        totalUangMasuk: 0,
      };
    }

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_IN) {
      map[key].cashInCount += 1;
      map[key].grossCashIn += Math.abs(Number(row.signedPeriodCash || 0));
    } else {
      map[key].refundCount += 1;
      map[key].refundOut += Math.abs(Number(row.signedPeriodCash || 0));
    }

    map[key].netCash = map[key].grossCashIn - map[key].refundOut;
    map[key].jumlahTransaksi = map[key].cashInCount;
    map[key].totalUangMasuk = map[key].grossCashIn;
  });

  return Object.values(map).sort(function (a, b) {
    return Number(b.netCash || 0) - Number(a.netCash || 0);
  });
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.4
 * TRANSACTION CONTEXT — DUAL SURFACE MIGRATION
 * =========================================================
 */
function buildManagerialTransactionRowsV2_(events, stage2fSemanticContext) {
  const semanticContext =
    stage2fSemanticContext || getManagerialStage2FSemanticContextV2_();

  return (events || []).map(function (row) {
    /**
     * Legacy transaction surface.
     */
    const legacyRow = {
      source: row.source || "TRANSACTION",

      sourceId: row.sourceId || "",

      idTransaksi: row.idTransaksi || "",

      eventDate: row.eventDate || "",

      financialClass: row.financialClass || MANAGERIAL_LEDGER_CLASS_V2.OTHER,

      recordState: row.recordState || "OTHER",

      idBuyer: row.idBuyer || "",

      nikBuyer: row.nikBuyer || "",

      namaBuyer: row.namaBuyer || "",

      noHpBuyer: row.noHpBuyer || "",

      idKavling: row.idKavling || "",

      blokNoKavling: row.blokNoKavling || "",

      type: row.type || "",

      luas: Number(row.luas || 0),

      namaAgency: row.namaAgency || "",

      namaMarketing: row.namaMarketing || "",

      paymentStatus: row.paymentStatus || "",

      statusTransaksi: row.statusTransaksi || "",

      validasiFinance: row.validasiFinance || "",

      metodeBayar: row.metodeBayar || "",

      namaRekening: row.namaRekening || "",

      namaBank: row.namaBank || "",

      noRekening: row.noRekening || "",

      nominalLedger: Number(row.nominalBayar || 0),

      signedPeriodCash: Number(row.signedPeriodCash || 0),

      currentAppliedAmount: Number(row.currentAppliedAmount || 0),

      countsAsRealCash: !!(
        row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_IN ||
        row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND
      ),

      countsAsCurrentAppliedBalance: !!row.countsCurrentAppliedBalance,

      mutationDirection: row.mutationDirection || "",

      mutationFallback: !!row.mutationFallback,

      fallbackReason: row.fallbackReason || "",

      statusHargaDeal: row.statusHargaDeal || "",

      hargaKesepakatan: Number(row.hargaKesepakatan || 0),

      hargaPricelistAdjusted: Number(row.hargaPricelistAdjusted || 0),

      hargaDealAktif: Number(row.hargaDealAktif || 0),

      catatan: row.catatan || "",

      validasiBy: row.validasiBy || "",

      validasiAt: row.validasiAt || "",

      createdBy: row.createdBy || "",

      createdAt: row.createdAt || "",
    };

    legacyRow.semantic = buildManagerialTransactionSemanticContextStage2FV2_(
      row,
      semanticContext,
    );

    return legacyRow;
  });
}

/**
 * =========================================================
 * TRANSACTION HISTORICAL CONTEXT — STAGE 2F
 * =========================================================
 *
 * TRANSACTION:
 * historical truth berasal dari transaction snapshot.
 *
 * LOG:
 * related transaction snapshot hanya REFERENCE.
 * Current Master tidak digunakan sebagai historical truth.
 * =========================================================
 */
function buildManagerialTransactionSemanticContextStage2FV2_(
  row,
  stage2fSemanticContext,
) {
  const context = stage2fSemanticContext || {};

  const lookup = context.lookup || {};

  const historicalByTransaction = lookup.historicalByTransaction || {};

  const source = String(row.source || "TRANSACTION")
    .trim()
    .toUpperCase();

  const idTransaksi = String(row.idTransaksi || "").trim();

  const idKavling = String(row.idKavling || "").trim();

  const snapshot = idTransaksi ? historicalByTransaction[idTransaksi] : null;

  const snapshotSameUnit =
    !!snapshot && String(snapshot.idKavling || "").trim() === idKavling;

  /**
   * TRANSACTION ROW
   * ================================
   */
  if (source === "TRANSACTION") {
    const resolved = snapshotSameUnit === true;

    return {
      stage: "2F.3D.5C.4",

      mode: "HISTORICAL_TRANSACTION_CONTEXT",

      sourceKind: "TRANSACTION",

      contextAuthority: resolved
        ? "TRANSACTION_SNAPSHOT"
        : "UNRESOLVED_TRANSACTION_SNAPSHOT",

      historicalContextResolved: resolved,

      historicalSafe: resolved ? snapshot.historicalSafe === true : false,

      legacyFallbackUsed: resolved
        ? snapshot.legacyFallbackUsed === true
        : false,

      contractValid: resolved ? snapshot.contractValid === true : false,

      unitKind: resolved ? snapshot.unitKind || "" : "",

      domain: resolved ? snapshot.domain || "" : "",

      typeCode: resolved ? snapshot.typeCode || "" : "",

      typeName: resolved ? snapshot.typeName || "" : "",

      legalStatusCode: resolved ? snapshot.legalStatusCode || "" : "",

      legalStatusName: resolved ? snapshot.legalStatusName || "" : "",

      priceSchemeId: resolved ? snapshot.priceSchemeId || "" : "",

      snapshotStatus: resolved ? snapshot.snapshotStatus || "" : "",

      snapshotAt: resolved ? snapshot.snapshotAt || "" : "",

      legacyRecordedArea: Number(row.luas || 0),

      physicalAreaContribution: resolved
        ? Number(snapshot.physicalAreaContribution || 0)
        : 0,

      eventHistoricalTruth: resolved,

      relatedTransactionReferenceOnly: false,
    };
  }

  /**
   * LOG ROW
   * ================================
   *
   * LOG tidak otomatis memiliki canonical historical
   * transaction snapshot.
   *
   * Bila ID_TRANSAKSI cocok, snapshot hanya menjadi
   * RELATED REFERENCE.
   */
  const relatedResolved = snapshotSameUnit === true;

  return {
    stage: "2F.3D.5C.4",

    mode: "LOG_EVENT_CONTEXT",

    sourceKind: "LOG",

    contextAuthority: relatedResolved
      ? "RELATED_TRANSACTION_SNAPSHOT_REFERENCE"
      : "LOG_EVENT_ONLY",

    historicalContextResolved: false,

    historicalSafe: null,

    legacyFallbackUsed: null,

    contractValid: true,

    unitKindReference: relatedResolved ? snapshot.unitKind || "" : "",

    domainReference: relatedResolved ? snapshot.domain || "" : "",

    typeCodeReference: relatedResolved ? snapshot.typeCode || "" : "",

    typeNameReference: relatedResolved ? snapshot.typeName || "" : "",

    legalStatusCodeReference: relatedResolved
      ? snapshot.legalStatusCode || ""
      : "",

    priceSchemeIdReference: relatedResolved ? snapshot.priceSchemeId || "" : "",

    legacyRecordedArea: Number(row.luas || 0),

    /**
     * Log event NEVER contributes inventory area.
     */
    physicalAreaContribution: 0,

    eventHistoricalTruth: false,

    relatedTransactionReferenceOnly: relatedResolved,
  };
}

/**
 * =========================================================
 * DATA QUALITY & NOTES
 * =========================================================
 */

/**
 * =========================================================
 * STAGE 2F.3D.5C.5B
 * MANAGERIAL DATA QUALITY — DUAL SURFACE
 * =========================================================
 *
 * LEGACY:
 * seluruh key existing dipertahankan.
 *
 * CANONICAL:
 * quality truth memakai GLOBAL current + historical truth.
 *
 * READ ONLY.
 * =========================================================
 */
function buildManagerialDataQualityV2_(
  masterRows,
  rawTransactions,
  classifiedRows,
  logEvents,
  portfolioRows,
  globalPortfolioRows,
  unitStatus,
  stage2fSemanticContext,
) {
  const legacy = buildManagerialLegacyDataQualityV2_(
    masterRows,
    rawTransactions,
    classifiedRows,
    logEvents,
    portfolioRows,
    unitStatus,
  );

  const semantic = buildManagerialCanonicalDataQualityStage2FV2_(
    masterRows,
    rawTransactions,
    classifiedRows,
    logEvents,
    portfolioRows,
    globalPortfolioRows,
    unitStatus,
    stage2fSemanticContext,
    legacy,
  );

  return Object.assign({}, legacy, {
    semantic: semantic,
  });
}

/**
 * =========================================================
 * LEGACY DATA QUALITY
 * =========================================================
 *
 * EXACT compatibility behavior.
 *
 * Jangan gunakan surface ini sebagai canonical PASS/FAIL.
 * =========================================================
 */
function buildManagerialLegacyDataQualityV2_(
  masterRows,
  rawTransactions,
  classifiedRows,
  logEvents,
  portfolioRows,
  unitStatus,
) {
  const transactionIdMap = {};
  const duplicateIds = [];
  const missingPriceUnits = [];
  const negativeBalanceUnits = [];
  const pendingUpgradeRows = [];
  const mutationRows = [];
  const refundRows = [];
  const mutationFallbackLogIds = [];
  const missingMutationTransactionIds = [];
  const refundLogIds = [];

  (rawTransactions || []).forEach(function (row) {
    const id = String(row.idTransaksi || "").trim();

    if (!id) return;

    if (transactionIdMap[id]) {
      duplicateIds.push(id);
    }

    transactionIdMap[id] = true;
  });

  (classifiedRows || []).forEach(function (row) {
    if (
      row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.PENDING_PAYMENT &&
      row.recordState === "PENDING_UPGRADE"
    ) {
      pendingUpgradeRows.push(row.idTransaksi || "");
    }

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION) {
      mutationRows.push(row.idTransaksi || row.sourceId || "");
    }

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND) {
      refundRows.push(row.idTransaksi || row.sourceId || "");
    }
  });

  (logEvents || []).forEach(function (row) {
    if (row.mutationFallback) {
      mutationFallbackLogIds.push(row.sourceId || "");

      missingMutationTransactionIds.push(row.idTransaksi || "");
    }

    if (
      row.source === "LOG" &&
      row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND
    ) {
      refundLogIds.push(row.sourceId || "");
    }
  });

  /**
   * Legacy behavior intentionally FILTERED.
   */
  (portfolioRows || []).forEach(function (row) {
    if (Number(row.estimatedBilling || 0) <= 0) {
      missingPriceUnits.push(row.idKavling || "");
    }

    if (Number(row.totalAppliedBalance || 0) < 0) {
      negativeBalanceUnits.push(row.idKavling || "");
    }
  });

  return {
    masterUnitCount: (masterRows || []).length,

    transactionRowCount: (classifiedRows || []).length,

    currentPortfolioUnitCount: (portfolioRows || []).length,

    duplicateTransactionIds: uniqueManagerialV2_(duplicateIds).slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),

    missingPriceUnits: uniqueManagerialV2_(missingPriceUnits).slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),

    negativeBalanceUnits: uniqueManagerialV2_(negativeBalanceUnits).slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),

    pendingUpgradeTransactionIds: uniqueManagerialV2_(pendingUpgradeRows).slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),

    mutationTransactionIds: uniqueManagerialV2_(mutationRows).slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),

    mutationLogFallbackCount: uniqueManagerialV2_(mutationFallbackLogIds)
      .length,

    mutationFallbackLogIds: uniqueManagerialV2_(mutationFallbackLogIds).slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),

    missingMutationTransactionIds: uniqueManagerialV2_(
      missingMutationTransactionIds,
    ).slice(0, MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS),

    refundTransactionIds: uniqueManagerialV2_(refundRows).slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),

    refundLogIds: uniqueManagerialV2_(refundLogIds).slice(
      0,
      MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS,
    ),

    operationalFinancialMismatchCount:
      unitStatus && Array.isArray(unitStatus.mismatches)
        ? unitStatus.mismatches.length
        : 0,

    operationalFinancialMismatches:
      unitStatus && Array.isArray(unitStatus.mismatches)
        ? unitStatus.mismatches
        : [],
  };
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.5B
 * CANONICAL MANAGERIAL DATA QUALITY GATE
 * =========================================================
 *
 * IMPORTANT:
 * - Gate = GLOBAL integrity.
 * - Reporting filter tidak menentukan PASS / FAIL.
 * - Counts dihitung SEBELUM sample slicing.
 * =========================================================
 */
function buildManagerialCanonicalDataQualityStage2FV2_(
  masterRows,
  rawTransactions,
  classifiedRows,
  logEvents,
  portfolioRows,
  globalPortfolioRows,
  unitStatus,
  stage2fSemanticContext,
  legacyDataQuality,
) {
  const context =
    stage2fSemanticContext || getManagerialStage2FSemanticContextV2_();

  const semantic = context.semantic || {};

  const inventory = semantic.inventory || {};

  const presales = inventory.presales || {};

  const physical = inventory.physical || {};

  const historical = semantic.historical || {};

  const historicalRows = Array.isArray(historical.rows) ? historical.rows : [];

  const diagnostics = semantic.diagnostics || {};

  const reconciliation = diagnostics.reconciliation || {};

  const lookup = context.lookup || {};

  const currentByKavling = lookup.currentByKavling || {};

  const unitSemantic =
    unitStatus && unitStatus.semantic ? unitStatus.semantic : {};

  const unitReconciliation = unitSemantic.reconciliation || {};

  const maxSamples = Number(
    MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS || 100,
  );

  /**
   * =======================================================
   * 1. DUPLICATE TRANSACTION IDS — GLOBAL
   * =======================================================
   */
  const transactionIdMap = {};
  const duplicateIdsRaw = [];

  (rawTransactions || []).forEach(function (row) {
    const id = String(row.idTransaksi || "").trim();

    if (!id) return;

    if (transactionIdMap[id]) {
      duplicateIdsRaw.push(id);
    }

    transactionIdMap[id] = true;
  });

  const duplicateIds = uniqueManagerialV2_(duplicateIdsRaw);

  /**
   * =======================================================
   * 2. GLOBAL CURRENT FINANCIAL POSITION QUALITY
   * =======================================================
   */
  const missingBillingBasisIds = [];

  const globalFinancialDomain = {
    presales: 0,
    physical: 0,
    unknown: 0,
  };

  const unknownFinancialPositionIds = [];

  (globalPortfolioRows || []).forEach(function (row) {
    const idKavling = String(row.idKavling || "").trim();

    if (Number(row.estimatedBilling || 0) <= 0) {
      missingBillingBasisIds.push(idKavling);
    }

    const currentContext = currentByKavling[idKavling] || {};

    const unitKind = String(currentContext.unitKind || "")
      .trim()
      .toUpperCase();

    if (unitKind === "NUP") {
      globalFinancialDomain.presales += 1;
    } else if (unitKind === "KAVLING") {
      globalFinancialDomain.physical += 1;
    } else {
      globalFinancialDomain.unknown += 1;

      unknownFinancialPositionIds.push(idKavling);
    }
  });

  const uniqueMissingBillingBasisIds = uniqueManagerialV2_(
    missingBillingBasisIds,
  );

  const uniqueUnknownFinancialPositionIds = uniqueManagerialV2_(
    unknownFinancialPositionIds,
  );

  /**
   * =======================================================
   * 3. NEGATIVE CURRENT ALLOCATED BALANCE — GLOBAL
   * =======================================================
   *
   * Tidak memakai globalPortfolioRows karena
   * Current Portfolio builder membuang saldo <= 0.
   *
   * Kita audit ledger allocation sebelum pruning.
   */
  const integrityLedgerRows = (classifiedRows || []).concat(
    (logEvents || []).filter(function (row) {
      return !!row.countsCurrentAppliedBalance;
    }),
  );

  const currentBalanceByKavling = {};

  integrityLedgerRows.forEach(function (row) {
    if (!row.countsCurrentAppliedBalance) {
      return;
    }

    const idKavling = String(row.idKavling || "").trim();

    if (!idKavling) return;

    if (!currentBalanceByKavling[idKavling]) {
      currentBalanceByKavling[idKavling] = 0;
    }

    currentBalanceByKavling[idKavling] += Number(row.currentAppliedAmount || 0);
  });

  const negativeBalanceIds = Object.keys(currentBalanceByKavling).filter(
    function (idKavling) {
      return Number(currentBalanceByKavling[idKavling] || 0) < 0;
    },
  );

  /**
   * =======================================================
   * 4. OPERATIONAL / SEMANTIC INTEGRITY
   * =======================================================
   */
  const semanticAnomalyCount = Number(
    unitReconciliation.semanticAnomalyCount || 0,
  );

  const semanticAnomalySamples = Array.isArray(
    unitReconciliation.semanticAnomalies,
  )
    ? unitReconciliation.semanticAnomalies.slice(0, maxSamples)
    : [];

  /**
   * =======================================================
   * 5. HISTORICAL INTEGRITY
   * =======================================================
   */
  const historicalTotal = Number(historical.totalTransactions || 0);

  const historicalSafeCount = Number(historical.historicalSafeCount || 0);

  const historicalUnsafeCount = Number(historical.historicalUnsafeCount || 0);

  const historicalFallbackCount = Number(historical.legacyFallbackCount || 0);

  const historicalUnknownCount = Number(historical.unknownTransactions || 0);

  const unsafeHistoricalSamples = historicalRows
    .filter(function (row) {
      return row.historicalSafe !== true;
    })
    .map(function (row) {
      return {
        idTransaksi: row.idTransaksi || "",

        idKavling: row.idKavling || "",

        unitKind: row.unitKind || "",

        snapshotStatus: row.snapshotStatus || "",
      };
    })
    .slice(0, maxSamples);

  const fallbackHistoricalSamples = historicalRows
    .filter(function (row) {
      return row.legacyFallbackUsed === true || row.legacyFallback === true;
    })
    .map(function (row) {
      return {
        idTransaksi: row.idTransaksi || "",

        idKavling: row.idKavling || "",

        unitKind: row.unitKind || "",

        snapshotStatus: row.snapshotStatus || "",
      };
    })
    .slice(0, maxSamples);

  const unknownHistoricalSamples = historicalRows
    .filter(function (row) {
      const unitKind = String(row.unitKind || "")
        .trim()
        .toUpperCase();

      return unitKind !== "NUP" && unitKind !== "KAVLING";
    })
    .map(function (row) {
      return {
        idTransaksi: row.idTransaksi || "",

        idKavling: row.idKavling || "",

        unitKind: row.unitKind || "",
      };
    })
    .slice(0, maxSamples);

  /**
   * =======================================================
   * 6. RECOVERY / OPERATIONAL ATTENTION
   * =======================================================
   */
  const pendingUpgradeIdsRaw = [];
  const mutationTransactionIdsRaw = [];
  const refundTransactionIdsRaw = [];

  (classifiedRows || []).forEach(function (row) {
    if (
      row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.PENDING_PAYMENT &&
      row.recordState === "PENDING_UPGRADE"
    ) {
      pendingUpgradeIdsRaw.push(row.idTransaksi || "");
    }

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION) {
      mutationTransactionIdsRaw.push(row.idTransaksi || row.sourceId || "");
    }

    if (row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND) {
      refundTransactionIdsRaw.push(row.idTransaksi || row.sourceId || "");
    }
  });

  const mutationFallbackIdsRaw = [];
  const missingMutationTransactionIdsRaw = [];
  const refundLogIdsRaw = [];

  (logEvents || []).forEach(function (row) {
    if (row.mutationFallback) {
      mutationFallbackIdsRaw.push(row.sourceId || "");

      missingMutationTransactionIdsRaw.push(row.idTransaksi || "");
    }

    if (
      row.source === "LOG" &&
      row.financialClass === MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND
    ) {
      refundLogIdsRaw.push(row.sourceId || "");
    }
  });

  const pendingUpgradeIds = uniqueManagerialV2_(pendingUpgradeIdsRaw);

  const mutationTransactionIds = uniqueManagerialV2_(mutationTransactionIdsRaw);

  const refundTransactionIds = uniqueManagerialV2_(refundTransactionIdsRaw);

  const mutationFallbackIds = uniqueManagerialV2_(mutationFallbackIdsRaw);

  const missingMutationTransactionIds = uniqueManagerialV2_(
    missingMutationTransactionIdsRaw,
  );

  const refundLogIds = uniqueManagerialV2_(refundLogIdsRaw);

  /**
   * =======================================================
   * 7. REQUIRED STAGE 2F RECONCILIATION
   * =======================================================
   */
  const requiredReconciliationChecks = [
    "dashboardContractValid",
    "currentDomainTotalMatches",
    "currentNupMatchesDashboard",
    "currentPhysicalMatchesDashboard",
    "nupPhysicalAreaZero",
    "physicalAreaMatchesDashboard",
    "currentRuntimeContractValid",
    "historicalDomainTotalMatches",
    "historicalRuntimeContractValid",
    "historicalSafeAll",
    "historicalLegacyFallbackZero",
    "historicalNupPhysicalAreaZero",
    "requiredProductCodesPresent",
  ];

  const failedReconciliationChecks = requiredReconciliationChecks.filter(
    function (key) {
      return reconciliation[key] !== true;
    },
  );

  /**
   * =======================================================
   * 8. ISSUE SEVERITY MODEL
   * =======================================================
   */
  const blockingIssues = [];
  const warningIssues = [];
  const informationalIssues = [];
  const legacyEvidence = [];

  addManagerialQualityIssueStage2FV2_(
    blockingIssues,
    "DUPLICATE_TRANSACTION_ID",
    "Duplicate transaction ID ditemukan.",
    duplicateIds.length,
    duplicateIds.slice(0, maxSamples),
  );

  addManagerialQualityIssueStage2FV2_(
    blockingIssues,
    "NEGATIVE_CURRENT_BALANCE",
    "Saldo alokasi current menghasilkan nilai negatif.",
    negativeBalanceIds.length,
    negativeBalanceIds.slice(0, maxSamples),
  );

  addManagerialQualityIssueStage2FV2_(
    blockingIssues,
    "UNKNOWN_CURRENT_FINANCIAL_DOMAIN",
    "Financial position tidak dapat dipetakan ke NUP atau KAVLING.",
    uniqueUnknownFinancialPositionIds.length,
    uniqueUnknownFinancialPositionIds.slice(0, maxSamples),
  );

  addManagerialQualityIssueStage2FV2_(
    blockingIssues,
    "SEMANTIC_OPERATIONAL_ANOMALY",
    "Canonical operational integrity anomaly ditemukan.",
    semanticAnomalyCount,
    semanticAnomalySamples,
  );

  addManagerialQualityIssueStage2FV2_(
    blockingIssues,
    "HISTORICAL_UNSAFE",
    "Historical transaction snapshot tidak safe.",
    historicalUnsafeCount,
    unsafeHistoricalSamples,
  );

  addManagerialQualityIssueStage2FV2_(
    blockingIssues,
    "HISTORICAL_LEGACY_FALLBACK",
    "Historical transaction masih memakai legacy fallback.",
    historicalFallbackCount,
    fallbackHistoricalSamples,
  );

  addManagerialQualityIssueStage2FV2_(
    blockingIssues,
    "HISTORICAL_UNKNOWN_DOMAIN",
    "Historical transaction memiliki UNIT_KIND tidak dikenal.",
    historicalUnknownCount,
    unknownHistoricalSamples,
  );

  addManagerialQualityIssueStage2FV2_(
    blockingIssues,
    "STAGE2F_RECONCILIATION_FAILURE",
    "Stage 2F reconciliation tidak seluruhnya valid.",
    failedReconciliationChecks.length,
    failedReconciliationChecks.slice(0, maxSamples),
  );

  /**
   * WARNINGS
   */
  addManagerialQualityIssueStage2FV2_(
    warningIssues,
    "MISSING_BILLING_BASIS",
    "Active financial position tidak mempunyai billing basis.",
    uniqueMissingBillingBasisIds.length,
    uniqueMissingBillingBasisIds.slice(0, maxSamples),
  );

  addManagerialQualityIssueStage2FV2_(
    warningIssues,
    "PENDING_UPGRADE",
    "Pending upgrade membutuhkan perhatian operasional.",
    pendingUpgradeIds.length,
    pendingUpgradeIds.slice(0, maxSamples),
  );

  addManagerialQualityIssueStage2FV2_(
    warningIssues,
    "MUTATION_LOG_FALLBACK",
    "Saldo mutasi dipulihkan melalui LOG fallback.",
    mutationFallbackIds.length,
    mutationFallbackIds.slice(0, maxSamples),
  );

  addManagerialQualityIssueStage2FV2_(
    warningIssues,
    "MISSING_MUTATION_TRANSACTION",
    "Mutation recovery memiliki transaction row yang tidak tersedia.",
    missingMutationTransactionIds.length,
    missingMutationTransactionIds.slice(0, maxSamples),
  );

  /**
   * INFORMATIONAL
   */
  addManagerialQualityIssueStage2FV2_(
    informationalIssues,
    "MUTATION_TRANSACTION_PRESENT",
    "Mutation transaction tercatat.",
    mutationTransactionIds.length,
    mutationTransactionIds.slice(0, maxSamples),
  );

  addManagerialQualityIssueStage2FV2_(
    informationalIssues,
    "REFUND_TRANSACTION_PRESENT",
    "Refund transaction tercatat.",
    refundTransactionIds.length,
    refundTransactionIds.slice(0, maxSamples),
  );

  addManagerialQualityIssueStage2FV2_(
    informationalIssues,
    "REFUND_LOG_PRESENT",
    "Refund log tercatat.",
    refundLogIds.length,
    refundLogIds.slice(0, maxSamples),
  );

  /**
   * LEGACY EVIDENCE
   *
   * Tidak pernah memengaruhi canonical gate.
   */
  const legacyMismatchCount = legacyDataQuality
    ? Number(legacyDataQuality.operationalFinancialMismatchCount || 0)
    : 0;

  legacyEvidence.push({
    code: "LEGACY_CROSS_DIMENSION_MISMATCH",

    count: legacyMismatchCount,

    samples:
      legacyDataQuality &&
      Array.isArray(legacyDataQuality.operationalFinancialMismatches)
        ? legacyDataQuality.operationalFinancialMismatches.slice(0, maxSamples)
        : [],

    policy: "DEPRECATED_CROSS_DIMENSION_COMPARISON",

    affectsCanonicalGate: false,

    note: "Operational BF/DP/Lunas dan financial funding band adalah dimensi berbeda.",
  });

  /**
   * =======================================================
   * 9. CANONICAL GATE
   * =======================================================
   *
   * Count = ACTIVE RULE CATEGORY COUNT.
   *
   * RecordCount = total affected records/checks.
   */
  const blockingCount = blockingIssues.length;

  const warningCount = warningIssues.length;

  const informationalCount = informationalIssues.length;

  const blockingRecordCount =
    sumManagerialQualityIssueRecordsStage2FV2_(blockingIssues);

  const warningRecordCount =
    sumManagerialQualityIssueRecordsStage2FV2_(warningIssues);

  const informationalRecordCount =
    sumManagerialQualityIssueRecordsStage2FV2_(informationalIssues);

  let gateStatus = "PASS";

  if (blockingCount > 0) {
    gateStatus = "FAIL";
  } else if (warningCount > 0) {
    gateStatus = "PASS_WITH_WARNINGS";
  }

  /**
   * =======================================================
   * FINAL SEMANTIC SURFACE
   * =======================================================
   */
  return {
    stage: "2F.3D.5C.5B",

    version: "2F.3D.5C.5B-v1.0.0",

    mode: "CANONICAL_DATA_QUALITY_GATE",

    authority: "GLOBAL_CURRENT_AND_HISTORICAL_INTEGRITY",

    readOnly: true,

    scope: {
      qualityGate: "GLOBAL_CURRENT_AND_HISTORICAL_INTEGRITY",

      currentIntegrity: "GLOBAL_CURRENT_PORTFOLIO",

      historicalIntegrity: "GLOBAL_TRANSACTION_HISTORY",

      operationalIntegrity: "GLOBAL_CURRENT_INTEGRITY",

      reconciliation: "GLOBAL_SEMANTIC_INTEGRITY",

      filteredDiagnostics: "MANAGERIAL_REPORTING_SCOPE",
    },

    gate: {
      status: gateStatus,

      trusted: blockingCount === 0,

      blockingCount: blockingCount,

      warningCount: warningCount,

      informationalCount: informationalCount,

      blockingRecordCount: blockingRecordCount,

      warningRecordCount: warningRecordCount,

      informationalRecordCount: informationalRecordCount,
    },

    currentIntegrity: {
      presalesRights: Number(presales.total || 0),

      physicalUnits: Number(physical.total || 0),

      physicalArea: Number(physical.totalLuas || 0),

      nupPhysicalArea: Number(presales.physicalArea || 0),

      globalFinancialPositions: (globalPortfolioRows || []).length,

      filteredFinancialPositions: (portfolioRows || []).length,

      globalFinancialDomain: globalFinancialDomain,

      unknownFinancialPositionCount: uniqueUnknownFinancialPositionIds.length,

      unknownFinancialPositionSamples: uniqueUnknownFinancialPositionIds.slice(
        0,
        maxSamples,
      ),

      missingBillingBasisCount: uniqueMissingBillingBasisIds.length,

      missingBillingBasisSamples: uniqueMissingBillingBasisIds.slice(
        0,
        maxSamples,
      ),

      negativeBalanceCount: negativeBalanceIds.length,

      negativeBalanceSamples: negativeBalanceIds.slice(0, maxSamples),
    },

    historicalIntegrity: {
      totalTransactions: historicalTotal,

      safeCount: historicalSafeCount,

      unsafeCount: historicalUnsafeCount,

      legacyFallbackCount: historicalFallbackCount,

      unknownCount: historicalUnknownCount,

      nupTransactions: Number(historical.nupTransactions || 0),

      physicalTransactions: Number(historical.physicalTransactions || 0),

      unsafeSamples: unsafeHistoricalSamples,

      fallbackSamples: fallbackHistoricalSamples,

      unknownSamples: unknownHistoricalSamples,
    },

    transactionIntegrity: {
      sourceTransactionRows: (classifiedRows || []).length,

      duplicateTransactionCount: duplicateIds.length,

      duplicateTransactionSamples: duplicateIds.slice(0, maxSamples),
    },

    operationalIntegrity: {
      semanticAnomalyCount: semanticAnomalyCount,

      semanticAnomalySamples: semanticAnomalySamples,

      crossDimensionComparisonAllowed:
        unitReconciliation.crossDimensionComparisonAllowed === true,
    },

    recoveryIntegrity: {
      pendingUpgradeCount: pendingUpgradeIds.length,

      pendingUpgradeSamples: pendingUpgradeIds.slice(0, maxSamples),

      mutationFallbackCount: mutationFallbackIds.length,

      mutationFallbackSamples: mutationFallbackIds.slice(0, maxSamples),

      missingMutationTransactionCount: missingMutationTransactionIds.length,

      missingMutationTransactionSamples: missingMutationTransactionIds.slice(
        0,
        maxSamples,
      ),
    },

    reconciliation: {
      requiredChecks: requiredReconciliationChecks,

      failedCheckCount: failedReconciliationChecks.length,

      failedChecks: failedReconciliationChecks,

      allRequiredChecksPass: failedReconciliationChecks.length === 0,

      source: reconciliation,
    },

    informational: {
      mutationTransactionCount: mutationTransactionIds.length,

      refundTransactionCount: refundTransactionIds.length,

      refundLogCount: refundLogIds.length,
    },

    issues: {
      blocking: blockingIssues,

      warning: warningIssues,

      informational: informationalIssues,

      legacyEvidence: legacyEvidence,
    },

    legacyEvidence: {
      masterUnitCount: legacyDataQuality
        ? Number(legacyDataQuality.masterUnitCount || 0)
        : 0,

      transactionRowCount: legacyDataQuality
        ? Number(legacyDataQuality.transactionRowCount || 0)
        : 0,

      currentPortfolioUnitCount: legacyDataQuality
        ? Number(legacyDataQuality.currentPortfolioUnitCount || 0)
        : 0,

      legacyCrossDimensionMismatchReportedCount: legacyMismatchCount,

      legacyCrossDimensionMismatchSampleCount:
        legacyDataQuality &&
        Array.isArray(legacyDataQuality.operationalFinancialMismatches)
          ? legacyDataQuality.operationalFinancialMismatches.length
          : 0,

      legacyMismatchMayBeSampleCapped: legacyMismatchCount >= maxSamples,

      affectsCanonicalGate: false,

      policy: "LEGACY_COMPATIBILITY_EVIDENCE_ONLY",
    },
  };
}

function addManagerialQualityIssueStage2FV2_(
  target,
  code,
  label,
  count,
  samples,
) {
  const total = Number(count || 0);

  if (total <= 0) {
    return;
  }

  target.push({
    code: String(code || ""),

    label: String(label || ""),

    count: total,

    samples: Array.isArray(samples) ? samples : [],
  });
}

function sumManagerialQualityIssueRecordsStage2FV2_(issues) {
  return (issues || []).reduce(function (sum, issue) {
    return sum + Number(issue && issue.count ? issue.count : 0);
  }, 0);
}

function buildManagerialDefinitionsV2_() {
  return [
    {
      key: "currentAppliedBalance",
      label: "Saldo Pembayaran Unit Saat Ini",
      definition:
        "Jumlah saldo Approved yang masih melekat pada unit aktif. Mutasi masuk ikut sebagai saldo unit, tetapi bukan kas baru.",
    },
    {
      key: "grossCashIn",
      label: "Uang Masuk Bruto Periode",
      definition:
        "Seluruh pembayaran riil Approved berdasarkan tanggal bayar, termasuk transaksi yang kemudian ditutup karena upgrade, refund total, atau mutasi.",
    },
    {
      key: "refundOut",
      label: "Refund Keluar Periode",
      definition:
        "Refund sebagian dari row transaksi negatif dan refund total dari LOG_HISTORY_KAVLING_THS.",
    },
    {
      key: "netCash",
      label: "Uang Masuk Bersih Periode",
      definition:
        "Uang masuk bruto dikurangi refund keluar. Mutasi tidak memengaruhi angka ini.",
    },
    {
      key: "estimatedBilling",
      label: "Estimasi Tagihan",
      definition:
        "Harga deal final jika sudah final; jika belum final menggunakan Harga Pricelist Adjusted.",
    },
    {
      key: "finalOfficial",
      label: "Tagihan Final Resmi",
      definition:
        "Harga deal aktif pada unit yang status harga deal-nya sudah Final SPK, Revisi Final, atau Locked.",
    },
    {
      key: "mutationLogFallback",
      label: "Fallback Saldo Mutasi",
      definition:
        "Jika row transaksi MUTASI_MASUK hilang tetapi log mutasi dan status Master masih aktif, saldo unit dipulihkan dari log tanpa menambah arus kas.",
    },
    {
      key: "financialStatus",
      label: "Status Finance Unit",
      definition:
        "Status BF/DP/Lunas yang dihitung ulang dari saldo Approved terhadap estimasi/final tagihan, bukan langsung menyalin status Master Kavling.",
    },
  ];
}

function buildManagerialExecutiveNotesV2_(
  current,
  period,
  finalEstimate,
  dataQuality,
) {
  const notes = [];

  notes.push(
    "Posisi saat ini mencatat " +
      current.soldUnit +
      " unit dengan saldo pembayaran aktif sebesar Rp " +
      formatManagerialNumberV2_(current.currentAppliedBalance) +
      ".",
  );

  notes.push(
    "Arus kas periode: bruto Rp " +
      formatManagerialNumberV2_(period.grossCashIn) +
      ", refund Rp " +
      formatManagerialNumberV2_(period.refundOut) +
      ", sehingga net Rp " +
      formatManagerialNumberV2_(period.netCash) +
      ".",
  );

  notes.push(
    "Harga deal: " +
      finalEstimate.finalDealCount +
      " unit final dan " +
      finalEstimate.belumFinalCount +
      " unit masih estimasi.",
  );

  if (period.pendingCount > 0) {
    notes.push(
      "Terdapat " +
        period.pendingCount +
        " transaksi pending senilai Rp " +
        formatManagerialNumberV2_(period.pendingAmount) +
        " yang belum boleh dihitung sebagai kas.",
    );
  }

  if (dataQuality.mutationLogFallbackCount > 0) {
    notes.push(
      "Engine memulihkan " +
        dataQuality.mutationLogFallbackCount +
        " saldo mutasi dari log karena row transaksi mutasi masuk tidak ditemukan. " +
        "Saldo ini tidak dihitung sebagai uang masuk baru.",
    );
  }

  if (dataQuality.operationalFinancialMismatchCount > 0) {
    notes.push(
      "Ada " +
        dataQuality.operationalFinancialMismatchCount +
        " unit dengan perbedaan status Master dan status Finance hasil kalkulasi.",
    );
  }

  return notes;
}

/**
 * =========================================================
 * FILTER & GENERAL HELPERS
 * =========================================================
 */
function normalizeManagerialFiltersV2_(payload) {
  if (typeof payload === "string") {
    return {
      filter: payload || "all",
      startDate: "",
      endDate: "",
      agency: "",
      marketing: "",
      type: "",
      paymentStatus: "",
      financeStatus: "",
      search: "",
    };
  }

  const row = payload || {};

  return {
    filter: row.filter || row.period || "all",
    startDate: row.startDate || "",
    endDate: row.endDate || "",
    agency: String(row.agency || "").trim(),
    marketing: String(row.marketing || "").trim(),
    type: String(row.type || row.unitType || "").trim(),
    paymentStatus: String(row.paymentStatus || "").trim(),
    financeStatus: String(
      row.financeStatus || row.validasiFinance || "",
    ).trim(),
    search: String(row.search || "")
      .trim()
      .toLowerCase(),
  };
}

function matchesManagerialDimensionFiltersV2_(row, filters) {
  const f = filters || {};

  if (
    f.agency &&
    String(row.namaAgency || "")
      .trim()
      .toLowerCase() !== f.agency.toLowerCase()
  ) {
    return false;
  }

  if (
    f.marketing &&
    String(row.namaMarketing || "")
      .trim()
      .toLowerCase() !== f.marketing.toLowerCase()
  ) {
    return false;
  }

  if (
    f.type &&
    String(row.type || "")
      .trim()
      .toLowerCase() !== f.type.toLowerCase()
  ) {
    return false;
  }

  if (
    f.paymentStatus &&
    String(row.paymentStatus || row.financialStatus || "")
      .trim()
      .toLowerCase() !== f.paymentStatus.toLowerCase()
  ) {
    return false;
  }

  if (
    f.financeStatus &&
    String(row.validasiFinance || "")
      .trim()
      .toLowerCase() !== f.financeStatus.toLowerCase()
  ) {
    return false;
  }

  if (f.search) {
    const haystack = [
      row.idTransaksi,
      row.idBuyer,
      row.nikBuyer,
      row.idKavling,
      row.blokNoKavling,
      row.namaBuyer,
      row.noHpBuyer,
      row.namaAgency,
      row.namaMarketing,
      row.type,
      row.paymentStatus,
      row.statusTransaksi,
      row.validasiFinance,
      row.financialClass,
      row.metodeBayar,
      row.namaRekening,
      row.namaBank,
      row.catatan,
    ]
      .join(" ")
      .toLowerCase();

    if (haystack.indexOf(f.search) === -1) return false;
  }

  return true;
}

function isManagerialEventInsideRangeV2_(value, range) {
  if (!range || range.filter === "all") return true;

  const eventDate = parseTransactionDate_(value);
  if (!eventDate) return false;

  return eventDate >= range.start && eventDate < range.end;
}

function parseManagerialEventTimestampV2_(value) {
  const parsed = parseTransactionDate_(value);
  return parsed ? parsed.getTime() : 0;
}

function sortManagerialEventsAscV2_(a, b) {
  const timeA = Number(
    a.eventTimestamp || parseManagerialEventTimestampV2_(a.eventDate),
  );
  const timeB = Number(
    b.eventTimestamp || parseManagerialEventTimestampV2_(b.eventDate),
  );

  if (timeA !== timeB) return timeA - timeB;
  return String(a.sourceId || a.idTransaksi || "").localeCompare(
    String(b.sourceId || b.idTransaksi || ""),
  );
}

function sortManagerialEventsDescV2_(a, b) {
  return sortManagerialEventsAscV2_(b, a);
}

function deriveManagerialFinancialStatusV2_(totalApplied, billing) {
  const total = Number(totalApplied || 0);
  const price = Number(billing || 0);

  if (total <= 0) return "Available";
  if (price <= 0) return "BF";

  const progress = total / price;

  if (progress >= 1) return "Lunas";
  if (progress >= 0.4) return "DP";
  return "BF";
}

function isManagerialFinalDealStatusV2_(status) {
  const text = String(status || "")
    .trim()
    .toLowerCase();
  if (!text || text.indexOf("belum") !== -1) return false;

  return (
    text.indexOf("final") !== -1 ||
    text.indexOf("locked") !== -1 ||
    text.indexOf("revisi") !== -1
  );
}

function normalizeManagerialUnitStatusV2_(status) {
  const text = String(status || "")
    .trim()
    .toLowerCase();
  if (text === "available") return "available";
  if (text === "bf") return "bf";
  if (text === "dp") return "dp";
  if (text === "lunas") return "lunas";
  if (text === "hold") return "hold";
  return "other";
}

function isManagerialActiveMasterRowV2_(row) {
  const raw = row.isActive !== undefined ? row.isActive : row.IS_ACTIVE;
  const text = String(raw === undefined ? "" : raw)
    .trim()
    .toLowerCase();

  return text === "" || text === "true" || text === "ya" || text === "1";
}

function dedupeManagerialTransactionsV2_(rows) {
  const map = {};
  const result = [];

  (rows || []).forEach(function (row) {
    const id = String(row.idTransaksi || "").trim();
    const fallback = [
      row.idKavling,
      row.tanggalBayar,
      row.nominalBayar,
      row.createdAt,
    ].join("|");
    const key = id || fallback;

    if (map[key]) return;
    map[key] = true;
    result.push(row);
  });

  return result;
}

function containsAnyManagerialV2_(text, keywords) {
  const value = String(text || "").toLowerCase();

  return (keywords || []).some(function (keyword) {
    return value.indexOf(String(keyword || "").toLowerCase()) !== -1;
  });
}

function getManagerialDateKeyV2_(value) {
  const parsed = parseTransactionDate_(value);
  if (!parsed) return "";

  return Utilities.formatDate(
    parsed,
    MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
    "yyyy-MM-dd",
  );
}

function extractManagerialLogValueV2_(text, label) {
  const source = String(text || "");
  const pattern = new RegExp(label + "\\s*:\\s*([^|]+)", "i");
  const match = source.match(pattern);
  return match ? String(match[1] || "").trim() : "";
}

function parseManagerialCurrencyV2_(value) {
  const raw = String(value || "").trim();
  if (!raw) return 0;

  const negative = raw.indexOf("-") !== -1;
  const digits = raw.replace(/[^0-9]/g, "");
  const amount = Number(digits || 0);

  return negative ? amount * -1 : amount;
}

function sumManagerialV2_(rows, key) {
  return (rows || []).reduce(function (sum, row) {
    return sum + Number(row[key] || 0);
  }, 0);
}

function uniqueManagerialV2_(rows) {
  const map = {};
  const result = [];

  (rows || []).forEach(function (value) {
    const key = String(value || "").trim();
    if (!key || map[key]) return;
    map[key] = true;
    result.push(key);
  });

  return result;
}

function addDaysManagerialV2_(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function formatManagerialNumberV2_(value) {
  return Number(value || 0).toLocaleString("id-ID");
}

/**
 * =========================================================
 * TEST — STAGE 2F.3D.5C.1
 * =========================================================
 */
function testManagerialStage2FSemanticContextInjectionTHR() {
  const context = getManagerialStage2FSemanticContextV2_();

  const semantic = context.semantic || {};

  const inventory = semantic.inventory || {};

  const presales = inventory.presales || {};

  const physical = inventory.physical || {};

  const historical = semantic.historical || {};

  const checks = {
    contextContractValid: context.contractValid === true,

    semanticStageAvailable: !!context.semanticVersion,

    currentRows: context.counts.currentRows === 150,

    currentLookup: context.counts.currentLookupKeys === 150,

    presalesTotal: Number(presales.total || 0) === 150,

    physicalTotal: Number(physical.total || 0) === 0,

    physicalArea: Number(physical.totalLuas || 0) === 0,

    historicalRows: context.counts.historicalRows === 68,

    historicalTransactionLookup:
      context.counts.historicalTransactionLookupKeys === 68,

    historicalSafe: Number(historical.historicalSafeCount || 0) === 68,

    historicalUnsafeZero: Number(historical.historicalUnsafeCount || 0) === 0,

    legacyFallbackZero: Number(historical.legacyFallbackCount || 0) === 0,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.1",

    mode: "SEMANTIC_CONTEXT_INJECTION_TEST",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    counts: context.counts,

    current: semantic.current ? semantic.current.byDomain : {},

    inventory: {
      presalesTotal: Number(presales.total || 0),

      physicalTotal: Number(physical.total || 0),

      physicalArea: Number(physical.totalLuas || 0),
    },

    historical: {
      total: Number(historical.totalTransactions || 0),

      safe: Number(historical.historicalSafeCount || 0),

      unsafe: Number(historical.historicalUnsafeCount || 0),

      fallback: Number(historical.legacyFallbackCount || 0),
    },
  };

  Logger.log("[STAGE 2F.3D.5C.1][INJECTION_TEST] " + JSON.stringify(result));

  if (!result.success) {
    Logger.log("[STAGE 2F.3D.5C.1][FAILED] " + JSON.stringify(failedChecks));
  }

  return result;
}

function testManagerialStage2FInjectionPayloadRegressionTHR() {
  const payload = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const checks = {
    payloadExists: !!payload,

    metadataExists: !!payload.metadata,

    periodExists: !!payload.period,

    stage2fExists: !!payload.stage2f,

    stage2fContractValid: !!(
      payload.stage2f && payload.stage2f.contractValid === true
    ),

    legacySummaryExists: !!payload.summary,

    legacyCurrentExists: !!(payload.summary && payload.summary.current),

    legacyPeriodExists: !!(payload.summary && payload.summary.period),

    finalEstimateExists: !!payload.finalEstimate,

    unitStatusExists: !!payload.unitStatus,

    dailyPaymentsArray: Array.isArray(payload.dailyPayments),

    agencyRowsArray: Array.isArray(payload.agencyRows),

    rekeningRowsArray: Array.isArray(payload.rekeningRows),

    transactionRowsArray: Array.isArray(payload.transactionRows),

    notesExists: !!payload.notes,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.1",

    mode: "PAYLOAD_REGRESSION",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    stage2f: payload.stage2f,

    legacySnapshot: {
      current: payload.summary.current,

      period: payload.summary.period,

      finalEstimate: payload.finalEstimate,

      dailyPaymentCount: payload.dailyPayments.length,

      agencyCount: payload.agencyRows.length,

      rekeningCount: payload.rekeningRows.length,

      transactionCount: payload.transactionRows.length,
    },
  };

  Logger.log(
    "[STAGE 2F.3D.5C.1][PAYLOAD_REGRESSION] " + JSON.stringify(result),
  );

  return result;
}

/**
 * =========================================================
 * TEST — STAGE 2F.3D.5C.2
 * CURRENT SUMMARY SEMANTIC MIGRATION
 * =========================================================
 */
function testManagerialStage2FCurrentSummarySemanticMigrationTHR() {
  const payload = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const current = (payload && payload.summary && payload.summary.current) || {};

  const semantic = current.semantic || {};

  const presales = semantic.presales || {};

  const physical = semantic.physical || {};

  const financial = semantic.financialPositions || {};

  const compatibility = semantic.legacyCompatibility || {};

  const checks = {
    /**
     * -----------------------------------------
     * Semantic Surface
     * -----------------------------------------
     */
    semanticExists: !!current.semantic,

    semanticStage: semantic.stage === "2F.3D.5C.2",

    semanticMode: semantic.mode === "DUAL_SURFACE_CURRENT_SUMMARY",

    legacyCompatibility: compatibility.enabled === true,

    legacyKeysPreserved: compatibility.legacyKeysPreserved === true,

    consumerSwitchNotApplied: compatibility.consumerSwitchApplied === false,

    /**
     * -----------------------------------------
     * Presales Canonical
     * -----------------------------------------
     */
    presalesTotal: Number(presales.totalRights || 0) === 150,

    presalesAvailable: Number(presales.availableRights || 0) === 83,

    presalesBF: Number(presales.bfRights || 0) === 67,

    presalesDP: Number(presales.dpRights || 0) === 0,

    presalesLunas: Number(presales.lunasRights || 0) === 0,

    presalesPhysicalAreaZero: Number(presales.physicalArea || 0) === 0,

    /**
     * -----------------------------------------
     * Physical Canonical
     * -----------------------------------------
     */
    physicalTotalZero: Number(physical.totalUnits || 0) === 0,

    physicalReservedZero: Number(physical.reservedUnits || 0) === 0,

    physicalSoldZero: Number(physical.soldUnits || 0) === 0,

    physicalCommittedZero: Number(physical.committedUnits || 0) === 0,

    physicalAreaZero: Number(physical.totalArea || 0) === 0,

    physicalSoldAreaZero: Number(physical.soldArea || 0) === 0,

    /**
     * -----------------------------------------
     * Financial Position
     * -----------------------------------------
     */
    activeFinancialPositions: Number(financial.activePositionCount || 0) === 67,

    presalesFinancialPositions:
      Number(financial.presalesPositionCount || 0) === 67,

    physicalFinancialPositionsZero:
      Number(financial.physicalPositionCount || 0) === 0,

    unknownFinancialPositionsZero:
      Number(financial.unknownPositionCount || 0) === 0,

    /**
     * -----------------------------------------
     * Financial Values — must remain equal
     * -----------------------------------------
     */
    appliedBalanceSame:
      Number(financial.currentAppliedBalance || 0) ===
      Number(current.currentAppliedBalance || 0),

    cashLedgerSame:
      Number(financial.currentCashLedgerBalance || 0) ===
      Number(current.currentCashLedgerBalance || 0),

    billingSame:
      Number(financial.totalEstimatedBilling || 0) ===
      Number(current.totalEstimatedBilling || 0),

    outstandingSame:
      Number(financial.totalOutstandingEstimate || 0) ===
      Number(current.totalOutstandingEstimate || 0),

    /**
     * -----------------------------------------
     * Frozen Legacy Baseline
     *
     * C.2 MUST NOT alter this yet.
     * -----------------------------------------
     */
    legacyTotalUnit: Number(current.totalUnit || 0) === 150,

    legacySoldUnit: Number(current.soldUnit || 0) === 67,

    legacyAvailableUnit: Number(current.availableUnit || 0) === 83,

    legacyHoldUnit: Number(current.holdUnit || 0) === 0,

    legacyTotalLuas: Number(current.totalLuas || 0) === 150,

    legacySoldLuas: Number(current.soldLuas || 0) === 67,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.2",

    mode: "CURRENT_SUMMARY_SEMANTIC_MIGRATION_TEST",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    legacy: {
      totalUnit: current.totalUnit,

      soldUnit: current.soldUnit,

      availableUnit: current.availableUnit,

      holdUnit: current.holdUnit,

      totalLuas: current.totalLuas,

      soldLuas: current.soldLuas,

      currentAppliedBalance: current.currentAppliedBalance,

      totalEstimatedBilling: current.totalEstimatedBilling,

      totalOutstandingEstimate: current.totalOutstandingEstimate,
    },

    semantic: {
      presales: presales,

      physical: physical,

      financialPositions: financial,
    },
  };

  Logger.log(
    "[STAGE 2F.3D.5C.2][CURRENT_SUMMARY_TEST] " + JSON.stringify(result),
  );

  if (!result.success) {
    Logger.log("[STAGE 2F.3D.5C.2][FAILED] " + JSON.stringify(failedChecks));
  }

  return result;
}

/**
 * =========================================================
 * TEST — STAGE 2F.3D.5C.3
 * UNIT STATUS SEMANTIC MIGRATION
 * =========================================================
 */
function testManagerialStage2FUnitStatusSemanticMigrationTHR() {
  const payload = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const unitStatus = payload.unitStatus || {};

  const semantic = unitStatus.semantic || {};

  const presales = semantic.presalesOperational || {};

  const physical = semantic.physicalOperational || {};

  const financial = semantic.financialPositions || {};

  const funding = financial.fundingBands || {};

  const subjectDomain = financial.subjectDomain || {};

  const reconciliation = semantic.reconciliation || {};

  const compatibility = semantic.legacyCompatibility || {};

  const checks = {
    /**
     * -----------------------------------------
     * Semantic contract
     * -----------------------------------------
     */
    semanticExists: !!unitStatus.semantic,

    semanticStage: semantic.stage === "2F.3D.5C.3",

    semanticMode: semantic.mode === "DUAL_SURFACE_UNIT_STATUS",

    legacyCompatibility: compatibility.enabled === true,

    legacyOperationalPreserved:
      compatibility.legacyOperationalPreserved === true,

    legacyFinancialPreserved: compatibility.legacyFinancialPreserved === true,

    legacyMismatchPreserved: compatibility.legacyMismatchPreserved === true,

    consumerSwitchNotApplied: compatibility.consumerSwitchApplied === false,

    /**
     * -----------------------------------------
     * Canonical Presales Operational
     * -----------------------------------------
     */
    presalesTotal: Number(presales.totalRights || 0) === 150,

    presalesAvailable: Number(presales.availableRights || 0) === 83,

    presalesBF: Number(presales.bfRights || 0) === 67,

    presalesDP: Number(presales.dpRights || 0) === 0,

    presalesLunas: Number(presales.lunasRights || 0) === 0,

    presalesHold: Number(presales.holdRights || 0) === 0,

    presalesAreaZero: Number(presales.physicalArea || 0) === 0,

    /**
     * -----------------------------------------
     * Canonical Physical Operational
     * -----------------------------------------
     */
    physicalTotalZero: Number(physical.totalUnits || 0) === 0,

    physicalBFZero: Number(physical.bfUnits || 0) === 0,

    physicalDPZero: Number(physical.dpUnits || 0) === 0,

    physicalLunasZero: Number(physical.lunasUnits || 0) === 0,

    physicalAreaZero: Number(physical.totalArea || 0) === 0,

    /**
     * -----------------------------------------
     * Financial Positions
     * -----------------------------------------
     */
    financialPositionTotal: Number(financial.totalActivePositions || 0) === 67,

    financialPresales: Number(subjectDomain.presales || 0) === 67,

    financialPhysicalZero: Number(subjectDomain.physical || 0) === 0,

    financialUnknownZero: Number(subjectDomain.unknown || 0) === 0,

    /**
     * Frozen current baseline:
     *
     * 67 NUP each are currently in the
     * >=40% and <100% funding band.
     */
    fundingPartial40To99:
      Number(funding.partial40To99 ? funding.partial40To99.count : 0) === 67,

    fundingNoBalanceZero:
      Number(funding.noBalance ? funding.noBalance.count : 0) === 0,

    fundingUnknownBillingZero:
      Number(funding.unknownBilling ? funding.unknownBilling.count : 0) === 0,

    fundingFullyFundedZero:
      Number(funding.fullyFunded ? funding.fullyFunded.count : 0) === 0,

    /**
     * -----------------------------------------
     * Semantic Reconciliation
     * -----------------------------------------
     */
    semanticAnomalyZero: Number(reconciliation.semanticAnomalyCount || 0) === 0,

    crossDimensionDisabled:
      reconciliation.crossDimensionComparisonAllowed === false,

    /**
     * -----------------------------------------
     * Legacy frozen behavior
     * -----------------------------------------
     *
     * MUST remain 67 during C.3.
     */
    legacyMismatchStill67:
      Array.isArray(unitStatus.mismatches) &&
      unitStatus.mismatches.length === 67,

    legacyComparatorStill67:
      Number(reconciliation.legacyComparatorMismatchCount || 0) === 67,

    legacyOperationalAvailable:
      Number(
        unitStatus.operational && unitStatus.operational.available
          ? unitStatus.operational.available.count
          : 0,
      ) === 83,

    legacyOperationalBF:
      Number(
        unitStatus.operational && unitStatus.operational.bf
          ? unitStatus.operational.bf.count
          : 0,
      ) === 67,

    legacyFinancialDP:
      Number(
        unitStatus.financial && unitStatus.financial.dp
          ? unitStatus.financial.dp.count
          : 0,
      ) === 67,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.3",

    mode: "UNIT_STATUS_SEMANTIC_MIGRATION_TEST",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    legacy: {
      operational: unitStatus.operational,

      financial: unitStatus.financial,

      mismatchCount: Array.isArray(unitStatus.mismatches)
        ? unitStatus.mismatches.length
        : 0,
    },

    semantic: {
      presalesOperational: presales,

      physicalOperational: physical,

      financialPositions: financial,

      reconciliation: reconciliation,
    },
  };

  Logger.log("[STAGE 2F.3D.5C.3][UNIT_STATUS_TEST] " + JSON.stringify(result));

  if (!result.success) {
    Logger.log("[STAGE 2F.3D.5C.3][FAILED] " + JSON.stringify(failedChecks));
  }

  return result;
}

function testManagerialStage2FUnitStatusFilterScopeDiagnosticTHR() {
  const baseline = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const filtered = getManagerialExportPayloadTHS({
    filter: "all",
    search: "THR-NUP-001",
  });

  const baselineSemantic =
    (baseline.unitStatus && baseline.unitStatus.semantic) || {};

  const filteredSemantic =
    (filtered.unitStatus && filtered.unitStatus.semantic) || {};

  const baselineReconciliation = baselineSemantic.reconciliation || {};

  const filteredReconciliation = filteredSemantic.reconciliation || {};

  const baselineFinancial = baselineSemantic.financialPositions || {};

  const filteredFinancial = filteredSemantic.financialPositions || {};

  const result = {
    stage: "2F.3D.5C.3",

    mode: "FILTER_SCOPE_DIAGNOSTIC",

    baseline: {
      financialPositions: Number(baselineFinancial.totalActivePositions || 0),

      semanticAnomalies: Number(
        baselineReconciliation.semanticAnomalyCount || 0,
      ),
    },

    filtered: {
      search: "THR-NUP-001",

      financialPositions: Number(filteredFinancial.totalActivePositions || 0),

      semanticAnomalies: Number(
        filteredReconciliation.semanticAnomalyCount || 0,
      ),

      anomalySamples: filteredReconciliation.semanticAnomalies || [],
    },

    suspectedScopeCollision:
      Number(filteredReconciliation.semanticAnomalyCount || 0) >
      Number(baselineReconciliation.semanticAnomalyCount || 0),
  };

  Logger.log(
    "[STAGE 2F.3D.5C.3][FILTER_SCOPE_DIAGNOSTIC] " + JSON.stringify(result),
  );

  return result;
}

/**
 * =========================================================
 * TEST — STAGE 2F.3D.5C.3R1
 * FILTER-SCOPE INTEGRITY HARDENING
 * =========================================================
 */
function testManagerialStage2FUnitStatusFilterScopeHardeningTHR() {
  const baseline = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const filtered = getManagerialExportPayloadTHS({
    filter: "all",
    search: "THR-NUP-001",
  });

  const baselineSemantic =
    (baseline.unitStatus && baseline.unitStatus.semantic) || {};

  const filteredSemantic =
    (filtered.unitStatus && filtered.unitStatus.semantic) || {};

  const baselineFinancial = baselineSemantic.financialPositions || {};

  const filteredFinancial = filteredSemantic.financialPositions || {};

  const baselineReconciliation = baselineSemantic.reconciliation || {};

  const filteredReconciliation = filteredSemantic.reconciliation || {};

  const baselineScope = baselineSemantic.scope || {};

  const filteredScope = filteredSemantic.scope || {};

  const filteredHardening = filteredSemantic.hardening || {};

  const checks = {
    /**
     * -----------------------------------------
     * Baseline
     * -----------------------------------------
     */
    baselineFilteredPositions67:
      Number(baselineFinancial.filteredActivePositions || 0) === 67,

    baselineGlobalPositions67:
      Number(baselineFinancial.globalActivePositions || 0) === 67,

    baselineAnomalyZero:
      Number(baselineReconciliation.semanticAnomalyCount || 0) === 0,

    /**
     * -----------------------------------------
     * Filtered reporting scope
     * -----------------------------------------
     */
    filteredPositionsOne:
      Number(filteredFinancial.filteredActivePositions || 0) === 1,

    filteredGlobalStill67:
      Number(filteredFinancial.globalActivePositions || 0) === 67,

    filteredAnomalyStillZero:
      Number(filteredReconciliation.semanticAnomalyCount || 0) === 0,

    /**
     * -----------------------------------------
     * Funding remains filtered
     * -----------------------------------------
     */
    filteredFundingOne:
      Number(
        filteredFinancial.fundingBands &&
          filteredFinancial.fundingBands.partial40To99
          ? filteredFinancial.fundingBands.partial40To99.count
          : 0,
      ) === 1,

    /**
     * -----------------------------------------
     * Scope declaration
     * -----------------------------------------
     */
    operationalScopeGlobal:
      filteredScope.presalesOperational === "GLOBAL_CURRENT_INVENTORY",

    financialScopeFiltered:
      filteredScope.financialPositions ===
      "MANAGERIAL_FILTERED_CURRENT_PORTFOLIO",

    reconciliationScopeGlobal:
      filteredScope.reconciliation === "GLOBAL_CURRENT_INTEGRITY",

    filterDoesNotAffectIntegrity:
      filteredReconciliation.reportingFilterAffectsIntegrityTruth === false,

    /**
     * -----------------------------------------
     * Stage contract
     * -----------------------------------------
     */

    r1HardeningMarker: filteredHardening.stage === "2F.3D.5C.3R1",

    r1FilterScopeIntegrity: filteredHardening.filterScopeIntegrity === true,

    r1IntegrityAuthority:
      filteredHardening.integrityAuthority === "GLOBAL_CURRENT_PORTFOLIO",

    r1ReportingAuthority:
      filteredHardening.reportingAuthority ===
      "MANAGERIAL_FILTERED_CURRENT_PORTFOLIO",

    r1ContractPersistent: filteredHardening.contractPersistent === true,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.3R1",

    mode: "FILTER_SCOPE_INTEGRITY_HARDENING_TEST",

    hardening: filteredHardening,

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    baseline: {
      globalPositions: Number(baselineFinancial.globalActivePositions || 0),

      filteredPositions: Number(baselineFinancial.filteredActivePositions || 0),

      anomalies: Number(baselineReconciliation.semanticAnomalyCount || 0),
    },

    filtered: {
      search: "THR-NUP-001",

      globalPositions: Number(filteredFinancial.globalActivePositions || 0),

      filteredPositions: Number(filteredFinancial.filteredActivePositions || 0),

      fundingPartial40To99: Number(
        filteredFinancial.fundingBands &&
          filteredFinancial.fundingBands.partial40To99
          ? filteredFinancial.fundingBands.partial40To99.count
          : 0,
      ),

      anomalies: Number(filteredReconciliation.semanticAnomalyCount || 0),

      anomalySamples: filteredReconciliation.semanticAnomalies || [],
    },

    scope: filteredScope,
  };

  Logger.log(
    "[STAGE 2F.3D.5C.3R1][FILTER_SCOPE_HARDENING_TEST] " +
      JSON.stringify(result),
  );

  if (!result.success) {
    Logger.log("[STAGE 2F.3D.5C.3R1][FAILED] " + JSON.stringify(failedChecks));
  }

  return result;
}

/**
 * =========================================================
 * TEST — STAGE 2F.3D.5C.4
 * AGENCY + TRANSACTION CONTEXT MIGRATION
 * =========================================================
 */
function testManagerialStage2FAgencyTransactionContextMigrationTHR() {
  const payload = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const agencyRows = payload.agencyRows || [];

  const transactionRows = payload.transactionRows || [];

  /**
   * -------------------------------------------------------
   * AGENCY AGGREGATES
   * -------------------------------------------------------
   */
  const agencyTotals = agencyRows.reduce(
    function (acc, row) {
      const semantic = row.semantic || {};

      const current = semantic.currentPositions || {};

      acc.legacyUnits += Number(row.currentUnitCount || 0);

      acc.legacyArea += Number(row.totalLuas || 0);

      acc.positions += Number(current.totalPositionCount || 0);

      acc.presales += Number(current.presalesPositionCount || 0);

      acc.physical += Number(current.physicalPositionCount || 0);

      acc.unknown += Number(current.unknownPositionCount || 0);

      acc.physicalArea += Number(current.physicalArea || 0);

      acc.placeholderAreaIgnored += Number(
        current.legacyPlaceholderAreaIgnored || 0,
      );

      acc.applied += Number(row.totalAppliedBalance || 0);

      return acc;
    },
    {
      legacyUnits: 0,
      legacyArea: 0,

      positions: 0,
      presales: 0,
      physical: 0,
      unknown: 0,

      physicalArea: 0,
      placeholderAreaIgnored: 0,

      applied: 0,
    },
  );

  /**
   * -------------------------------------------------------
   * TRANSACTION SEMANTIC AGGREGATES
   * -------------------------------------------------------
   */
  const transactionTotals = transactionRows.reduce(
    function (acc, row) {
      const semantic = row.semantic || {};

      if (String(semantic.sourceKind || "") === "TRANSACTION") {
        acc.transactionSource += 1;

        if (semantic.historicalContextResolved === true) {
          acc.resolved += 1;
        }

        if (semantic.historicalSafe === true) {
          acc.safe += 1;
        }

        if (semantic.legacyFallbackUsed === true) {
          acc.fallback += 1;
        }

        if (semantic.unitKind === "NUP") {
          acc.nup += 1;
        } else if (semantic.unitKind === "KAVLING") {
          acc.physical += 1;
        } else {
          acc.unknown += 1;
        }

        acc.physicalArea += Number(semantic.physicalAreaContribution || 0);
      } else {
        acc.logSource += 1;
      }

      return acc;
    },
    {
      transactionSource: 0,
      logSource: 0,

      resolved: 0,
      safe: 0,
      fallback: 0,

      nup: 0,
      physical: 0,
      unknown: 0,

      physicalArea: 0,
    },
  );

  const checks = {
    /**
     * Agency
     */
    agencyRowsExist: agencyRows.length > 0,

    agencySemanticAll: agencyRows.every(function (row) {
      return row.semantic && row.semantic.stage === "2F.3D.5C.4";
    }),

    agencyLegacyUnits67: agencyTotals.legacyUnits === 67,

    agencyLegacyArea67: agencyTotals.legacyArea === 67,

    agencyCanonicalPositions67: agencyTotals.positions === 67,

    agencyPresales67: agencyTotals.presales === 67,

    agencyPhysicalZero: agencyTotals.physical === 0,

    agencyUnknownZero: agencyTotals.unknown === 0,

    agencyPhysicalAreaZero: agencyTotals.physicalArea === 0,

    agencyPlaceholderIgnored67: agencyTotals.placeholderAreaIgnored === 67,

    agencyAppliedUnchanged: agencyTotals.applied === 201000000,

    /**
     * Transaction
     */
    transactionRows68: transactionRows.length === 68,

    transactionSemanticAll: transactionRows.every(function (row) {
      return row.semantic && row.semantic.stage === "2F.3D.5C.4";
    }),

    transactionSource68: transactionTotals.transactionSource === 68,

    transactionResolved68: transactionTotals.resolved === 68,

    transactionSafe68: transactionTotals.safe === 68,

    transactionNup68: transactionTotals.nup === 68,

    transactionPhysicalZero: transactionTotals.physical === 0,

    transactionUnknownZero: transactionTotals.unknown === 0,

    transactionFallbackZero: transactionTotals.fallback === 0,

    transactionPhysicalAreaZero: transactionTotals.physicalArea === 0,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.4",

    mode: "AGENCY_TRANSACTION_CONTEXT_TEST",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    agency: {
      rowCount: agencyRows.length,

      totals: agencyTotals,
    },

    transaction: {
      rowCount: transactionRows.length,

      totals: transactionTotals,
    },
  };

  Logger.log(
    "[STAGE 2F.3D.5C.4][AGENCY_TRANSACTION_TEST] " + JSON.stringify(result),
  );

  if (!result.success) {
    Logger.log("[STAGE 2F.3D.5C.4][FAILED] " + JSON.stringify(failedChecks));
  }

  return result;
}

function testManagerialStage2FAgencyTransactionFilterScopeTHR() {
  const payload = getManagerialExportPayloadTHS({
    filter: "all",
    search: "THR-NUP-001",
  });

  const agencyRows = payload.agencyRows || [];

  const transactionRows = payload.transactionRows || [];

  const agencyPositions = agencyRows.reduce(function (sum, row) {
    return (
      sum +
      Number(
        row.semantic && row.semantic.currentPositions
          ? row.semantic.currentPositions.totalPositionCount
          : 0,
      )
    );
  }, 0);

  const agencyPresales = agencyRows.reduce(function (sum, row) {
    return (
      sum +
      Number(
        row.semantic && row.semantic.currentPositions
          ? row.semantic.currentPositions.presalesPositionCount
          : 0,
      )
    );
  }, 0);

  const agencyPhysicalArea = agencyRows.reduce(function (sum, row) {
    return (
      sum +
      Number(
        row.semantic && row.semantic.currentPositions
          ? row.semantic.currentPositions.physicalArea
          : 0,
      )
    );
  }, 0);

  const unresolvedTransactionRows = transactionRows.filter(function (row) {
    return (
      row.semantic &&
      row.semantic.sourceKind === "TRANSACTION" &&
      row.semantic.historicalContextResolved !== true
    );
  });

  const unsafeTransactionRows = transactionRows.filter(function (row) {
    return (
      row.semantic &&
      row.semantic.sourceKind === "TRANSACTION" &&
      row.semantic.historicalSafe !== true
    );
  });

  const checks = {
    filteredAgencyPositionOne: agencyPositions === 1,

    filteredAgencyPresalesOne: agencyPresales === 1,

    filteredAgencyPhysicalAreaZero: agencyPhysicalArea === 0,

    filteredTransactionSemanticPresent: transactionRows.every(function (row) {
      return !!row.semantic;
    }),

    filteredTransactionUnresolvedZero: unresolvedTransactionRows.length === 0,

    filteredTransactionUnsafeZero: unsafeTransactionRows.length === 0,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.4",

    mode: "AGENCY_TRANSACTION_FILTER_SCOPE_TEST",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    filtered: {
      search: "THR-NUP-001",

      agencyPositions: agencyPositions,

      agencyPresales: agencyPresales,

      agencyPhysicalArea: agencyPhysicalArea,

      transactionRows: transactionRows.length,

      unresolvedTransactions: unresolvedTransactionRows.length,

      unsafeTransactions: unsafeTransactionRows.length,
    },
  };

  Logger.log("[STAGE 2F.3D.5C.4][FILTER_SCOPE_TEST] " + JSON.stringify(result));

  return result;
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.4 FINALIZATION
 * LOG SEMANTIC BRANCH SMOKE TEST
 * =========================================================
 *
 * READ ONLY.
 * Tidak membuat LOG / transaksi ke database.
 *
 * Menguji:
 * 1. LOG dengan related transaction snapshot.
 * 2. LOG tanpa related transaction snapshot.
 * =========================================================
 */
function testManagerialStage2FTransactionLogSemanticSmokeTHR() {
  const context = getManagerialStage2FSemanticContextV2_();

  const historicalByTransaction =
    context && context.lookup
      ? context.lookup.historicalByTransaction || {}
      : {};

  const transactionIds = Object.keys(historicalByTransaction);

  if (!transactionIds.length) {
    throw new Error(
      "FINALIZATION BLOCK: Tidak ada historical transaction snapshot untuk LOG smoke test.",
    );
  }

  /**
   * -------------------------------------------------------
   * RELATED LOG
   * -------------------------------------------------------
   *
   * Ambil satu snapshot nyata sebagai reference.
   * Tidak ada write.
   */
  const sampleTransactionId = transactionIds[0];

  const sampleSnapshot = historicalByTransaction[sampleTransactionId] || {};

  const relatedLogRow = {
    source: "LOG",

    sourceId: "SYNTHETIC-LOG-RELATED",

    idTransaksi: sampleTransactionId,

    idKavling: sampleSnapshot.idKavling || "",

    luas: 999,
  };

  const related = buildManagerialTransactionSemanticContextStage2FV2_(
    relatedLogRow,
    context,
  );

  /**
   * -------------------------------------------------------
   * ORPHAN LOG
   * -------------------------------------------------------
   */
  const orphanLogRow = {
    source: "LOG",

    sourceId: "SYNTHETIC-LOG-ORPHAN",

    idTransaksi: "SYNTHETIC-TRX-NOT-FOUND",

    idKavling: "SYNTHETIC-UNIT-NOT-FOUND",

    luas: 999,
  };

  const orphan = buildManagerialTransactionSemanticContextStage2FV2_(
    orphanLogRow,
    context,
  );

  const checks = {
    /**
     * Related LOG
     */
    relatedSourceLog: related.sourceKind === "LOG",

    relatedMode: related.mode === "LOG_EVENT_CONTEXT",

    relatedAuthority:
      related.contextAuthority === "RELATED_TRANSACTION_SNAPSHOT_REFERENCE",

    relatedReferenceOnly: related.relatedTransactionReferenceOnly === true,

    relatedNotHistoricalTruth: related.eventHistoricalTruth === false,

    relatedNotResolvedAsEvent: related.historicalContextResolved === false,

    relatedAreaZero: Number(related.physicalAreaContribution || 0) === 0,

    relatedUnitKindReference:
      String(related.unitKindReference || "").toUpperCase() === "NUP",

    /**
     * Orphan LOG
     */
    orphanSourceLog: orphan.sourceKind === "LOG",

    orphanMode: orphan.mode === "LOG_EVENT_CONTEXT",

    orphanAuthority: orphan.contextAuthority === "LOG_EVENT_ONLY",

    orphanReferenceFalse: orphan.relatedTransactionReferenceOnly === false,

    orphanNotHistoricalTruth: orphan.eventHistoricalTruth === false,

    orphanNotResolved: orphan.historicalContextResolved === false,

    orphanAreaZero: Number(orphan.physicalAreaContribution || 0) === 0,

    orphanUnitReferenceEmpty: String(orphan.unitKindReference || "") === "",

    /**
     * Shared contract
     */
    relatedContractValid: related.contractValid === true,

    orphanContractValid: orphan.contractValid === true,

    relatedHistoricalSafeNull: related.historicalSafe === null,

    orphanHistoricalSafeNull: orphan.historicalSafe === null,

    relatedFallbackNull: related.legacyFallbackUsed === null,

    orphanFallbackNull: orphan.legacyFallbackUsed === null,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.4",

    mode: "LOG_SEMANTIC_BRANCH_SMOKE_TEST",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    sample: {
      idTransaksi: sampleTransactionId,

      idKavling: sampleSnapshot.idKavling || "",

      snapshotUnitKind: sampleSnapshot.unitKind || "",
    },

    related: related,

    orphan: orphan,
  };

  Logger.log("[STAGE 2F.3D.5C.4][LOG_SMOKE_TEST] " + JSON.stringify(result));

  if (!result.success) {
    Logger.log(
      "[STAGE 2F.3D.5C.4][LOG_SMOKE_FAILED] " + JSON.stringify(failedChecks),
    );
  }

  return result;
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.4
 * FINALIZATION METADATA + CONTRACT GATE
 * =========================================================
 */
function testManagerialStage2FC4FinalizationGateTHR() {
  const payload = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const stage2f = payload.stage2f || {};

  const unitSemantic =
    payload.unitStatus && payload.unitStatus.semantic
      ? payload.unitStatus.semantic
      : {};

  const hardening = unitSemantic.hardening || {};

  const agencyRows = payload.agencyRows || [];

  const transactionRows = payload.transactionRows || [];

  const checks = {
    /**
     * Top-level C.4
     */
    c4AgencyContractPersistent:
      agencyRows.length > 0 &&
      agencyRows.every(function (row) {
        return (
          row.semantic &&
          row.semantic.stage === "2F.3D.5C.4" &&
          row.semantic.mode === "DUAL_SURFACE_AGENCY_CONTEXT"
        );
      }),

    c4TransactionContractPersistent:
      transactionRows.length > 0 &&
      transactionRows.every(function (row) {
        return row.semantic && row.semantic.stage === "2F.3D.5C.4";
      }),

    c4HistoricalAuthorityPersistent: transactionRows.every(function (row) {
      return (
        row.semantic &&
        row.semantic.sourceKind === "TRANSACTION" &&
        row.semantic.historicalContextResolved === true &&
        row.semantic.historicalSafe === true
      );
    }),

    c4LegacyFallbackStillZero: transactionRows.every(function (row) {
      return !row.semantic || row.semantic.legacyFallbackUsed !== true;
    }),

    stage2fContractValid: stage2f.contractValid === true,

    /**
     * Persistent R1 contract
     */
    r1MarkerPersistent: hardening.stage === "2F.3D.5C.3R1",

    r1FilterIntegrityPersistent: hardening.filterScopeIntegrity === true,

    r1ContractPersistent: hardening.contractPersistent === true,

    /**
     * C.4 Agency
     */
    agencySemanticPresent:
      agencyRows.length > 0 &&
      agencyRows.every(function (row) {
        return row.semantic && row.semantic.stage === "2F.3D.5C.4";
      }),

    /**
     * C.4 Transaction
     */
    transactionRows68: transactionRows.length === 68,

    transactionSemanticPresent: transactionRows.every(function (row) {
      return row.semantic && row.semantic.stage === "2F.3D.5C.4";
    }),

    transactionHistoricalSafe: transactionRows.every(function (row) {
      return (
        row.semantic &&
        row.semantic.sourceKind === "TRANSACTION" &&
        row.semantic.historicalContextResolved === true &&
        row.semantic.historicalSafe === true
      );
    }),

    transactionFallbackZero: transactionRows.every(function (row) {
      return !row.semantic || row.semantic.legacyFallbackUsed !== true;
    }),
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.4",

    mode: "FINALIZATION_GATE",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    topLevel: {
      stage: stage2f.stage || "",

      integrationMode: stage2f.integrationMode || "",

      contractValid: stage2f.contractValid === true,
    },

    persistentContracts: {
      r1: hardening,
    },

    counts: {
      agencyRows: agencyRows.length,

      transactionRows: transactionRows.length,
    },
  };

  Logger.log("[STAGE 2F.3D.5C.4][FINALIZATION_GATE] " + JSON.stringify(result));

  return result;
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.5B
 * STRUCTURAL DATA QUALITY GATE TEST
 * =========================================================
 *
 * FUTURE SAFE:
 * data boleh berubah.
 *
 * Yang diuji:
 * - contract shape;
 * - gate arithmetic;
 * - global-vs-filter scope;
 * - count-vs-samples;
 * - filter tidak mengubah integrity gate.
 * =========================================================
 */
function testManagerialStage2FCanonicalDataQualityStructuralTHR() {
  const baseline = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const context = getManagerialStage2FSemanticContextV2_();

  const currentRows =
    context &&
    context.semantic &&
    context.semantic.current &&
    Array.isArray(context.semantic.current.rows)
      ? context.semantic.current.rows
      : [];

  const sampleId = currentRows.length
    ? String(currentRows[0].idKavling || "").trim()
    : "";

  const filtered = getManagerialExportPayloadTHS({
    filter: "all",
    search: sampleId || "__NO_MATCH_STRUCTURAL__",
  });

  const baselineDQ =
    baseline && baseline.notes && baseline.notes.dataQuality
      ? baseline.notes.dataQuality
      : {};

  const filteredDQ =
    filtered && filtered.notes && filtered.notes.dataQuality
      ? filtered.notes.dataQuality
      : {};

  const baselineSemantic = baselineDQ.semantic || {};

  const filteredSemantic = filteredDQ.semantic || {};

  const baselineGate = baselineSemantic.gate || {};

  const filteredGate = filteredSemantic.gate || {};

  const baselineIssues = baselineSemantic.issues || {};

  const allIssueGroups = []
    .concat(baselineIssues.blocking || [])
    .concat(baselineIssues.warning || [])
    .concat(baselineIssues.informational || []);

  const issueSamplesValid = allIssueGroups.every(function (issue) {
    return (
      Number(issue.count || 0) >=
      (Array.isArray(issue.samples) ? issue.samples.length : 0)
    );
  });

  const expectedStatus =
    Number(baselineGate.blockingCount || 0) > 0
      ? "FAIL"
      : Number(baselineGate.warningCount || 0) > 0
        ? "PASS_WITH_WARNINGS"
        : "PASS";

  const checks = {
    semanticExists: !!baselineDQ.semantic,

    semanticStage: baselineSemantic.stage === "2F.3D.5C.5B",

    semanticMode: baselineSemantic.mode === "CANONICAL_DATA_QUALITY_GATE",

    readOnly: baselineSemantic.readOnly === true,

    gateExists: !!baselineSemantic.gate,

    currentIntegrityExists: !!baselineSemantic.currentIntegrity,

    historicalIntegrityExists: !!baselineSemantic.historicalIntegrity,

    transactionIntegrityExists: !!baselineSemantic.transactionIntegrity,

    operationalIntegrityExists: !!baselineSemantic.operationalIntegrity,

    recoveryIntegrityExists: !!baselineSemantic.recoveryIntegrity,

    reconciliationExists: !!baselineSemantic.reconciliation,

    issuesExists: !!baselineSemantic.issues,

    gateStatusArithmetic: baselineGate.status === expectedStatus,

    trustedArithmetic:
      baselineGate.trusted === (Number(baselineGate.blockingCount || 0) === 0),

    issueSamplesNeverExceedCount: issueSamplesValid,

    legacySurfacePreserved:
      Object.prototype.hasOwnProperty.call(baselineDQ, "masterUnitCount") &&
      Object.prototype.hasOwnProperty.call(
        baselineDQ,
        "currentPortfolioUnitCount",
      ) &&
      Object.prototype.hasOwnProperty.call(
        baselineDQ,
        "operationalFinancialMismatchCount",
      ),

    qualityScopeGlobal:
      baselineSemantic.scope &&
      baselineSemantic.scope.qualityGate ===
        "GLOBAL_CURRENT_AND_HISTORICAL_INTEGRITY",

    filteredScopeDeclared:
      baselineSemantic.scope &&
      baselineSemantic.scope.filteredDiagnostics ===
        "MANAGERIAL_REPORTING_SCOPE",

    /**
     * -----------------------------------------
     * FILTER INVARIANCE
     * -----------------------------------------
     */
    filteredGateStatusSame: filteredGate.status === baselineGate.status,

    filteredBlockingCountSame:
      Number(filteredGate.blockingCount || 0) ===
      Number(baselineGate.blockingCount || 0),

    filteredWarningCountSame:
      Number(filteredGate.warningCount || 0) ===
      Number(baselineGate.warningCount || 0),

    filteredHistoricalSame:
      Number(filteredSemantic.historicalIntegrity.totalTransactions || 0) ===
      Number(baselineSemantic.historicalIntegrity.totalTransactions || 0),

    filteredGlobalPositionsSame:
      Number(
        filteredSemantic.currentIntegrity.globalFinancialPositions || 0,
      ) ===
      Number(baselineSemantic.currentIntegrity.globalFinancialPositions || 0),

    filteredReportingNotGreaterThanGlobal:
      Number(
        filteredSemantic.currentIntegrity.filteredFinancialPositions || 0,
      ) <=
      Number(filteredSemantic.currentIntegrity.globalFinancialPositions || 0),

    /**
     * Last LOCKED top level remains C.4.
     */
    topLevelContractValid:
      baseline.stage2f && baseline.stage2f.contractValid === true,

    canonicalQualityContractPresent:
      baselineSemantic.stage === "2F.3D.5C.5B" &&
      baselineSemantic.mode === "CANONICAL_DATA_QUALITY_GATE",
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.5B",

    mode: "CANONICAL_DATA_QUALITY_STRUCTURAL_TEST",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    baseline: {
      gate: baselineGate,

      globalPositions:
        baselineSemantic.currentIntegrity.globalFinancialPositions,

      filteredPositions:
        baselineSemantic.currentIntegrity.filteredFinancialPositions,

      historical: baselineSemantic.historicalIntegrity,
    },

    filtered: {
      search: sampleId,

      gate: filteredGate,

      globalPositions:
        filteredSemantic.currentIntegrity.globalFinancialPositions,

      filteredPositions:
        filteredSemantic.currentIntegrity.filteredFinancialPositions,
    },
  };

  Logger.log("[STAGE 2F.3D.5C.5B][STRUCTURAL_TEST] " + JSON.stringify(result));

  return result;
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.5B
 * FROZEN BASELINE VERIFIER
 * =========================================================
 */
function verifyManagerialStage2FCanonicalDataQualityBaselineTHR() {
  const payload = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const dq = payload && payload.notes ? payload.notes.dataQuality || {} : {};

  const semantic = dq.semantic || {};

  const gate = semantic.gate || {};

  const current = semantic.currentIntegrity || {};

  const historical = semantic.historicalIntegrity || {};

  const transaction = semantic.transactionIntegrity || {};

  const operational = semantic.operationalIntegrity || {};

  const recovery = semantic.recoveryIntegrity || {};

  const reconciliation = semantic.reconciliation || {};

  const legacy = semantic.legacyEvidence || {};

  const checks = {
    /**
     * Canonical gate
     */
    gatePass: gate.status === "PASS",

    trusted: gate.trusted === true,

    blockingZero: Number(gate.blockingCount || 0) === 0,

    warningsZero: Number(gate.warningCount || 0) === 0,

    blockingRecordsZero: Number(gate.blockingRecordCount || 0) === 0,

    warningRecordsZero: Number(gate.warningRecordCount || 0) === 0,

    /**
     * Current
     */
    presales150: Number(current.presalesRights || 0) === 150,

    physicalZero: Number(current.physicalUnits || 0) === 0,

    physicalAreaZero: Number(current.physicalArea || 0) === 0,

    nupPhysicalAreaZero: Number(current.nupPhysicalArea || 0) === 0,

    globalPositions67: Number(current.globalFinancialPositions || 0) === 67,

    filteredPositions67: Number(current.filteredFinancialPositions || 0) === 67,

    globalPresalesPositions67:
      Number(
        current.globalFinancialDomain
          ? current.globalFinancialDomain.presales
          : 0,
      ) === 67,

    globalPhysicalPositionsZero:
      Number(
        current.globalFinancialDomain
          ? current.globalFinancialDomain.physical
          : 0,
      ) === 0,

    globalUnknownPositionsZero:
      Number(
        current.globalFinancialDomain
          ? current.globalFinancialDomain.unknown
          : 0,
      ) === 0,

    missingBillingZero: Number(current.missingBillingBasisCount || 0) === 0,

    negativeBalanceZero: Number(current.negativeBalanceCount || 0) === 0,

    /**
     * Historical
     */
    historical68: Number(historical.totalTransactions || 0) === 68,

    historicalSafe68: Number(historical.safeCount || 0) === 68,

    historicalUnsafeZero: Number(historical.unsafeCount || 0) === 0,

    historicalFallbackZero: Number(historical.legacyFallbackCount || 0) === 0,

    historicalUnknownZero: Number(historical.unknownCount || 0) === 0,

    historicalNup68: Number(historical.nupTransactions || 0) === 68,

    historicalPhysicalZero: Number(historical.physicalTransactions || 0) === 0,

    /**
     * Transaction quality
     */
    transactionRows68: Number(transaction.sourceTransactionRows || 0) === 68,

    duplicateZero: Number(transaction.duplicateTransactionCount || 0) === 0,

    /**
     * Operational
     */
    semanticAnomalyZero: Number(operational.semanticAnomalyCount || 0) === 0,

    /**
     * Recovery
     */
    pendingUpgradeZero: Number(recovery.pendingUpgradeCount || 0) === 0,

    mutationFallbackZero: Number(recovery.mutationFallbackCount || 0) === 0,

    missingMutationZero:
      Number(recovery.missingMutationTransactionCount || 0) === 0,

    /**
     * Stage 2F reconciliation
     */
    reconciliationClean: reconciliation.allRequiredChecksPass === true,

    reconciliationFailureZero:
      Number(reconciliation.failedCheckCount || 0) === 0,

    /**
     * Legacy compatibility evidence
     */
    legacyMaster150: Number(legacy.masterUnitCount || 0) === 150,

    legacyPortfolio67: Number(legacy.currentPortfolioUnitCount || 0) === 67,

    legacyTransaction68: Number(legacy.transactionRowCount || 0) === 68,

    legacyMismatch67:
      Number(legacy.legacyCrossDimensionMismatchReportedCount || 0) === 67,

    legacyDoesNotAffectGate: legacy.affectsCanonicalGate === false,

    /**
     * C.5B candidate, C.4 still locked top level.
     */
    topLevelContractValid:
      payload.stage2f && payload.stage2f.contractValid === true,

    canonicalQualityStagePersistent: semantic.stage === "2F.3D.5C.5B",

    canonicalQualityModePersistent:
      semantic.mode === "CANONICAL_DATA_QUALITY_GATE",
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.5B",

    mode: "CANONICAL_DATA_QUALITY_FROZEN_BASELINE",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    gate: gate,

    current: current,

    historical: historical,

    transaction: transaction,

    operational: operational,

    recovery: recovery,

    reconciliation: reconciliation,

    legacyEvidence: legacy,
  };

  Logger.log("[STAGE 2F.3D.5C.5B][BASELINE_VERIFY] " + JSON.stringify(result));

  return result;
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.5B FINALIZATION
 * SYNTHETIC QUALITY FIXTURES
 * =========================================================
 *
 * TEST ONLY.
 * NO DB WRITE.
 * NO TRANSACTION WRITE.
 * NO MASTER WRITE.
 * =========================================================
 */

function buildManagerialStage2FQualitySyntheticReconciliationFixture_(
  overrides,
) {
  const base = {
    dashboardContractValid: true,
    currentDomainTotalMatches: true,
    currentNupMatchesDashboard: true,
    currentPhysicalMatchesDashboard: true,
    nupPhysicalAreaZero: true,
    physicalAreaMatchesDashboard: true,
    currentRuntimeContractValid: true,
    historicalDomainTotalMatches: true,
    historicalRuntimeContractValid: true,
    historicalSafeAll: true,
    historicalLegacyFallbackZero: true,
    historicalNupPhysicalAreaZero: true,
    requiredProductCodesPresent: true,
  };

  return Object.assign(base, overrides || {});
}

function buildManagerialStage2FQualitySyntheticContextFixture_(options) {
  const opts = options || {};

  const historicalRows = Array.isArray(opts.historicalRows)
    ? opts.historicalRows
    : [];

  const safeCount = historicalRows.filter(function (row) {
    return row.historicalSafe === true;
  }).length;

  const unsafeCount = historicalRows.filter(function (row) {
    return row.historicalSafe !== true;
  }).length;

  const fallbackCount = historicalRows.filter(function (row) {
    return row.legacyFallbackUsed === true || row.legacyFallback === true;
  }).length;

  const nupCount = historicalRows.filter(function (row) {
    return (
      String(row.unitKind || "")
        .trim()
        .toUpperCase() === "NUP"
    );
  }).length;

  const physicalCount = historicalRows.filter(function (row) {
    return (
      String(row.unitKind || "")
        .trim()
        .toUpperCase() === "KAVLING"
    );
  }).length;

  const unknownCount = historicalRows.filter(function (row) {
    const unitKind = String(row.unitKind || "")
      .trim()
      .toUpperCase();

    return unitKind !== "NUP" && unitKind !== "KAVLING";
  }).length;

  const historical = Object.assign(
    {
      totalTransactions: historicalRows.length,

      historicalSafeCount: safeCount,

      historicalUnsafeCount: unsafeCount,

      legacyFallbackCount: fallbackCount,

      unknownTransactions: unknownCount,

      nupTransactions: nupCount,

      physicalTransactions: physicalCount,

      rows: historicalRows,
    },
    opts.historicalSummary || {},
  );

  return {
    semantic: {
      inventory: {
        presales: {
          total: Number(opts.presalesRights || 0),

          physicalArea: Number(opts.nupPhysicalArea || 0),
        },

        physical: {
          total: Number(opts.physicalUnits || 0),

          totalLuas: Number(opts.physicalArea || 0),
        },
      },

      historical: historical,

      diagnostics: {
        reconciliation:
          buildManagerialStage2FQualitySyntheticReconciliationFixture_(
            opts.reconciliationOverrides,
          ),
      },
    },

    lookup: {
      currentByKavling: opts.currentByKavling || {},
    },
  };
}

function buildManagerialStage2FQualitySyntheticUnitStatusFixture_(options) {
  const opts = options || {};

  const anomalies = Array.isArray(opts.semanticAnomalies)
    ? opts.semanticAnomalies
    : [];

  return {
    mismatches: [],

    semantic: {
      reconciliation: {
        semanticAnomalyCount: Number(
          opts.semanticAnomalyCount !== undefined
            ? opts.semanticAnomalyCount
            : anomalies.length,
        ),

        semanticAnomalies: anomalies,

        crossDimensionComparisonAllowed: false,
      },
    },
  };
}

function buildManagerialStage2FQualitySyntheticLegacyFixture_(mismatchCount) {
  const total = Number(mismatchCount || 0);

  const maxSamples = Number(
    MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS || 100,
  );

  const samples = [];

  for (let index = 0; index < Math.min(total, maxSamples); index += 1) {
    samples.push({
      idKavling: "SYN-LEGACY-" + String(index + 1),

      blokNoKavling: "LEGACY-" + String(index + 1),

      operationalStatus: "BF",

      financialStatus: "DP",

      reason: "Synthetic legacy cross-dimension evidence.",
    });
  }

  return {
    masterUnitCount: 0,
    transactionRowCount: 0,
    currentPortfolioUnitCount: 0,

    duplicateTransactionIds: [],
    missingPriceUnits: [],
    negativeBalanceUnits: [],
    pendingUpgradeTransactionIds: [],
    mutationTransactionIds: [],

    mutationLogFallbackCount: 0,
    mutationFallbackLogIds: [],
    missingMutationTransactionIds: [],

    refundTransactionIds: [],
    refundLogIds: [],

    operationalFinancialMismatchCount: total,

    operationalFinancialMismatches: samples,
  };
}

function runManagerialStage2FQualitySyntheticCase_(fixture) {
  const data = fixture || {};

  return buildManagerialCanonicalDataQualityStage2FV2_(
    data.masterRows || [],
    data.rawTransactions || [],
    data.classifiedRows || [],
    data.logEvents || [],
    data.portfolioRows || [],
    data.globalPortfolioRows || [],

    data.unitStatus ||
      buildManagerialStage2FQualitySyntheticUnitStatusFixture_(),

    data.context || buildManagerialStage2FQualitySyntheticContextFixture_(),

    data.legacyDataQuality ||
      buildManagerialStage2FQualitySyntheticLegacyFixture_(0),
  );
}

function indexManagerialStage2FQualityIssuesByCode_(rows) {
  const map = {};

  (rows || []).forEach(function (row) {
    const code = String(row && row.code ? row.code : "").trim();

    if (code) {
      map[code] = row;
    }
  });

  return map;
}

/**
 * =========================================================
 * C.5B FINALIZATION
 * SEVERITY MATRIX
 * =========================================================
 */
function testManagerialStage2FCanonicalQualitySeverityMatrixTHR() {
  /**
   * =======================================================
   * A. WARNING MATRIX
   * =======================================================
   *
   * Expected:
   * 4 warning categories
   * PASS_WITH_WARNINGS
   * trusted = true
   */

  const warningUnitId = "SYN-NUP-WARNING-001";

  const warningCurrentMap = {};

  warningCurrentMap[warningUnitId] = {
    unitKind: "NUP",
  };

  const warningPortfolio = [
    {
      idKavling: warningUnitId,

      /**
       * Missing billing basis.
       */
      estimatedBilling: 0,

      totalAppliedBalance: 1000000,
    },
  ];

  const warningResult = runManagerialStage2FQualitySyntheticCase_({
    portfolioRows: warningPortfolio,

    globalPortfolioRows: warningPortfolio,

    classifiedRows: [
      {
        idTransaksi: "SYN-PENDING-UPGRADE-001",

        financialClass: MANAGERIAL_LEDGER_CLASS_V2.PENDING_PAYMENT,

        recordState: "PENDING_UPGRADE",

        countsCurrentAppliedBalance: false,

        currentAppliedAmount: 0,
      },
    ],

    logEvents: [
      {
        source: "LOG",

        sourceId: "SYN-MUT-FALLBACK-001",

        idTransaksi: "SYN-MISSING-MUTATION-001",

        mutationFallback: true,

        financialClass: MANAGERIAL_LEDGER_CLASS_V2.OTHER,

        countsCurrentAppliedBalance: false,

        currentAppliedAmount: 0,
      },
    ],

    context: buildManagerialStage2FQualitySyntheticContextFixture_({
      presalesRights: 1,

      currentByKavling: warningCurrentMap,
    }),
  });

  const warningIssues = indexManagerialStage2FQualityIssuesByCode_(
    warningResult.issues.warning,
  );

  /**
   * =======================================================
   * B. BLOCKING MATRIX
   * =======================================================
   *
   * Mengaktifkan seluruh canonical blocking family:
   *
   * 1 duplicate
   * 2 negative balance
   * 3 unknown current domain
   * 4 semantic anomaly
   * 5 historical unsafe
   * 6 historical fallback
   * 7 historical unknown
   * 8 reconciliation failure
   */

  const blockingUnknownId = "SYN-UNKNOWN-CURRENT-001";

  const blockingCurrentMap = {};

  blockingCurrentMap[blockingUnknownId] = {
    unitKind: "MYSTERY",
  };

  const blockingContext = buildManagerialStage2FQualitySyntheticContextFixture_(
    {
      currentByKavling: blockingCurrentMap,

      historicalRows: [
        {
          idTransaksi: "SYN-HIST-FAULT-001",

          idKavling: "SYN-HIST-UNIT-001",

          unitKind: "UNKNOWN",

          historicalSafe: false,

          legacyFallbackUsed: true,

          snapshotStatus: "SYNTHETIC_FAULT",
        },
      ],

      reconciliationOverrides: {
        dashboardContractValid: false,

        historicalSafeAll: false,

        historicalLegacyFallbackZero: false,
      },
    },
  );

  const blockingResult = runManagerialStage2FQualitySyntheticCase_({
    rawTransactions: [
      {
        idTransaksi: "SYN-DUPLICATE-001",
      },

      {
        idTransaksi: "SYN-DUPLICATE-001",
      },
    ],

    classifiedRows: [
      {
        idKavling: "SYN-NEGATIVE-001",

        financialClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_IN,

        countsCurrentAppliedBalance: true,

        currentAppliedAmount: -500000,
      },
    ],

    globalPortfolioRows: [
      {
        idKavling: blockingUnknownId,

        estimatedBilling: 1000000,

        totalAppliedBalance: 500000,
      },
    ],

    portfolioRows: [
      {
        idKavling: blockingUnknownId,

        estimatedBilling: 1000000,

        totalAppliedBalance: 500000,
      },
    ],

    unitStatus: buildManagerialStage2FQualitySyntheticUnitStatusFixture_({
      semanticAnomalyCount: 1,

      semanticAnomalies: [
        {
          code: "SYNTHETIC_OPERATIONAL_ANOMALY",

          idKavling: "SYN-ANOMALY-001",
        },
      ],
    }),

    context: blockingContext,
  });

  const blockingIssues = indexManagerialStage2FQualityIssuesByCode_(
    blockingResult.issues.blocking,
  );

  /**
   * =======================================================
   * C. INFORMATIONAL MATRIX
   * =======================================================
   */

  const informationalResult = runManagerialStage2FQualitySyntheticCase_({
    classifiedRows: [
      {
        idTransaksi: "SYN-MUTATION-001",

        financialClass: MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION,

        countsCurrentAppliedBalance: false,

        currentAppliedAmount: 0,
      },

      {
        idTransaksi: "SYN-REFUND-001",

        financialClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND,

        countsCurrentAppliedBalance: false,

        currentAppliedAmount: 0,
      },
    ],

    logEvents: [
      {
        source: "LOG",

        sourceId: "SYN-REFUND-LOG-001",

        financialClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND,

        mutationFallback: false,

        countsCurrentAppliedBalance: false,

        currentAppliedAmount: 0,
      },
    ],
  });

  const informationalIssues = indexManagerialStage2FQualityIssuesByCode_(
    informationalResult.issues.informational,
  );

  /**
   * =======================================================
   * D. LEGACY EVIDENCE ONLY
   * =======================================================
   */

  const legacyResult = runManagerialStage2FQualitySyntheticCase_({
    legacyDataQuality: buildManagerialStage2FQualitySyntheticLegacyFixture_(7),
  });

  const legacyIssue =
    legacyResult &&
    legacyResult.issues &&
    Array.isArray(legacyResult.issues.legacyEvidence)
      ? legacyResult.issues.legacyEvidence[0] || {}
      : {};

  /**
   * =======================================================
   * CHECKS
   * =======================================================
   */

  const checks = {
    /**
     * Warning branch
     */
    warningStatus: warningResult.gate.status === "PASS_WITH_WARNINGS",

    warningTrusted: warningResult.gate.trusted === true,

    warningBlockingZero: Number(warningResult.gate.blockingCount || 0) === 0,

    warningCountFour: Number(warningResult.gate.warningCount || 0) === 4,

    warningRecordCountFour:
      Number(warningResult.gate.warningRecordCount || 0) === 4,

    warningMissingBilling: !!warningIssues["MISSING_BILLING_BASIS"],

    warningPendingUpgrade: !!warningIssues["PENDING_UPGRADE"],

    warningMutationFallback: !!warningIssues["MUTATION_LOG_FALLBACK"],

    warningMissingMutation: !!warningIssues["MISSING_MUTATION_TRANSACTION"],

    /**
     * Blocking branch
     */
    blockingStatusFail: blockingResult.gate.status === "FAIL",

    blockingTrustedFalse: blockingResult.gate.trusted === false,

    blockingCountEight: Number(blockingResult.gate.blockingCount || 0) === 8,

    blockDuplicate: !!blockingIssues["DUPLICATE_TRANSACTION_ID"],

    blockNegative: !!blockingIssues["NEGATIVE_CURRENT_BALANCE"],

    blockUnknownCurrent: !!blockingIssues["UNKNOWN_CURRENT_FINANCIAL_DOMAIN"],

    blockSemanticAnomaly: !!blockingIssues["SEMANTIC_OPERATIONAL_ANOMALY"],

    blockHistoricalUnsafe: !!blockingIssues["HISTORICAL_UNSAFE"],

    blockHistoricalFallback: !!blockingIssues["HISTORICAL_LEGACY_FALLBACK"],

    blockHistoricalUnknown: !!blockingIssues["HISTORICAL_UNKNOWN_DOMAIN"],

    blockReconciliation: !!blockingIssues["STAGE2F_RECONCILIATION_FAILURE"],

    /**
     * Informational branch
     */
    infoStatusPass: informationalResult.gate.status === "PASS",

    infoTrusted: informationalResult.gate.trusted === true,

    infoBlockingZero: Number(informationalResult.gate.blockingCount || 0) === 0,

    infoWarningZero: Number(informationalResult.gate.warningCount || 0) === 0,

    infoCountThree:
      Number(informationalResult.gate.informationalCount || 0) === 3,

    infoMutation: !!informationalIssues["MUTATION_TRANSACTION_PRESENT"],

    infoRefundTransaction: !!informationalIssues["REFUND_TRANSACTION_PRESENT"],

    infoRefundLog: !!informationalIssues["REFUND_LOG_PRESENT"],

    /**
     * Legacy-only
     */
    legacyGatePass: legacyResult.gate.status === "PASS",

    legacyTrusted: legacyResult.gate.trusted === true,

    legacyBlockingZero: Number(legacyResult.gate.blockingCount || 0) === 0,

    legacyWarningZero: Number(legacyResult.gate.warningCount || 0) === 0,

    legacyMismatchSeven: Number(legacyIssue.count || 0) === 7,

    legacyDoesNotAffectGate: legacyIssue.affectsCanonicalGate === false,

    legacyPolicyCorrect:
      legacyIssue.policy === "DEPRECATED_CROSS_DIMENSION_COMPARISON",
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.5B",

    mode: "SYNTHETIC_QUALITY_SEVERITY_MATRIX",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    warning: {
      gate: warningResult.gate,

      issues: warningResult.issues.warning,
    },

    blocking: {
      gate: blockingResult.gate,

      issues: blockingResult.issues.blocking,

      reconciliation: blockingResult.reconciliation,
    },

    informational: {
      gate: informationalResult.gate,

      issues: informationalResult.issues.informational,
    },

    legacy: {
      gate: legacyResult.gate,

      evidence: legacyIssue,
    },
  };

  Logger.log(
    "[STAGE 2F.3D.5C.5B][SYNTHETIC_SEVERITY_MATRIX] " + JSON.stringify(result),
  );

  return result;
}

/**
 * =========================================================
 * C.5B FINALIZATION
 * COUNT VS SAMPLE CAP
 * =========================================================
 */
function testManagerialStage2FCanonicalQualitySampleCapTHR() {
  const maxSamples = Number(
    MANAGERIAL_REPORT_V2_CONFIG.MAX_WARNING_ROWS || 100,
  );

  const duplicateTarget = maxSamples + 5;

  const rawTransactions = [];

  for (let index = 0; index < duplicateTarget; index += 1) {
    const id = "SYN-DUP-CAP-" + String(index + 1);

    /**
     * First occurrence.
     */
    rawTransactions.push({
      idTransaksi: id,
    });

    /**
     * Duplicate occurrence.
     */
    rawTransactions.push({
      idTransaksi: id,
    });
  }

  const semantic = runManagerialStage2FQualitySyntheticCase_({
    rawTransactions: rawTransactions,
  });

  const blockingMap = indexManagerialStage2FQualityIssuesByCode_(
    semantic.issues.blocking,
  );

  const duplicateIssue = blockingMap["DUPLICATE_TRANSACTION_ID"] || {};

  const duplicateSamples = Array.isArray(duplicateIssue.samples)
    ? duplicateIssue.samples
    : [];

  const checks = {
    gateFail: semantic.gate.status === "FAIL",

    trustedFalse: semantic.gate.trusted === false,

    oneBlockingCategory: Number(semantic.gate.blockingCount || 0) === 1,

    exactDuplicateCount:
      Number(semantic.transactionIntegrity.duplicateTransactionCount || 0) ===
      duplicateTarget,

    issueExactCount: Number(duplicateIssue.count || 0) === duplicateTarget,

    sampleExactlyCapped: duplicateSamples.length === maxSamples,

    countGreaterThanSamples:
      Number(duplicateIssue.count || 0) > duplicateSamples.length,

    blockingRecordCountExact:
      Number(semantic.gate.blockingRecordCount || 0) === duplicateTarget,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.5B",

    mode: "SYNTHETIC_SAMPLE_CAP_TEST",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    configuredSampleCap: maxSamples,

    generatedDuplicateIds: duplicateTarget,

    gate: semantic.gate,

    duplicate: {
      exactCount: semantic.transactionIntegrity.duplicateTransactionCount,

      issueCount: duplicateIssue.count || 0,

      sampleLength: duplicateSamples.length,
    },
  };

  Logger.log(
    "[STAGE 2F.3D.5C.5B][SYNTHETIC_SAMPLE_CAP] " + JSON.stringify(result),
  );

  return result;
}

/**
 * =========================================================
 * C.5B FINALIZATION
 * FAULTED FILTER INVARIANCE
 * =========================================================
 */
function testManagerialStage2FCanonicalQualityFaultedFilterInvariantTHR() {
  const idKavling = "SYN-FILTER-FAULT-001";

  const currentMap = {};

  currentMap[idKavling] = {
    unitKind: "NUP",
  };

  const globalPortfolio = [
    {
      idKavling: idKavling,

      /**
       * Warning.
       */
      estimatedBilling: 0,

      totalAppliedBalance: 1000000,
    },
  ];

  /**
   * Blocking fault lives in GLOBAL ledger
   * and must survive reporting-filter changes.
   */
  const classifiedRows = [
    {
      idKavling: "SYN-FILTER-NEGATIVE-001",

      financialClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_IN,

      countsCurrentAppliedBalance: true,

      currentAppliedAmount: -500000,
    },
  ];

  const context = buildManagerialStage2FQualitySyntheticContextFixture_({
    presalesRights: 1,

    currentByKavling: currentMap,
  });

  /**
   * Reporting baseline includes subject.
   */
  const baseline = runManagerialStage2FQualitySyntheticCase_({
    portfolioRows: globalPortfolio,

    globalPortfolioRows: globalPortfolio,

    classifiedRows: classifiedRows,

    context: context,
  });

  /**
   * Simulate reporting filter excluding subject.
   *
   * Global truth remains identical.
   */
  const filtered = runManagerialStage2FQualitySyntheticCase_({
    portfolioRows: [],

    globalPortfolioRows: globalPortfolio,

    classifiedRows: classifiedRows,

    context: context,
  });

  const checks = {
    baselineFail: baseline.gate.status === "FAIL",

    filteredStillFail: filtered.gate.status === "FAIL",

    baselineTrustedFalse: baseline.gate.trusted === false,

    filteredTrustedFalse: filtered.gate.trusted === false,

    blockingCountSame:
      Number(baseline.gate.blockingCount || 0) ===
      Number(filtered.gate.blockingCount || 0),

    warningCountSame:
      Number(baseline.gate.warningCount || 0) ===
      Number(filtered.gate.warningCount || 0),

    blockingRecordsSame:
      Number(baseline.gate.blockingRecordCount || 0) ===
      Number(filtered.gate.blockingRecordCount || 0),

    warningRecordsSame:
      Number(baseline.gate.warningRecordCount || 0) ===
      Number(filtered.gate.warningRecordCount || 0),

    missingBillingSame:
      Number(baseline.currentIntegrity.missingBillingBasisCount || 0) ===
      Number(filtered.currentIntegrity.missingBillingBasisCount || 0),

    negativeBalanceSame:
      Number(baseline.currentIntegrity.negativeBalanceCount || 0) ===
      Number(filtered.currentIntegrity.negativeBalanceCount || 0),

    globalPositionsSame:
      Number(baseline.currentIntegrity.globalFinancialPositions || 0) ===
      Number(filtered.currentIntegrity.globalFinancialPositions || 0),

    baselineFilteredOne:
      Number(baseline.currentIntegrity.filteredFinancialPositions || 0) === 1,

    filteredReportingZero:
      Number(filtered.currentIntegrity.filteredFinancialPositions || 0) === 0,

    canonicalGateIndependentFromFilter:
      baseline.gate.status === filtered.gate.status &&
      baseline.gate.trusted === filtered.gate.trusted,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.5B",

    mode: "SYNTHETIC_FAULTED_FILTER_INVARIANCE",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    baseline: {
      gate: baseline.gate,

      globalPositions: baseline.currentIntegrity.globalFinancialPositions,

      filteredPositions: baseline.currentIntegrity.filteredFinancialPositions,

      missingBilling: baseline.currentIntegrity.missingBillingBasisCount,

      negativeBalance: baseline.currentIntegrity.negativeBalanceCount,
    },

    filtered: {
      gate: filtered.gate,

      globalPositions: filtered.currentIntegrity.globalFinancialPositions,

      filteredPositions: filtered.currentIntegrity.filteredFinancialPositions,

      missingBilling: filtered.currentIntegrity.missingBillingBasisCount,

      negativeBalance: filtered.currentIntegrity.negativeBalanceCount,
    },
  };

  Logger.log(
    "[STAGE 2F.3D.5C.5B][SYNTHETIC_FILTER_INVARIANCE] " +
      JSON.stringify(result),
  );

  return result;
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.5B
 * SYNTHETIC QUALITY GATE FINALIZATION
 * =========================================================
 */
function testManagerialStage2FCanonicalQualitySyntheticFinalizationTHR() {
  const severity = testManagerialStage2FCanonicalQualitySeverityMatrixTHR();

  const sampleCap = testManagerialStage2FCanonicalQualitySampleCapTHR();

  const filterInvariant =
    testManagerialStage2FCanonicalQualityFaultedFilterInvariantTHR();

  /**
   * Production read-only sanity check.
   */
  const live = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const liveSemantic =
    live &&
    live.notes &&
    live.notes.dataQuality &&
    live.notes.dataQuality.semantic
      ? live.notes.dataQuality.semantic
      : {};

  const liveGate = liveSemantic.gate || {};

  const checks = {
    severityMatrixPass: severity.success === true,

    sampleCapPass: sampleCap.success === true,

    faultedFilterInvariantPass: filterInvariant.success === true,

    /**
     * Candidate C.5B exists.
     */
    liveSemanticC5B: liveSemantic.stage === "2F.3D.5C.5B",

    liveSemanticMode: liveSemantic.mode === "CANONICAL_DATA_QUALITY_GATE",

    liveReadOnly: liveSemantic.readOnly === true,

    /**
     * Live baseline remains healthy.
     */
    liveGatePass: liveGate.status === "PASS",

    liveTrusted: liveGate.trusted === true,

    liveBlockingZero: Number(liveGate.blockingCount || 0) === 0,

    liveWarningZero: Number(liveGate.warningCount || 0) === 0,

    /**
     * Top-level must still be last LOCKED C.4.
     */
    topLevelContractValid: live.stage2f && live.stage2f.contractValid === true,

    canonicalQualityPersistent:
      liveSemantic.stage === "2F.3D.5C.5B" &&
      liveSemantic.mode === "CANONICAL_DATA_QUALITY_GATE",

    canonicalQualityReadOnlyPersistent: liveSemantic.readOnly === true,
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.5B",

    mode: "SYNTHETIC_QUALITY_GATE_FINALIZATION",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    synthetic: {
      severityMatrix: severity.status,

      sampleCap: sampleCap.status,

      faultedFilterInvariant: filterInvariant.status,
    },

    // live: {
    //   topLevelStage: live && live.stage2f ? live.stage2f.stage : "",

    //   topLevelMode: live && live.stage2f ? live.stage2f.integrationMode : "",

    //   semanticStage: liveSemantic.stage || "",

    //   gate: liveGate,
    // },

    live: {
      observedTopLevelStage: live && live.stage2f ? live.stage2f.stage : "",

      observedTopLevelMode:
        live && live.stage2f ? live.stage2f.integrationMode : "",

      semanticStage: liveSemantic.stage || "",

      semanticMode: liveSemantic.mode || "",

      gate: liveGate,
    },
  };

  Logger.log(
    "[STAGE 2F.3D.5C.5B][SYNTHETIC_FINALIZATION] " + JSON.stringify(result),
  );

  return result;
}

/**
 * =========================================================
 * STAGE 2F.3D.5C.5B
 * FINAL PROMOTION GATE
 * =========================================================
 */
function testManagerialStage2FC5BFinalPromotionGateTHR() {
  const payload = getManagerialExportPayloadTHS({
    filter: "all",
  });

  const stage2f = payload.stage2f || {};

  const dq =
    payload && payload.notes && payload.notes.dataQuality
      ? payload.notes.dataQuality
      : {};

  const quality = dq.semantic || {};

  const qualityGate = quality.gate || {};

  const unitSemantic =
    payload.unitStatus && payload.unitStatus.semantic
      ? payload.unitStatus.semantic
      : {};

  const r1Hardening = unitSemantic.hardening || {};

  const agencyRows = payload.agencyRows || [];

  const transactionRows = payload.transactionRows || [];

  const checks = {
    /**
     * Latest integration
     */
    topLevelStageC5B: stage2f.stage === "2F.3D.5C.5B",

    topLevelModeC5B:
      stage2f.integrationMode === "CANONICAL_DATA_QUALITY_GATE_INTEGRATED",

    stage2fContractValid: stage2f.contractValid === true,

    /**
     * C.5B persistent contract
     */
    qualityStageC5B: quality.stage === "2F.3D.5C.5B",

    qualityModeCanonical: quality.mode === "CANONICAL_DATA_QUALITY_GATE",

    qualityReadOnly: quality.readOnly === true,

    qualityGatePass: qualityGate.status === "PASS",

    qualityTrusted: qualityGate.trusted === true,

    qualityBlockingZero: Number(qualityGate.blockingCount || 0) === 0,

    qualityWarningZero: Number(qualityGate.warningCount || 0) === 0,

    /**
     * C.3R1 persistent contract
     */
    r1StillPersistent:
      r1Hardening.stage === "2F.3D.5C.3R1" &&
      r1Hardening.filterScopeIntegrity === true &&
      r1Hardening.contractPersistent === true,

    /**
     * C.4 persistent contracts
     */
    c4AgencyPersistent:
      agencyRows.length > 0 &&
      agencyRows.every(function (row) {
        return row.semantic && row.semantic.stage === "2F.3D.5C.4";
      }),

    c4TransactionPersistent:
      transactionRows.length > 0 &&
      transactionRows.every(function (row) {
        return row.semantic && row.semantic.stage === "2F.3D.5C.4";
      }),

    c4HistoricalSafePersistent: transactionRows.every(function (row) {
      return (
        row.semantic &&
        row.semantic.sourceKind === "TRANSACTION" &&
        row.semantic.historicalContextResolved === true &&
        row.semantic.historicalSafe === true
      );
    }),

    c4FallbackStillZero: transactionRows.every(function (row) {
      return !row.semantic || row.semantic.legacyFallbackUsed !== true;
    }),
  };

  const failedChecks = Object.keys(checks).filter(function (key) {
    return checks[key] !== true;
  });

  const result = {
    stage: "2F.3D.5C.5B",

    mode: "FINAL_PROMOTION_GATE",

    status: failedChecks.length === 0 ? "PASS" : "FAIL",

    success: failedChecks.length === 0,

    checks: checks,

    failedChecks: failedChecks,

    topLevel: {
      stage: stage2f.stage || "",

      integrationMode: stage2f.integrationMode || "",

      contractValid: stage2f.contractValid === true,
    },

    canonicalQuality: {
      stage: quality.stage || "",

      mode: quality.mode || "",

      gate: qualityGate,
    },

    persistentContracts: {
      r1: r1Hardening,

      c4: {
        agencyRows: agencyRows.length,

        transactionRows: transactionRows.length,
      },
    },
  };

  Logger.log(
    "[STAGE 2F.3D.5C.5B][FINAL_PROMOTION_GATE] " + JSON.stringify(result),
  );

  return result;
}
