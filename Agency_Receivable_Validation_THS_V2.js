/**
 * =========================================================
 * Agency_Receivable_Validation_THS_V2.gs
 * STAGE 2E.1D.3 — RECONCILIATION & VALIDATION
 * =========================================================
 *
 * PURPOSE
 * Final data-integrity gate untuk:
 * - Agency Receivable Ranking Engine THS V2
 * - Contract 2E.1D.1-contract-v1
 * - Engine minimum 2E.1D-engine-v1.0.2
 *
 * ARCHITECTURE
 * - File validation baru dan terpisah.
 * - Tidak mengubah Backend Receivable Engine.
 * - Tidak mengubah Shared Managerial Engine.
 * - Tidak mengubah Dashboard Agency.
 * - Tidak menulis database.
 *
 * VALIDATION GROUPS
 * 1. Payload contract
 * 2. Period boundary matrix
 * 3. Cross-engine cash reconciliation
 * 4. Ranking and tie-break rules
 * 5. Full roster and privacy guard
 * 6. Final integrity gate
 *
 * =========================================================
 */

const AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG = {
  VERSION: '2E.1D.3-validation-v1',
  STAGE: '2E.1D.3',

  REQUIRED_CONTRACT_VERSION:
    '2E.1D.1-contract-v1',

  REQUIRED_ENGINE_PREFIX:
    '2E.1D-engine-v1.0.2',

  TOLERANCE_AMOUNT: 1,
  TOLERANCE_RATE: 0.01,

  OFFICIAL_COVERAGE: 100,
  WARNING_COVERAGE_MIN: 95,

  ALLOWED_METRICS: [
    'RECEIVABLE_OUTSTANDING',
    'COLLECTED_RECEIVABLE',
    'COLLECTION_RATE'
  ],

  ALLOWED_TEMPLATES: [
    'MANAGERIAL_TOP',
    'FULL_RANKING'
  ],

  SENSITIVE_FORBIDDEN_TEMPLATE:
    'PUBLIC_TOP_10',

  TIMEZONE: (
    typeof AGENCY_RECEIVABLE_V2_CONFIG !==
      'undefined' &&
    AGENCY_RECEIVABLE_V2_CONFIG.TIMEZONE
  )
    ? AGENCY_RECEIVABLE_V2_CONFIG.TIMEZONE
    : (Session.getScriptTimeZone() ||
       'Asia/Jakarta')
};


/**
 * =========================================================
 * FINAL PUBLIC TEST
 * =========================================================
 *
 * Jalankan sebagai final gate utama.
 */
function testAgencyReceivableFinalValidationTHSV2() {
  assertAgencyReceivableValidationDependenciesTHSV2_();

  const startedAt = new Date();

  const allPayload =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'FULL_RANKING',
      period: 'all',
      includeZeroRows: true
    });

  const last7Outstanding =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10
    });

  const last7Collected =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'COLLECTED_RECEIVABLE',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10
    });

  const last7Rate =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'COLLECTION_RATE',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10
    });

  const contractCheck =
    validateAgencyReceivableContractTHSV2_(
      allPayload
    );

  const allReconciliation =
    validateAgencyReceivableReconciliationTHSV2_(
      allPayload
    );

  const crossEngine =
    validateAgencyReceivableCrossEngineTHSV2_(
      allPayload,
      {
        filter: 'all'
      }
    );

  const rankingChecks = [
    validateAgencyReceivableRankingTHSV2_(
      last7Outstanding
    ),
    validateAgencyReceivableRankingTHSV2_(
      last7Collected
    ),
    validateAgencyReceivableRankingTHSV2_(
      last7Rate
    )
  ];

  const rosterAndPrivacy =
    validateAgencyReceivableRosterAndPrivacyTHSV2_(
      allPayload
    );

  const checks = [
    contractCheck,
    allReconciliation,
    crossEngine,
    rosterAndPrivacy
  ].concat(rankingChecks);

  const errors = [];
  const warnings = [];

  checks.forEach(function(check) {
    (check.errors || []).forEach(function(item) {
      errors.push(item);
    });

    (check.warnings || []).forEach(function(item) {
      warnings.push(item);
    });
  });

  const gateStatus =
    errors.length > 0
      ? 'FAIL'
      : (
          warnings.length > 0
            ? 'PASS_WITH_WARNING'
            : 'PASS'
        );

  const endedAt = new Date();

  const result = {
    success: errors.length === 0,
    gateStatus: gateStatus,

    stage:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .STAGE,

    validationVersion:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .VERSION,

    engineVersion:
      allPayload.metadata.version,

    contractVersion:
      allPayload.metadata.contractVersion,

    dataStatus:
      allPayload.metadata.dataStatus,

    historicalCoveragePercent:
      allPayload.summary
        .historicalCoveragePercent,

    executionMs:
      endedAt.getTime() -
      startedAt.getTime(),

    checks: checks.map(function(check) {
      return {
        name: check.name,
        success: check.success,
        errorCount:
          (check.errors || []).length,
        warningCount:
          (check.warnings || []).length
      };
    }),

    reconciliation: {
      equationDifference:
        allPayload.notes
          .reconciliation.difference,

      snapshotDifference:
        allPayload.notes
          .reconciliation
          .snapshotDifference,

      closingReceivable:
        allPayload.summary
          .closingReceivable,

      currentSnapshotOutstanding:
        allPayload.notes
          .reconciliation
          .currentSnapshotOutstanding
    },

    crossEngine: {
      grossCollection:
        crossEngine.details
          .receivableGrossCash,

      managerialGrossCash:
        crossEngine.details
          .managerialGrossCash,

      refundOut:
        crossEngine.details
          .receivableRefundOut,

      managerialRefundOut:
        crossEngine.details
          .managerialRefundOut,

      netCashCollection:
        crossEngine.details
          .receivableNetCash,

      managerialNetCash:
        crossEngine.details
          .managerialNetCash
    },

    errors: errors,
    warnings: warnings
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Final Receivable Validation gagal: ' +
      errors.join(' | ')
    );
  }

  return result;
}


/**
 * =========================================================
 * TEST 1 — PERIOD BOUNDARY MATRIX
 * =========================================================
 */
function testAgencyReceivablePeriodBoundaryMatrixTHSV2() {
  assertAgencyReceivableValidationDependenciesTHSV2_();

  const today = new Date();

  const customEnd =
    formatAgencyReceivableValidationDateTHSV2_(
      today
    );

  const customStart =
    formatAgencyReceivableValidationDateTHSV2_(
      addAgencyReceivableValidationDaysTHSV2_(
        today,
        -6
      )
    );

  const cases = [
    { period: 'all' },
    { period: 'today' },
    { period: 'yesterday' },
    { period: 'last7' },
    { period: 'last30' },
    { period: 'lastMonth' },
    {
      period: 'custom',
      startDate: customStart,
      endDate: customEnd
    }
  ];

  const results = cases.map(function(testCase) {
    const payload =
      getAgencyReceivableRankingPayloadTHSV2({
        metric: 'RECEIVABLE_OUTSTANDING',
        template: 'FULL_RANKING',
        period: testCase.period,
        startDate:
          testCase.startDate || '',
        endDate:
          testCase.endDate || '',
        includeZeroRows: true
      });

    const expectedRange =
      getDashboardDateRange_({
        filter: testCase.period,
        startDate:
          testCase.startDate || '',
        endDate:
          testCase.endDate || ''
      });

    const expectedStart =
      expectedRange.start
        ? formatAgencyReceivableValidationDateTHSV2_(
            expectedRange.start
          )
        : '';

    const expectedEnd =
      expectedRange.end
        ? formatAgencyReceivableValidationDateTHSV2_(
            addAgencyReceivableValidationDaysTHSV2_(
              expectedRange.end,
              -1
            )
          )
        : '';

    const errors = [];

    if (
      payload.scope.startDate !==
      expectedStart
    ) {
      errors.push(
        'startDate expected ' +
        expectedStart +
        ', actual ' +
        payload.scope.startDate
      );
    }

    if (
      payload.scope.endDate !==
      expectedEnd
    ) {
      errors.push(
        'endDate expected ' +
        expectedEnd +
        ', actual ' +
        payload.scope.endDate
      );
    }

    const reconciliation =
      validateAgencyReceivableReconciliationTHSV2_(
        payload
      );

    errors.push.apply(
      errors,
      reconciliation.errors || []
    );

    if (testCase.period === 'all') {
      if (
        Number(
          payload.summary
            .openingReceivable || 0
        ) !== 0
      ) {
        errors.push(
          'Period all wajib memiliki Opening Receivable Rp0.'
        );
      }

      if (
        payload.notes.reconciliation
          .snapshotComparable !== true
      ) {
        errors.push(
          'Period all wajib comparable dengan current snapshot.'
        );
      }
    } else {
      if (
        payload.notes.reconciliation
          .snapshotComparable !== false
      ) {
        errors.push(
          testCase.period +
          ' tidak boleh dianggap comparable dengan current snapshot.'
        );
      }

      if (
        payload.notes.reconciliation
          .snapshotDifference !== null
      ) {
        errors.push(
          testCase.period +
          ' snapshotDifference wajib null.'
        );
      }
    }

    return {
      period: testCase.period,
      periodLabel:
        payload.scope.periodLabel,
      startDate:
        payload.scope.startDate,
      endDate:
        payload.scope.endDate,
      equationDifference:
        payload.notes.reconciliation
          .difference,
      success: errors.length === 0,
      errors: errors
    };
  });

  const failed =
    results.filter(function(row) {
      return !row.success;
    });

  const result = {
    success: failed.length === 0,
    test:
      'AGENCY_RECEIVABLE_PERIOD_BOUNDARY_MATRIX',
    validationVersion:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .VERSION,
    totalCase: results.length,
    passed:
      results.length - failed.length,
    failed: failed.length,
    results: results
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Period Boundary Matrix gagal: ' +
      failed.map(function(row) {
        return (
          row.period +
          ': ' +
          row.errors.join(', ')
        );
      }).join(' | ')
    );
  }

  return result;
}


/**
 * =========================================================
 * TEST 2 — CROSS ENGINE RECONCILIATION
 * =========================================================
 *
 * Receivable Engine wajib memakai angka kas yang sama dengan
 * Shared Managerial Engine:
 * - Gross Cash In
 * - Refund Out
 * - Net Cash
 */
function testAgencyReceivableCrossEngineReconciliationTHSV2() {
  assertAgencyReceivableValidationDependenciesTHSV2_();

  const today = new Date();

  const customEnd =
    formatAgencyReceivableValidationDateTHSV2_(
      today
    );

  const customStart =
    formatAgencyReceivableValidationDateTHSV2_(
      addAgencyReceivableValidationDaysTHSV2_(
        today,
        -6
      )
    );

  const cases = [
    {
      period: 'all',
      managerial: {
        filter: 'all'
      }
    },
    {
      period: 'last7',
      managerial: {
        filter: 'last7'
      }
    },
    {
      period: 'custom',
      startDate: customStart,
      endDate: customEnd,
      managerial: {
        filter: 'custom',
        startDate: customStart,
        endDate: customEnd
      }
    }
  ];

  const results = cases.map(function(testCase) {
    const receivable =
      getAgencyReceivableRankingPayloadTHSV2({
        metric: 'RECEIVABLE_OUTSTANDING',
        template: 'FULL_RANKING',
        period: testCase.period,
        startDate:
          testCase.startDate || '',
        endDate:
          testCase.endDate || '',
        includeZeroRows: true
      });

    const validation =
      validateAgencyReceivableCrossEngineTHSV2_(
        receivable,
        testCase.managerial
      );

    return {
      period: testCase.period,
      success: validation.success,
      details: validation.details,
      errors: validation.errors
    };
  });

  const failed =
    results.filter(function(row) {
      return !row.success;
    });

  const result = {
    success: failed.length === 0,
    test:
      'AGENCY_RECEIVABLE_CROSS_ENGINE_RECONCILIATION',
    validationVersion:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .VERSION,
    totalCase: results.length,
    passed:
      results.length - failed.length,
    failed: failed.length,
    results: results
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Cross Engine Reconciliation gagal: ' +
      failed.map(function(row) {
        return (
          row.period +
          ': ' +
          row.errors.join(', ')
        );
      }).join(' | ')
    );
  }

  return result;
}


/**
 * =========================================================
 * TEST 3 — RANKING RULES
 * =========================================================
 */
function testAgencyReceivableRankingRulesTHSV2() {
  assertAgencyReceivableValidationDependenciesTHSV2_();

  const metrics =
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .ALLOWED_METRICS;

  const results = metrics.map(function(metric) {
    const payload =
      getAgencyReceivableRankingPayloadTHSV2({
        metric: metric,
        template: 'FULL_RANKING',
        period: 'last7',
        includeZeroRows: true
      });

    const validation =
      validateAgencyReceivableRankingTHSV2_(
        payload
      );

    return {
      metric: metric,
      rowCount:
        payload.rows.length,
      success:
        validation.success,
      errors:
        validation.errors,
      warnings:
        validation.warnings
    };
  });

  const failed =
    results.filter(function(row) {
      return !row.success;
    });

  const result = {
    success: failed.length === 0,
    test:
      'AGENCY_RECEIVABLE_RANKING_RULES',
    validationVersion:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .VERSION,
    totalMetric: results.length,
    passed:
      results.length - failed.length,
    failed: failed.length,
    results: results
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Ranking Rules gagal: ' +
      failed.map(function(row) {
        return (
          row.metric +
          ': ' +
          row.errors.join(', ')
        );
      }).join(' | ')
    );
  }

  return result;
}


/**
 * =========================================================
 * TEST 4 — PRIVACY & FULL ROSTER
 * =========================================================
 */
function testAgencyReceivablePrivacyAndRosterTHSV2() {
  assertAgencyReceivableValidationDependenciesTHSV2_();

  const fullPayload =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'FULL_RANKING',
      period: 'all',
      includeZeroRows: true
    });

  const validation =
    validateAgencyReceivableRosterAndPrivacyTHSV2_(
      fullPayload
    );

  const forbiddenRequest =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template:
        AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
          .SENSITIVE_FORBIDDEN_TEMPLATE,
      period: 'last7',
      topLimit: 10
    });

  const errors =
    (validation.errors || []).slice();

  const warnings =
    (validation.warnings || []).slice();

  if (
    forbiddenRequest.scope.template ===
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .SENSITIVE_FORBIDDEN_TEMPLATE
  ) {
    errors.push(
      'Receivable data tidak boleh memakai PUBLIC_TOP_10.'
    );
  }

  if (
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .ALLOWED_TEMPLATES
      .indexOf(
        forbiddenRequest.scope.template
      ) === -1
  ) {
    errors.push(
      'Fallback template tidak aman: ' +
      forbiddenRequest.scope.template
    );
  }

  const result = {
    success: errors.length === 0,
    test:
      'AGENCY_RECEIVABLE_PRIVACY_AND_ROSTER',
    validationVersion:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .VERSION,

    fullRankingRowCount:
      fullPayload.rows.length,

    rosterSource:
      fullPayload.metadata.rosterSource,

    requestedForbiddenTemplate:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .SENSITIVE_FORBIDDEN_TEMPLATE,

    resolvedSafeTemplate:
      forbiddenRequest.scope.template,

    errors: errors,
    warnings: warnings
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Privacy & Roster Validation gagal: ' +
      errors.join(' | ')
    );
  }

  return result;
}


/**
 * =========================================================
 * LIGHTWEIGHT INTEGRITY GATE
 * =========================================================
 *
 * Dapat dipakai page baru nanti untuk menampilkan:
 * PASS / PASS_WITH_WARNING / FAIL
 *
 * Tidak menjalankan seluruh period matrix.
 */
function getAgencyReceivableIntegrityGateTHSV2(
  filterPayload
) {
  assertAgencyReceivableValidationDependenciesTHSV2_();

  const filters =
    filterPayload || {
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10
    };

  const payload =
    getAgencyReceivableRankingPayloadTHSV2(
      filters
    );

  const contract =
    validateAgencyReceivableContractTHSV2_(
      payload
    );

  const reconciliation =
    validateAgencyReceivableReconciliationTHSV2_(
      payload
    );

  const ranking =
    validateAgencyReceivableRankingTHSV2_(
      payload
    );

  const errors = []
    .concat(contract.errors || [])
    .concat(reconciliation.errors || [])
    .concat(ranking.errors || []);

  const warnings = []
    .concat(contract.warnings || [])
    .concat(reconciliation.warnings || [])
    .concat(ranking.warnings || []);

  const gateStatus =
    errors.length
      ? 'FAIL'
      : (
          warnings.length
            ? 'PASS_WITH_WARNING'
            : 'PASS'
        );

  return {
    success: errors.length === 0,
    gateStatus: gateStatus,

    stage:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .STAGE,

    validationVersion:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .VERSION,

    engineVersion:
      payload.metadata.version,

    dataStatus:
      payload.metadata.dataStatus,

    periodLabel:
      payload.scope.periodLabel,

    historicalCoveragePercent:
      payload.summary
        .historicalCoveragePercent,

    equationDifference:
      payload.notes.reconciliation
        .difference,

    snapshotDifference:
      payload.notes.reconciliation
        .snapshotDifference,

    warningCount:
      warnings.length,

    errorCount:
      errors.length,

    warnings: warnings,
    errors: errors
  };
}


/**
 * Preview integrity gate.
 */
function previewAgencyReceivableIntegrityGateTHSV2() {
  const result =
    getAgencyReceivableIntegrityGateTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10
    });

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;
}


/**
 * =========================================================
 * INTERNAL — CONTRACT VALIDATION
 * =========================================================
 */

function validateAgencyReceivableContractTHSV2_(
  payload
) {
  const errors = [];
  const warnings = [];

  if (!payload || typeof payload !== 'object') {
    return {
      name: 'PAYLOAD_CONTRACT',
      success: false,
      errors: [
        'Payload Receivable tidak tersedia.'
      ],
      warnings: []
    };
  }

  [
    'metadata',
    'scope',
    'summary',
    'rows',
    'notes'
  ].forEach(function(key) {
    if (
      payload[key] === null ||
      payload[key] === undefined
    ) {
      errors.push(
        'Payload key wajib tidak tersedia: ' +
        key
      );
    }
  });

  if (
    payload.metadata.contractVersion !==
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .REQUIRED_CONTRACT_VERSION
  ) {
    errors.push(
      'Contract version expected ' +
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .REQUIRED_CONTRACT_VERSION +
      ', actual ' +
      payload.metadata.contractVersion
    );
  }

  if (
    String(payload.metadata.version || '')
      .indexOf(
        AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
          .REQUIRED_ENGINE_PREFIX
      ) !== 0
  ) {
    errors.push(
      'Engine minimum expected ' +
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .REQUIRED_ENGINE_PREFIX +
      ', actual ' +
      payload.metadata.version
    );
  }

  if (payload.metadata.readOnly !== true) {
    errors.push(
      'Receivable Engine wajib readOnly = true.'
    );
  }

  if (
    payload.scope.financeBasis !==
    'APPROVED'
  ) {
    errors.push(
      'Finance basis wajib APPROVED.'
    );
  }

  if (
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .ALLOWED_METRICS
      .indexOf(payload.scope.metric) === -1
  ) {
    errors.push(
      'Metric tidak diizinkan: ' +
      payload.scope.metric
    );
  }

  if (
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .ALLOWED_TEMPLATES
      .indexOf(payload.scope.template) === -1
  ) {
    errors.push(
      'Template tidak diizinkan: ' +
      payload.scope.template
    );
  }

  if (
    payload.scope.template ===
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .SENSITIVE_FORBIDDEN_TEMPLATE
  ) {
    errors.push(
      'Receivable data tidak boleh memakai PUBLIC_TOP_10.'
    );
  }

  if (!Array.isArray(payload.rows)) {
    errors.push(
      'Payload rows wajib berupa array.'
    );
  }

  if (
    !payload.notes ||
    !payload.notes.reconciliation ||
    !payload.notes.dataQuality ||
    !payload.notes.validation
  ) {
    errors.push(
      'Notes reconciliation, dataQuality, dan validation wajib tersedia.'
    );
  }

  if (
    payload.notes &&
    payload.notes.validation &&
    payload.notes.validation.success !== true
  ) {
    errors.push(
      'Internal engine validation tidak lulus.'
    );
  }

  const coverage =
    Number(
      payload.summary
        .historicalCoveragePercent || 0
    );

  if (
    coverage <
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .WARNING_COVERAGE_MIN
  ) {
    errors.push(
      'Historical coverage di bawah 95%: ' +
      coverage +
      '%.'
    );
  } else if (
    coverage <
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .OFFICIAL_COVERAGE
  ) {
    warnings.push(
      'Historical coverage belum 100%: ' +
      coverage +
      '%.'
    );
  }

  if (
    payload.metadata.dataStatus ===
    'PARTIAL_DATA'
  ) {
    errors.push(
      'Data status masih PARTIAL_DATA.'
    );
  }

  if (
    payload.metadata.dataStatus ===
    'OFFICIAL_WITH_WARNING'
  ) {
    warnings.push(
      'Data status OFFICIAL_WITH_WARNING.'
    );
  }

  (payload.notes.warnings || [])
    .forEach(function(item) {
      const severity =
        String(item.severity || '')
          .toUpperCase();

      if (severity === 'ERROR') {
        errors.push(
          item.code +
          ': ' +
          item.message
        );
      } else {
        warnings.push(
          item.code +
          ': ' +
          item.message
        );
      }
    });

  return {
    name: 'PAYLOAD_CONTRACT',
    success: errors.length === 0,
    errors: errors,
    warnings: warnings
  };
}


/**
 * =========================================================
 * INTERNAL — RECONCILIATION VALIDATION
 * =========================================================
 */

function validateAgencyReceivableReconciliationTHSV2_(
  payload
) {
  const errors = [];
  const warnings = [];

  const summary =
    payload.summary || {};

  const reconciliation =
    payload.notes.reconciliation || {};

  const expectedManaged =
    roundAgencyReceivableValidationTHSV2_(
      Number(summary.openingReceivable || 0) +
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

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Total Piutang Dikelola',
    expectedManaged,
    Number(
      summary.totalReceivableManaged || 0
    )
  );

  const expectedRefund =
    roundAgencyReceivableValidationTHSV2_(
      Number(summary.partialRefundOut || 0) +
      Number(
        summary.cancellationRefundOut || 0
      )
    );

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Total Refund Out',
    expectedRefund,
    Number(summary.refundOut || 0)
  );

  const expectedNetCash =
    roundAgencyReceivableValidationTHSV2_(
      Number(summary.grossCollection || 0) -
      Number(summary.refundOut || 0)
    );

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Net Cash Collection',
    expectedNetCash,
    Number(
      summary.netCashCollection || 0
    )
  );

  const expectedEquationClosing =
    roundAgencyReceivableValidationTHSV2_(
      Number(summary.openingReceivable || 0) +
      Number(summary.newBilling || 0) +
      Number(
        summary.positivePriceAdjustment || 0
      ) -
      Number(
        summary.negativePriceAdjustment || 0
      ) -
      Number(summary.grossCollection || 0) +
      Number(summary.partialRefundOut || 0) -
      Number(
        summary.cancellationRelief || 0
      )
    );

  const expectedComputedClosing =
    roundAgencyReceivableValidationTHSV2_(
      Number(summary.closingReceivable || 0) -
      Number(summary.creditBalance || 0)
    );

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Opening + Movement - Collection',
    expectedEquationClosing,
    Number(
      reconciliation
        .openingPlusMovementMinusCollection ||
      0
    )
  );

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Computed Closing Receivable',
    expectedComputedClosing,
    Number(
      reconciliation
        .computedClosingReceivable || 0
    )
  );

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Equation Difference',
    0,
    Number(reconciliation.difference || 0)
  );

  if (
    reconciliation.snapshotComparable === true
  ) {
    assertAgencyReceivableValidationAmountTHSV2_(
      errors,
      'Snapshot Difference',
      0,
      Number(
        reconciliation.snapshotDifference || 0
      )
    );
  }

  if (
    Number(summary.closingReceivable || 0) < 0
  ) {
    errors.push(
      'Closing Receivable tidak boleh negatif.'
    );
  }

  if (
    Number(summary.creditBalance || 0) < 0
  ) {
    errors.push(
      'Credit Balance tidak boleh negatif.'
    );
  }

  const expectedRate =
    Number(
      summary.totalReceivableManaged || 0
    ) > 0
      ? roundAgencyReceivableValidationTHSV2_(
          (
            Math.min(
              Math.max(
                Number(
                  summary.netCashCollection || 0
                ),
                0
              ),
              Number(
                summary.totalReceivableManaged || 0
              )
            ) /
            Number(
              summary.totalReceivableManaged || 0
            )
          ) * 100
        )
      : null;

  if (expectedRate === null) {
    if (summary.collectionRate !== null) {
      errors.push(
        'Collection Rate wajib null saat denominator nol.'
      );
    }
  } else if (
    Math.abs(
      expectedRate -
      Number(summary.collectionRate || 0)
    ) >
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .TOLERANCE_RATE
  ) {
    errors.push(
      'Overall Collection Rate expected ' +
      expectedRate +
      ', actual ' +
      summary.collectionRate
    );
  }

  return {
    name: 'RECONCILIATION',
    success: errors.length === 0,
    errors: errors,
    warnings: warnings
  };
}


/**
 * =========================================================
 * INTERNAL — CROSS ENGINE VALIDATION
 * =========================================================
 */

function validateAgencyReceivableCrossEngineTHSV2_(
  receivablePayload,
  managerialFilters
) {
  const errors = [];
  const warnings = [];

  const managerial =
    getManagerialExportPayloadTHS(
      managerialFilters || {
        filter: 'all'
      }
    );

  const periodSummary =
    managerial.summary &&
    managerial.summary.period
      ? managerial.summary.period
      : {};

  const currentSummary =
    managerial.summary &&
    managerial.summary.current
      ? managerial.summary.current
      : {};

  const details = {
    receivableGrossCash:
      Number(
        receivablePayload.summary
          .grossCollection || 0
      ),

    managerialGrossCash:
      Number(
        periodSummary.grossCashIn || 0
      ),

    receivableRefundOut:
      Number(
        receivablePayload.summary
          .refundOut || 0
      ),

    managerialRefundOut:
      Number(
        periodSummary.refundOut || 0
      ),

    receivableNetCash:
      Number(
        receivablePayload.summary
          .netCashCollection || 0
      ),

    managerialNetCash:
      Number(
        periodSummary.netCash || 0
      ),

    receivableClosing:
      Number(
        receivablePayload.summary
          .closingReceivable || 0
      ),

    managerialCurrentOutstanding:
      Number(
        currentSummary
          .totalOutstandingEstimate || 0
      )
  };

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Gross Cash Cross Engine',
    details.managerialGrossCash,
    details.receivableGrossCash
  );

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Refund Out Cross Engine',
    details.managerialRefundOut,
    details.receivableRefundOut
  );

  assertAgencyReceivableValidationAmountTHSV2_(
    errors,
    'Net Cash Cross Engine',
    details.managerialNetCash,
    details.receivableNetCash
  );

  if (
    receivablePayload.scope.period === 'all'
  ) {
    assertAgencyReceivableValidationAmountTHSV2_(
      errors,
      'Current Outstanding Cross Engine',
      details.managerialCurrentOutstanding,
      details.receivableClosing
    );
  }

  return {
    name: 'CROSS_ENGINE_CASH',
    success: errors.length === 0,
    details: details,
    errors: errors,
    warnings: warnings
  };
}


/**
 * =========================================================
 * INTERNAL — RANKING VALIDATION
 * =========================================================
 */

function validateAgencyReceivableRankingTHSV2_(
  payload
) {
  const errors = [];
  const warnings = [];

  const metric =
    payload.scope.metric;

  const rows =
    payload.rows || [];

  const agencyKeys = {};

  rows.forEach(function(row, index) {
    if (
      Number(row.rank || 0) !==
      index + 1
    ) {
      errors.push(
        'Rank tidak sequential pada index ' +
        index +
        '.'
      );
    }

    if (!row.agencyKey) {
      errors.push(
        'Agency Key kosong pada rank ' +
        row.rank +
        '.'
      );
    }

    if (agencyKeys[row.agencyKey]) {
      errors.push(
        'Duplicate Agency Key: ' +
        row.agencyKey
      );
    }

    agencyKeys[row.agencyKey] = true;

    const expectedValue =
      getAgencyReceivableMetricValueTHSV2_(
        row,
        metric
      );

    if (
      expectedValue === Number.NEGATIVE_INFINITY
    ) {
      if (row.rankValue !== Number.NEGATIVE_INFINITY) {
        errors.push(
          'Rank value null tidak sesuai untuk ' +
          row.agencyName
        );
      }
    } else if (
      Math.abs(
        Number(row.rankValue || 0) -
        Number(expectedValue || 0)
      ) >
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .TOLERANCE_AMOUNT
    ) {
      errors.push(
        'Rank value tidak sesuai untuk ' +
        row.agencyName
      );
    }

    if (
      metric === 'COLLECTION_RATE' &&
      (
        row.collectionRate === null ||
        Number(
          row.totalReceivableManaged || 0
        ) <= 0
      )
    ) {
      errors.push(
        'Collection Rate ranking memuat denominator nol: ' +
        row.agencyName
      );
    }

    if (
      Number(row.closingReceivable || 0) < 0
    ) {
      errors.push(
        'Closing Receivable negatif: ' +
        row.agencyName
      );
    }

    if (
      Number(row.creditBalance || 0) < 0
    ) {
      errors.push(
        'Credit Balance negatif: ' +
        row.agencyName
      );
    }

    if (index > 0) {
      const previous =
        rows[index - 1];

      const orderResult =
        compareAgencyReceivableRowsTHSV2_(
          previous,
          row,
          metric
        );

      if (orderResult > 0) {
        errors.push(
          'Urutan ranking tidak sesuai antara ' +
          previous.agencyName +
          ' dan ' +
          row.agencyName +
          '.'
        );
      }
    }
  });

  return {
    name:
      'RANKING_' + metric,
    success: errors.length === 0,
    errors: errors,
    warnings: warnings
  };
}


/**
 * =========================================================
 * INTERNAL — ROSTER & PRIVACY
 * =========================================================
 */

function validateAgencyReceivableRosterAndPrivacyTHSV2_(
  fullPayload
) {
  const errors = [];
  const warnings = [];

  const roster =
    getAgencyReceivableRosterTHSV2_();

  const rosterKeys = {};

  (roster.rows || []).forEach(function(row) {
    const key =
      normalizeAgencyReceivableKeyTHSV2_(
        row.agencyKey ||
        row.agencyName ||
        row.agencyDisplayName
      );

    if (key) rosterKeys[key] = true;
  });

  const payloadKeys = {};

  (fullPayload.rows || []).forEach(
    function(row) {
      if (row.agencyKey) {
        payloadKeys[row.agencyKey] = true;
      }
    }
  );

  Object.keys(rosterKeys)
    .forEach(function(key) {
      if (!payloadKeys[key]) {
        errors.push(
          'Agency roster hilang dari Full Ranking: ' +
          key
        );
      }
    });

  if (
    fullPayload.scope.template !==
    'FULL_RANKING'
  ) {
    errors.push(
      'Roster validation wajib memakai FULL_RANKING.'
    );
  }

  if (
    fullPayload.metadata.readOnly !== true
  ) {
    errors.push(
      'Payload receivable tidak read-only.'
    );
  }

  if (
    fullPayload.scope.template ===
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .SENSITIVE_FORBIDDEN_TEMPLATE
  ) {
    errors.push(
      'Data piutang tidak boleh memakai PUBLIC_TOP_10.'
    );
  }

  if (
    fullPayload.metadata.rosterSource !==
    'MASTER_AGENCY'
  ) {
    warnings.push(
      'Roster source bukan MASTER_AGENCY: ' +
      fullPayload.metadata.rosterSource
    );
  }

  return {
    name: 'ROSTER_AND_PRIVACY',
    success: errors.length === 0,
    errors: errors,
    warnings: warnings,
    rosterCount:
      Object.keys(rosterKeys).length,
    payloadAgencyCount:
      Object.keys(payloadKeys).length
  };
}


/**
 * =========================================================
 * INTERNAL — ASSERTIONS
 * =========================================================
 */

function assertAgencyReceivableValidationAmountTHSV2_(
  errors,
  label,
  expected,
  actual
) {
  const difference =
    Math.abs(
      Number(expected || 0) -
      Number(actual || 0)
    );

  if (
    difference >
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .TOLERANCE_AMOUNT
  ) {
    errors.push(
      label +
      ' expected ' +
      expected +
      ', actual ' +
      actual +
      ', difference ' +
      difference
    );
  }
}


function roundAgencyReceivableValidationTHSV2_(
  value
) {
  return (
    Math.round(
      (
        Number(value || 0) +
        Number.EPSILON
      ) * 100
    ) / 100
  );
}


function formatAgencyReceivableValidationDateTHSV2_(
  date
) {
  return Utilities.formatDate(
    date,
    AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
      .TIMEZONE,
    'yyyy-MM-dd'
  );
}


function addAgencyReceivableValidationDaysTHSV2_(
  date,
  days
) {
  const result = new Date(date);

  result.setDate(
    result.getDate() +
    Number(days || 0)
  );

  return result;
}


/**
 * =========================================================
 * DEPENDENCY CHECK
 * =========================================================
 */

function assertAgencyReceivableValidationDependenciesTHSV2_() {
  const required = [
    'getAgencyReceivableRankingPayloadTHSV2',
    'getAgencyReceivableRosterTHSV2_',
    'getAgencyReceivableMetricValueTHSV2_',
    'compareAgencyReceivableRowsTHSV2_',
    'getManagerialExportPayloadTHS',
    'getDashboardDateRange_'
  ];

  const missing = [];

  required.forEach(function(functionName) {
    if (
      typeof this[functionName] !==
      'function'
    ) {
      missing.push(functionName);
    }
  }, this);

  if (missing.length) {
    throw new Error(
      'Dependency Validation Receivable belum tersedia: ' +
      missing.join(', ')
    );
  }

  if (
    typeof AGENCY_RECEIVABLE_V2_CONFIG ===
    'undefined'
  ) {
    throw new Error(
      'AGENCY_RECEIVABLE_V2_CONFIG belum tersedia.'
    );
  }
}
