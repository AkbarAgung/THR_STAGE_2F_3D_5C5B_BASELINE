/**
 * =========================================================
 * Agency_Ranking_THS_V2.gs
 * STAGE 2E.1B — AGENCY RANKING BACKEND ENGINE & DATA ADAPTER
 * =========================================================
 *
 * TUJUAN
 * 1. Menyediakan satu payload resmi untuk klasemen Agency.
 * 2. Menghitung:
 *    - Poin Luasan Project;
 *    - Gross Cash In periode;
 *    - Refund Out periode;
 *    - Net Cash periode;
 *    - saldo pembayaran aktif;
 *    - luas, unit, buyer, dan fee final.
 * 3. Menjaga getAgencyPageData() lama tetap utuh sebagai fallback.
 * 4. Tidak mengubah transaksi, Master Kavling, log, atau database.
 *
 * CONTRACT
 * - Stage 2E.1A: 2E.1A-contract-v1
 * - Engine: 2E.1-engine-v1
 *
 * DEPENDENSI
 * File ini memakai helper yang sudah tersedia pada project:
 * - getMasterKavling()
 * - getAllTransactions()
 * - getSpreadsheet_()
 * - getSimpleSheetData_()
 * - getDashboardDateRange_()
 * - getDashboardPeriodLabel_()
 * - classifyManagerialLedgerRowTHS_()
 * - getManagerialAuditLogsV2_()
 * - buildManagerialLogEventsV2_()
 * - buildManagerialCurrentPortfolioV2_()
 * - dedupeManagerialTransactionsV2_()
 * - isManagerialActiveMasterRowV2_()
 * - isManagerialEventInsideRangeV2_()
 * - sortManagerialEventsDescV2_()
 *
 * Shared Managerial Engine dan Dashboard Agency legacy tidak diubah.
 * =========================================================
 */

const AGENCY_RANKING_V2_CONFIG = {
  VERSION: '2E.1-engine-v1',
  CONTRACT_VERSION: '2E.1A-contract-v1',

  PROJECT_ID: 'THS',
  PROJECT_NAME: 'The Halimun Salak',

  MASTER_AGENCY_SHEET_NAME: 'MASTER_AGENCY_THS',

  DEFAULT_METRIC: 'PROJECT_AREA_POINTS',
  DEFAULT_TEMPLATE: 'PUBLIC_TOP_10',
  DEFAULT_TOP_LIMIT: 10,
  MAX_TOP_LIMIT: 20,

  TIMEZONE: (
    typeof MANAGERIAL_REPORT_V2_CONFIG !== 'undefined' &&
    MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE
  )
    ? MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE
    : (Session.getScriptTimeZone() || 'Asia/Jakarta'),

  WEIGHTS: {
    lunas: 1,
    dp: 0.5,
    bf: 0.25
  },

  ALLOWED_METRICS: [
    'PROJECT_AREA_POINTS',
    'GROSS_CASH_IN',
    'NET_CASH',
    'CURRENT_APPLIED_BALANCE',
    'TOTAL_AREA',
    'TOTAL_UNIT',
    'TOTAL_BUYER',
    'FINAL_AGENCY_FEE'
  ],

  ALLOWED_TEMPLATES: [
    'PUBLIC_TOP_10',
    'MANAGERIAL_TOP',
    'FULL_RANKING'
  ],

  CASH_METRICS: [
    'GROSS_CASH_IN',
    'NET_CASH'
  ]
};

/**
 * =========================================================
 * PUBLIC API
 * =========================================================
 */

/**
 * Endpoint utama Agency Ranking Engine THS V2.
 *
 * filterPayload:
 * {
 *   metric: 'PROJECT_AREA_POINTS',
 *   template: 'PUBLIC_TOP_10',
 *   financeBasis: 'APPROVED',
 *   period: 'all',
 *   startDate: '',
 *   endDate: '',
 *   topLimit: 10,
 *   search: '',
 *   applySearch: false,
 *   includeZeroRows: false
 * }
 */
function getAgencyRankingPayloadTHSV2(filterPayload) {
  try {
    assertAgencyRankingDependenciesTHSV2_();

    const generatedAtDate = new Date();
    const filters = normalizeAgencyRankingFiltersTHSV2_(filterPayload || {});
    const buildWarnings = [];

    if (filters.requestedFinanceBasis !== 'APPROVED') {
      buildWarnings.push({
        code: 'FINANCE_BASIS_OVERRIDDEN',
        severity: 'WARNING',
        message:
          'Klasemen resmi Stage 2E.1 memakai Finance Approved. ' +
          'Basis yang diminta diubah menjadi APPROVED.'
      });
    }

    const isCashMetric = isAgencyRankingCashMetricTHSV2_(filters.metric);

    const range = getDashboardDateRange_({
      filter: isCashMetric ? filters.period : 'all',
      startDate: isCashMetric ? filters.startDate : '',
      endDate: isCashMetric ? filters.endDate : ''
    });

    const masterRows = (getMasterKavling() || [])
      .filter(isManagerialActiveMasterRowV2_);

    const rawTransactions = getAllTransactions() || [];
    const dedupedTransactions =
      dedupeManagerialTransactionsV2_(rawTransactions);

    const classifiedTransactions = dedupedTransactions.map(function(trx) {
      return classifyManagerialLedgerRowTHS_(trx);
    });

    const auditLogs = getManagerialAuditLogsV2_() || [];
    const logEvents = buildManagerialLogEventsV2_(
      auditLogs,
      classifiedTransactions,
      masterRows
    );

    const portfolioLedgerRows = classifiedTransactions.concat(
      logEvents.filter(function(row) {
        return !!row.countsCurrentAppliedBalance;
      })
    );

    const portfolioRows = buildManagerialCurrentPortfolioV2_(
      masterRows,
      portfolioLedgerRows,
      createAgencyRankingEmptyManagerialFiltersTHSV2_()
    );

    const allPeriodEvents = classifiedTransactions
      .concat(logEvents)
      .filter(function(row) {
        return isManagerialEventInsideRangeV2_(row.eventDate, range);
      })
      .sort(sortManagerialEventsDescV2_);

    const rosterResult = getAgencyMasterRosterTHSV2_();
    const rankingModel = buildAgencyRankingModelTHSV2_({
      rosterRows: rosterResult.rows,
      rosterSource: rosterResult.source,
      rosterWarnings: rosterResult.warnings,
      duplicateAgencyKeys: rosterResult.duplicateAgencyKeys,
      classifiedTransactions: classifiedTransactions,
      portfolioRows: portfolioRows,
      periodEvents: allPeriodEvents,
      filters: filters
    });

    const rankedRows = rankAgencyRowsTHSV2_(
      rankingModel.rows,
      filters
    );

    const validation = validateAgencyRankingRowsTHSV2_(rankedRows);

    if (!validation.success) {
      throw new Error(
        'Validasi Agency Ranking gagal: ' +
        validation.errors.join(' | ')
      );
    }

    rankingModel.summary.rankedAgencyCount =
      Number(rankedRows._eligibleAgencyCount || rankedRows.length || 0);
    rankingModel.summary.returnedRowCount = rankedRows.length;

    const periodLabel = isCashMetric
      ? getDashboardPeriodLabel_(range)
      : 'Current Project Snapshot';

    const displayStartDate = isCashMetric && range.start
      ? Utilities.formatDate(
          range.start,
          AGENCY_RANKING_V2_CONFIG.TIMEZONE,
          'yyyy-MM-dd'
        )
      : '';

    const displayEndDate = isCashMetric && range.end
      ? Utilities.formatDate(
          addDaysAgencyRankingTHSV2_(range.end, -1),
          AGENCY_RANKING_V2_CONFIG.TIMEZONE,
          'yyyy-MM-dd'
        )
      : '';

    const generatedAt = Utilities.formatDate(
      generatedAtDate,
      AGENCY_RANKING_V2_CONFIG.TIMEZONE,
      'dd/MM/yyyy HH:mm:ss'
    );

    const warnings = buildWarnings
      .concat(rankingModel.warnings || []);

    return {
      metadata: {
        engine: 'Agency Ranking Engine THS V2',
        version: AGENCY_RANKING_V2_CONFIG.VERSION,
        contractVersion: AGENCY_RANKING_V2_CONFIG.CONTRACT_VERSION,

        projectId: AGENCY_RANKING_V2_CONFIG.PROJECT_ID,
        projectName: AGENCY_RANKING_V2_CONFIG.PROJECT_NAME,

        generatedAt: generatedAt,
        generatedBy: Session.getActiveUser().getEmail() || 'operator',
        source: 'Sistem Admin THS',
        readOnly: true,

        rosterSource: rankingModel.rosterSource,
        masterAgencyAvailable:
          rankingModel.rosterSource === 'MASTER_AGENCY'
      },

      scope: {
        metric: filters.metric,
        metricLabel: getAgencyRankingMetricLabelTHSV2_(filters.metric),

        template: filters.template,
        financeBasis: 'APPROVED',
        requestedFinanceBasis: filters.requestedFinanceBasis,

        period: isCashMetric ? filters.period : 'current',
        periodLabel: periodLabel,
        startDate: displayStartDate,
        endDate: displayEndDate,

        pointScope: isCashMetric
          ? ''
          : 'CURRENT_PROJECT_SNAPSHOT',

        scopeRule: isCashMetric
          ? 'Cash ranking memakai tanggal kejadian pembayaran pada periode filter.'
          : 'Poin luasan memakai posisi status Finance Approved unit saat laporan dibuat.',

        search: filters.search,
        searchApplied:
          filters.template === 'MANAGERIAL_TOP' &&
          filters.applySearch &&
          !!filters.search,

        includeZeroRows:
          filters.template === 'FULL_RANKING' ||
          filters.includeZeroRows,

        topLimit: filters.template === 'FULL_RANKING'
          ? 0
          : filters.topLimit
      },

      weights: {
        lunas: AGENCY_RANKING_V2_CONFIG.WEIGHTS.lunas,
        dp: AGENCY_RANKING_V2_CONFIG.WEIGHTS.dp,
        bf: AGENCY_RANKING_V2_CONFIG.WEIGHTS.bf
      },

      summary: rankingModel.summary,

      rows: rankedRows,

      notes: {
        definitions: buildAgencyRankingDefinitionsTHSV2_(),
        warnings: warnings,
        dataQuality: rankingModel.dataQuality,
        validation: validation
      }
    };

  } catch (error) {
    const message = error && error.message
      ? error.message
      : String(error || 'Unknown error');

    throw new Error(
      'Gagal membangun Agency Ranking THS V2: ' + message
    );
  }
}

/**
 * Alias preview untuk dipanggil dari Apps Script editor atau frontend.
 */
function previewAgencyRankingPayloadTHSV2(filterPayload) {
  return getAgencyRankingPayloadTHSV2(
    filterPayload || {
      metric: 'PROJECT_AREA_POINTS',
      template: 'PUBLIC_TOP_10',
      financeBasis: 'APPROVED',
      period: 'all'
    }
  );
}

/**
 * Test tiga metric utama menggunakan database aktif.
 * Read-only dan aman dijalankan.
 */
function testAgencyRankingPayloadTHSV2() {
  const pointPayload = getAgencyRankingPayloadTHSV2({
    metric: 'PROJECT_AREA_POINTS',
    template: 'PUBLIC_TOP_10',
    financeBasis: 'APPROVED',
    period: 'all'
  });

  const grossPayload = getAgencyRankingPayloadTHSV2({
    metric: 'GROSS_CASH_IN',
    template: 'MANAGERIAL_TOP',
    financeBasis: 'APPROVED',
    period: 'all',
    topLimit: 10
  });

  const netPayload = getAgencyRankingPayloadTHSV2({
    metric: 'NET_CASH',
    template: 'MANAGERIAL_TOP',
    financeBasis: 'APPROVED',
    period: 'all',
    topLimit: 10
  });

  const result = {
    success: true,
    engineVersion: pointPayload.metadata.version,
    contractVersion: pointPayload.metadata.contractVersion,
    rosterSource: pointPayload.metadata.rosterSource,

    pointRanking: {
      rowCount: pointPayload.rows.length,
      topAgency: pointPayload.rows[0]
        ? pointPayload.rows[0].agencyName
        : '',
      topValue: pointPayload.rows[0]
        ? pointPayload.rows[0].pointArea
        : 0,
      totalPointArea: pointPayload.summary.totalPointArea
    },

    grossCashRanking: {
      rowCount: grossPayload.rows.length,
      topAgency: grossPayload.rows[0]
        ? grossPayload.rows[0].agencyName
        : '',
      topValue: grossPayload.rows[0]
        ? grossPayload.rows[0].grossCashIn
        : 0,
      grossCashIn: grossPayload.summary.grossCashIn
    },

    netCashRanking: {
      rowCount: netPayload.rows.length,
      topAgency: netPayload.rows[0]
        ? netPayload.rows[0].agencyName
        : '',
      topValue: netPayload.rows[0]
        ? netPayload.rows[0].netCash
        : 0,
      netCash: netPayload.summary.netCash
    },

    warnings: pointPayload.notes.warnings
  };

  Logger.log(JSON.stringify(result, null, 2));

  return result;
}

/**
 * Test equation Poin Luasan dan Net Cash.
 */
function testAgencyRankingEquationsTHSV2() {
  const payloads = [
    getAgencyRankingPayloadTHSV2({
      metric: 'PROJECT_AREA_POINTS',
      template: 'FULL_RANKING',
      financeBasis: 'APPROVED',
      period: 'all'
    }),
    getAgencyRankingPayloadTHSV2({
      metric: 'NET_CASH',
      template: 'FULL_RANKING',
      financeBasis: 'APPROVED',
      period: 'all'
    })
  ];

  const errors = [];

  payloads.forEach(function(payload) {
    const validation = payload.notes &&
      payload.notes.validation
      ? payload.notes.validation
      : { success: false, errors: ['Validation object tidak tersedia.'] };

    if (!validation.success) {
      errors.push.apply(errors, validation.errors || []);
    }
  });

  if (errors.length) {
    throw new Error(
      'FAIL Agency Ranking Equation: ' + errors.join(' | ')
    );
  }

  const result = {
    success: true,
    test: 'AGENCY_RANKING_EQUATIONS',
    pointEquation:
      'pointArea = lunasArea + (dpArea × 0.5) + (bfArea × 0.25)',
    cashEquation:
      'netCash = grossCashIn - refundOut',
    checkedPayloadCount: payloads.length
  };

  Logger.log(JSON.stringify(result, null, 2));

  return result;
}

/**
 * =========================================================
 * RANKING MODEL
 * =========================================================
 */

function buildAgencyRankingModelTHSV2_(context) {
  const rosterRows = context.rosterRows || [];
  const classifiedTransactions =
    context.classifiedTransactions || [];
  const portfolioRows = context.portfolioRows || [];
  const periodEvents = context.periodEvents || [];
  const filters = context.filters || {};

  const agencyMap = {};
  const warnings = (context.rosterWarnings || []).slice();

  const dataQuality = {
    rosterSource: context.rosterSource || 'TRANSACTION_FALLBACK',
    masterAgencyAvailable:
      context.rosterSource === 'MASTER_AGENCY',

    duplicateAgencyKeys:
      (context.duplicateAgencyKeys || []).slice(),

    unmappedAgencyTransactions: [],
    unmappedAgencyPortfolioUnits: [],
    missingAreaUnits: [],
    unknownStatusUnits: [],

    rawTransactionCount: classifiedTransactions.length,
    currentPortfolioUnitCount: portfolioRows.length,
    periodEventCount: periodEvents.length,

    excludedTransactionCount: periodEvents.filter(function(row) {
      return row.financialClass !==
          MANAGERIAL_LEDGER_CLASS_V2.CASH_IN &&
        row.financialClass !==
          MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND;
    }).length
  };

  rosterRows.forEach(function(row) {
    const agencyKey = normalizeAgencyKeyTHSV2_(
      row.agencyKey || row.agencyName
    );

    if (!agencyKey) return;

    agencyMap[agencyKey] =
      createAgencyRankingAccumulatorTHSV2_({
        agencyId: row.agencyId || '',
        agencyKey: agencyKey,
        agencyName:
          row.agencyDisplayName ||
          row.agencyName ||
          agencyKey,
        agencyDisplayName:
          row.agencyDisplayName ||
          row.agencyName ||
          agencyKey,
        isActive: row.isActive !== false,
        rosterRegistered: true
      });
  });

  // Fallback roster dari seluruh histori transaksi.
  // Penting agar agency yang punya transaksi lama tetap dikenali.
  classifiedTransactions.forEach(function(row) {
    const identity = resolveAgencyIdentityTHSV2_(
      row.namaAgency,
      agencyMap
    );

    if (!identity) {
      const reference =
        row.idTransaksi ||
        row.sourceId ||
        row.idKavling ||
        'UNKNOWN';

      dataQuality.unmappedAgencyTransactions.push(reference);
      return;
    }

    ensureAgencyAccumulatorTHSV2_(
      agencyMap,
      identity
    );
  });

  // CURRENT PROJECT SNAPSHOT
  portfolioRows.forEach(function(row) {
    const identity = resolveAgencyIdentityTHSV2_(
      row.namaAgency,
      agencyMap
    );

    if (!identity) {
      dataQuality.unmappedAgencyPortfolioUnits.push(
        row.idKavling || row.blokNoKavling || 'UNKNOWN'
      );
      return;
    }

    const target = ensureAgencyAccumulatorTHSV2_(
      agencyMap,
      identity
    );

    const idKavling = String(row.idKavling || '').trim();
    const buyerKey = getAgencyBuyerKeyTHSV2_(row);
    const luas = Number(row.luas || 0);
    const statusKey = normalizeAgencyPointStatusTHSV2_(
      row.financialStatus
    );

    if (luas <= 0) {
      dataQuality.missingAreaUnits.push(
        idKavling || row.blokNoKavling || 'UNKNOWN'
      );
    }

    if (!statusKey) {
      dataQuality.unknownStatusUnits.push(
        idKavling || row.blokNoKavling || 'UNKNOWN'
      );
    }

    if (idKavling) {
      target._currentUnitSet[idKavling] = true;
    }

    if (buyerKey) {
      target._currentBuyerSet[buyerKey] = true;
    }

    if (statusKey === 'lunas') {
      target.lunasArea += luas;
    } else if (statusKey === 'dp') {
      target.dpArea += luas;
    } else if (statusKey === 'bf') {
      target.bfArea += luas;
    }

    target.currentAppliedBalance += Number(
      row.totalAppliedBalance || 0
    );

    target.finalAgencyFee += Number(
      row.feeAgencyFinal || 0
    );

    appendAgencySearchTextTHSV2_(target, [
      row.namaAgency,
      row.namaBuyer,
      row.namaMarketing,
      row.idBuyer,
      row.idKavling,
      row.blokNoKavling
    ]);
  });

  let globalGrossCashIn = 0;
  let globalRefundOut = 0;

  // PERIOD CASH EVENTS
  periodEvents.forEach(function(row) {
    const isCashIn =
      row.financialClass ===
      MANAGERIAL_LEDGER_CLASS_V2.CASH_IN;

    const isRefund =
      row.financialClass ===
      MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND;

    if (!isCashIn && !isRefund) return;

    const amount = Math.abs(Number(
      row.signedPeriodCash ||
      row.nominalBayar ||
      0
    ));

    if (isCashIn) {
      globalGrossCashIn += amount;
    } else {
      globalRefundOut += amount;
    }

    const identity = resolveAgencyIdentityTHSV2_(
      row.namaAgency,
      agencyMap
    );

    if (!identity) {
      const reference =
        row.idTransaksi ||
        row.sourceId ||
        row.idKavling ||
        'UNKNOWN';

      dataQuality.unmappedAgencyTransactions.push(reference);
      return;
    }

    const target = ensureAgencyAccumulatorTHSV2_(
      agencyMap,
      identity
    );

    const buyerKey = getAgencyBuyerKeyTHSV2_(row);
    const idKavling = String(row.idKavling || '').trim();

    if (buyerKey) {
      target._periodBuyerSet[buyerKey] = true;
    }

    if (idKavling) {
      target._periodUnitSet[idKavling] = true;
    }

    if (isCashIn) {
      target.grossCashIn += amount;
      target.cashInCount += 1;
    } else {
      target.refundOut += amount;
      target.refundCount += 1;
    }

    appendAgencySearchTextTHSV2_(target, [
      row.namaAgency,
      row.namaBuyer,
      row.namaMarketing,
      row.idBuyer,
      row.idKavling,
      row.blokNoKavling,
      row.idTransaksi
    ]);
  });

  const rows = Object.keys(agencyMap).map(function(key) {
    const row = agencyMap[key];

    row.lunasArea = roundAgencyRankingNumberTHSV2_(
      row.lunasArea
    );
    row.dpArea = roundAgencyRankingNumberTHSV2_(
      row.dpArea
    );
    row.bfArea = roundAgencyRankingNumberTHSV2_(
      row.bfArea
    );

    row.pointArea = roundAgencyRankingNumberTHSV2_(
      (row.lunasArea *
        AGENCY_RANKING_V2_CONFIG.WEIGHTS.lunas) +
      (row.dpArea *
        AGENCY_RANKING_V2_CONFIG.WEIGHTS.dp) +
      (row.bfArea *
        AGENCY_RANKING_V2_CONFIG.WEIGHTS.bf)
    );

    row.totalArea = roundAgencyRankingNumberTHSV2_(
      row.lunasArea +
      row.dpArea +
      row.bfArea
    );

    row.currentUnitCount =
      Object.keys(row._currentUnitSet).length;
    row.currentBuyerCount =
      Object.keys(row._currentBuyerSet).length;

    row.periodUnitCount =
      Object.keys(row._periodUnitSet).length;
    row.periodBuyerCount =
      Object.keys(row._periodBuyerSet).length;

    // Contract compatibility.
    row.totalUnit = row.currentUnitCount;
    row.totalBuyer = row.currentBuyerCount;

    row.grossCashIn =
      roundAgencyRankingNumberTHSV2_(row.grossCashIn);
    row.refundOut =
      roundAgencyRankingNumberTHSV2_(row.refundOut);
    row.netCash =
      roundAgencyRankingNumberTHSV2_(
        row.grossCashIn - row.refundOut
      );

    row.currentAppliedBalance =
      roundAgencyRankingNumberTHSV2_(
        row.currentAppliedBalance
      );

    row.finalAgencyFee =
      roundAgencyRankingNumberTHSV2_(
        row.finalAgencyFee
      );

    row.rawSearchText =
      Object.keys(row._searchTextSet).join(' ');

    delete row._currentUnitSet;
    delete row._currentBuyerSet;
    delete row._periodUnitSet;
    delete row._periodBuyerSet;
    delete row._searchTextSet;

    return row;
  });

  const mappedGrossCashIn = rows.reduce(function(sum, row) {
    return sum + Number(row.grossCashIn || 0);
  }, 0);

  const mappedRefundOut = rows.reduce(function(sum, row) {
    return sum + Number(row.refundOut || 0);
  }, 0);

  const totalLunasArea = rows.reduce(function(sum, row) {
    return sum + Number(row.lunasArea || 0);
  }, 0);

  const totalDpArea = rows.reduce(function(sum, row) {
    return sum + Number(row.dpArea || 0);
  }, 0);

  const totalBfArea = rows.reduce(function(sum, row) {
    return sum + Number(row.bfArea || 0);
  }, 0);

  const totalPointArea = rows.reduce(function(sum, row) {
    return sum + Number(row.pointArea || 0);
  }, 0);

  dataQuality.unmappedAgencyTransactions =
    uniqueAgencyRankingValuesTHSV2_(
      dataQuality.unmappedAgencyTransactions
    );

  dataQuality.unmappedAgencyPortfolioUnits =
    uniqueAgencyRankingValuesTHSV2_(
      dataQuality.unmappedAgencyPortfolioUnits
    );

  dataQuality.missingAreaUnits =
    uniqueAgencyRankingValuesTHSV2_(
      dataQuality.missingAreaUnits
    );

  dataQuality.unknownStatusUnits =
    uniqueAgencyRankingValuesTHSV2_(
      dataQuality.unknownStatusUnits
    );

  if (
    context.rosterSource !== 'MASTER_AGENCY'
  ) {
    warnings.push({
      code: 'MASTER_AGENCY_NOT_AVAILABLE',
      severity: 'WARNING',
      message:
        'Sheet MASTER_AGENCY_THS belum tersedia. ' +
        'Roster sementara dibentuk dari histori transaksi, sehingga Full Ranking belum dapat menjamin agency bernilai nol ikut tampil.'
    });
  }

  if (dataQuality.unmappedAgencyTransactions.length) {
    warnings.push({
      code: 'UNMAPPED_AGENCY_TRANSACTION',
      severity: 'WARNING',
      message:
        dataQuality.unmappedAgencyTransactions.length +
        ' transaksi/log belum memiliki agency yang dapat dipetakan.'
    });
  }

  if (dataQuality.unmappedAgencyPortfolioUnits.length) {
    warnings.push({
      code: 'UNMAPPED_AGENCY_PORTFOLIO',
      severity: 'WARNING',
      message:
        dataQuality.unmappedAgencyPortfolioUnits.length +
        ' unit portfolio aktif belum memiliki agency yang dapat dipetakan.'
    });
  }

  return {
    rosterSource:
      context.rosterSource || 'TRANSACTION_FALLBACK',

    rows: rows,

    summary: {
      agencyCount: rows.length,

      eligibleAgencyCount: rows.filter(function(row) {
        return hasAgencyRankingMetricActivityTHSV2_(
          row,
          filters.metric
        );
      }).length,

      rankedAgencyCount: 0,
      returnedRowCount: 0,

      totalLunasArea:
        roundAgencyRankingNumberTHSV2_(totalLunasArea),
      totalDpArea:
        roundAgencyRankingNumberTHSV2_(totalDpArea),
      totalBfArea:
        roundAgencyRankingNumberTHSV2_(totalBfArea),
      totalPointArea:
        roundAgencyRankingNumberTHSV2_(totalPointArea),

      grossCashIn:
        roundAgencyRankingNumberTHSV2_(globalGrossCashIn),
      refundOut:
        roundAgencyRankingNumberTHSV2_(globalRefundOut),
      netCash:
        roundAgencyRankingNumberTHSV2_(
          globalGrossCashIn - globalRefundOut
        ),

      mappedGrossCashIn:
        roundAgencyRankingNumberTHSV2_(mappedGrossCashIn),
      mappedRefundOut:
        roundAgencyRankingNumberTHSV2_(mappedRefundOut),
      mappedNetCash:
        roundAgencyRankingNumberTHSV2_(
          mappedGrossCashIn - mappedRefundOut
        ),

      unmappedAgencyCount:
        dataQuality.unmappedAgencyTransactions.length +
        dataQuality.unmappedAgencyPortfolioUnits.length,

      currentPortfolioUnitCount: portfolioRows.length,
      periodEventCount: periodEvents.length
    },

    warnings: warnings,
    dataQuality: dataQuality
  };
}

/**
 * =========================================================
 * SORTING & TEMPLATE
 * =========================================================
 */

function rankAgencyRowsTHSV2_(rows, filters) {
  let result = (rows || []).slice();

  const searchCanApply =
    filters.template === 'MANAGERIAL_TOP' &&
    filters.applySearch &&
    !!filters.search;

  if (searchCanApply) {
    const needle = String(filters.search || '')
      .trim()
      .toLowerCase();

    result = result.filter(function(row) {
      return String(row.rawSearchText || '')
        .toLowerCase()
        .indexOf(needle) !== -1;
    });
  }

  const includeZeroRows =
    filters.template === 'FULL_RANKING' ||
    filters.includeZeroRows;

  if (!includeZeroRows) {
    result = result.filter(function(row) {
      return hasAgencyRankingMetricActivityTHSV2_(
        row,
        filters.metric
      );
    });
  }

  result.sort(function(a, b) {
    return compareAgencyRankingRowsTHSV2_(
      a,
      b,
      filters.metric
    );
  });

  const eligibleAgencyCount = result.length;

  if (filters.template === 'PUBLIC_TOP_10') {
    result = result.slice(0, 10);
  } else if (filters.template === 'MANAGERIAL_TOP') {
    result = result.slice(0, filters.topLimit);
  }

  result = result.map(function(row, index) {
    const output = Object.assign({}, row);
    output.rank = index + 1;
    output.rankValue = getAgencyRankingMetricValueTHSV2_(
      output,
      filters.metric
    );
    return output;
  });

  // Data summary ditempel sementara pada array agar endpoint
  // dapat memperbarui summary tanpa menghitung ulang model.
  result._eligibleAgencyCount = eligibleAgencyCount;

  return result;
}

function compareAgencyRankingRowsTHSV2_(a, b, metric) {
  const valueA = getAgencyRankingMetricValueTHSV2_(
    a,
    metric
  );
  const valueB = getAgencyRankingMetricValueTHSV2_(
    b,
    metric
  );

  if (valueA !== valueB) {
    return valueB - valueA;
  }

  if (metric === 'PROJECT_AREA_POINTS') {
    return compareAgencyRankingNumberDescTHSV2_(
      a.lunasArea,
      b.lunasArea
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.dpArea,
      b.dpArea
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.bfArea,
      b.bfArea
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.currentUnitCount,
      b.currentUnitCount
    ) ||
    compareAgencyRankingNameTHSV2_(a, b);
  }

  if (metric === 'GROSS_CASH_IN') {
    return compareAgencyRankingNumberDescTHSV2_(
      a.cashInCount,
      b.cashInCount
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.netCash,
      b.netCash
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.pointArea,
      b.pointArea
    ) ||
    compareAgencyRankingNameTHSV2_(a, b);
  }

  if (metric === 'NET_CASH') {
    const refundCompare =
      Number(a.refundOut || 0) -
      Number(b.refundOut || 0);

    return compareAgencyRankingNumberDescTHSV2_(
      a.grossCashIn,
      b.grossCashIn
    ) ||
    refundCompare ||
    compareAgencyRankingNumberDescTHSV2_(
      a.cashInCount,
      b.cashInCount
    ) ||
    compareAgencyRankingNameTHSV2_(a, b);
  }

  if (metric === 'TOTAL_AREA') {
    return compareAgencyRankingNumberDescTHSV2_(
      a.lunasArea,
      b.lunasArea
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.dpArea,
      b.dpArea
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.bfArea,
      b.bfArea
    ) ||
    compareAgencyRankingNameTHSV2_(a, b);
  }

  if (metric === 'TOTAL_UNIT') {
    return compareAgencyRankingNumberDescTHSV2_(
      a.currentBuyerCount,
      b.currentBuyerCount
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.totalArea,
      b.totalArea
    ) ||
    compareAgencyRankingNameTHSV2_(a, b);
  }

  if (metric === 'TOTAL_BUYER') {
    return compareAgencyRankingNumberDescTHSV2_(
      a.currentUnitCount,
      b.currentUnitCount
    ) ||
    compareAgencyRankingNumberDescTHSV2_(
      a.totalArea,
      b.totalArea
    ) ||
    compareAgencyRankingNameTHSV2_(a, b);
  }

  return compareAgencyRankingNumberDescTHSV2_(
    a.pointArea,
    b.pointArea
  ) ||
  compareAgencyRankingNameTHSV2_(a, b);
}

function getAgencyRankingMetricValueTHSV2_(row, metric) {
  if (metric === 'GROSS_CASH_IN') {
    return Number(row.grossCashIn || 0);
  }

  if (metric === 'NET_CASH') {
    return Number(row.netCash || 0);
  }

  if (metric === 'CURRENT_APPLIED_BALANCE') {
    return Number(row.currentAppliedBalance || 0);
  }

  if (metric === 'TOTAL_AREA') {
    return Number(row.totalArea || 0);
  }

  if (metric === 'TOTAL_UNIT') {
    return Number(row.currentUnitCount || 0);
  }

  if (metric === 'TOTAL_BUYER') {
    return Number(row.currentBuyerCount || 0);
  }

  if (metric === 'FINAL_AGENCY_FEE') {
    return Number(row.finalAgencyFee || 0);
  }

  return Number(row.pointArea || 0);
}

function hasAgencyRankingMetricActivityTHSV2_(row, metric) {
  if (metric === 'NET_CASH') {
    return Number(row.grossCashIn || 0) > 0 ||
      Number(row.refundOut || 0) > 0;
  }

  return getAgencyRankingMetricValueTHSV2_(
    row,
    metric
  ) > 0;
}

/**
 * =========================================================
 * MASTER AGENCY ROSTER
 * =========================================================
 */

function getAgencyMasterRosterTHSV2_() {
  const result = {
    source: 'TRANSACTION_FALLBACK',
    rows: [],
    warnings: [],
    duplicateAgencyKeys: []
  };

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(
    AGENCY_RANKING_V2_CONFIG.MASTER_AGENCY_SHEET_NAME
  );

  if (!sheet) {
    return result;
  }

  const table = getSimpleSheetData_(sheet);
  const sourceRows = table && table.data
    ? table.data
    : [];

  const keyMap = {};

  sourceRows.forEach(function(row) {
    const agencyId = getAgencyMasterFieldTHSV2_(
      row,
      ['ID_AGENCY', 'AGENCY_ID', 'ID']
    );

    const agencyName = getAgencyMasterFieldTHSV2_(
      row,
      ['NAMA_AGENCY', 'AGENCY_NAME', 'NAMA']
    );

    const displayName = getAgencyMasterFieldTHSV2_(
      row,
      ['DISPLAY_NAME', 'NAMA_TAMPIL', 'NAMA_AGENCY']
    ) || agencyName;

    const isActiveValue = getAgencyMasterFieldTHSV2_(
      row,
      ['IS_ACTIVE', 'AKTIF', 'STATUS_AKTIF']
    );

    const projectValue = getAgencyMasterFieldTHSV2_(
      row,
      ['PROJECT_ID', 'PROJECT', 'NAMA_PROJECT']
    );

    if (
      projectValue &&
      !matchesAgencyProjectTHSV2_(projectValue)
    ) {
      return;
    }

    if (!isAgencyMasterActiveTHSV2_(isActiveValue)) {
      return;
    }

    const agencyKey = normalizeAgencyKeyTHSV2_(
      agencyName || displayName
    );

    if (!agencyKey) return;

    if (keyMap[agencyKey]) {
      result.duplicateAgencyKeys.push(agencyKey);
      return;
    }

    keyMap[agencyKey] = true;

    result.rows.push({
      agencyId: agencyId || '',
      agencyKey: agencyKey,
      agencyName: agencyName || displayName,
      agencyDisplayName: displayName || agencyName,
      isActive: true
    });
  });

  result.source = 'MASTER_AGENCY';

  if (!result.rows.length) {
    result.warnings.push({
      code: 'MASTER_AGENCY_EMPTY',
      severity: 'WARNING',
      message:
        'Sheet MASTER_AGENCY_THS tersedia tetapi tidak memiliki roster agency aktif untuk project THS.'
    });
  }

  result.duplicateAgencyKeys =
    uniqueAgencyRankingValuesTHSV2_(
      result.duplicateAgencyKeys
    );

  return result;
}

/**
 * =========================================================
 * ACCUMULATOR & IDENTITY
 * =========================================================
 */

function createAgencyRankingAccumulatorTHSV2_(identity) {
  return {
    rank: 0,

    agencyId: identity.agencyId || '',
    agencyKey: identity.agencyKey || '',
    agencyName:
      identity.agencyDisplayName ||
      identity.agencyName ||
      identity.agencyKey ||
      '-',

    agencyDisplayName:
      identity.agencyDisplayName ||
      identity.agencyName ||
      identity.agencyKey ||
      '-',

    isActive: identity.isActive !== false,
    rosterRegistered: !!identity.rosterRegistered,

    lunasArea: 0,
    dpArea: 0,
    bfArea: 0,
    pointArea: 0,
    totalArea: 0,

    totalUnit: 0,
    totalBuyer: 0,
    currentUnitCount: 0,
    currentBuyerCount: 0,
    periodUnitCount: 0,
    periodBuyerCount: 0,

    grossCashIn: 0,
    refundOut: 0,
    netCash: 0,
    cashInCount: 0,
    refundCount: 0,

    currentAppliedBalance: 0,
    finalAgencyFee: 0,

    rawSearchText: '',

    _currentUnitSet: {},
    _currentBuyerSet: {},
    _periodUnitSet: {},
    _periodBuyerSet: {},
    _searchTextSet: {}
  };
}

function ensureAgencyAccumulatorTHSV2_(agencyMap, identity) {
  const key = identity.agencyKey;

  if (!agencyMap[key]) {
    agencyMap[key] =
      createAgencyRankingAccumulatorTHSV2_({
        agencyId:
          identity.agencyId ||
          ('LEGACY::' + key),
        agencyKey: key,
        agencyName: identity.agencyName,
        agencyDisplayName: identity.agencyDisplayName,
        isActive: true,
        rosterRegistered: false
      });
  }

  return agencyMap[key];
}

function resolveAgencyIdentityTHSV2_(rawName, agencyMap) {
  const agencyKey = normalizeAgencyKeyTHSV2_(
    rawName
  );

  if (!agencyKey) return null;

  if (agencyMap[agencyKey]) {
    return {
      agencyId: agencyMap[agencyKey].agencyId,
      agencyKey: agencyKey,
      agencyName: agencyMap[agencyKey].agencyName,
      agencyDisplayName:
        agencyMap[agencyKey].agencyDisplayName
    };
  }

  const cleanName = cleanAgencyDisplayNameTHSV2_(
    rawName
  );

  return {
    agencyId: 'LEGACY::' + agencyKey,
    agencyKey: agencyKey,
    agencyName: cleanName,
    agencyDisplayName: cleanName
  };
}

function normalizeAgencyKeyTHSV2_(value) {
  const text = String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();

  if (
    !text ||
    text === '-' ||
    text === 'N/A' ||
    text === 'NA' ||
    text === 'TANPA AGENCY'
  ) {
    return '';
  }

  return text;
}

function cleanAgencyDisplayNameTHSV2_(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ');
}

function appendAgencySearchTextTHSV2_(target, values) {
  (values || []).forEach(function(value) {
    const text = String(value || '')
      .trim()
      .toLowerCase();

    if (!text) return;
    target._searchTextSet[text] = true;
  });
}

function getAgencyBuyerKeyTHSV2_(row) {
  return String(
    row.idBuyer ||
    row.nikBuyer ||
    row.noHpBuyer ||
    row.namaBuyer ||
    ''
  ).trim();
}

/**
 * =========================================================
 * FILTERS
 * =========================================================
 */

function normalizeAgencyRankingFiltersTHSV2_(payload) {
  const row = payload || {};

  const metricInput = String(
    row.metric ||
    AGENCY_RANKING_V2_CONFIG.DEFAULT_METRIC
  ).trim().toUpperCase();

  const templateInput = String(
    row.template ||
    AGENCY_RANKING_V2_CONFIG.DEFAULT_TEMPLATE
  ).trim().toUpperCase();

  const metric =
    AGENCY_RANKING_V2_CONFIG.ALLOWED_METRICS
      .indexOf(metricInput) !== -1
      ? metricInput
      : AGENCY_RANKING_V2_CONFIG.DEFAULT_METRIC;

  const template =
    AGENCY_RANKING_V2_CONFIG.ALLOWED_TEMPLATES
      .indexOf(templateInput) !== -1
      ? templateInput
      : AGENCY_RANKING_V2_CONFIG.DEFAULT_TEMPLATE;

  const requestedFinanceBasis = String(
    row.financeBasis ||
    row.basis ||
    'APPROVED'
  ).trim().toUpperCase();

  let topLimit = Number(
    row.topLimit ||
    AGENCY_RANKING_V2_CONFIG.DEFAULT_TOP_LIMIT
  );

  if (!isFinite(topLimit) || topLimit <= 0) {
    topLimit =
      AGENCY_RANKING_V2_CONFIG.DEFAULT_TOP_LIMIT;
  }

  topLimit = Math.min(
    Math.floor(topLimit),
    AGENCY_RANKING_V2_CONFIG.MAX_TOP_LIMIT
  );

  const period = String(
    row.period ||
    row.filter ||
    'all'
  ).trim() || 'all';

  const startDate = String(
    row.startDate || ''
  ).trim();

  const endDate = String(
    row.endDate || ''
  ).trim();

  if (
    period === 'custom' &&
    isAgencyRankingCashMetricTHSV2_(metric)
  ) {
    if (!startDate || !endDate) {
      throw new Error(
        'Tanggal awal dan tanggal akhir wajib diisi untuk periode custom.'
      );
    }

    if (startDate > endDate) {
      throw new Error(
        'Tanggal awal tidak boleh melewati tanggal akhir.'
      );
    }
  }

  return {
    metric: metric,
    template: template,

    requestedFinanceBasis: requestedFinanceBasis,
    financeBasis: 'APPROVED',

    period: period,
    startDate: startDate,
    endDate: endDate,

    topLimit: topLimit,

    search: String(row.search || '')
      .trim()
      .toLowerCase(),

    applySearch:
      row.applySearch === true ||
      String(row.applySearch || '')
        .toLowerCase() === 'true',

    includeZeroRows:
      row.includeZeroRows === true ||
      String(row.includeZeroRows || '')
        .toLowerCase() === 'true'
  };
}

function createAgencyRankingEmptyManagerialFiltersTHSV2_() {
  return {
    filter: 'all',
    startDate: '',
    endDate: '',
    agency: '',
    marketing: '',
    type: '',
    paymentStatus: '',
    financeStatus: '',
    search: ''
  };
}

/**
 * =========================================================
 * VALIDATION
 * =========================================================
 */

function validateAgencyRankingRowsTHSV2_(rows) {
  const errors = [];

  (rows || []).forEach(function(row, index) {
    const expectedPoint =
      roundAgencyRankingNumberTHSV2_(
        Number(row.lunasArea || 0) +
        (Number(row.dpArea || 0) *
          AGENCY_RANKING_V2_CONFIG.WEIGHTS.dp) +
        (Number(row.bfArea || 0) *
          AGENCY_RANKING_V2_CONFIG.WEIGHTS.bf)
      );

    const actualPoint =
      roundAgencyRankingNumberTHSV2_(
        row.pointArea
      );

    if (expectedPoint !== actualPoint) {
      errors.push(
        'Poin luasan tidak sesuai pada agency ' +
        (row.agencyName || row.agencyKey || index + 1) +
        ': expected ' + expectedPoint +
        ', actual ' + actualPoint
      );
    }

    const expectedNet =
      roundAgencyRankingNumberTHSV2_(
        Number(row.grossCashIn || 0) -
        Number(row.refundOut || 0)
      );

    const actualNet =
      roundAgencyRankingNumberTHSV2_(
        row.netCash
      );

    if (expectedNet !== actualNet) {
      errors.push(
        'Net Cash tidak sesuai pada agency ' +
        (row.agencyName || row.agencyKey || index + 1) +
        ': expected ' + expectedNet +
        ', actual ' + actualNet
      );
    }

    if (
      Number(row.totalArea || 0) !==
      roundAgencyRankingNumberTHSV2_(
        Number(row.lunasArea || 0) +
        Number(row.dpArea || 0) +
        Number(row.bfArea || 0)
      )
    ) {
      errors.push(
        'Total area tidak sesuai pada agency ' +
        (row.agencyName || row.agencyKey || index + 1)
      );
    }

    if (Number(row.rank || 0) !== index + 1) {
      errors.push(
        'Urutan rank tidak sequential pada row ' +
        (index + 1)
      );
    }
  });

  return {
    success: errors.length === 0,
    checkedRowCount: (rows || []).length,
    errors: errors
  };
}

/**
 * =========================================================
 * DEFINITIONS
 * =========================================================
 */

function buildAgencyRankingDefinitionsTHSV2_() {
  return [
    {
      key: 'PROJECT_AREA_POINTS',
      label: 'Poin Luasan Project',
      definition:
        'Luas Lunas × 1 + luas DP × 0,5 + luas BF × 0,25 berdasarkan posisi Finance Approved unit saat laporan dibuat.'
    },
    {
      key: 'GROSS_CASH_IN',
      label: 'Gross Cash In',
      definition:
        'Seluruh cash-in riil Approved berdasarkan tanggal kejadian dalam periode sebelum dikurangi refund.'
    },
    {
      key: 'REFUND_OUT',
      label: 'Refund Out',
      definition:
        'Refund sebagian dan refund total yang terjadi pada periode.'
    },
    {
      key: 'NET_CASH',
      label: 'Net Cash',
      definition:
        'Gross Cash In dikurangi Refund Out. Mutasi unit tidak memengaruhi nilai ini.'
    },
    {
      key: 'CURRENT_APPLIED_BALANCE',
      label: 'Saldo Pembayaran Aktif',
      definition:
        'Saldo Approved yang masih melekat pada unit aktif. Saldo mutasi masuk dapat termasuk tetapi bukan cash baru.'
    },
    {
      key: 'CURRENT_PROJECT_SNAPSHOT',
      label: 'Current Project Snapshot',
      definition:
        'Klasemen kumulatif berdasarkan status unit terkini, bukan perubahan poin dalam periode transaksi.'
    }
  ];
}

function getAgencyRankingMetricLabelTHSV2_(metric) {
  const labels = {
    PROJECT_AREA_POINTS:
      'Klasemen Penjualan Agency — Basis Poin Luasan',
    GROSS_CASH_IN:
      'Klasemen Gross Cash In Agency',
    NET_CASH:
      'Klasemen Net Cash Agency',
    CURRENT_APPLIED_BALANCE:
      'Klasemen Saldo Pembayaran Aktif Agency',
    TOTAL_AREA:
      'Klasemen Total Luas Terjual Agency',
    TOTAL_UNIT:
      'Klasemen Jumlah Kavling Agency',
    TOTAL_BUYER:
      'Klasemen Jumlah Buyer Agency',
    FINAL_AGENCY_FEE:
      'Klasemen Fee Agency Final'
  };

  return labels[metric] ||
    labels.PROJECT_AREA_POINTS;
}

/**
 * =========================================================
 * GENERAL HELPERS
 * =========================================================
 */

function assertAgencyRankingDependenciesTHSV2_() {
  const missing = [];

  if (typeof getMasterKavling !== 'function') {
    missing.push('getMasterKavling');
  }

  if (typeof getAllTransactions !== 'function') {
    missing.push('getAllTransactions');
  }

  if (typeof getSpreadsheet_ !== 'function') {
    missing.push('getSpreadsheet_');
  }

  if (typeof getSimpleSheetData_ !== 'function') {
    missing.push('getSimpleSheetData_');
  }

  if (typeof getDashboardDateRange_ !== 'function') {
    missing.push('getDashboardDateRange_');
  }

  if (typeof getDashboardPeriodLabel_ !== 'function') {
    missing.push('getDashboardPeriodLabel_');
  }

  if (
    typeof classifyManagerialLedgerRowTHS_ !==
    'function'
  ) {
    missing.push('classifyManagerialLedgerRowTHS_');
  }

  if (
    typeof getManagerialAuditLogsV2_ !==
    'function'
  ) {
    missing.push('getManagerialAuditLogsV2_');
  }

  if (
    typeof buildManagerialLogEventsV2_ !==
    'function'
  ) {
    missing.push('buildManagerialLogEventsV2_');
  }

  if (
    typeof buildManagerialCurrentPortfolioV2_ !==
    'function'
  ) {
    missing.push('buildManagerialCurrentPortfolioV2_');
  }

  if (
    typeof dedupeManagerialTransactionsV2_ !==
    'function'
  ) {
    missing.push('dedupeManagerialTransactionsV2_');
  }

  if (
    typeof isManagerialActiveMasterRowV2_ !==
    'function'
  ) {
    missing.push('isManagerialActiveMasterRowV2_');
  }

  if (
    typeof isManagerialEventInsideRangeV2_ !==
    'function'
  ) {
    missing.push('isManagerialEventInsideRangeV2_');
  }

  if (
    typeof sortManagerialEventsDescV2_ !==
    'function'
  ) {
    missing.push('sortManagerialEventsDescV2_');
  }

  if (missing.length) {
    throw new Error(
      'Dependency belum tersedia: ' +
      missing.join(', ')
    );
  }
}

function normalizeAgencyPointStatusTHSV2_(value) {
  const text = String(value || '')
    .trim()
    .toLowerCase();

  if (text === 'lunas') return 'lunas';
  if (text === 'dp') return 'dp';
  if (text === 'bf') return 'bf';

  return '';
}

function isAgencyRankingCashMetricTHSV2_(metric) {
  return AGENCY_RANKING_V2_CONFIG.CASH_METRICS
    .indexOf(metric) !== -1;
}

function compareAgencyRankingNumberDescTHSV2_(a, b) {
  return Number(b || 0) - Number(a || 0);
}

function compareAgencyRankingNameTHSV2_(a, b) {
  return String(
    a.agencyDisplayName ||
    a.agencyName ||
    a.agencyKey ||
    ''
  ).localeCompare(
    String(
      b.agencyDisplayName ||
      b.agencyName ||
      b.agencyKey ||
      ''
    ),
    'id'
  );
}

function roundAgencyRankingNumberTHSV2_(value) {
  return Math.round(
    (Number(value || 0) + Number.EPSILON) * 100
  ) / 100;
}

function addDaysAgencyRankingTHSV2_(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function uniqueAgencyRankingValuesTHSV2_(values) {
  const map = {};
  const result = [];

  (values || []).forEach(function(value) {
    const text = String(value || '').trim();

    if (!text || map[text]) return;

    map[text] = true;
    result.push(text);
  });

  return result;
}

function getAgencyMasterFieldTHSV2_(row, keys) {
  const source = row || {};

  for (let i = 0; i < (keys || []).length; i += 1) {
    const key = keys[i];

    if (
      Object.prototype.hasOwnProperty.call(
        source,
        key
      ) &&
      source[key] !== null &&
      source[key] !== undefined
    ) {
      return String(source[key]).trim();
    }
  }

  return '';
}

function isAgencyMasterActiveTHSV2_(value) {
  const text = String(
    value === undefined ||
    value === null
      ? ''
      : value
  ).trim().toLowerCase();

  return (
    text === '' ||
    text === 'true' ||
    text === '1' ||
    text === 'ya' ||
    text === 'yes' ||
    text === 'aktif' ||
    text === 'active'
  );
}

function matchesAgencyProjectTHSV2_(value) {
  const text = String(value || '')
    .trim()
    .toUpperCase();

  if (!text) return true;

  return (
    text === 'THS' ||
    text ===
      AGENCY_RANKING_V2_CONFIG.PROJECT_ID ||
    text ===
      AGENCY_RANKING_V2_CONFIG.PROJECT_NAME
        .toUpperCase()
  );
}
