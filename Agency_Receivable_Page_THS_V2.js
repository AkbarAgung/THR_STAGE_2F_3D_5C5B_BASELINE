/**
 * =========================================================
 * Agency_Receivable_Page_THS_V2.gs
 * STAGE 2E.1D.4B — BACKEND PAGE ADAPTER & API ENDPOINT
 * =========================================================
 *
 * PURPOSE
 * Adapter read-only untuk Dedicated Receivable & Collection Page.
 *
 * LOCKED RULES
 * - Dashboard Agency tidak diubah.
 * - Backend Receivable Engine tidak diubah.
 * - Validation Layer tidak diubah.
 * - Finance basis hanya APPROVED.
 * - Mutasi bukan cash baru.
 * - Pending bukan collection.
 * - Refund mengurangi net collection.
 * - PUBLIC_TOP_10 dilarang.
 * - Collection Rate denominator nol = null.
 * - Semua perhitungan berasal dari backend.
 * - Frontend hanya merender.
 *
 * ARCHITECTURE
 * Frontend
 *   -> getAgencyReceivablePageDataTHSV2()
 *   -> Agency Receivable Engine v1.0.2 (dipanggil satu kali)
 *   -> Validation helpers 2E.1D.3 pada payload yang sama
 *   -> Page payload siap render
 *
 * IMPORTANT
 * Adapter tidak memanggil getAgencyReceivableIntegrityGateTHSV2()
 * karena public gate tersebut membangun ulang engine payload.
 * Agar database hanya dibaca satu kali per request, adapter menjalankan
 * validator internal yang sudah dikunci terhadap payload yang sama.
 *
 * =========================================================
 */

const AGENCY_RECEIVABLE_PAGE_V2_CONFIG = {
  VERSION: '2E.1D.4B-page-adapter-v1',
  STAGE: '2E.1D.4B',

  PAGE_ID: 'receivable-collection',
  PAGE_TITLE: 'Piutang & Collection Agency',
  PAGE_SUBTITLE:
    'Monitoring piutang yang dikelola agency, penerimaan pembayaran, sisa kewajiban, dan efektivitas penagihan berdasarkan Finance Approved.',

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

  FORBIDDEN_TEMPLATE: 'PUBLIC_TOP_10'
};


/**
 * =========================================================
 * PUBLIC PAGE ENDPOINT
 * =========================================================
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
function getAgencyReceivablePageDataTHSV2(filterPayload) {
  assertAgencyReceivablePageDependenciesTHSV2_();

  const filters =
    normalizeAgencyReceivablePageFiltersTHSV2_(
      filterPayload || {}
    );

  // Engine hanya dipanggil satu kali per page request.
  const enginePayload =
    getAgencyReceivableRankingPayloadTHSV2(
      filters
    );

  // Validation Layer tetap dipakai tanpa mengubah file locked.
  const integrity =
    buildAgencyReceivablePageIntegrityTHSV2_(
      enginePayload
    );

  const rankingVisible =
    integrity.gateStatus !== 'FAIL';

  const rankings = rankingVisible
    ? (enginePayload.rows || [])
    : [];

  const unitRows = (
    rankingVisible &&
    filters.includeUnitRows
  )
    ? (enginePayload.unitRows || [])
    : [];

  const summary =
    enginePayload.summary || {};

  return {
    success: integrity.success,

    metadata: Object.assign(
      {},
      enginePayload.metadata || {},
      {
        pageAdapter:
          'Agency Receivable Dedicated Page Adapter THS V2',
        pageVersion:
          AGENCY_RECEIVABLE_PAGE_V2_CONFIG.VERSION,
        pageStage:
          AGENCY_RECEIVABLE_PAGE_V2_CONFIG.STAGE,
        pageId:
          AGENCY_RECEIVABLE_PAGE_V2_CONFIG.PAGE_ID
      }
    ),

    scope: enginePayload.scope || {},
    integrity: integrity,
    summary: summary,
    rankings: rankings,
    unitRows: unitRows,

    notes: {
      definitions:
        (enginePayload.notes &&
         enginePayload.notes.definitions) || [],

      warnings:
        (enginePayload.notes &&
         enginePayload.notes.warnings) || [],

      dataQuality:
        (enginePayload.notes &&
         enginePayload.notes.dataQuality) || {},

      reconciliation:
        (enginePayload.notes &&
         enginePayload.notes.reconciliation) || {},

      validation:
        (enginePayload.notes &&
         enginePayload.notes.validation) || {}
    },

    ui: buildAgencyReceivablePageUiTHSV2_(
      enginePayload,
      integrity,
      rankings
    )
  };
}


/**
 * =========================================================
 * PAGE INTEGRITY — SINGLE PAYLOAD
 * =========================================================
 * Menjalankan kontrak, reconciliation, dan ranking validation
 * terhadap payload engine yang sama.
 */
function buildAgencyReceivablePageIntegrityTHSV2_(
  payload
) {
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

  const gateStatus = errors.length
    ? 'FAIL'
    : (
        warnings.length
          ? 'PASS_WITH_WARNING'
          : 'PASS'
      );

  const metadata = payload.metadata || {};
  const scope = payload.scope || {};
  const summary = payload.summary || {};
  const notes = payload.notes || {};
  const reconciliationNote =
    notes.reconciliation || {};

  return {
    success: errors.length === 0,
    gateStatus: gateStatus,

    stage:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .STAGE,

    validationVersion:
      AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG
        .VERSION,

    engineVersion: metadata.version || '',
    dataStatus: metadata.dataStatus || '',
    periodLabel: scope.periodLabel || '',

    historicalCoveragePercent:
      Number(
        summary.historicalCoveragePercent || 0
      ),

    equationDifference:
      Number(
        reconciliationNote.difference || 0
      ),

    snapshotDifference:
      reconciliationNote.snapshotDifference === null ||
      reconciliationNote.snapshotDifference === undefined
        ? null
        : Number(
            reconciliationNote.snapshotDifference || 0
          ),

    warningCount: warnings.length,
    errorCount: errors.length,
    warnings: warnings,
    errors: errors,

    checks: [
      summarizeAgencyReceivablePageCheckTHSV2_(
        contract
      ),
      summarizeAgencyReceivablePageCheckTHSV2_(
        reconciliation
      ),
      summarizeAgencyReceivablePageCheckTHSV2_(
        ranking
      )
    ]
  };
}


/**
 * =========================================================
 * UI CONTRACT
 * =========================================================
 * Hanya label dan state render. Tidak menghitung ulang nilai bisnis.
 */
function buildAgencyReceivablePageUiTHSV2_(
  payload,
  integrity,
  rankings
) {
  const scope = payload.scope || {};
  const summary = payload.summary || {};
  const rows = rankings || [];

  const denominatorZero =
    Number(summary.totalReceivableManaged || 0) <= 0;

  let statusTone = 'success';
  let statusLabel = 'Data tervalidasi';

  if (integrity.gateStatus === 'PASS_WITH_WARNING') {
    statusTone = 'warning';
    statusLabel = 'Data tervalidasi dengan catatan';
  }

  if (integrity.gateStatus === 'FAIL') {
    statusTone = 'error';
    statusLabel = 'Data belum lolos validasi';
  }

  let emptyState = '';

  if (integrity.gateStatus === 'FAIL') {
    emptyState = 'VALIDATION_FAILED';
  } else if (!rows.length) {
    emptyState = 'NO_RANKING_DATA';
  }

  return {
    pageId:
      AGENCY_RECEIVABLE_PAGE_V2_CONFIG.PAGE_ID,

    pageTitle:
      AGENCY_RECEIVABLE_PAGE_V2_CONFIG.PAGE_TITLE,

    pageSubtitle:
      AGENCY_RECEIVABLE_PAGE_V2_CONFIG.PAGE_SUBTITLE,

    metric: scope.metric || '',
    metricLabel: scope.metricLabel || '',
    periodLabel: scope.periodLabel || '',

    templateLabel:
      getAgencyReceivablePageTemplateLabelTHSV2_(
        scope.template
      ),

    financeBasisLabel: 'Finance Approved',

    rankingVisible:
      integrity.gateStatus !== 'FAIL',

    canRenderOfficial:
      integrity.success === true &&
      String(payload.metadata.dataStatus || '')
        .indexOf('OFFICIAL') === 0,

    statusTone: statusTone,
    statusLabel: statusLabel,
    emptyState: emptyState,

    denominatorZero: denominatorZero,

    collectionRateDisplay:
      denominatorZero &&
      summary.collectionRate === null
        ? 'DASH'
        : 'PERCENT',

    returnedRowCount: rows.length,

    scopeRule:
      scope.scopeRule ||
      'Collection dibandingkan dengan piutang yang dikelola selama periode terpilih.'
  };
}


/**
 * =========================================================
 * FILTER NORMALIZATION & PRIVACY GUARD
 * =========================================================
 */
function normalizeAgencyReceivablePageFiltersTHSV2_(
  filterPayload
) {
  const row = filterPayload || {};

  const requestedMetric =
    String(row.metric || '').trim().toUpperCase();

  const metric =
    AGENCY_RECEIVABLE_PAGE_V2_CONFIG
      .ALLOWED_METRICS
      .indexOf(requestedMetric) >= 0
      ? requestedMetric
      : AGENCY_RECEIVABLE_PAGE_V2_CONFIG
          .DEFAULT_METRIC;

  const requestedTemplate =
    String(row.template || '').trim().toUpperCase();

  // PUBLIC_TOP_10 maupun template asing selalu fallback aman.
  const template =
    AGENCY_RECEIVABLE_PAGE_V2_CONFIG
      .ALLOWED_TEMPLATES
      .indexOf(requestedTemplate) >= 0
      ? requestedTemplate
      : AGENCY_RECEIVABLE_PAGE_V2_CONFIG
          .DEFAULT_TEMPLATE;

  const topLimitRaw =
    Number(row.topLimit || 0);

  const topLimit = Math.max(
    1,
    Math.min(
      topLimitRaw > 0
        ? Math.floor(topLimitRaw)
        : AGENCY_RECEIVABLE_PAGE_V2_CONFIG
            .DEFAULT_TOP_LIMIT,
      AGENCY_RECEIVABLE_PAGE_V2_CONFIG
        .MAX_TOP_LIMIT
    )
  );

  const period =
    String(
      row.period ||
      AGENCY_RECEIVABLE_PAGE_V2_CONFIG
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

  return {
    metric: metric,
    template: template,
    period: period,
    startDate: period === 'custom' ? startDate : '',
    endDate: period === 'custom' ? endDate : '',
    topLimit: topLimit,

    search: String(row.search || '').trim(),
    applySearch: row.applySearch === true,

    includeZeroRows:
      template === 'FULL_RANKING' ||
      row.includeZeroRows === true,

    includeUnitRows:
      row.includeUnitRows === true
  };
}


function getAgencyReceivablePageTemplateLabelTHSV2_(
  template
) {
  return template === 'FULL_RANKING'
    ? 'Semua Agency'
    : 'Top Agency';
}


function summarizeAgencyReceivablePageCheckTHSV2_(
  check
) {
  const row = check || {};

  return {
    name: row.name || 'UNKNOWN_CHECK',
    success: row.success === true,
    errorCount: (row.errors || []).length,
    warningCount: (row.warnings || []).length
  };
}


/**
 * =========================================================
 * DEPENDENCY GUARD
 * =========================================================
 */
function assertAgencyReceivablePageDependenciesTHSV2_() {
  const missing = [];

  if (
    typeof getAgencyReceivableRankingPayloadTHSV2 !==
    'function'
  ) {
    missing.push(
      'getAgencyReceivableRankingPayloadTHSV2'
    );
  }

  if (
    typeof validateAgencyReceivableContractTHSV2_ !==
    'function'
  ) {
    missing.push(
      'validateAgencyReceivableContractTHSV2_'
    );
  }

  if (
    typeof validateAgencyReceivableReconciliationTHSV2_ !==
    'function'
  ) {
    missing.push(
      'validateAgencyReceivableReconciliationTHSV2_'
    );
  }

  if (
    typeof validateAgencyReceivableRankingTHSV2_ !==
    'function'
  ) {
    missing.push(
      'validateAgencyReceivableRankingTHSV2_'
    );
  }

  if (
    typeof AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG ===
    'undefined'
  ) {
    missing.push(
      'AGENCY_RECEIVABLE_VALIDATION_V2_CONFIG'
    );
  }

  if (missing.length) {
    throw new Error(
      'Dependency Dedicated Receivable Page belum tersedia: ' +
      missing.join(', ')
    );
  }
}


/**
 * =========================================================
 * TEST — PAGE ADAPTER
 * =========================================================
 */
function testAgencyReceivablePageAdapterTHSV2() {
  const payload =
    getAgencyReceivablePageDataTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'MANAGERIAL_TOP',
      period: 'last7',
      topLimit: 10,
      includeUnitRows: false
    });

  const privacyPayload =
    getAgencyReceivablePageDataTHSV2({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'PUBLIC_TOP_10',
      period: 'last7',
      topLimit: 10,
      includeUnitRows: false
    });

  const errors = [];

  if (!payload.metadata) {
    errors.push('metadata tidak tersedia');
  }

  if (!payload.scope) {
    errors.push('scope tidak tersedia');
  }

  if (!payload.integrity) {
    errors.push('integrity tidak tersedia');
  }

  if (!payload.summary) {
    errors.push('summary tidak tersedia');
  }

  if (!Array.isArray(payload.rankings)) {
    errors.push('rankings wajib berupa array');
  }

  if (payload.scope.financeBasis !== 'APPROVED') {
    errors.push('Finance basis wajib APPROVED');
  }

  if (
    privacyPayload.scope.template ===
    AGENCY_RECEIVABLE_PAGE_V2_CONFIG
      .FORBIDDEN_TEMPLATE
  ) {
    errors.push('PUBLIC_TOP_10 tidak boleh lolos');
  }

  if (
    AGENCY_RECEIVABLE_PAGE_V2_CONFIG
      .ALLOWED_TEMPLATES
      .indexOf(
        privacyPayload.scope.template
      ) === -1
  ) {
    errors.push('Fallback template tidak aman');
  }

  if (
    payload.integrity.gateStatus === 'FAIL' &&
    payload.rankings.length > 0
  ) {
    errors.push(
      'Ranking wajib dikosongkan ketika integrity FAIL'
    );
  }

  const result = {
    success: errors.length === 0,
    stage:
      AGENCY_RECEIVABLE_PAGE_V2_CONFIG.STAGE,
    pageVersion:
      AGENCY_RECEIVABLE_PAGE_V2_CONFIG.VERSION,
    engineVersion:
      payload.metadata.version || '',
    validationVersion:
      payload.integrity.validationVersion || '',
    contractVersion:
      payload.metadata.contractVersion || '',
    financeBasis:
      payload.scope.financeBasis || '',
    gateStatus:
      payload.integrity.gateStatus || '',
    dataStatus:
      payload.integrity.dataStatus || '',
    periodLabel:
      payload.scope.periodLabel || '',
    metric:
      payload.scope.metric || '',
    template:
      payload.scope.template || '',
    returnedRowCount:
      payload.rankings.length,
    forbiddenTemplateResolvedTo:
      privacyPayload.scope.template || '',
    equationDifference:
      payload.integrity.equationDifference,
    snapshotDifference:
      payload.integrity.snapshotDifference,
    warningCount:
      payload.integrity.warningCount,
    errorCount:
      payload.integrity.errorCount,
    errors: errors
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Agency Receivable Page Adapter test gagal: ' +
      errors.join(' | ')
    );
  }

  return result;
}
