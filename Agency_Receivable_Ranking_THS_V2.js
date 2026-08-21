/**
 * =========================================================
 * Agency_Receivable_Ranking_THS_V2.gs
 * STAGE 2E.1D.2 — BACKEND RECEIVABLE ENGINE
 * =========================================================
 *
 * BUSINESS PURPOSE
 * Mengukur kemampuan Agency menagih piutang buyer
 * dalam periode tertentu.
 *
 * CONTRACT
 * - Contract version : 2E.1D.1-contract-v1
 * - Engine version   : 2E.1D-engine-v1
 *
 * ARCHITECTURE
 * - Modul backend baru dan terpisah.
 * - Tidak mengubah Dashboard Agency.
 * - Tidak mengubah Agency_Ranking_THS_V2.gs.
 * - Tidak mengubah transaksi, master, log, atau database.
 * - Seluruh proses bersifat READ ONLY.
 *
 * OFFICIAL METRICS
 * - RECEIVABLE_OUTSTANDING
 * - COLLECTED_RECEIVABLE
 * - COLLECTION_RATE
 *
 * DEPENDENCIES
 * Core:
 * - getAllTransactions()
 * - getMasterKavling()
 * - getSpreadsheet_()
 * - getSimpleSheetData_()
 * - getDashboardDateRange_()
 * - getDashboardPeriodLabel_()
 *
 * Shared Managerial Engine:
 * - classifyManagerialLedgerRowTHS_()
 * - dedupeManagerialTransactionsV2_()
 * - getManagerialAuditLogsV2_()
 * - buildManagerialLogEventsV2_()
 * - buildManagerialCurrentPortfolioV2_()
 * - isManagerialActiveMasterRowV2_()
 *
 * Agency roster:
 * - getAgencyMasterRosterTHSV2_() [preferred]
 *
 * =========================================================
 */

const AGENCY_RECEIVABLE_V2_CONFIG = {
  VERSION: '2E.1D-engine-v1.0.2',
  CONTRACT_VERSION: '2E.1D.1-contract-v1',

  PROJECT_ID: 'THS',
  PROJECT_NAME: 'The Halimun Salak',

  MASTER_AGENCY_SHEET_NAME: 'MASTER_AGENCY_THS',
  PRICE_REVISION_SHEET_NAME: 'LOG_REVISI_HARGA_DEAL_THS',

  DEFAULT_METRIC: 'RECEIVABLE_OUTSTANDING',
  DEFAULT_TEMPLATE: 'MANAGERIAL_TOP',
  DEFAULT_PERIOD: 'last7',
  DEFAULT_TOP_LIMIT: 10,
  MAX_TOP_LIMIT: 20,

  ALLOWED_METRICS: [
    'RECEIVABLE_OUTSTANDING',
    'COLLECTED_RECEIVABLE',
    'COLLECTION_RATE'
  ],

  ALLOWED_TEMPLATES: [
    'MANAGERIAL_TOP',
    'FULL_RANKING'
  ],

  TIMEZONE: (
    typeof MANAGERIAL_REPORT_V2_CONFIG !== 'undefined' &&
    MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE
  )
    ? MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE
    : (Session.getScriptTimeZone() || 'Asia/Jakarta'),

  COVERAGE_OFFICIAL: 100,
  COVERAGE_WARNING_MIN: 95,

  ROUND_DECIMALS: 2,
  MAX_UNIT_AUDIT_ROWS: 250
};


/**
 * =========================================================
 * PUBLIC API
 * =========================================================
 */

/**
 * Main endpoint.
 *
 * filterPayload:
 * {
 *   metric: 'RECEIVABLE_OUTSTANDING',
 *   template: 'MANAGERIAL_TOP',
 *   period: 'last7',
 *   startDate: '',
 *   endDate: '',
 *   topLimit: 10,
 *   search: '',
 *   applySearch: false,
 *   includeZeroRows: false,
 *   includeUnitRows: false
 * }
 */
function getAgencyReceivableRankingPayloadTHSV2(filterPayload) {
  try {
    assertAgencyReceivableDependenciesTHSV2_();

    const filters = normalizeAgencyReceivableFiltersTHSV2_(
      filterPayload || {}
    );

    const range = getDashboardDateRange_({
      filter: filters.period,
      startDate: filters.startDate,
      endDate: filters.endDate
    });

    const rawTransactions = getAllTransactions() || [];
    const dedupedTransactions =
      dedupeManagerialTransactionsV2_(rawTransactions);

    const rawMapById = {};
    dedupedTransactions.forEach(function(row) {
      const id = String(row.idTransaksi || '').trim();
      if (id) rawMapById[id] = row;
    });

    const classifiedTransactions =
      dedupedTransactions.map(function(row) {
        const classified =
          classifyManagerialLedgerRowTHS_(row);

        return enrichAgencyReceivableTransactionTHSV2_(
          classified,
          rawMapById[String(row.idTransaksi || '').trim()] || row
        );
      });

    const auditLogs = getManagerialAuditLogsV2_() || [];
    const priceRevisionLogs =
      getAgencyReceivablePriceRevisionLogsTHSV2_();

    const masterRows = (getMasterKavling() || [])
      .filter(isManagerialActiveMasterRowV2_);

    const rosterResult =
      getAgencyReceivableRosterTHSV2_();

    const currentSnapshot =
      buildAgencyReceivableCurrentSnapshotTHSV2_(
        masterRows,
        classifiedTransactions,
        auditLogs
      );

    const model = buildAgencyReceivableModelTHSV2_({
      filters: filters,
      range: range,
      transactions: classifiedTransactions,
      auditLogs: auditLogs,
      priceRevisionLogs: priceRevisionLogs,
      masterRows: masterRows,
      rosterResult: rosterResult,
      currentSnapshot: currentSnapshot
    });

    const rankedRows =
      rankAgencyReceivableRowsTHSV2_(
        model.rows,
        filters
      );

    model.summary.eligibleAgencyCount =
      Number(
        rankedRows._eligibleAgencyCount ||
        rankedRows.length ||
        0
      );

    model.summary.returnedRowCount =
      rankedRows.length;

    const validation =
      validateAgencyReceivablePayloadTHSV2_({
        summary: model.summary,
        rows: rankedRows,
        reconciliation: model.reconciliation
      });

    if (!validation.success) {
      throw new Error(
        'Validasi Receivable Engine gagal: ' +
        validation.errors.join(' | ')
      );
    }

    const generatedAtDate = new Date();

    const payload = {
      metadata: {
        engine:
          'Agency Receivable Ranking Engine THS V2',
        version:
          AGENCY_RECEIVABLE_V2_CONFIG.VERSION,
        contractVersion:
          AGENCY_RECEIVABLE_V2_CONFIG
            .CONTRACT_VERSION,

        projectId:
          AGENCY_RECEIVABLE_V2_CONFIG.PROJECT_ID,
        projectName:
          AGENCY_RECEIVABLE_V2_CONFIG.PROJECT_NAME,

        generatedAt: Utilities.formatDate(
          generatedAtDate,
          AGENCY_RECEIVABLE_V2_CONFIG.TIMEZONE,
          'dd/MM/yyyy HH:mm:ss'
        ),

        generatedBy:
          Session.getActiveUser().getEmail() ||
          'operator',

        source: 'Sistem Admin THS',
        readOnly: true,

        dataStatus: model.dataStatus,
        rosterSource: rosterResult.source,
        masterAgencyAvailable:
          rosterResult.source === 'MASTER_AGENCY'
      },

      scope: {
        metric: filters.metric,
        metricLabel:
          getAgencyReceivableMetricLabelTHSV2_(
            filters.metric
          ),

        template: filters.template,
        financeBasis: 'APPROVED',

        period: filters.period,
        periodLabel:
          getDashboardPeriodLabel_(range),

        startDate: range.start
          ? Utilities.formatDate(
              range.start,
              AGENCY_RECEIVABLE_V2_CONFIG
                .TIMEZONE,
              'yyyy-MM-dd'
            )
          : '',

        endDate: range.end
          ? Utilities.formatDate(
              addDaysAgencyReceivableTHSV2_(
                range.end,
                -1
              ),
              AGENCY_RECEIVABLE_V2_CONFIG
                .TIMEZONE,
              'yyyy-MM-dd'
            )
          : '',

        scopeRule:
          'Collection dibandingkan dengan piutang yang dikelola selama periode terpilih. Bukan jadwal cicilan jatuh tempo.',

        topLimit:
          filters.template === 'FULL_RANKING'
            ? 0
            : filters.topLimit,

        includeZeroRows:
          filters.template === 'FULL_RANKING' ||
          filters.includeZeroRows,

        search: filters.search,
        searchApplied:
          filters.template === 'MANAGERIAL_TOP' &&
          filters.applySearch &&
          !!filters.search
      },

      summary: model.summary,
      rows: rankedRows,

      notes: {
        definitions:
          buildAgencyReceivableDefinitionsTHSV2_(),

        warnings:
          model.warnings,

        dataQuality:
          model.dataQuality,

        reconciliation:
          model.reconciliation,

        validation: validation
      }
    };

    if (filters.includeUnitRows) {
      payload.unitRows = model.unitRows.slice(
        0,
        AGENCY_RECEIVABLE_V2_CONFIG
          .MAX_UNIT_AUDIT_ROWS
      );
    }

    return payload;

  } catch (error) {
    const message =
      error && error.message
        ? error.message
        : String(error || 'Unknown error');

    throw new Error(
      'Gagal membangun Agency Receivable Ranking THS V2: ' +
      message
    );
  }
}


/**
 * Preview default.
 */
function previewAgencyReceivableRankingTHSV2(
  filterPayload
) {
  return getAgencyReceivableRankingPayloadTHSV2(
    filterPayload || {
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10,
      includeUnitRows: true
    }
  );
}


/**
 * Test real database.
 */
function testAgencyReceivableRankingTHSV2() {
  const outstanding =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10
    });

  const collected =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'COLLECTED_RECEIVABLE',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10
    });

  const rate =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'COLLECTION_RATE',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10
    });

  const result = {
    success: true,
    engineVersion:
      outstanding.metadata.version,
    contractVersion:
      outstanding.metadata.contractVersion,
    dataStatus:
      outstanding.metadata.dataStatus,
    period:
      outstanding.scope.periodLabel,

    summary: {
      totalReceivableManaged:
        outstanding.summary
          .totalReceivableManaged,
      netCashCollection:
        outstanding.summary
          .netCashCollection,
      closingReceivable:
        outstanding.summary
          .closingReceivable,
      collectionRate:
        outstanding.summary.collectionRate,
      historicalCoveragePercent:
        outstanding.summary
          .historicalCoveragePercent
    },

    rankings: {
      outstanding: {
        rowCount: outstanding.rows.length,
        topAgency: outstanding.rows[0]
          ? outstanding.rows[0].agencyName
          : '',
        topValue: outstanding.rows[0]
          ? outstanding.rows[0]
              .closingReceivable
          : 0
      },

      collected: {
        rowCount: collected.rows.length,
        topAgency: collected.rows[0]
          ? collected.rows[0].agencyName
          : '',
        topValue: collected.rows[0]
          ? collected.rows[0]
              .netCashCollection
          : 0
      },

      collectionRate: {
        rowCount: rate.rows.length,
        topAgency: rate.rows[0]
          ? rate.rows[0].agencyName
          : '',
        topValue: rate.rows[0]
          ? rate.rows[0].collectionRate
          : null
      }
    },

    reconciliation:
      outstanding.notes.reconciliation,

    warningCount:
      (outstanding.notes.warnings || [])
        .length
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;
}


/**
 * Initial reconciliation test.
 * Final hardening remains Stage 2E.1D.3.
 */
function testAgencyReceivableReconciliationTHSV2() {
  const payload =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'FULL_RANKING',
      period: 'all',
      includeZeroRows: true
    });

  const reconciliation =
    payload.notes.reconciliation || {};

  const equationDifference =
    Math.abs(
      Number(
        reconciliation.difference || 0
      )
    );

  const result = {
    success: equationDifference <= 1,
    test:
      'AGENCY_RECEIVABLE_RECONCILIATION',
    engineVersion:
      payload.metadata.version,
    dataStatus:
      payload.metadata.dataStatus,

    openingReceivable:
      payload.summary.openingReceivable,
    totalReceivableManaged:
      payload.summary.totalReceivableManaged,
    grossCollection:
      payload.summary.grossCollection,
    partialRefundOut:
      payload.summary.partialRefundOut,
    cancellationRelief:
      payload.summary.cancellationRelief,
    closingReceivable:
      payload.summary.closingReceivable,

    equationDifference:
      equationDifference,

    currentSnapshotOutstanding:
      reconciliation
        .currentSnapshotOutstanding,

    snapshotDifference:
      reconciliation.snapshotDifference,

    historicalCoveragePercent:
      payload.summary
        .historicalCoveragePercent,

    warnings:
      payload.notes.warnings
  };

  if (!result.success) {
    throw new Error(
      'Rekonsiliasi equation berbeda sebesar ' +
      equationDifference
    );
  }

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;
}


/**
 * Pure event scenarios from locked contract.
 */
function testAgencyReceivableEventScenariosTHSV2() {
  const start =
    parseAgencyReceivableTimestampTHSV2_(
      '2026-07-01 00:00:00'
    );

  const end =
    parseAgencyReceivableTimestampTHSV2_(
      '2026-08-01 00:00:00'
    );

  const agency = {
    agencyId: 'AGY-TEST-001',
    agencyKey: 'AGENCY TEST',
    agencyName: 'Agency Test'
  };

  const cases = [
    {
      name:
        'A - Existing receivable partial collection',
      events: [
        eventAgencyReceivableTestTHSV2_(
          'OPEN',
          '2026-06-01 10:00:00',
          agency,
          {
            price: 600,
            transferredApplied: 0
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'CASH_IN',
          '2026-07-10 10:00:00',
          agency,
          { amount: 150 }
        )
      ],
      expected: {
        openingReceivable: 600,
        grossCollection: 150,
        closingReceivable: 450,
        collectionRate: 25
      }
    },

    {
      name:
        'B - New buyer during period',
      events: [
        eventAgencyReceivableTestTHSV2_(
          'OPEN',
          '2026-07-05 10:00:00',
          agency,
          {
            price: 500,
            transferredApplied: 0
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'CASH_IN',
          '2026-07-05 10:00:01',
          agency,
          { amount: 100 }
        )
      ],
      expected: {
        newBilling: 500,
        grossCollection: 100,
        closingReceivable: 400,
        collectionRate: 20
      }
    },

    {
      name:
        'C - Price finalization downward',
      events: [
        eventAgencyReceivableTestTHSV2_(
          'OPEN',
          '2026-06-01 10:00:00',
          agency,
          {
            price: 500,
            transferredApplied: 0
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'PRICE_SET',
          '2026-07-05 10:00:00',
          agency,
          {
            price: 450,
            explicit: true
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'CASH_IN',
          '2026-07-10 10:00:00',
          agency,
          { amount: 100 }
        )
      ],
      expected: {
        openingReceivable: 500,
        negativePriceAdjustment: 50,
        grossCollection: 100,
        closingReceivable: 350,
        totalReceivableManaged: 450
      }
    },

    {
      name:
        'D - Partial refund',
      events: [
        eventAgencyReceivableTestTHSV2_(
          'OPEN',
          '2026-06-01 10:00:00',
          agency,
          {
            price: 400,
            transferredApplied: 0
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'CASH_IN',
          '2026-07-10 10:00:00',
          agency,
          { amount: 100 }
        ),
        eventAgencyReceivableTestTHSV2_(
          'PARTIAL_REFUND',
          '2026-07-15 10:00:00',
          agency,
          { amount: 20 }
        )
      ],
      expected: {
        openingReceivable: 400,
        grossCollection: 100,
        partialRefundOut: 20,
        netCashCollection: 80,
        closingReceivable: 320
      }
    },

    {
      name:
        'E - Full cancellation',
      events: [
        eventAgencyReceivableTestTHSV2_(
          'OPEN',
          '2026-06-01 10:00:00',
          agency,
          {
            price: 100,
            transferredApplied: 40
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'CLOSE',
          '2026-07-10 10:00:00',
          agency,
          {
            closeReason: 'REFUND_TOTAL',
            refundAmount: 40
          }
        )
      ],
      expected: {
        openingReceivable: 60,
        cancellationRelief: 60,
        cancellationRefundOut: 40,
        closingReceivable: 0,
        collectionRate: null
      }
    },

    {
      name:
        'F - Same agency mutation price difference',
      events: [
        eventAgencyReceivableTestTHSV2_(
          'OPEN',
          '2026-06-01 10:00:00',
          agency,
          {
            price: 500,
            transferredApplied: 200
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'CLOSE',
          '2026-07-10 10:00:00',
          agency,
          {
            closeReason: 'MUTATION_OUT',
            refundAmount: 0
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'OPEN',
          '2026-07-10 10:00:01',
          agency,
          {
            price: 550,
            transferredApplied: 200,
            mutationTransferIn: true
          }
        )
      ],
      expected: {
        openingReceivable: 300,
        cancellationRelief: 300,
        newBilling: 350,
        closingReceivable: 350,
        totalReceivableManaged: 350
      }
    },

    {
      name:
        'G - Overpayment',
      events: [
        eventAgencyReceivableTestTHSV2_(
          'OPEN',
          '2026-07-01 10:00:00',
          agency,
          {
            price: 100,
            transferredApplied: 0
          }
        ),
        eventAgencyReceivableTestTHSV2_(
          'CASH_IN',
          '2026-07-02 10:00:00',
          agency,
          { amount: 110 }
        )
      ],
      expected: {
        newBilling: 100,
        grossCollection: 110,
        closingReceivable: 0,
        creditBalance: 10,
        collectionRate: 100
      }
    }
  ];

  const results = cases.map(function(testCase) {
    const model = {
      idKavling: 'UNIT-TEST',
      blokNoKavling: 'TEST-1',
      buyerKey: 'BUYER-TEST',
      buyerName: 'Buyer Test',
      events: testCase.events,
      warningCodes: [],
      dataConfidence: 'FULL'
    };

    const output =
      simulateAgencyReceivableUnitTHSV2_(
        model,
        {
          startTimestamp: start,
          endTimestamp: end,
          isAllPeriod: false
        }
      );

    const summary =
      summarizeAgencyReceivableContributionsTHSV2_(
        output.contributions
      );

    const actual = Object.assign(
      {},
      summary,
      {
        closingReceivable:
          output.closingReceivable,
        creditBalance:
          output.creditBalance
      }
    );

    const errors = [];

    Object.keys(testCase.expected)
      .forEach(function(key) {
        const expected =
          testCase.expected[key];
        const value =
          actual[key];

        if (expected === null) {
          if (value !== null) {
            errors.push(
              key +
              ' expected null, actual ' +
              value
            );
          }
          return;
        }

        if (
          Math.abs(
            Number(value || 0) -
            Number(expected || 0)
          ) > 0.01
        ) {
          errors.push(
            key +
            ' expected ' +
            expected +
            ', actual ' +
            value
          );
        }
      });

    if (errors.length) {
      throw new Error(
        testCase.name +
        ': ' +
        errors.join(' | ')
      );
    }

    return {
      scenario: testCase.name,
      status: 'PASS',
      actual: actual
    };
  });

  const result = {
    success: true,
    test:
      'AGENCY_RECEIVABLE_EVENT_SCENARIOS',
    totalTest: results.length,
    passed: results.length,
    results: results
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;
}



/**
 * Regression test:
 * transaction input sengaja tidak kronologis.
 *
 * Kasus nyata THS-E-012:
 * - Cash Lunas Rp195 juta bertanggal lebih awal
 * - BF Rp25 juta tersimpan/ditampilkan lebih dahulu
 * - Final billing Rp220 juta
 *
 * Target:
 * Rp195 juta tidak boleh hilang saat OPEN dibuat.
 */
function testAgencyReceivableTransactionOrderingTHSV2() {
  const identityName = 'AGENCY TEST';

  const earlierCash = {
    idTransaksi: 'TRX-ORDER-002',
    idBuyer: 'BUYER-ORDER',
    idKavling: 'UNIT-ORDER',
    namaBuyer: 'Buyer Ordering',
    namaAgency: identityName,
    blokNoKavling: 'ORDER-1',

    eventDate: '2026-06-13 00:00:00',
    eventTimestamp:
      parseAgencyReceivableTimestampTHSV2_(
        '2026-06-13 00:00:00'
      ),

    createdAt: '2026-07-11 16:37:39',
    tanggalBayar: '2026-06-13 00:00:00',

    financialClass:
      MANAGERIAL_LEDGER_CLASS_V2.CASH_IN,

    signedPeriodCash: 195000000,
    nominalBayar: 195000000,

    hargaPricelistAdjusted: 234000000,
    hargaPricelist: 234000000,
    hargaDealAktif: 220000000,
    statusHargaDeal: 'Final SPK',
    tanggalFinalDeal: '2026-07-11 00:00:00'
  };

  const laterCash = {
    idTransaksi: 'TRX-ORDER-001',
    idBuyer: 'BUYER-ORDER',
    idKavling: 'UNIT-ORDER',
    namaBuyer: 'Buyer Ordering',
    namaAgency: identityName,
    blokNoKavling: 'ORDER-1',

    eventDate: '2026-07-11 00:00:00',
    eventTimestamp:
      parseAgencyReceivableTimestampTHSV2_(
        '2026-07-11 00:00:00'
      ),

    createdAt: '2026-07-11 16:01:51',
    tanggalBayar: '2026-07-11 00:00:00',

    financialClass:
      MANAGERIAL_LEDGER_CLASS_V2.CASH_IN,

    signedPeriodCash: 25000000,
    nominalBayar: 25000000,

    hargaPricelistAdjusted: 234000000,
    hargaPricelist: 234000000,
    hargaDealAktif: 220000000,
    statusHargaDeal: 'Final SPK',
    tanggalFinalDeal: '2026-07-11 00:00:00'
  };

  /*
   * Input sengaja dibalik:
   * transaksi 11 Juli diletakkan sebelum 13 Juni.
   */
  const model =
    buildSingleAgencyReceivableUnitModelTHSV2_({
      idKavling: 'UNIT-ORDER',
      transactions: [
        laterCash,
        earlierCash
      ],
      logs: [],
      revisions: [],
      master: {}
    });

  const simulation =
    simulateAgencyReceivableUnitTHSV2_(
      model,
      {
        startTimestamp:
          Number.NEGATIVE_INFINITY,
        endTimestamp:
          Number.POSITIVE_INFINITY,
        isAllPeriod: true
      }
    );

  const summary =
    summarizeAgencyReceivableContributionsTHSV2_(
      simulation.contributions
    );

  const expected = {
    newBilling: 234000000,
    negativePriceAdjustment: 14000000,
    grossCollection: 220000000,
    closingReceivable: 0,
    creditBalance: 0
  };

  const actual = {
    newBilling:
      summary.newBilling,
    negativePriceAdjustment:
      summary.negativePriceAdjustment,
    grossCollection:
      summary.grossCollection,
    closingReceivable:
      simulation.closingReceivable,
    creditBalance:
      simulation.creditBalance
  };

  const errors = [];

  Object.keys(expected).forEach(function(key) {
    if (
      Math.abs(
        Number(actual[key] || 0) -
        Number(expected[key] || 0)
      ) > 0.01
    ) {
      errors.push(
        key +
        ' expected ' +
        expected[key] +
        ', actual ' +
        actual[key]
      );
    }
  });

  if (errors.length) {
    throw new Error(
      'Transaction ordering regression gagal: ' +
      errors.join(' | ')
    );
  }

  const result = {
    success: true,
    test:
      'AGENCY_RECEIVABLE_TRANSACTION_ORDERING',
    engineVersion:
      AGENCY_RECEIVABLE_V2_CONFIG.VERSION,
    firstEvent:
      model.events[0]
        ? {
            type: model.events[0].type,
            date: model.events[0].date
          }
        : null,
    actual: actual
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;
}


/**
 * =========================================================
 * CORE MODEL
 * =========================================================
 */

function buildAgencyReceivableModelTHSV2_(
  context
) {
  const filters = context.filters;
  const range = context.range;

  const startTimestamp =
    range.start
      ? parseAgencyReceivableTimestampTHSV2_(
          range.start
        )
      : Number.NEGATIVE_INFINITY;

  const endTimestamp =
    range.end
      ? parseAgencyReceivableTimestampTHSV2_(
          range.end
        )
      : Number.POSITIVE_INFINITY;

  const isAllPeriod =
    !range.start && !range.end;

  const unitModels =
    buildAgencyReceivableUnitModelsTHSV2_({
      transactions: context.transactions,
      auditLogs: context.auditLogs,
      priceRevisionLogs:
        context.priceRevisionLogs,
      masterRows: context.masterRows
    });

  const agencyMap = {};
  const warnings = [];

  (context.rosterResult.rows || [])
    .forEach(function(row) {
      const identity =
        resolveAgencyReceivableIdentityTHSV2_(
          row.agencyName ||
          row.agencyDisplayName,
          context.rosterResult.rows
        );

      if (!identity) return;

      agencyMap[identity.agencyKey] =
        createAgencyReceivableAccumulatorTHSV2_(
          identity,
          true
        );
    });

  const unitRows = [];
  let reconstructableUnitCount = 0;
  let relevantUnitCount = 0;

  unitModels.forEach(function(model) {
    const simulation =
      simulateAgencyReceivableUnitTHSV2_(
        model,
        {
          startTimestamp: startTimestamp,
          endTimestamp: endTimestamp,
          isAllPeriod: isAllPeriod
        }
      );

    if (!simulation.isRelevant) {
      return;
    }

    relevantUnitCount += 1;

    if (
      simulation.dataConfidence !==
      'PARTIAL'
    ) {
      reconstructableUnitCount += 1;
    }

    simulation.contributions
      .forEach(function(contribution) {
        const identity =
          contribution.identity;

        if (!identity) return;

        contribution.dataConfidence =
          simulation.dataConfidence;

        const unitWarnings =
          simulation.warningCodes || [];

        const target =
          ensureAgencyReceivableAccumulatorTHSV2_(
            agencyMap,
            identity
          );

        applyAgencyReceivableContributionTHSV2_(
          target,
          contribution
        );

        unitWarnings.forEach(function(code) {
          if (code) {
            target._warningSet[code] = true;
          }
        });
      });

    unitRows.push(
      buildAgencyReceivableUnitAuditRowTHSV2_(
        model,
        simulation
      )
    );
  });

  const rows =
    Object.keys(agencyMap)
      .map(function(key) {
        return finalizeAgencyReceivableAccumulatorTHSV2_(
          agencyMap[key]
        );
      });

  const summary =
    summarizeAgencyReceivableRowsTHSV2_(
      rows
    );

  const historicalCoveragePercent =
    relevantUnitCount > 0
      ? roundAgencyReceivableTHSV2_(
          (
            reconstructableUnitCount /
            relevantUnitCount
          ) * 100
        )
      : 100;

  summary.historicalCoveragePercent =
    historicalCoveragePercent;

  summary.agencyCount = rows.length;
  summary.relevantUnitCount =
    relevantUnitCount;
  summary.reconstructableUnitCount =
    reconstructableUnitCount;

  const dataStatus =
    getAgencyReceivableDataStatusTHSV2_(
      historicalCoveragePercent
    );

  if (dataStatus !== 'OFFICIAL') {
    warnings.push({
      code:
        dataStatus ===
        'OFFICIAL_WITH_WARNING'
          ? 'HISTORICAL_COVERAGE_WARNING'
          : 'PARTIAL_HISTORICAL_DATA',

      severity:
        dataStatus ===
        'PARTIAL_DATA'
          ? 'ERROR'
          : 'WARNING',

      message:
        'Historical coverage ' +
        historicalCoveragePercent +
        '%. Status data: ' +
        dataStatus +
        '.'
    });
  }

  const dataQuality =
    buildAgencyReceivableDataQualityTHSV2_(
      unitRows,
      context.transactions
    );

  dataQuality.historicalCoveragePercent =
    historicalCoveragePercent;

  if (
    dataQuality.missingOpeningPriceUnits
      .length
  ) {
    warnings.push({
      code: 'MISSING_OPENING_PRICE',
      severity: 'WARNING',
      message:
        dataQuality
          .missingOpeningPriceUnits
          .length +
        ' unit tidak memiliki price history yang cukup.'
    });
  }

  if (
    dataQuality.unmatchedMutationPairs
      .length
  ) {
    warnings.push({
      code: 'UNMATCHED_MUTATION_PAIR',
      severity: 'WARNING',
      message:
        dataQuality
          .unmatchedMutationPairs
          .length +
        ' unit memiliki mutasi yang belum dapat dipasangkan penuh.'
    });
  }

  const reconciliation =
    buildAgencyReceivableReconciliationTHSV2_({
      summary: summary,
      rows: rows,
      unitRows: unitRows,
      filters: filters,
      currentSnapshot:
        context.currentSnapshot,
      range: range
    });

  return {
    dataStatus: dataStatus,
    summary: summary,
    rows: rows,
    unitRows: unitRows,
    warnings: warnings,
    dataQuality: dataQuality,
    reconciliation: reconciliation
  };
}


/**
 * =========================================================
 * UNIT MODEL BUILDER
 * =========================================================
 */

function buildAgencyReceivableUnitModelsTHSV2_(
  context
) {
  const transactionMap = {};
  const masterMap = {};
  const logMap = {};
  const revisionMap = {};

  (context.masterRows || [])
    .forEach(function(row) {
      const id =
        String(row.idKavling || '').trim();

      if (id) masterMap[id] = row;
    });

  (context.transactions || [])
    .forEach(function(row) {
      const id =
        String(row.idKavling || '').trim();

      if (!id) return;

      if (!transactionMap[id]) {
        transactionMap[id] = [];
      }

      transactionMap[id].push(row);
    });

  (context.auditLogs || [])
    .forEach(function(row) {
      const id =
        String(row.idKavling || '').trim();

      if (!id) return;

      if (!logMap[id]) {
        logMap[id] = [];
      }

      logMap[id].push(row);
    });

  (context.priceRevisionLogs || [])
    .forEach(function(row) {
      const id =
        String(row.idKavling || '').trim();

      if (!id) return;

      if (!revisionMap[id]) {
        revisionMap[id] = [];
      }

      revisionMap[id].push(row);
    });

  const unitIds = {};

  [
    transactionMap,
    logMap,
    revisionMap
  ].forEach(function(map) {
    Object.keys(map).forEach(function(id) {
      unitIds[id] = true;
    });
  });

  const models =
    Object.keys(unitIds)
      .map(function(idKavling) {
        return buildSingleAgencyReceivableUnitModelTHSV2_({
          idKavling: idKavling,
          transactions:
            transactionMap[idKavling] || [],
          logs:
            logMap[idKavling] || [],
          revisions:
            revisionMap[idKavling] || [],
          master:
            masterMap[idKavling] || {}
        });
      });

  markAgencyReceivableMutationPairsTHSV2_(
    models
  );

  return models;
}


function buildSingleAgencyReceivableUnitModelTHSV2_(
  context
) {
  const idKavling = context.idKavling;

  const transactions =
    (context.transactions || [])
      .slice()
      .sort(
        sortAgencyReceivableTransactionsAscTHSV2_
      );

  const logs =
    (context.logs || [])
      .slice()
      .sort(function(a, b) {
        return (
          parseAgencyReceivableTimestampTHSV2_(
            a.timestamp
          ) -
          parseAgencyReceivableTimestampTHSV2_(
            b.timestamp
          )
        );
      });

  const revisions =
    (context.revisions || [])
      .slice()
      .sort(function(a, b) {
        return (
          Number(a.eventTimestamp || 0) -
          Number(b.eventTimestamp || 0)
        );
      });

  const warnings = [];
  const events = [];

  const eligibleTransactions =
    transactions.filter(function(row) {
      return isAgencyReceivableEligibleTransactionTHSV2_(
        row
      );
    });

  const firstTransaction =
    eligibleTransactions[0] || null;

  if (!firstTransaction) {
    warnings.push(
      'NO_ELIGIBLE_TRANSACTION'
    );
  }

  let initialPrice = 0;

  const earliestRevision =
    revisions[0] || null;

  if (firstTransaction) {
    const transactionEventTimestamp =
      Number(
        firstTransaction.eventTimestamp || 0
      );

    const finalPriceTimestamp =
      parseAgencyReceivableTimestampTHSV2_(
        firstTransaction.tanggalFinalDeal
      );

    const finalPriceWasRecognizedLater =
      isAgencyReceivableFinalPriceStatusTHSV2_(
        firstTransaction.statusHargaDeal
      ) &&
      finalPriceTimestamp > transactionEventTimestamp;

    initialPrice =
      finalPriceWasRecognizedLater
        ? resolveAgencyReceivableEstimatedPriceFromRowTHSV2_(
            firstTransaction
          )
        : resolveAgencyReceivablePriceFromRowTHSV2_(
            firstTransaction
          );
  }

  // Bila row transaksi terbaru pernah direvisi in-place,
  // LOG_REVISI menyimpan harga lama yang wajib dipakai
  // sebagai price basis sebelum tanggal revisi.
  if (
    firstTransaction &&
    earliestRevision &&
    Number(
      earliestRevision.hargaDealLama || 0
    ) > 0 &&
    Number(
      earliestRevision.eventTimestamp || 0
    ) >
      Number(
        firstTransaction.eventTimestamp || 0
      )
  ) {
    initialPrice =
      Number(
        earliestRevision.hargaDealLama
      );
  }

  if (firstTransaction) {
    const identity =
      resolveAgencyReceivableIdentityTHSV2_(
        firstTransaction.namaAgency,
        null
      );

    const transferredApplied =
      firstTransaction.financialClass ===
        MANAGERIAL_LEDGER_CLASS_V2
          .NON_CASH_MUTATION
        ? Math.abs(
            Number(
              firstTransaction
                .currentAppliedAmount ||
              firstTransaction.nominalBayar ||
              0
            )
          )
        : 0;

    events.push({
      type: 'OPEN',
      timestamp:
        Number(
          firstTransaction.eventTimestamp ||
          0
        ),

      date:
        firstTransaction.eventDate || '',

      identity: identity,

      price: initialPrice,
      transferredApplied:
        transferredApplied,

      mutationTransferIn:
        firstTransaction.financialClass ===
        MANAGERIAL_LEDGER_CLASS_V2
          .NON_CASH_MUTATION,

      mutationSource:
        firstTransaction.financialClass ===
        MANAGERIAL_LEDGER_CLASS_V2
          .NON_CASH_MUTATION
          ? extractAgencyReceivableLogValueTHSV2_(
              firstTransaction.catatan,
              'Pindahan dari'
            )
          : '',

      source: 'TRANSACTION',
      sourceId:
        firstTransaction.idTransaksi || '',

      explicit: true
    });

    if (initialPrice <= 0) {
      warnings.push(
        'MISSING_INITIAL_PRICE'
      );
    }
  }

  eligibleTransactions.forEach(
    function(row, index) {
      const identity =
        resolveAgencyReceivableIdentityTHSV2_(
          row.namaAgency,
          null
        );

      const price =
        resolveAgencyReceivablePriceFromRowTHSV2_(
          row
        );

      if (price > 0) {
        const effectiveDate =
          resolveAgencyReceivablePriceDateTHSV2_(
            row
          );

        const priceTimestamp =
          parseAgencyReceivableTimestampTHSV2_(
            effectiveDate
          );

        const openTimestamp =
          firstTransaction
            ? Number(
                firstTransaction.eventTimestamp || 0
              )
            : 0;

        // Row pertama hanya membuat PRICE_SET tambahan
        // ketika finalisasi harga terjadi setelah transaksi awal.
        // Row berikutnya selalu boleh membawa price context baru.
        const shouldCreatePriceEvent =
          index > 0 ||
          priceTimestamp > openTimestamp;

        if (shouldCreatePriceEvent) {
          events.push({
            type: 'PRICE_SET',
            timestamp: priceTimestamp,

            date: effectiveDate,
            identity: identity,
            price: price,
            explicit: false,

            source:
              'TRANSACTION_PRICE_CONTEXT',
            sourceId:
              row.idTransaksi || ''
          });
        }
      }

      if (
        row.financialClass ===
        MANAGERIAL_LEDGER_CLASS_V2.CASH_IN
      ) {
        events.push({
          type: 'CASH_IN',
          timestamp:
            Number(row.eventTimestamp || 0),
          date: row.eventDate || '',
          identity: identity,
          amount: Math.abs(
            Number(
              row.signedPeriodCash ||
              row.nominalBayar ||
              0
            )
          ),
          source: 'TRANSACTION',
          sourceId:
            row.idTransaksi || ''
        });
      }

      if (
        row.financialClass ===
        MANAGERIAL_LEDGER_CLASS_V2
          .CASH_REFUND
      ) {
        events.push({
          type: 'PARTIAL_REFUND',
          timestamp:
            Number(row.eventTimestamp || 0),
          date: row.eventDate || '',
          identity: identity,
          amount: Math.abs(
            Number(
              row.signedPeriodCash ||
              row.nominalBayar ||
              0
            )
          ),
          source: 'TRANSACTION',
          sourceId:
            row.idTransaksi || ''
        });
      }
    }
  );

  revisions.forEach(function(row) {
    if (
      Number(row.hargaDealBaru || 0) <= 0
    ) {
      return;
    }

    const identity =
      resolveAgencyReceivableIdentityTHSV2_(
        row.namaAgency ||
        (
          firstTransaction
            ? firstTransaction.namaAgency
            : ''
        ),
        null
      );

    events.push({
      type: 'PRICE_SET',
      timestamp:
        Number(row.eventTimestamp || 0),
      date: row.timestamp || '',
      identity: identity,
      price:
        Number(row.hargaDealBaru || 0),
      previousPrice:
        Number(row.hargaDealLama || 0),
      explicit: true,
      source: 'PRICE_REVISION_LOG',
      sourceId: row.idRevisi || ''
    });
  });

  logs.forEach(function(log) {
    const action =
      String(
        log.jenisAksi || ''
      ).trim().toUpperCase();

    const contextRow =
      findAgencyReceivableNearestTransactionTHSV2_(
        transactions,
        log
      );

    const identity =
      resolveAgencyReceivableIdentityTHSV2_(
        contextRow
          ? contextRow.namaAgency
          : '',
        null
      );

    if (action === 'REFUND_TOTAL') {
      events.push({
        type: 'CLOSE',
        timestamp:
          parseAgencyReceivableTimestampTHSV2_(
            log.timestamp
          ),
        date: log.timestamp || '',
        identity: identity,
        closeReason: 'REFUND_TOTAL',
        refundAmount: Math.abs(
          Number(log.nominal || 0)
        ),
        source: 'AUDIT_LOG',
        sourceId: log.idLog || ''
      });
    }

    if (
      action.indexOf('MUTASI_KELUAR') !== -1 ||
      action === 'MUTASI_OUT'
    ) {
      events.push({
        type: 'CLOSE',
        timestamp:
          parseAgencyReceivableTimestampTHSV2_(
            log.timestamp
          ),
        date: log.timestamp || '',
        identity: identity,
        closeReason: 'MUTATION_OUT',
        refundAmount: 0,
        mutationDestination:
          extractAgencyReceivableLogValueTHSV2_(
            log.catatan,
            'Pindah ke'
          ),
        source: 'AUDIT_LOG',
        sourceId: log.idLog || ''
      });
    }
  });

  const compressedEvents =
    compressAgencyReceivableEventsTHSV2_(
      events
    );

  const latest =
    eligibleTransactions.length
      ? eligibleTransactions[
          eligibleTransactions.length - 1
        ]
      : {};

  const hasMappedAgency =
    compressedEvents.some(function(event) {
      return !!(
        event.identity &&
        event.identity.agencyKey
      );
    });

  if (!hasMappedAgency) {
    warnings.push('MISSING_AGENCY');
  }

  let confidence = 'FULL';

  if (
    warnings.indexOf(
      'MISSING_INITIAL_PRICE'
    ) !== -1 ||
    warnings.indexOf(
      'NO_ELIGIBLE_TRANSACTION'
    ) !== -1 ||
    warnings.indexOf(
      'MISSING_AGENCY'
    ) !== -1
  ) {
    confidence = 'PARTIAL';
  } else if (
    compressedEvents.some(function(event) {
      return (
        event.type === 'PRICE_SET' &&
        !event.explicit
      );
    })
  ) {
    confidence = 'INFERRED';
  }

  return {
    idKavling: idKavling,
    blokNoKavling:
      latest.blokNoKavling ||
      context.master.blokNoKavling ||
      '',

    type:
      latest.type ||
      context.master.type ||
      '',

    luas:
      Number(
        latest.luas ||
        context.master.luas ||
        0
      ),

    buyerKey:
      String(
        latest.idBuyer ||
        latest.nikBuyer ||
        latest.namaBuyer ||
        ''
      ).trim(),

    buyerName:
      latest.namaBuyer || '',

    events: compressedEvents,
    warningCodes: warnings,
    dataConfidence: confidence
  };
}


function markAgencyReceivableMutationPairsTHSV2_(
  models
) {
  const modelMap = {};

  (models || []).forEach(function(model) {
    modelMap[
      String(model.idKavling || '').trim()
    ] = model;
  });

  const pairedEventKeys = {};

  (models || []).forEach(function(model) {
    (model.events || []).forEach(function(event) {
      if (
        event.type === 'OPEN' &&
        event.mutationTransferIn
      ) {
        const sourceId =
          String(
            event.mutationSource || ''
          ).trim();

        if (
          sourceId &&
          modelMap[sourceId]
        ) {
          pairedEventKeys[
            sourceId + '->' + model.idKavling
          ] = true;
        }
      }

      if (
        event.type === 'CLOSE' &&
        event.closeReason === 'MUTATION_OUT'
      ) {
        const destinationId =
          String(
            event.mutationDestination || ''
          ).trim();

        if (
          destinationId &&
          modelMap[destinationId]
        ) {
          pairedEventKeys[
            model.idKavling +
            '->' +
            destinationId
          ] = true;
        }
      }
    });
  });

  (models || []).forEach(function(model) {
    let hasMutation = false;
    let hasMatchedMutation = false;

    (model.events || []).forEach(function(event) {
      if (
        event.type === 'OPEN' &&
        event.mutationTransferIn
      ) {
        hasMutation = true;

        const sourceId =
          String(
            event.mutationSource || ''
          ).trim();

        if (
          sourceId &&
          pairedEventKeys[
            sourceId +
            '->' +
            model.idKavling
          ]
        ) {
          hasMatchedMutation = true;
        }
      }

      if (
        event.type === 'CLOSE' &&
        event.closeReason === 'MUTATION_OUT'
      ) {
        hasMutation = true;

        const destinationId =
          String(
            event.mutationDestination || ''
          ).trim();

        if (
          destinationId &&
          pairedEventKeys[
            model.idKavling +
            '->' +
            destinationId
          ]
        ) {
          hasMatchedMutation = true;
        }
      }
    });

    if (
      hasMutation &&
      !hasMatchedMutation
    ) {
      model.warningCodes.push(
        'UNMATCHED_MUTATION_PAIR'
      );

      if (
        model.dataConfidence === 'FULL'
      ) {
        model.dataConfidence = 'PARTIAL';
      }
    }

    model.warningCodes =
      uniqueAgencyReceivableValuesTHSV2_(
        model.warningCodes
      );
  });
}


/**
 * =========================================================
 * UNIT SIMULATOR
 * =========================================================
 */

function simulateAgencyReceivableUnitTHSV2_(
  model,
  options
) {
  const events =
    (model.events || [])
      .slice()
      .sort(
        sortAgencyReceivableEventsAscTHSV2_
      );

  const startTimestamp =
    options.startTimestamp;
  const endTimestamp =
    options.endTimestamp;

  const state = {
    open: false,
    contractValue: 0,
    appliedBalance: 0,
    identity: null
  };

  const contributions = [];
  const warnings =
    (model.warningCodes || []).slice();

  // Replay before start.
  events
    .filter(function(event) {
      return (
        Number(event.timestamp || 0) <
        startTimestamp
      );
    })
    .forEach(function(event) {
      applyAgencyReceivableStateEventTHSV2_(
        state,
        event,
        null,
        {
          beforePeriod: true,
          warnings: warnings
        }
      );
    });

  const openingReceivable =
    state.open
      ? Math.max(
          Number(state.contractValue || 0) -
          Number(state.appliedBalance || 0),
          0
        )
      : 0;

  const openingCredit =
    state.open
      ? Math.max(
          Number(state.appliedBalance || 0) -
          Number(state.contractValue || 0),
          0
        )
      : 0;

  if (
    openingReceivable > 0 ||
    openingCredit > 0
  ) {
    pushAgencyReceivableContributionTHSV2_(
      contributions,
      state.identity,
      {
        openingReceivable:
          openingReceivable,
        openingCredit:
          openingCredit,
        buyerKey: model.buyerKey,
        idKavling: model.idKavling
      }
    );
  }

  // Replay period events.
  events
    .filter(function(event) {
      const timestamp =
        Number(event.timestamp || 0);

      return (
        timestamp >= startTimestamp &&
        timestamp < endTimestamp
      );
    })
    .forEach(function(event) {
      applyAgencyReceivableStateEventTHSV2_(
        state,
        event,
        contributions,
        {
          beforePeriod: false,
          buyerKey: model.buyerKey,
          idKavling: model.idKavling,
          warnings: warnings
        }
      );
    });

  const closingReceivableRaw =
    state.open
      ? Number(state.contractValue || 0) -
        Number(state.appliedBalance || 0)
      : 0;

  const closingReceivable =
    Math.max(
      closingReceivableRaw,
      0
    );

  const creditBalance =
    Math.max(
      -closingReceivableRaw,
      0
    );

  if (
    closingReceivable > 0 ||
    creditBalance > 0
  ) {
    pushAgencyReceivableContributionTHSV2_(
      contributions,
      state.identity,
      {
        closingReceivableRaw:
          closingReceivableRaw,
        closingReceivable:
          closingReceivable,
        creditBalance:
          creditBalance,
        buyerKey: model.buyerKey,
        idKavling: model.idKavling
      }
    );
  }

  const isRelevant =
    openingReceivable > 0 ||
    openingCredit > 0 ||
    contributions.some(function(row) {
      return (
        Number(row.newBilling || 0) !== 0 ||
        Number(row.positivePriceAdjustment || 0) !== 0 ||
        Number(row.negativePriceAdjustment || 0) !== 0 ||
        Number(row.grossCollection || 0) !== 0 ||
        Number(row.refundOut || 0) !== 0 ||
        Number(row.cancellationRelief || 0) !== 0 ||
        Number(row.closingReceivable || 0) !== 0 ||
        Number(row.creditBalance || 0) !== 0
      );
    });

  return {
    isRelevant: isRelevant,
    openingReceivable:
      roundAgencyReceivableTHSV2_(
        openingReceivable
      ),
    closingReceivableRaw:
      roundAgencyReceivableTHSV2_(
        closingReceivableRaw
      ),
    closingReceivable:
      roundAgencyReceivableTHSV2_(
        closingReceivable
      ),
    creditBalance:
      roundAgencyReceivableTHSV2_(
        creditBalance
      ),

    contributions: contributions,
    finalState: state,

    warningCodes:
      uniqueAgencyReceivableValuesTHSV2_(
        warnings
      ),

    dataConfidence:
      model.dataConfidence || 'FULL'
  };
}


function applyAgencyReceivableStateEventTHSV2_(
  state,
  event,
  contributions,
  context
) {
  const beforePeriod =
    !!context.beforePeriod;

  const eventIdentity =
    event.identity || state.identity;

  if (
    state.open &&
    eventIdentity &&
    state.identity &&
    eventIdentity.agencyKey &&
    state.identity.agencyKey &&
    eventIdentity.agencyKey !==
      state.identity.agencyKey
  ) {
    const remaining =
      Math.max(
        Number(state.contractValue || 0) -
        Number(state.appliedBalance || 0),
        0
      );

    if (!beforePeriod && contributions) {
      pushAgencyReceivableContributionTHSV2_(
        contributions,
        state.identity,
        {
          cancellationRelief: remaining,
          agencyTransferOut: remaining,
          buyerKey: context.buyerKey,
          idKavling: context.idKavling,
          warningCode:
            'AGENCY_TRANSFER_IN_PERIOD'
        }
      );

      pushAgencyReceivableContributionTHSV2_(
        contributions,
        eventIdentity,
        {
          newBilling: remaining,
          agencyTransferIn: remaining,
          buyerKey: context.buyerKey,
          idKavling: context.idKavling,
          warningCode:
            'AGENCY_TRANSFER_IN_PERIOD'
        }
      );
    }

    context.warnings.push(
      'AGENCY_TRANSFER_IN_PERIOD'
    );

    state.identity = eventIdentity;
  }

  if (event.type === 'OPEN') {
    const price =
      Math.max(
        Number(event.price || 0),
        0
      );

    const transferredApplied =
      Math.max(
        Number(
          event.transferredApplied || 0
        ),
        0
      );

    state.open = true;
    state.contractValue = price;
    state.appliedBalance =
      transferredApplied;
    state.identity = eventIdentity;

    if (!beforePeriod && contributions) {
      const billing =
        event.mutationTransferIn
          ? Math.max(
              price - transferredApplied,
              0
            )
          : price;

      pushAgencyReceivableContributionTHSV2_(
        contributions,
        state.identity,
        {
          newBilling: billing,
          mutationTransferIn:
            event.mutationTransferIn
              ? billing
              : 0,
          mutationCount:
            event.mutationTransferIn
              ? 1
              : 0,
          buyerKey: context.buyerKey,
          idKavling: context.idKavling
        }
      );
    }

    return;
  }

  if (event.type === 'PRICE_SET') {
    if (!state.open) {
      state.open = true;
      state.contractValue =
        Math.max(
          Number(event.price || 0),
          0
        );
      state.appliedBalance = 0;
      state.identity = eventIdentity;

      if (!beforePeriod && contributions) {
        pushAgencyReceivableContributionTHSV2_(
          contributions,
          state.identity,
          {
            newBilling:
              Number(
                state.contractValue || 0
              ),
            buyerKey:
              context.buyerKey,
            idKavling:
              context.idKavling,
            warningCode:
              'PRICE_EVENT_OPENED_CONTRACT'
          }
        );
      }

      context.warnings.push(
        'PRICE_EVENT_OPENED_CONTRACT'
      );

      return;
    }

    const previous =
      Number(state.contractValue || 0);
    const next =
      Math.max(
        Number(event.price || 0),
        0
      );

    const delta = next - previous;

    state.contractValue = next;
    state.identity =
      eventIdentity || state.identity;

    if (
      !beforePeriod &&
      contributions &&
      Math.abs(delta) > 0.01
    ) {
      pushAgencyReceivableContributionTHSV2_(
        contributions,
        state.identity,
        {
          positivePriceAdjustment:
            delta > 0 ? delta : 0,

          negativePriceAdjustment:
            delta < 0
              ? Math.abs(delta)
              : 0,

          adjustmentCount: 1,
          inferredAdjustment:
            !event.explicit,

          buyerKey:
            context.buyerKey,
          idKavling:
            context.idKavling,

          warningCode:
            !event.explicit
              ? 'INFERRED_PRICE_ADJUSTMENT'
              : ''
        }
      );
    }

    if (!event.explicit) {
      context.warnings.push(
        'INFERRED_PRICE_ADJUSTMENT'
      );
    }

    return;
  }

  if (event.type === 'CASH_IN') {
    const amount =
      Math.abs(
        Number(event.amount || 0)
      );

    state.appliedBalance += amount;
    state.identity =
      eventIdentity || state.identity;

    if (!beforePeriod && contributions) {
      pushAgencyReceivableContributionTHSV2_(
        contributions,
        state.identity,
        {
          grossCollection: amount,
          cashInCount: 1,
          buyerKey:
            context.buyerKey,
          idKavling:
            context.idKavling
        }
      );
    }

    return;
  }

  if (
    event.type === 'PARTIAL_REFUND'
  ) {
    const amount =
      Math.abs(
        Number(event.amount || 0)
      );

    state.appliedBalance -= amount;
    state.identity =
      eventIdentity || state.identity;

    if (!beforePeriod && contributions) {
      pushAgencyReceivableContributionTHSV2_(
        contributions,
        state.identity,
        {
          partialRefundOut: amount,
          refundOut: amount,
          partialRefundCount: 1,
          buyerKey:
            context.buyerKey,
          idKavling:
            context.idKavling
        }
      );
    }

    return;
  }

  if (event.type === 'CLOSE') {
    const remaining =
      state.open
        ? Math.max(
            Number(
              state.contractValue || 0
            ) -
            Number(
              state.appliedBalance || 0
            ),
            0
          )
        : 0;

    state.identity =
      eventIdentity || state.identity;

    if (!beforePeriod && contributions) {
      const isRefundTotal =
        event.closeReason ===
        'REFUND_TOTAL';

      const refundAmount =
        isRefundTotal
          ? Math.abs(
              Number(
                event.refundAmount || 0
              )
            )
          : 0;

      pushAgencyReceivableContributionTHSV2_(
        contributions,
        state.identity,
        {
          cancellationRelief:
            remaining,

          cancellationRefundOut:
            refundAmount,

          refundOut:
            refundAmount,

          cancellationCount:
            isRefundTotal ? 1 : 0,

          mutationCount:
            event.closeReason ===
              'MUTATION_OUT'
              ? 1
              : 0,

          mutationTransferOut:
            event.closeReason ===
              'MUTATION_OUT'
              ? remaining
              : 0,

          buyerKey:
            context.buyerKey,
          idKavling:
            context.idKavling
        }
      );
    }

    state.open = false;
    state.contractValue = 0;
    state.appliedBalance = 0;

    return;
  }
}


/**
 * =========================================================
 * AGENCY AGGREGATION
 * =========================================================
 */

function createAgencyReceivableAccumulatorTHSV2_(
  identity,
  rosterRegistered
) {
  return {
    rank: 0,

    agencyId:
      identity.agencyId || '',
    agencyKey:
      identity.agencyKey || '',
    agencyName:
      identity.agencyName ||
      identity.agencyDisplayName ||
      identity.agencyKey ||
      '-',

    rosterRegistered:
      !!rosterRegistered,

    openingReceivable: 0,
    newBilling: 0,

    positivePriceAdjustment: 0,
    negativePriceAdjustment: 0,
    cancellationRelief: 0,

    totalReceivableManaged: 0,

    grossCollection: 0,
    partialRefundOut: 0,
    cancellationRefundOut: 0,
    refundOut: 0,
    netCashCollection: 0,
    eligibleCollection: 0,

    closingReceivableRaw: 0,
    closingReceivable: 0,
    creditBalance: 0,
    collectionRate: null,

    openingCredit: 0,

    buyerCount: 0,
    unitCount: 0,
    cashInCount: 0,
    partialRefundCount: 0,
    cancellationCount: 0,
    mutationCount: 0,
    adjustmentCount: 0,

    agencyTransferIn: 0,
    agencyTransferOut: 0,
    mutationTransferIn: 0,
    mutationTransferOut: 0,

    dataConfidence: 'FULL',
    warningCodes: [],

    _buyerSet: {},
    _unitSet: {},
    _confidenceSet: {},
    _warningSet: {}
  };
}


function ensureAgencyReceivableAccumulatorTHSV2_(
  agencyMap,
  identity
) {
  const key =
    identity.agencyKey;

  if (!agencyMap[key]) {
    agencyMap[key] =
      createAgencyReceivableAccumulatorTHSV2_(
        identity,
        false
      );
  }

  return agencyMap[key];
}


function applyAgencyReceivableContributionTHSV2_(
  target,
  contribution
) {
  const numericFields = [
    'openingReceivable',
    'openingCredit',
    'newBilling',
    'positivePriceAdjustment',
    'negativePriceAdjustment',
    'cancellationRelief',
    'grossCollection',
    'partialRefundOut',
    'cancellationRefundOut',
    'refundOut',
    'closingReceivableRaw',
    'closingReceivable',
    'creditBalance',
    'cashInCount',
    'partialRefundCount',
    'cancellationCount',
    'mutationCount',
    'adjustmentCount',
    'agencyTransferIn',
    'agencyTransferOut',
    'mutationTransferIn',
    'mutationTransferOut'
  ];

  numericFields.forEach(function(field) {
    target[field] +=
      Number(contribution[field] || 0);
  });

  if (contribution.buyerKey) {
    target._buyerSet[
      String(contribution.buyerKey)
    ] = true;
  }

  if (contribution.idKavling) {
    target._unitSet[
      String(contribution.idKavling)
    ] = true;
  }

  if (contribution.dataConfidence) {
    target._confidenceSet[
      contribution.dataConfidence
    ] = true;
  }

  if (contribution.warningCode) {
    target._warningSet[
      contribution.warningCode
    ] = true;
  }
}


function finalizeAgencyReceivableAccumulatorTHSV2_(
  row
) {
  row.openingReceivable =
    roundAgencyReceivableTHSV2_(
      row.openingReceivable
    );

  row.newBilling =
    roundAgencyReceivableTHSV2_(
      row.newBilling
    );

  row.positivePriceAdjustment =
    roundAgencyReceivableTHSV2_(
      row.positivePriceAdjustment
    );

  row.negativePriceAdjustment =
    roundAgencyReceivableTHSV2_(
      row.negativePriceAdjustment
    );

  row.cancellationRelief =
    roundAgencyReceivableTHSV2_(
      row.cancellationRelief
    );

  row.totalReceivableManaged =
    Math.max(
      roundAgencyReceivableTHSV2_(
        row.openingReceivable +
        row.newBilling +
        row.positivePriceAdjustment -
        row.negativePriceAdjustment -
        row.cancellationRelief
      ),
      0
    );

  row.grossCollection =
    roundAgencyReceivableTHSV2_(
      row.grossCollection
    );

  row.partialRefundOut =
    roundAgencyReceivableTHSV2_(
      row.partialRefundOut
    );

  row.cancellationRefundOut =
    roundAgencyReceivableTHSV2_(
      row.cancellationRefundOut
    );

  row.refundOut =
    roundAgencyReceivableTHSV2_(
      row.partialRefundOut +
      row.cancellationRefundOut
    );

  row.netCashCollection =
    roundAgencyReceivableTHSV2_(
      row.grossCollection -
      row.refundOut
    );

  row.eligibleCollection =
    roundAgencyReceivableTHSV2_(
      Math.min(
        Math.max(
          row.netCashCollection,
          0
        ),
        row.totalReceivableManaged
      )
    );

  row.closingReceivable =
    roundAgencyReceivableTHSV2_(
      Math.max(
        row.closingReceivable,
        0
      )
    );

  row.creditBalance =
    roundAgencyReceivableTHSV2_(
      Math.max(
        row.creditBalance,
        0
      )
    );

  row.collectionRate =
    row.totalReceivableManaged > 0
      ? roundAgencyReceivableTHSV2_(
          (
            row.eligibleCollection /
            row.totalReceivableManaged
          ) * 100
        )
      : null;

  row.buyerCount =
    Object.keys(row._buyerSet).length;

  row.unitCount =
    Object.keys(row._unitSet).length;

  const confidenceKeys =
    Object.keys(row._confidenceSet);

  if (
    confidenceKeys.indexOf('PARTIAL') !== -1
  ) {
    row.dataConfidence = 'PARTIAL';
  } else if (
    confidenceKeys.indexOf('INFERRED') !== -1
  ) {
    row.dataConfidence = 'INFERRED';
  } else {
    row.dataConfidence = 'FULL';
  }

  row.warningCodes =
    Object.keys(row._warningSet);

  delete row._buyerSet;
  delete row._unitSet;
  delete row._confidenceSet;
  delete row._warningSet;

  return row;
}


function pushAgencyReceivableContributionTHSV2_(
  target,
  identity,
  values
) {
  if (!identity || !identity.agencyKey) {
    return;
  }

  const row =
    Object.assign(
      {
        identity: identity
      },
      values || {}
    );

  target.push(row);
}


function summarizeAgencyReceivableContributionsTHSV2_(
  contributions
) {
  const identity = {
    agencyId: 'SUMMARY',
    agencyKey: 'SUMMARY',
    agencyName: 'Summary'
  };

  const target =
    createAgencyReceivableAccumulatorTHSV2_(
      identity,
      false
    );

  (contributions || [])
    .forEach(function(row) {
      applyAgencyReceivableContributionTHSV2_(
        target,
        row
      );
    });

  return finalizeAgencyReceivableAccumulatorTHSV2_(
    target
  );
}


function summarizeAgencyReceivableRowsTHSV2_(
  rows
) {
  const summary = {
    agencyCount: (rows || []).length,
    eligibleAgencyCount: 0,
    returnedRowCount: 0,

    openingReceivable: 0,
    newBilling: 0,
    positivePriceAdjustment: 0,
    negativePriceAdjustment: 0,
    cancellationRelief: 0,

    totalReceivableManaged: 0,

    grossCollection: 0,
    partialRefundOut: 0,
    cancellationRefundOut: 0,
    refundOut: 0,
    netCashCollection: 0,
    eligibleCollection: 0,

    closingReceivable: 0,
    creditBalance: 0,
    collectionRate: null,

    historicalCoveragePercent: 0
  };

  (rows || []).forEach(function(row) {
    [
      'openingReceivable',
      'newBilling',
      'positivePriceAdjustment',
      'negativePriceAdjustment',
      'cancellationRelief',
      'totalReceivableManaged',
      'grossCollection',
      'partialRefundOut',
      'cancellationRefundOut',
      'refundOut',
      'netCashCollection',
      'eligibleCollection',
      'closingReceivable',
      'creditBalance'
    ].forEach(function(field) {
      summary[field] +=
        Number(row[field] || 0);
    });
  });

  Object.keys(summary)
    .forEach(function(key) {
      if (
        typeof summary[key] === 'number'
      ) {
        summary[key] =
          roundAgencyReceivableTHSV2_(
            summary[key]
          );
      }
    });

  summary.collectionRate =
    summary.totalReceivableManaged > 0
      ? roundAgencyReceivableTHSV2_(
          (
            Math.min(
              Math.max(
                summary.netCashCollection,
                0
              ),
              summary.totalReceivableManaged
            ) /
            summary.totalReceivableManaged
          ) * 100
        )
      : null;

  return summary;
}


/**
 * =========================================================
 * RANKING
 * =========================================================
 */

function rankAgencyReceivableRowsTHSV2_(
  rows,
  filters
) {
  let result = (rows || []).slice();

  const searchCanApply =
    filters.template === 'MANAGERIAL_TOP' &&
    filters.applySearch &&
    !!filters.search;

  if (searchCanApply) {
    const needle =
      String(filters.search || '')
        .trim()
        .toLowerCase();

    result = result.filter(function(row) {
      return [
        row.agencyId,
        row.agencyKey,
        row.agencyName
      ]
        .join(' ')
        .toLowerCase()
        .indexOf(needle) !== -1;
    });
  }

  const includeZeroRows =
    filters.template === 'FULL_RANKING' ||
    filters.includeZeroRows;

  if (!includeZeroRows) {
    result = result.filter(function(row) {
      return isAgencyReceivableRowEligibleTHSV2_(
        row,
        filters.metric
      );
    });
  }

  if (
    filters.metric === 'COLLECTION_RATE'
  ) {
    result = result.filter(function(row) {
      return (
        row.collectionRate !== null &&
        Number(
          row.totalReceivableManaged || 0
        ) > 0
      );
    });
  }

  result.sort(function(a, b) {
    return compareAgencyReceivableRowsTHSV2_(
      a,
      b,
      filters.metric
    );
  });

  const eligibleCount = result.length;

  if (
    filters.template === 'MANAGERIAL_TOP'
  ) {
    result = result.slice(
      0,
      filters.topLimit
    );
  }

  result = result.map(function(row, index) {
    const output =
      Object.assign({}, row);

    output.rank = index + 1;
    output.rankValue =
      getAgencyReceivableMetricValueTHSV2_(
        output,
        filters.metric
      );

    return output;
  });

  result._eligibleAgencyCount =
    eligibleCount;

  return result;
}


function compareAgencyReceivableRowsTHSV2_(
  a,
  b,
  metric
) {
  const primary =
    getAgencyReceivableMetricValueTHSV2_(
      b,
      metric
    ) -
    getAgencyReceivableMetricValueTHSV2_(
      a,
      metric
    );

  if (primary !== 0) return primary;

  if (
    metric ===
    'RECEIVABLE_OUTSTANDING'
  ) {
    return (
      compareAgencyReceivableNumberDescTHSV2_(
        a.totalReceivableManaged,
        b.totalReceivableManaged
      ) ||
      compareAgencyReceivableNumberDescTHSV2_(
        a.unitCount,
        b.unitCount
      ) ||
      compareAgencyReceivableNameTHSV2_(
        a,
        b
      )
    );
  }

  if (
    metric ===
    'COLLECTED_RECEIVABLE'
  ) {
    return (
      compareAgencyReceivableNumberDescTHSV2_(
        a.grossCollection,
        b.grossCollection
      ) ||
      compareAgencyReceivableNullableDescTHSV2_(
        a.collectionRate,
        b.collectionRate
      ) ||
      compareAgencyReceivableNameTHSV2_(
        a,
        b
      )
    );
  }

  return (
    compareAgencyReceivableNumberDescTHSV2_(
      a.netCashCollection,
      b.netCashCollection
    ) ||
    compareAgencyReceivableNumberDescTHSV2_(
      a.totalReceivableManaged,
      b.totalReceivableManaged
    ) ||
    compareAgencyReceivableNameTHSV2_(
      a,
      b
    )
  );
}


function getAgencyReceivableMetricValueTHSV2_(
  row,
  metric
) {
  if (
    metric === 'COLLECTED_RECEIVABLE'
  ) {
    return Number(
      row.netCashCollection || 0
    );
  }

  if (metric === 'COLLECTION_RATE') {
    return row.collectionRate === null
      ? Number.NEGATIVE_INFINITY
      : Number(row.collectionRate || 0);
  }

  return Number(
    row.closingReceivable || 0
  );
}


function isAgencyReceivableRowEligibleTHSV2_(
  row,
  metric
) {
  if (metric === 'COLLECTION_RATE') {
    return (
      row.collectionRate !== null &&
      Number(
        row.totalReceivableManaged || 0
      ) > 0
    );
  }

  if (
    metric === 'COLLECTED_RECEIVABLE'
  ) {
    return (
      Number(
        row.grossCollection || 0
      ) !== 0 ||
      Number(
        row.refundOut || 0
      ) !== 0
    );
  }

  return (
    Number(
      row.closingReceivable || 0
    ) > 0
  );
}


/**
 * =========================================================
 * RECONCILIATION & QUALITY
 * =========================================================
 */

function buildAgencyReceivableReconciliationTHSV2_(
  context
) {
  const summary = context.summary;

  const equationClosing =
    roundAgencyReceivableTHSV2_(
      summary.openingReceivable +
      summary.newBilling +
      summary.positivePriceAdjustment -
      summary.negativePriceAdjustment -
      summary.grossCollection +
      summary.partialRefundOut -
      summary.cancellationRelief
    );

  const computedClosing =
    roundAgencyReceivableTHSV2_(
      summary.closingReceivable -
      summary.creditBalance
    );

  const difference =
    roundAgencyReceivableTHSV2_(
      equationClosing -
      computedClosing
    );

  const currentSnapshotOutstanding =
    Number(
      context.currentSnapshot
        .outstandingEstimate || 0
    );

  const comparableToCurrentSnapshot =
    context.filters.period === 'all';

  const snapshotDifference =
    comparableToCurrentSnapshot
      ? roundAgencyReceivableTHSV2_(
          summary.closingReceivable -
          currentSnapshotOutstanding
        )
      : null;

  return {
    openingPlusMovementMinusCollection:
      equationClosing,

    computedClosingReceivable:
      computedClosing,

    difference: difference,

    currentSnapshotOutstanding:
      currentSnapshotOutstanding,

    snapshotComparable:
      comparableToCurrentSnapshot,

    snapshotDifference:
      snapshotDifference,

    currentSnapshotUnitCount:
      Number(
        context.currentSnapshot.unitCount || 0
      )
  };
}


function buildAgencyReceivableDataQualityTHSV2_(
  unitRows,
  transactions
) {
  const data = {
    historicalCoveragePercent: 0,

    missingOpeningPriceUnits: [],
    missingPriceEventDateUnits: [],
    inferredPriceAdjustments: [],
    unmatchedRefundLogs: [],
    unmatchedMutationPairs: [],
    agencyTransferUnits: [],
    unmappedAgencyUnits: [],
    negativeClosingUnits: [],
    overCollectionUnits: [],

    excludedPendingTransactions: [],
    excludedRejectedTransactions: [],
    excludedVoidTransactions: []
  };

  (unitRows || []).forEach(function(row) {
    if (
      row.warningCodes.indexOf(
        'MISSING_INITIAL_PRICE'
      ) !== -1
    ) {
      data.missingOpeningPriceUnits.push(
        row.idKavling
      );
    }

    if (
      row.warningCodes.indexOf(
        'MISSING_PRICE_EVENT_DATE'
      ) !== -1
    ) {
      data.missingPriceEventDateUnits.push(
        row.idKavling
      );
    }

    if (
      row.warningCodes.indexOf(
        'INFERRED_PRICE_ADJUSTMENT'
      ) !== -1
    ) {
      data.inferredPriceAdjustments.push(
        row.idKavling
      );
    }

    if (
      row.warningCodes.indexOf(
        'UNMATCHED_MUTATION_PAIR'
      ) !== -1
    ) {
      data.unmatchedMutationPairs.push(
        row.idKavling
      );
    }

    if (
      row.warningCodes.indexOf(
        'AGENCY_TRANSFER_IN_PERIOD'
      ) !== -1
    ) {
      data.agencyTransferUnits.push(
        row.idKavling
      );
    }

    if (
      row.warningCodes.indexOf(
        'MISSING_AGENCY'
      ) !== -1
    ) {
      data.unmappedAgencyUnits.push(
        row.idKavling
      );
    }

    if (
      Number(
        row.closingReceivableRaw || 0
      ) < 0
    ) {
      data.negativeClosingUnits.push(
        row.idKavling
      );
    }

    if (
      Number(row.creditBalance || 0) > 0
    ) {
      data.overCollectionUnits.push(
        row.idKavling
      );
    }
  });

  (transactions || []).forEach(function(row) {
    if (
      row.financialClass ===
      MANAGERIAL_LEDGER_CLASS_V2
        .PENDING_PAYMENT
    ) {
      data.excludedPendingTransactions.push(
        row.idTransaksi || ''
      );
    }

    if (
      row.financialClass ===
      MANAGERIAL_LEDGER_CLASS_V2
        .REJECTED_PAYMENT
    ) {
      data.excludedRejectedTransactions.push(
        row.idTransaksi || ''
      );
    }

    if (
      row.financialClass ===
      MANAGERIAL_LEDGER_CLASS_V2
        .VOIDED_PAYMENT
    ) {
      data.excludedVoidTransactions.push(
        row.idTransaksi || ''
      );
    }
  });

  Object.keys(data)
    .forEach(function(key) {
      if (Array.isArray(data[key])) {
        data[key] =
          uniqueAgencyReceivableValuesTHSV2_(
            data[key]
          );
      }
    });

  return data;
}


function validateAgencyReceivablePayloadTHSV2_(
  context
) {
  const errors = [];
  const summary = context.summary || {};

  const expectedManaged =
    roundAgencyReceivableTHSV2_(
      Number(
        summary.openingReceivable || 0
      ) +
      Number(summary.newBilling || 0) +
      Number(
        summary.positivePriceAdjustment || 0
      ) -
      Number(
        summary.negativePriceAdjustment || 0
      ) -
      Number(
        summary.cancellationRelief || 0
      )
    );

  if (
    Math.abs(
      expectedManaged -
      Number(
        summary.totalReceivableManaged || 0
      )
    ) > 0.01
  ) {
    errors.push(
      'Summary Total Receivable Managed tidak sesuai.'
    );
  }

  const expectedNetCash =
    roundAgencyReceivableTHSV2_(
      Number(
        summary.grossCollection || 0
      ) -
      Number(summary.refundOut || 0)
    );

  if (
    Math.abs(
      expectedNetCash -
      Number(
        summary.netCashCollection || 0
      )
    ) > 0.01
  ) {
    errors.push(
      'Summary Net Cash Collection tidak sesuai.'
    );
  }

  (context.rows || []).forEach(
    function(row, index) {
      if (
        Number(row.rank || 0) !==
        index + 1
      ) {
        errors.push(
          'Rank tidak sequential pada row ' +
          (index + 1)
        );
      }

      const expectedRate =
        Number(
          row.totalReceivableManaged || 0
        ) > 0
          ? roundAgencyReceivableTHSV2_(
              (
                Math.min(
                  Math.max(
                    Number(
                      row.netCashCollection ||
                      0
                    ),
                    0
                  ),
                  Number(
                    row.totalReceivableManaged ||
                    0
                  )
                ) /
                Number(
                  row.totalReceivableManaged ||
                  0
                )
              ) * 100
            )
          : null;

      if (
        expectedRate === null &&
        row.collectionRate !== null
      ) {
        errors.push(
          'Collection Rate harus null untuk ' +
          row.agencyName
        );
      }

      if (
        expectedRate !== null &&
        Math.abs(
          expectedRate -
          Number(row.collectionRate || 0)
        ) > 0.01
      ) {
        errors.push(
          'Collection Rate tidak sesuai untuk ' +
          row.agencyName
        );
      }
    }
  );

  const reconciliation =
    context.reconciliation || {};

  if (
    Math.abs(
      Number(
        reconciliation.difference || 0
      )
    ) > 1
  ) {
    errors.push(
      'Equation reconciliation berbeda sebesar ' +
      reconciliation.difference
    );
  }

  return {
    success: errors.length === 0,
    checkedRowCount:
      (context.rows || []).length,
    errors: errors
  };
}


/**
 * =========================================================
 * CURRENT SNAPSHOT
 * =========================================================
 */

function buildAgencyReceivableCurrentSnapshotTHSV2_(
  masterRows,
  classifiedTransactions,
  auditLogs
) {
  const logEvents =
    buildManagerialLogEventsV2_(
      auditLogs || [],
      classifiedTransactions || [],
      masterRows || []
    );

  const portfolioLedgerRows =
    (classifiedTransactions || [])
      .concat(
        logEvents.filter(function(row) {
          return !!row.countsCurrentAppliedBalance;
        })
      );

  const portfolioRows =
    buildManagerialCurrentPortfolioV2_(
      masterRows || [],
      portfolioLedgerRows,
      createAgencyReceivableEmptyManagerialFiltersTHSV2_()
    );

  return {
    unitCount: portfolioRows.length,

    outstandingEstimate:
      portfolioRows.reduce(function(sum, row) {
        return (
          sum +
          Number(
            row.totalOutstandingEstimate ||
            row.outstandingEstimate ||
            0
          )
        );
      }, 0),

    appliedBalance:
      portfolioRows.reduce(function(sum, row) {
        return (
          sum +
          Number(
            row.totalAppliedBalance || 0
          )
        );
      }, 0),

    estimatedBilling:
      portfolioRows.reduce(function(sum, row) {
        return (
          sum +
          Number(
            row.totalEstimatedBilling ||
            row.estimatedBilling ||
            0
          )
        );
      }, 0)
  };
}


/**
 * =========================================================
 * PRICE REVISION LOG
 * =========================================================
 */

function getAgencyReceivablePriceRevisionLogsTHSV2_() {
  const ss = getSpreadsheet_();

  const sheetName =
    (
      typeof HARGA_DEAL_THS_CONFIG !==
        'undefined' &&
      HARGA_DEAL_THS_CONFIG
        .SHEET_LOG_REVISI
    )
      ? HARGA_DEAL_THS_CONFIG
          .SHEET_LOG_REVISI
      : AGENCY_RECEIVABLE_V2_CONFIG
          .PRICE_REVISION_SHEET_NAME;

  const sheet =
    ss.getSheetByName(sheetName);

  if (!sheet) return [];

  const table =
    getSimpleSheetData_(sheet);

  return (table.data || [])
    .map(function(row) {
      const timestamp =
        formatAgencyReceivableDateTHSV2_(
          row.TIMESTAMP
        );

      return {
        idRevisi:
          row.ID_REVISI || '',
        timestamp: timestamp,
        eventTimestamp:
          parseAgencyReceivableTimestampTHSV2_(
            timestamp
          ),

        idKavling:
          row.ID_KAVLING || '',
        idBuyer:
          row.ID_BUYER || '',
        idTransaksiReferensi:
          row.ID_TRANSAKSI_REFERENSI || '',

        hargaPricelist:
          Number(
            row.HARGA_PRICELIST || 0
          ),

        hargaDealLama:
          Number(
            row.HARGA_DEAL_LAMA || 0
          ),

        hargaDealBaru:
          Number(
            row.HARGA_DEAL_BARU || 0
          ),

        hargaPricelistOriginal:
          Number(
            row.HARGA_PRICELIST_ORIGINAL ||
            0
          ),

        hargaPricelistAdjusted:
          Number(
            row.HARGA_PRICELIST_ADJUSTED ||
            0
          ),

        alasanRevisi:
          row.ALASAN_REVISI || '',

        approvedBy:
          row.APPROVED_BY || '',

        createdBy:
          row.CREATED_BY || '',

        namaAgency:
          row.NAMA_AGENCY || ''
      };
    })
    .filter(function(row) {
      return (
        !!row.idKavling &&
        Number(row.eventTimestamp || 0) > 0
      );
    });
}


/**
 * =========================================================
 * ROSTER
 * =========================================================
 */

function getAgencyReceivableRosterTHSV2_() {
  if (
    typeof getAgencyMasterRosterTHSV2_ ===
    'function'
  ) {
    const roster =
      getAgencyMasterRosterTHSV2_();

    return {
      source: roster.source,
      rows: roster.rows || [],
      warnings: roster.warnings || []
    };
  }

  const ss = getSpreadsheet_();
  const sheet =
    ss.getSheetByName(
      AGENCY_RECEIVABLE_V2_CONFIG
        .MASTER_AGENCY_SHEET_NAME
    );

  if (!sheet) {
    const map = {};

    (getAllTransactions() || [])
      .forEach(function(row) {
        const identity =
          resolveAgencyReceivableIdentityTHSV2_(
            row.namaAgency,
            null
          );

        if (identity) {
          map[identity.agencyKey] =
            identity;
        }
      });

    return {
      source: 'TRANSACTION_FALLBACK',
      rows: Object.keys(map).map(function(key) {
        return map[key];
      }),
      warnings: [{
        code:
          'MASTER_AGENCY_NOT_AVAILABLE',
        severity: 'WARNING',
        message:
          'MASTER_AGENCY_THS belum tersedia.'
      }]
    };
  }

  const table =
    getSimpleSheetData_(sheet);

  const rows = (table.data || [])
    .filter(function(row) {
      return parseAgencyReceivableBooleanTHSV2_(
        row.IS_ACTIVE,
        true
      );
    })
    .map(function(row) {
      return {
        agencyId:
          row.ID_AGENCY || '',
        agencyKey:
          normalizeAgencyReceivableKeyTHSV2_(
            row.AGENCY_KEY ||
            row.NAMA_AGENCY
          ),
        agencyName:
          row.NAMA_AGENCY || '',
        agencyDisplayName:
          row.DISPLAY_NAME ||
          row.NAMA_AGENCY ||
          ''
      };
    })
    .filter(function(row) {
      return !!row.agencyKey;
    });

  return {
    source: 'MASTER_AGENCY',
    rows: rows,
    warnings: []
  };
}


/**
 * =========================================================
 * FILTERS & LABELS
 * =========================================================
 */

function normalizeAgencyReceivableFiltersTHSV2_(
  payload
) {
  const row = payload || {};

  const metricInput =
    String(
      row.metric ||
      AGENCY_RECEIVABLE_V2_CONFIG
        .DEFAULT_METRIC
    )
      .trim()
      .toUpperCase();

  const templateInput =
    String(
      row.template ||
      AGENCY_RECEIVABLE_V2_CONFIG
        .DEFAULT_TEMPLATE
    )
      .trim()
      .toUpperCase();

  const metric =
    AGENCY_RECEIVABLE_V2_CONFIG
      .ALLOWED_METRICS
      .indexOf(metricInput) !== -1
      ? metricInput
      : AGENCY_RECEIVABLE_V2_CONFIG
          .DEFAULT_METRIC;

  const template =
    AGENCY_RECEIVABLE_V2_CONFIG
      .ALLOWED_TEMPLATES
      .indexOf(templateInput) !== -1
      ? templateInput
      : AGENCY_RECEIVABLE_V2_CONFIG
          .DEFAULT_TEMPLATE;

  const period =
    String(
      row.period ||
      row.filter ||
      AGENCY_RECEIVABLE_V2_CONFIG
        .DEFAULT_PERIOD
    ).trim();

  const startDate =
    String(row.startDate || '').trim();

  const endDate =
    String(row.endDate || '').trim();

  if (period === 'custom') {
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

  let topLimit =
    Number(
      row.topLimit ||
      AGENCY_RECEIVABLE_V2_CONFIG
        .DEFAULT_TOP_LIMIT
    );

  if (
    !isFinite(topLimit) ||
    topLimit <= 0
  ) {
    topLimit =
      AGENCY_RECEIVABLE_V2_CONFIG
        .DEFAULT_TOP_LIMIT;
  }

  topLimit =
    Math.min(
      Math.floor(topLimit),
      AGENCY_RECEIVABLE_V2_CONFIG
        .MAX_TOP_LIMIT
    );

  return {
    metric: metric,
    template: template,
    period: period || 'all',
    startDate: startDate,
    endDate: endDate,
    topLimit: topLimit,

    search:
      String(row.search || '')
        .trim()
        .toLowerCase(),

    applySearch:
      row.applySearch === true ||
      String(row.applySearch || '')
        .toLowerCase() === 'true',

    includeZeroRows:
      row.includeZeroRows === true ||
      String(row.includeZeroRows || '')
        .toLowerCase() === 'true',

    includeUnitRows:
      row.includeUnitRows === true ||
      String(row.includeUnitRows || '')
        .toLowerCase() === 'true'
  };
}


function getAgencyReceivableMetricLabelTHSV2_(
  metric
) {
  const labels = {
    RECEIVABLE_OUTSTANDING:
      'Klasemen Sisa Piutang Agency',

    COLLECTED_RECEIVABLE:
      'Klasemen Piutang Tertagih Agency',

    COLLECTION_RATE:
      'Klasemen Efektivitas Penagihan Agency'
  };

  return labels[metric] ||
    labels.RECEIVABLE_OUTSTANDING;
}


function buildAgencyReceivableDefinitionsTHSV2_() {
  return [
    {
      key: 'TOTAL_RECEIVABLE_MANAGED',
      label: 'Total Piutang Dikelola',
      definition:
        'Piutang awal + tagihan baru + adjustment naik − adjustment turun − cancellation relief.'
    },
    {
      key: 'NET_CASH_COLLECTION',
      label: 'Piutang Tertagih',
      definition:
        'Gross collection Approved dikurangi refund keluar.'
    },
    {
      key: 'CLOSING_RECEIVABLE',
      label: 'Sisa Piutang',
      definition:
        'Piutang tersisa pada akhir periode setelah collection, refund sebagian, adjustment, dan cancellation.'
    },
    {
      key: 'COLLECTION_RATE',
      label: 'Collection Rate',
      definition:
        'Eligible net collection dibagi Total Piutang Dikelola. Denominator nol ditampilkan sebagai tanda pisah.'
    },
    {
      key: 'PERIOD_MODEL',
      label: 'Model Periode',
      definition:
        'Mengukur collection terhadap exposure piutang yang dikelola selama periode. Bukan jadwal cicilan jatuh tempo.'
    }
  ];
}


/**
 * =========================================================
 * EVENT / PRICE HELPERS
 * =========================================================
 */

function enrichAgencyReceivableTransactionTHSV2_(
  classified,
  raw
) {
  const result =
    Object.assign({}, classified);

  result.tanggalFinalDeal =
    raw.tanggalFinalDeal ||
    raw.TANGGAL_FINAL_DEAL ||
    '';

  result.hargaPricelistOriginal =
    Number(
      raw.hargaPricelistOriginal ||
      raw.HARGA_PRICELIST_ORIGINAL ||
      result.hargaPricelistOriginal ||
      0
    );

  result.hargaPricelistAdjusted =
    Number(
      raw.hargaPricelistAdjusted ||
      raw.HARGA_PRICELIST_ADJUSTED ||
      result.hargaPricelistAdjusted ||
      0
    );

  result.hargaDealAktif =
    Number(
      raw.hargaDealAktif ||
      raw.HARGA_DEAL_AKTIF ||
      result.hargaDealAktif ||
      0
    );

  result.statusHargaDeal =
    raw.statusHargaDeal ||
    raw.STATUS_HARGA_DEAL ||
    result.statusHargaDeal ||
    '';

  return result;
}


function isAgencyReceivableEligibleTransactionTHSV2_(
  row
) {
  return (
    row.financialClass ===
      MANAGERIAL_LEDGER_CLASS_V2
        .CASH_IN ||
    row.financialClass ===
      MANAGERIAL_LEDGER_CLASS_V2
        .CASH_REFUND ||
    row.financialClass ===
      MANAGERIAL_LEDGER_CLASS_V2
        .NON_CASH_MUTATION
  );
}


function resolveAgencyReceivablePriceFromRowTHSV2_(
  row
) {
  const isFinal =
    isAgencyReceivableFinalPriceStatusTHSV2_(
      row.statusHargaDeal
    );

  if (
    isFinal &&
    Number(row.hargaDealAktif || 0) > 0
  ) {
    return Number(
      row.hargaDealAktif
    );
  }

  return Number(
    row.hargaPricelistAdjusted ||
    row.hargaPricelist ||
    row.hargaKesepakatan ||
    0
  );
}


function resolveAgencyReceivableEstimatedPriceFromRowTHSV2_(
  row
) {
  return Number(
    row.hargaPricelistAdjusted ||
    row.hargaPricelist ||
    row.hargaKesepakatan ||
    0
  );
}


function resolveAgencyReceivablePriceDateTHSV2_(
  row
) {
  if (
    isAgencyReceivableFinalPriceStatusTHSV2_(
      row.statusHargaDeal
    ) &&
    row.tanggalFinalDeal
  ) {
    return row.tanggalFinalDeal;
  }

  return (
    row.eventDate ||
    row.tanggalBayar ||
    row.createdAt ||
    ''
  );
}


function isAgencyReceivableFinalPriceStatusTHSV2_(
  status
) {
  const value =
    String(status || '')
      .trim()
      .toLowerCase();

  return (
    value === 'final spk' ||
    value === 'revisi deal' ||
    value === 'locked'
  );
}


function compressAgencyReceivableEventsTHSV2_(
  events
) {
  const sorted =
    (events || [])
      .filter(function(event) {
        return (
          Number(
            event.timestamp || 0
          ) > 0
        );
      })
      .sort(
        sortAgencyReceivableEventsAscTHSV2_
      );

  const output = [];
  let lastPrice = null;

  sorted.forEach(function(event) {
    if (
      event.type === 'PRICE_SET'
    ) {
      const price =
        Number(event.price || 0);

      if (
        lastPrice !== null &&
        Math.abs(price - lastPrice) <= 0.01
      ) {
        return;
      }

      lastPrice = price;
    }

    if (event.type === 'OPEN') {
      lastPrice =
        Number(event.price || 0);
    }

    output.push(event);
  });

  return output;
}



/**
 * Sort khusus row transaksi.
 *
 * Classified transaction memakai `eventTimestamp`,
 * sedangkan event state memakai `timestamp`.
 * Keduanya tidak boleh memakai comparator yang sama.
 *
 * Bug yang dicegah:
 * row transaksi tidak kronologis dapat membuat CASH_IN
 * diproses sebelum OPEN, lalu applied balance ter-reset.
 */
function sortAgencyReceivableTransactionsAscTHSV2_(
  a,
  b
) {
  const timestampA =
    Number(
      a.eventTimestamp ||
      parseAgencyReceivableTimestampTHSV2_(
        a.eventDate ||
        a.tanggalBayar ||
        a.createdAt ||
        ''
      ) ||
      0
    );

  const timestampB =
    Number(
      b.eventTimestamp ||
      parseAgencyReceivableTimestampTHSV2_(
        b.eventDate ||
        b.tanggalBayar ||
        b.createdAt ||
        ''
      ) ||
      0
    );

  if (timestampA !== timestampB) {
    return timestampA - timestampB;
  }

  const createdA =
    parseAgencyReceivableTimestampTHSV2_(
      a.createdAt || ''
    );

  const createdB =
    parseAgencyReceivableTimestampTHSV2_(
      b.createdAt || ''
    );

  if (createdA !== createdB) {
    return createdA - createdB;
  }

  return String(
    a.idTransaksi || ''
  ).localeCompare(
    String(b.idTransaksi || ''),
    'id'
  );
}


function sortAgencyReceivableEventsAscTHSV2_(
  a,
  b
) {
  const timeDifference =
    Number(a.timestamp || 0) -
    Number(b.timestamp || 0);

  if (timeDifference !== 0) {
    return timeDifference;
  }

  const priority = {
    OPEN: 10,
    PRICE_SET: 20,
    CASH_IN: 30,
    PARTIAL_REFUND: 40,
    CLOSE: 90
  };

  return (
    Number(priority[a.type] || 50) -
    Number(priority[b.type] || 50)
  );
}


function findAgencyReceivableNearestTransactionTHSV2_(
  rows,
  log
) {
  const sameTransaction =
    (rows || []).filter(function(row) {
      return (
        log.idTransaksi &&
        String(row.idTransaksi || '') ===
          String(log.idTransaksi || '')
      );
    });

  if (sameTransaction.length) {
    return sameTransaction[
      sameTransaction.length - 1
    ];
  }

  return (rows || []).length
    ? rows[rows.length - 1]
    : null;
}


/**
 * =========================================================
 * UNIT AUDIT ROW
 * =========================================================
 */

function buildAgencyReceivableUnitAuditRowTHSV2_(
  model,
  simulation
) {
  const summary =
    summarizeAgencyReceivableContributionsTHSV2_(
      simulation.contributions
    );

  return {
    idKavling: model.idKavling,
    blokNoKavling:
      model.blokNoKavling,
    type: model.type,
    luas: model.luas,

    buyerKey: model.buyerKey,
    buyerName: model.buyerName,

    openingReceivable:
      summary.openingReceivable,
    newBilling:
      summary.newBilling,
    positivePriceAdjustment:
      summary.positivePriceAdjustment,
    negativePriceAdjustment:
      summary.negativePriceAdjustment,
    cancellationRelief:
      summary.cancellationRelief,

    totalReceivableManaged:
      summary.totalReceivableManaged,

    grossCollection:
      summary.grossCollection,
    partialRefundOut:
      summary.partialRefundOut,
    cancellationRefundOut:
      summary.cancellationRefundOut,
    refundOut:
      summary.refundOut,
    netCashCollection:
      summary.netCashCollection,

    closingReceivableRaw:
      simulation.closingReceivableRaw,
    closingReceivable:
      simulation.closingReceivable,
    creditBalance:
      simulation.creditBalance,

    collectionRate:
      summary.collectionRate,

    dataConfidence:
      simulation.dataConfidence,

    warningCodes:
      simulation.warningCodes,

    eventCount:
      (model.events || []).length
  };
}


/**
 * =========================================================
 * GENERAL HELPERS
 * =========================================================
 */

function resolveAgencyReceivableIdentityTHSV2_(
  rawName,
  rosterRows
) {
  const agencyKey =
    normalizeAgencyReceivableKeyTHSV2_(
      rawName
    );

  if (!agencyKey) return null;

  const matched =
    (rosterRows || []).filter(function(row) {
      return (
        normalizeAgencyReceivableKeyTHSV2_(
          row.agencyKey ||
          row.agencyName ||
          row.agencyDisplayName
        ) === agencyKey
      );
    })[0];

  if (matched) {
    return {
      agencyId:
        matched.agencyId || '',
      agencyKey: agencyKey,
      agencyName:
        matched.agencyDisplayName ||
        matched.agencyName ||
        cleanAgencyReceivableNameTHSV2_(
          rawName
        )
    };
  }

  return {
    agencyId:
      'LEGACY::' + agencyKey,
    agencyKey: agencyKey,
    agencyName:
      cleanAgencyReceivableNameTHSV2_(
        rawName
      )
  };
}


function normalizeAgencyReceivableKeyTHSV2_(
  value
) {
  if (
    typeof normalizeAgencyKeyTHSV2_ ===
    'function'
  ) {
    return normalizeAgencyKeyTHSV2_(
      value
    );
  }

  const text =
    String(value || '')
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


function cleanAgencyReceivableNameTHSV2_(
  value
) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ');
}


function getAgencyReceivableDataStatusTHSV2_(
  coverage
) {
  if (
    Number(coverage || 0) >=
    AGENCY_RECEIVABLE_V2_CONFIG
      .COVERAGE_OFFICIAL
  ) {
    return 'OFFICIAL';
  }

  if (
    Number(coverage || 0) >=
    AGENCY_RECEIVABLE_V2_CONFIG
      .COVERAGE_WARNING_MIN
  ) {
    return 'OFFICIAL_WITH_WARNING';
  }

  return 'PARTIAL_DATA';
}


function compareAgencyReceivableNumberDescTHSV2_(
  a,
  b
) {
  return Number(b || 0) -
    Number(a || 0);
}


function compareAgencyReceivableNullableDescTHSV2_(
  a,
  b
) {
  const valueA =
    a === null
      ? Number.NEGATIVE_INFINITY
      : Number(a || 0);

  const valueB =
    b === null
      ? Number.NEGATIVE_INFINITY
      : Number(b || 0);

  return valueB - valueA;
}


function compareAgencyReceivableNameTHSV2_(
  a,
  b
) {
  return String(
    a.agencyName ||
    a.agencyKey ||
    ''
  ).localeCompare(
    String(
      b.agencyName ||
      b.agencyKey ||
      ''
    ),
    'id'
  );
}


function roundAgencyReceivableTHSV2_(
  value
) {
  const multiplier =
    Math.pow(
      10,
      AGENCY_RECEIVABLE_V2_CONFIG
        .ROUND_DECIMALS
    );

  return (
    Math.round(
      (
        Number(value || 0) +
        Number.EPSILON
      ) * multiplier
    ) / multiplier
  );
}


function parseAgencyReceivableTimestampTHSV2_(
  value
) {
  if (
    value === Number.NEGATIVE_INFINITY ||
    value === Number.POSITIVE_INFINITY
  ) {
    return value;
  }

  if (
    typeof value === 'number' &&
    isFinite(value)
  ) {
    return value;
  }

  if (
    Object.prototype.toString.call(value) ===
    '[object Date]'
  ) {
    return value.getTime();
  }

  const text =
    String(value || '').trim();

  if (!text) return 0;

  /*
   * IMPORTANT
   * Jangan langsung memakai
   * parseManagerialEventTimestampV2_().
   *
   * Parser Shared Managerial mengikuti kebutuhan filter
   * harian dan mengubah:
   *
   *   yyyy-MM-dd HH:mm:ss
   *
   * menjadi awal hari:
   *
   *   yyyy-MM-dd 00:00:00
   *
   * Receivable Engine membutuhkan urutan event presisi,
   * khususnya untuk mutasi keluar/masuk, revisi harga,
   * cash-in, dan refund yang terjadi pada tanggal sama.
   */

  const timezone =
    AGENCY_RECEIVABLE_V2_CONFIG.TIMEZONE;

  let match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?(?:\.(\d{1,3}))?$/
  );

  if (match) {
    const normalized =
      match[1] + '-' +
      match[2] + '-' +
      match[3] + ' ' +
      match[4] + ':' +
      match[5] + ':' +
      String(match[6] || '00')
        .padStart(2, '0');

    const milliseconds =
      Number(
        String(match[7] || '0')
          .padEnd(3, '0')
          .substring(0, 3)
      );

    try {
      return (
        Utilities.parseDate(
          normalized,
          timezone,
          'yyyy-MM-dd HH:mm:ss'
        ).getTime() +
        milliseconds
      );
    } catch (error) {
      // Continue to the next parser.
    }
  }

  match = text.match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (match) {
    try {
      return Utilities.parseDate(
        text,
        timezone,
        'yyyy-MM-dd'
      ).getTime();
    } catch (error) {
      // Continue to the next parser.
    }
  }

  match = text.match(
    /^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/
  );

  if (match) {
    const hasTime =
      match[4] !== undefined;

    const normalized =
      match[1] + '/' +
      match[2] + '/' +
      match[3] +
      (
        hasTime
          ? ' ' +
            match[4] + ':' +
            match[5] + ':' +
            String(match[6] || '00')
              .padStart(2, '0')
          : ''
      );

    try {
      return Utilities.parseDate(
        normalized,
        timezone,
        hasTime
          ? 'dd/MM/yyyy HH:mm:ss'
          : 'dd/MM/yyyy'
      ).getTime();
    } catch (error) {
      // Continue to the next parser.
    }
  }

  /*
   * ISO string yang sudah membawa zona waktu,
   * misalnya Z atau +07:00.
   */
  const nativeParsed =
    new Date(text);

  if (!isNaN(nativeParsed.getTime())) {
    return nativeParsed.getTime();
  }

  /*
   * Shared parser hanya menjadi fallback terakhir
   * untuk format lama yang tidak dikenali.
   */
  if (
    typeof parseManagerialEventTimestampV2_ ===
    'function'
  ) {
    return Number(
      parseManagerialEventTimestampV2_(
        text
      ) || 0
    );
  }

  return 0;
}


function formatAgencyReceivableDateTHSV2_(
  value
) {
  if (!value) return '';

  if (
    Object.prototype.toString.call(value) ===
    '[object Date]'
  ) {
    return Utilities.formatDate(
      value,
      AGENCY_RECEIVABLE_V2_CONFIG
        .TIMEZONE,
      'yyyy-MM-dd HH:mm:ss'
    );
  }

  return String(value);
}


function addDaysAgencyReceivableTHSV2_(
  date,
  days
) {
  const result = new Date(date);
  result.setDate(
    result.getDate() + days
  );
  return result;
}


function uniqueAgencyReceivableValuesTHSV2_(
  values
) {
  const map = {};
  const result = [];

  (values || []).forEach(function(value) {
    const text =
      String(value || '').trim();

    if (!text || map[text]) return;

    map[text] = true;
    result.push(text);
  });

  return result;
}


function extractAgencyReceivableLogValueTHSV2_(
  text,
  label
) {
  const source =
    String(text || '');

  const expression =
    new RegExp(
      label +
      '\\s*:\\s*([^|]+)',
      'i'
    );

  const match =
    source.match(expression);

  return match
    ? String(match[1] || '').trim()
    : '';
}


function parseAgencyReceivableBooleanTHSV2_(
  value,
  defaultValue
) {
  if (
    value === true ||
    value === false
  ) {
    return value;
  }

  const text =
    String(
      value === null ||
      value === undefined
        ? ''
        : value
    )
      .trim()
      .toLowerCase();

  if (!text) return defaultValue;

  return [
    'true',
    '1',
    'ya',
    'yes',
    'aktif',
    'active'
  ].indexOf(text) !== -1;
}


function createAgencyReceivableEmptyManagerialFiltersTHSV2_() {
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


function eventAgencyReceivableTestTHSV2_(
  type,
  date,
  identity,
  values
) {
  return Object.assign(
    {
      type: type,
      timestamp:
        parseAgencyReceivableTimestampTHSV2_(
          date
        ),
      date: date,
      identity: identity,
      explicit: true
    },
    values || {}
  );
}


/**
 * =========================================================
 * DEPENDENCY CHECK
 * =========================================================
 */

function assertAgencyReceivableDependenciesTHSV2_() {
  const missing = [];

  if (typeof getAllTransactions !== 'function') {
    missing.push('getAllTransactions');
  }

  if (typeof getMasterKavling !== 'function') {
    missing.push('getMasterKavling');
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
    missing.push(
      'classifyManagerialLedgerRowTHS_'
    );
  }

  if (
    typeof dedupeManagerialTransactionsV2_ !==
    'function'
  ) {
    missing.push(
      'dedupeManagerialTransactionsV2_'
    );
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
    missing.push(
      'buildManagerialCurrentPortfolioV2_'
    );
  }

  if (
    typeof isManagerialActiveMasterRowV2_ !==
    'function'
  ) {
    missing.push(
      'isManagerialActiveMasterRowV2_'
    );
  }

  if (
    typeof MANAGERIAL_LEDGER_CLASS_V2 ===
    'undefined'
  ) {
    missing.push('MANAGERIAL_LEDGER_CLASS_V2');
  }

  if (missing.length) {
    throw new Error(
      'Dependency Receivable Engine belum tersedia: ' +
      missing.join(', ')
    );
  }
}

