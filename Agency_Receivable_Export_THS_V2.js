/**
 * =========================================================
 * Agency_Receivable_Export_THS_V2.gs
 * STAGE 2E.1D.5B.1 — BACKEND EXPORT PAYLOAD ADAPTER
 * =========================================================
 *
 * PURPOSE
 * Menyediakan payload backend yang stabil, aman, dan siap dipakai
 * Native Canvas JPG Renderer pada Stage 2E.1D.5B.2.
 *
 * LOCKED BOUNDARIES
 * - Backend Receivable Engine tidak diubah.
 * - Validation Layer tidak diubah.
 * - Dedicated Page Adapter tidak diubah.
 * - Dashboard Agency tidak diubah.
 * - Database Google Sheets tidak ditulis.
 * - Finance basis hanya APPROVED.
 * - Mutasi bukan cash baru.
 * - Pending bukan collection.
 * - Refund mengurangi Net Collection.
 * - PUBLIC_TOP_10 dilarang.
 * - Collection Rate denominator nol tetap null.
 * - Seluruh angka bisnis berasal dari backend.
 *
 * ARCHITECTURE
 * Canvas Frontend
 *   -> getAgencyReceivableExportPayloadTHSV2()
 *   -> getAgencyReceivablePageDataTHSV2()
 *   -> Receivable Engine v1.0.2 dipanggil satu kali
 *   -> Validation Layer 2E.1D.3 pada payload yang sama
 *   -> Export payload sanitized + paginated
 *
 * =========================================================
 */

const AGENCY_RECEIVABLE_EXPORT_V2_CONFIG = {
  STAGE: '2E.1D.5B.1',
  VERSION: '2E.1D.5B-export-adapter-v1',
  CONTRACT_VERSION: '2E.1D.5A-export-contract-v1',
  ENDPOINT: 'getAgencyReceivableExportPayloadTHSV2',

  PROJECT_ID: 'THS',
  PROJECT_NAME: 'THE HALIMUN SALAK',
  REPORT_FAMILY: 'PIUTANG & COLLECTION AGENCY',
  EXPORT_FORMAT: 'JPG',
  RENDER_MODE: 'NATIVE_CANVAS',
  ACCESS_SCOPE: 'INTERNAL_MANAGERIAL',

  CANVAS_WIDTH: 1600,
  CANVAS_HEIGHT: 1110,
  ORIENTATION: 'LANDSCAPE',
  ROWS_PER_PAGE: 7,
  JPEG_QUALITY: 0.92,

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

  ALLOWED_PERIODS: [
    'all',
    'today',
    'yesterday',
    'last7',
    'last30',
    'lastMonth',
    'custom'
  ],

  FORBIDDEN_TEMPLATE: 'PUBLIC_TOP_10',

  FORBIDDEN_OUTPUT_KEYS: [
    'buyerName',
    'buyerKey',
    'buyerRows',
    'buyers',
    'unitRows',
    'transactionRows',
    'transactions',
    'events',
    'idBuyer',
    'nikBuyer',
    'noHpBuyer',
    'alamatBuyer',
    'rawSearchText',
    'blokNoKavling',
    'idKavling',
    'idTransaksi'
  ]
};


/**
 * =========================================================
 * PUBLIC EXPORT ENDPOINT
 * =========================================================
 *
 * request:
 * {
 *   metric: 'RECEIVABLE_OUTSTANDING',
 *   template: 'MANAGERIAL_TOP',
 *   period: 'last7',
 *   startDate: '',
 *   endDate: '',
 *   topLimit: 10,
 *   search: '',
 *   applySearch: false
 * }
 */
function getAgencyReceivableExportPayloadTHSV2(request) {
  assertAgencyReceivableExportDependenciesTHSV2_();

  const filters =
    normalizeAgencyReceivableExportRequestTHSV2_(
      request || {}
    );

  /*
   * Dedicated Page Adapter menjadi satu-satunya entry point.
   * Page Adapter memanggil Receivable Engine satu kali dan
   * menjalankan validator locked pada payload engine yang sama.
   */
  const pagePayload =
    getAgencyReceivablePageDataTHSV2({
      metric: filters.metric,
      template: filters.template,
      period: filters.period,
      startDate: filters.startDate,
      endDate: filters.endDate,
      topLimit: filters.topLimit,
      search: filters.search,
      applySearch: filters.applySearch,
      includeZeroRows: filters.includeZeroRows,
      includeUnitRows: false
    });

  const sourceMetadata =
    pagePayload.metadata || {};

  const sourceScope =
    pagePayload.scope || {};

  const sourceIntegrity =
    pagePayload.integrity || {};

  const sourceSummary =
    pagePayload.summary || {};

  const metricContract =
    getAgencyReceivableExportMetricContractTHSV2_(
      sourceScope.metric || filters.metric
    );

  const templateContract =
    getAgencyReceivableExportTemplateContractTHSV2_(
      sourceScope.template || filters.template
    );

  const rows =
    (pagePayload.rankings || [])
      .map(
        sanitizeAgencyReceivableExportRowTHSV2_
      );

  const pagination =
    buildAgencyReceivableExportPaginationTHSV2_(
      rows
    );

  const generatedAt =
    buildAgencyReceivableExportTimestampTHSV2_();

  const fileNameBase =
    buildAgencyReceivableExportFileNameBaseTHSV2_(
      {
        metric:
          sourceScope.metric || filters.metric,
        period:
          sourceScope.period || filters.period,
        startDate:
          sourceScope.startDate || filters.startDate,
        endDate:
          sourceScope.endDate || filters.endDate,
        generatedAt:
          generatedAt
      }
    );

  const output = {
    success:
      pagePayload.success === true &&
      sourceIntegrity.gateStatus !== 'FAIL',

    metadata: {
      projectId:
        sourceMetadata.projectId ||
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .PROJECT_ID,

      projectName:
        sourceMetadata.projectName ||
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .PROJECT_NAME,

      reportFamily:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .REPORT_FAMILY,

      reportTitle:
        metricContract.title,

      reportSubtitle:
        metricContract.subtitle,

      exportAdapter:
        'Agency Receivable Canvas Export Adapter THS V2',

      exportContractVersion:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .CONTRACT_VERSION,

      exportVersion:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .VERSION,

      exportStage:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .STAGE,

      exportEndpoint:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .ENDPOINT,

      exportFormat:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .EXPORT_FORMAT,

      renderMode:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .RENDER_MODE,

      accessScope:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .ACCESS_SCOPE,

      readOnly: true,
      internalOnly: true,

      financeBasis: 'APPROVED',

      engineVersion:
        sourceMetadata.version || '',

      sourceContractVersion:
        sourceMetadata.contractVersion || '',

      pageVersion:
        sourceMetadata.pageVersion || '',

      validationVersion:
        sourceIntegrity.validationVersion || '',

      dataStatus:
        sourceIntegrity.dataStatus ||
        sourceMetadata.dataStatus ||
        '',

      generatedAt:
        generatedAt,

      timezone:
        getAgencyReceivableExportTimezoneTHSV2_(),

      fileNameBase:
        fileNameBase
    },

    scope: {
      metric:
        sourceScope.metric || filters.metric,

      metricLabel:
        sourceScope.metricLabel ||
        metricContract.label,

      metricValueField:
        metricContract.valueField,

      metricValueType:
        metricContract.valueType,

      template:
        sourceScope.template || filters.template,

      templateLabel:
        templateContract.label,

      period:
        sourceScope.period || filters.period,

      periodLabel:
        sourceScope.periodLabel || '',

      startDate:
        sourceScope.startDate || filters.startDate,

      endDate:
        sourceScope.endDate || filters.endDate,

      financeBasis: 'APPROVED',

      topLimit:
        filters.topLimit,

      searchApplied:
        filters.applySearch === true,

      search:
        filters.applySearch
          ? filters.search
          : '',

      includeZeroRows:
        filters.includeZeroRows,

      scopeRule:
        sourceScope.scopeRule ||
        'Collection dibandingkan dengan piutang yang dikelola selama periode terpilih.'
    },

    integrity:
      sanitizeAgencyReceivableExportIntegrityTHSV2_(
        sourceIntegrity
      ),

    summary:
      sanitizeAgencyReceivableExportSummaryTHSV2_(
        sourceSummary
      ),

    presentation: {
      canvas: {
        width:
          AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
            .CANVAS_WIDTH,

        height:
          AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
            .CANVAS_HEIGHT,

        orientation:
          AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
            .ORIENTATION,

        jpegQuality:
          AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
            .JPEG_QUALITY
      },

      rowsPerPage:
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .ROWS_PER_PAGE,

      metric:
        metricContract,

      template:
        templateContract,

      summaryCards: [
        {
          key: 'totalReceivableManaged',
          label: 'Total Piutang Dikelola',
          valueType: 'MONEY'
        },
        {
          key: 'netCashCollection',
          label: 'Piutang Tertagih',
          valueType: 'MONEY'
        },
        {
          key: 'closingReceivable',
          label: 'Sisa Piutang',
          valueType: 'MONEY'
        },
        {
          key: 'collectionRate',
          label: 'Collection Rate',
          valueType: 'PERCENT_NULLABLE'
        }
      ],

      tableColumns:
        templateContract.columns,

      topThreeTones: [
        'GOLD',
        'SILVER',
        'BRONZE'
      ]
    },

    rows:
      rows,

    pagination:
      pagination,

    notes: {
      definitions:
        sanitizeAgencyReceivableExportDefinitionsTHSV2_(
          pagePayload.notes &&
          pagePayload.notes.definitions
        ),

      warnings:
        sanitizeAgencyReceivableExportWarningsTHSV2_(
          pagePayload.notes &&
          pagePayload.notes.warnings
        ),

      dataQuality:
        sanitizeAgencyReceivableExportDataQualityTHSV2_(
          pagePayload.notes &&
          pagePayload.notes.dataQuality
        ),

      reconciliation: {
        equationDifference:
          Number(
            sourceIntegrity.equationDifference || 0
          ),

        snapshotDifference:
          sourceIntegrity.snapshotDifference === null ||
          sourceIntegrity.snapshotDifference === undefined
            ? null
            : Number(
                sourceIntegrity.snapshotDifference || 0
              ),

        historicalCoveragePercent:
          Number(
            sourceIntegrity
              .historicalCoveragePercent || 0
          )
      },

      privacy: {
        publicTop10Allowed: false,
        buyerIdentityIncluded: false,
        unitIdentityIncluded: false,
        transactionIdentityIncluded: false,
        selectedAgencyDetailIncluded: false
      }
    }
  };

  const privacyAudit =
    auditAgencyReceivableExportPrivacyTHSV2_(
      output
    );

  output.notes.privacy.forbiddenFieldCount =
    privacyAudit.forbiddenFieldCount;

  output.notes.privacy.forbiddenPaths =
    privacyAudit.forbiddenPaths;

  if (privacyAudit.forbiddenFieldCount > 0) {
    output.success = false;

    output.integrity.gateStatus = 'FAIL';

    output.integrity.errorCount =
      Number(output.integrity.errorCount || 0) +
      privacyAudit.forbiddenFieldCount;

    output.integrity.errors =
      (output.integrity.errors || [])
        .concat(
          privacyAudit.forbiddenPaths.map(
            function(path) {
              return {
                code: 'EXPORT_PRIVACY_FIELD_FORBIDDEN',
                message:
                  'Field privat terdeteksi pada export payload: ' +
                  path
              };
            }
          )
        );

    output.rows = [];
    output.pagination =
      buildAgencyReceivableExportPaginationTHSV2_(
        []
      );
  }

  return output;
}


/**
 * =========================================================
 * REQUEST NORMALIZATION
 * =========================================================
 */
function normalizeAgencyReceivableExportRequestTHSV2_(
  request
) {
  const row = request || {};

  let requestedMetric =
    String(row.metric || '')
      .trim()
      .toUpperCase();

  /*
   * Alias kompatibilitas dokumentasi.
   * Engine resmi tetap memakai COLLECTED_RECEIVABLE.
   */
  if (
    requestedMetric ===
    'RECEIVABLE_COLLECTED'
  ) {
    requestedMetric =
      'COLLECTED_RECEIVABLE';
  }

  const metric =
    AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
      .ALLOWED_METRICS
      .indexOf(requestedMetric) >= 0
      ? requestedMetric
      : AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .DEFAULT_METRIC;

  const requestedTemplate =
    String(row.template || '')
      .trim()
      .toUpperCase();

  const template =
    AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
      .ALLOWED_TEMPLATES
      .indexOf(requestedTemplate) >= 0
      ? requestedTemplate
      : AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .DEFAULT_TEMPLATE;

  const requestedPeriod =
    String(
      row.period ||
      AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
        .DEFAULT_PERIOD
    ).trim();

  const period =
    AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
      .ALLOWED_PERIODS
      .indexOf(requestedPeriod) >= 0
      ? requestedPeriod
      : AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .DEFAULT_PERIOD;

  const startDate =
    String(row.startDate || '').trim();

  const endDate =
    String(row.endDate || '').trim();

  if (period === 'custom') {
    if (!startDate || !endDate) {
      throw new Error(
        'Tanggal awal dan tanggal akhir wajib diisi untuk export periode custom.'
      );
    }

    if (startDate > endDate) {
      throw new Error(
        'Tanggal awal tidak boleh melewati tanggal akhir.'
      );
    }
  }

  const rawTopLimit =
    Number(row.topLimit || 0);

  const topLimit =
    Math.max(
      1,
      Math.min(
        rawTopLimit > 0
          ? Math.floor(rawTopLimit)
          : AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
              .DEFAULT_TOP_LIMIT,
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .MAX_TOP_LIMIT
      )
    );

  const search =
    String(row.search || '').trim();

  const applySearch =
    template === 'MANAGERIAL_TOP' &&
    row.applySearch === true &&
    search.length > 0;

  return {
    metric: metric,
    template: template,
    period: period,

    startDate:
      period === 'custom'
        ? startDate
        : '',

    endDate:
      period === 'custom'
        ? endDate
        : '',

    topLimit: topLimit,

    search:
      applySearch
        ? search
        : '',

    applySearch:
      applySearch,

    includeZeroRows:
      template === 'FULL_RANKING'
  };
}


/**
 * =========================================================
 * OUTPUT SANITIZERS
 * =========================================================
 */
function sanitizeAgencyReceivableExportRowTHSV2_(
  row
) {
  const source = row || {};

  return {
    rank:
      Number(source.rank || 0),

    rankValue:
      source.rankValue === null ||
      source.rankValue === undefined
        ? null
        : Number(source.rankValue),

    agencyId:
      String(source.agencyId || ''),

    agencyKey:
      String(source.agencyKey || ''),

    agencyName:
      String(source.agencyName || ''),

    rosterRegistered:
      source.rosterRegistered === true,

    buyerCount:
      Number(source.buyerCount || 0),

    unitCount:
      Number(source.unitCount || 0),

    openingReceivable:
      Number(source.openingReceivable || 0),

    newBilling:
      Number(source.newBilling || 0),

    positivePriceAdjustment:
      Number(
        source.positivePriceAdjustment || 0
      ),

    negativePriceAdjustment:
      Number(
        source.negativePriceAdjustment || 0
      ),

    cancellationRelief:
      Number(source.cancellationRelief || 0),

    totalReceivableManaged:
      Number(
        source.totalReceivableManaged || 0
      ),

    grossCollection:
      Number(source.grossCollection || 0),

    partialRefundOut:
      Number(source.partialRefundOut || 0),

    cancellationRefundOut:
      Number(
        source.cancellationRefundOut || 0
      ),

    refundOut:
      Number(source.refundOut || 0),

    netCashCollection:
      Number(source.netCashCollection || 0),

    eligibleCollection:
      Number(source.eligibleCollection || 0),

    closingReceivable:
      Number(source.closingReceivable || 0),

    creditBalance:
      Number(source.creditBalance || 0),

    collectionRate:
      source.collectionRate === null ||
      source.collectionRate === undefined
        ? null
        : Number(source.collectionRate),

    cashInCount:
      Number(source.cashInCount || 0),

    partialRefundCount:
      Number(source.partialRefundCount || 0),

    cancellationCount:
      Number(source.cancellationCount || 0),

    mutationCount:
      Number(source.mutationCount || 0),

    adjustmentCount:
      Number(source.adjustmentCount || 0),

    dataConfidence:
      String(source.dataConfidence || 'FULL'),

    warningCodes:
      uniqueAgencyReceivableExportValuesTHSV2_(
        source.warningCodes || []
      )
  };
}


function sanitizeAgencyReceivableExportSummaryTHSV2_(
  summary
) {
  const source = summary || {};

  return {
    agencyCount:
      Number(source.agencyCount || 0),

    eligibleAgencyCount:
      Number(source.eligibleAgencyCount || 0),

    returnedRowCount:
      Number(source.returnedRowCount || 0),

    openingReceivable:
      Number(source.openingReceivable || 0),

    newBilling:
      Number(source.newBilling || 0),

    positivePriceAdjustment:
      Number(
        source.positivePriceAdjustment || 0
      ),

    negativePriceAdjustment:
      Number(
        source.negativePriceAdjustment || 0
      ),

    cancellationRelief:
      Number(source.cancellationRelief || 0),

    totalReceivableManaged:
      Number(
        source.totalReceivableManaged || 0
      ),

    grossCollection:
      Number(source.grossCollection || 0),

    partialRefundOut:
      Number(source.partialRefundOut || 0),

    cancellationRefundOut:
      Number(
        source.cancellationRefundOut || 0
      ),

    refundOut:
      Number(source.refundOut || 0),

    netCashCollection:
      Number(source.netCashCollection || 0),

    eligibleCollection:
      Number(source.eligibleCollection || 0),

    closingReceivable:
      Number(source.closingReceivable || 0),

    creditBalance:
      Number(source.creditBalance || 0),

    collectionRate:
      source.collectionRate === null ||
      source.collectionRate === undefined
        ? null
        : Number(source.collectionRate),

    historicalCoveragePercent:
      Number(
        source.historicalCoveragePercent || 0
      ),

    relevantUnitCount:
      Number(source.relevantUnitCount || 0)
  };
}


function sanitizeAgencyReceivableExportIntegrityTHSV2_(
  integrity
) {
  const source = integrity || {};

  return {
    success:
      source.success === true,

    gateStatus:
      String(source.gateStatus || 'FAIL'),

    validationVersion:
      String(source.validationVersion || ''),

    engineVersion:
      String(source.engineVersion || ''),

    dataStatus:
      String(source.dataStatus || ''),

    periodLabel:
      String(source.periodLabel || ''),

    historicalCoveragePercent:
      Number(
        source.historicalCoveragePercent || 0
      ),

    equationDifference:
      Number(source.equationDifference || 0),

    snapshotDifference:
      source.snapshotDifference === null ||
      source.snapshotDifference === undefined
        ? null
        : Number(source.snapshotDifference || 0),

    warningCount:
      Number(source.warningCount || 0),

    errorCount:
      Number(source.errorCount || 0),

    warnings:
      sanitizeAgencyReceivableExportWarningsTHSV2_(
        source.warnings
      ),

    errors:
      sanitizeAgencyReceivableExportWarningsTHSV2_(
        source.errors
      ),

    checks:
      (source.checks || [])
        .map(function(check) {
          const row = check || {};

          return {
            name:
              String(row.name || ''),

            success:
              row.success === true,

            errorCount:
              Number(row.errorCount || 0),

            warningCount:
              Number(row.warningCount || 0)
          };
        })
  };
}


function sanitizeAgencyReceivableExportDefinitionsTHSV2_(
  definitions
) {
  return (definitions || [])
    .map(function(item) {
      if (
        item === null ||
        item === undefined
      ) {
        return '';
      }

      if (typeof item === 'string') {
        return String(item);
      }

      return {
        key:
          String(item.key || item.code || ''),

        label:
          String(item.label || item.title || ''),

        description:
          String(
            item.description ||
            item.message ||
            item.definition ||
            ''
          )
      };
    });
}


function sanitizeAgencyReceivableExportWarningsTHSV2_(
  warnings
) {
  return (warnings || [])
    .map(function(item) {
      if (
        item === null ||
        item === undefined
      ) {
        return '';
      }

      if (typeof item === 'string') {
        return String(item);
      }

      return {
        code:
          String(item.code || item.key || ''),

        message:
          String(
            item.message ||
            item.description ||
            item.label ||
            ''
          )
      };
    });
}


function sanitizeAgencyReceivableExportDataQualityTHSV2_(
  quality
) {
  const source = quality || {};

  return {
    warningCount:
      Number(source.warningCount || 0),

    partialAgencyCount:
      Number(source.partialAgencyCount || 0),

    inferredAgencyCount:
      Number(source.inferredAgencyCount || 0),

    legacyAgencyCount:
      Number(source.legacyAgencyCount || 0),

    excludedTransactionCount:
      Number(source.excludedTransactionCount || 0),

    duplicateAgencyKeyCount:
      (source.duplicateAgencyKeys || []).length,

    unmappedAgencyTransactionCount:
      (source.unmappedAgencyTransactions || []).length,

    missingAreaUnitCount:
      (source.missingAreaUnits || []).length,

    unknownStatusUnitCount:
      (source.unknownStatusUnits || []).length,

    warningCodes:
      uniqueAgencyReceivableExportValuesTHSV2_(
        source.warningCodes || []
      )
  };
}


/**
 * =========================================================
 * PAGINATION & PRESENTATION CONTRACT
 * =========================================================
 */
function buildAgencyReceivableExportPaginationTHSV2_(
  rows
) {
  const items =
    Array.isArray(rows)
      ? rows
      : [];

  const pageSize =
    AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
      .ROWS_PER_PAGE;

  const pageCount =
    Math.max(
      1,
      Math.ceil(items.length / pageSize)
    );

  const pages = [];

  for (
    let pageIndex = 0;
    pageIndex < pageCount;
    pageIndex += 1
  ) {
    const startIndex =
      pageIndex * pageSize;

    const pageRows =
      items.slice(
        startIndex,
        startIndex + pageSize
      );

    pages.push({
      page:
        pageIndex + 1,

      pageCount:
        pageCount,

      startRank:
        pageRows.length
          ? Number(pageRows[0].rank || 0)
          : 0,

      endRank:
        pageRows.length
          ? Number(
              pageRows[pageRows.length - 1]
                .rank || 0
            )
          : 0,

      rowCount:
        pageRows.length,

      rows:
        pageRows
    });
  }

  return {
    rowCount:
      items.length,

    rowsPerPage:
      pageSize,

    pageCount:
      pageCount,

    pages:
      pages
  };
}


function getAgencyReceivableExportMetricContractTHSV2_(
  metric
) {
  const contracts = {
    RECEIVABLE_OUTSTANDING: {
      metric: 'RECEIVABLE_OUTSTANDING',
      label: 'Sisa Piutang Terbesar',
      title: 'Klasemen Sisa Piutang Agency',
      subtitle:
        'Monitoring exposure piutang tersisa dan efektivitas collection agency.',
      shortLabel: 'Sisa Piutang',
      valueField: 'closingReceivable',
      valueType: 'MONEY',
      filename: 'Sisa_Piutang'
    },

    COLLECTED_RECEIVABLE: {
      metric: 'COLLECTED_RECEIVABLE',
      label: 'Piutang Tertagih Terbesar',
      title: 'Klasemen Piutang Tertagih Agency',
      subtitle:
        'Monitoring Net Collection Finance Approved setelah refund.',
      shortLabel: 'Piutang Tertagih',
      valueField: 'netCashCollection',
      valueType: 'MONEY',
      filename: 'Piutang_Tertagih'
    },

    COLLECTION_RATE: {
      metric: 'COLLECTION_RATE',
      label: 'Collection Rate Tertinggi',
      title: 'Klasemen Collection Rate Agency',
      subtitle:
        'Perbandingan eligible Net Collection terhadap total piutang yang dikelola.',
      shortLabel: 'Collection Rate',
      valueField: 'collectionRate',
      valueType: 'PERCENT_NULLABLE',
      filename: 'Collection_Rate'
    }
  };

  return contracts[metric] ||
    contracts.RECEIVABLE_OUTSTANDING;
}


function getAgencyReceivableExportTemplateContractTHSV2_(
  template
) {
  const managerialColumns = [
    {
      key: 'rank',
      label: 'Rank',
      type: 'NUMBER'
    },
    {
      key: 'agencyName',
      label: 'Agency',
      type: 'TEXT'
    },
    {
      key: 'buyerUnit',
      label: 'Buyer / Unit',
      type: 'COUNT_PAIR'
    },
    {
      key: 'totalReceivableManaged',
      label: 'Piutang Dikelola',
      type: 'MONEY'
    },
    {
      key: 'grossCollection',
      label: 'Gross Collection',
      type: 'MONEY'
    },
    {
      key: 'refundOut',
      label: 'Refund',
      type: 'MONEY'
    },
    {
      key: 'netCashCollection',
      label: 'Piutang Tertagih',
      type: 'MONEY'
    },
    {
      key: 'closingReceivable',
      label: 'Sisa Piutang',
      type: 'MONEY'
    },
    {
      key: 'collectionRate',
      label: 'Collection Rate',
      type: 'PERCENT_NULLABLE'
    }
  ];

  if (template === 'FULL_RANKING') {
    return {
      template: 'FULL_RANKING',
      label: 'Full Ranking',
      shortLabel: 'Full',
      columns:
        managerialColumns.concat([
          {
            key: 'openingReceivable',
            label: 'Piutang Awal',
            type: 'MONEY'
          },
          {
            key: 'newBilling',
            label: 'Tagihan Baru',
            type: 'MONEY'
          },
          {
            key: 'adjustment',
            label: 'Adjustment +/-',
            type: 'MONEY_PAIR'
          },
          {
            key: 'cancellationRelief',
            label: 'Cancellation Relief',
            type: 'MONEY'
          },
          {
            key: 'creditBalance',
            label: 'Credit Balance',
            type: 'MONEY'
          },
          {
            key: 'dataConfidence',
            label: 'Data Confidence',
            type: 'TEXT'
          }
        ])
    };
  }

  return {
    template: 'MANAGERIAL_TOP',
    label: 'Managerial Top',
    shortLabel: 'Top',
    columns: managerialColumns
  };
}


/**
 * =========================================================
 * PRIVACY GUARD
 * =========================================================
 */
function auditAgencyReceivableExportPrivacyTHSV2_(
  payload
) {
  const forbidden =
    AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
      .FORBIDDEN_OUTPUT_KEYS;

  const paths = [];

  walkAgencyReceivableExportObjectTHSV2_(
    payload,
    '',
    function(key, path) {
      if (forbidden.indexOf(key) >= 0) {
        paths.push(path);
      }
    }
  );

  return {
    forbiddenFieldCount:
      paths.length,

    forbiddenPaths:
      paths
  };
}


function walkAgencyReceivableExportObjectTHSV2_(
  value,
  path,
  visitor
) {
  if (
    value === null ||
    value === undefined
  ) {
    return;
  }

  if (Array.isArray(value)) {
    value.forEach(function(item, index) {
      walkAgencyReceivableExportObjectTHSV2_(
        item,
        path + '[' + index + ']',
        visitor
      );
    });

    return;
  }

  if (typeof value !== 'object') {
    return;
  }

  Object.keys(value)
    .forEach(function(key) {
      const childPath =
        path
          ? path + '.' + key
          : key;

      visitor(key, childPath);

      walkAgencyReceivableExportObjectTHSV2_(
        value[key],
        childPath,
        visitor
      );
    });
}


/**
 * =========================================================
 * FILE NAME & GENERAL HELPERS
 * =========================================================
 */
function buildAgencyReceivableExportFileNameBaseTHSV2_(
  context
) {
  const metric =
    getAgencyReceivableExportMetricContractTHSV2_(
      context.metric
    );

  let periodPart =
    String(context.period || 'all');

  if (
    context.period === 'custom' &&
    context.startDate &&
    context.endDate
  ) {
    periodPart =
      String(context.startDate)
        .replace(/[^0-9]/g, '') +
      '-' +
      String(context.endDate)
        .replace(/[^0-9]/g, '');
  }

  const timestamp =
    String(context.generatedAt || '')
      .replace(/[^0-9]/g, '')
      .slice(0, 14);

  return sanitizeAgencyReceivableExportFileNameTHSV2_(
    [
      'Piutang_Collection_Agency_THS',
      metric.filename,
      periodPart,
      timestamp
    ].join('_')
  );
}


function sanitizeAgencyReceivableExportFileNameTHSV2_(
  value
) {
  return String(value || '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}


function buildAgencyReceivableExportTimestampTHSV2_() {
  return Utilities.formatDate(
    new Date(),
    getAgencyReceivableExportTimezoneTHSV2_(),
    'yyyy-MM-dd HH:mm:ss'
  );
}


function getAgencyReceivableExportTimezoneTHSV2_() {
  if (
    typeof AGENCY_RECEIVABLE_V2_CONFIG !==
      'undefined' &&
    AGENCY_RECEIVABLE_V2_CONFIG.TIMEZONE
  ) {
    return AGENCY_RECEIVABLE_V2_CONFIG
      .TIMEZONE;
  }

  return (
    Session.getScriptTimeZone() ||
    'Asia/Jakarta'
  );
}


function uniqueAgencyReceivableExportValuesTHSV2_(
  values
) {
  const seen = {};
  const result = [];

  (values || [])
    .forEach(function(value) {
      const text =
        String(value || '').trim();

      if (!text || seen[text]) {
        return;
      }

      seen[text] = true;
      result.push(text);
    });

  return result;
}


/**
 * =========================================================
 * DEPENDENCY GUARD
 * =========================================================
 */
function assertAgencyReceivableExportDependenciesTHSV2_() {
  const missing = [];

  if (
    typeof getAgencyReceivablePageDataTHSV2 !==
    'function'
  ) {
    missing.push(
      'getAgencyReceivablePageDataTHSV2'
    );
  }

  if (
    typeof AGENCY_RECEIVABLE_PAGE_V2_CONFIG ===
    'undefined'
  ) {
    missing.push(
      'AGENCY_RECEIVABLE_PAGE_V2_CONFIG'
    );
  }

  if (missing.length) {
    throw new Error(
      'Dependency Receivable Export Adapter belum tersedia: ' +
      missing.join(', ')
    );
  }
}


/**
 * =========================================================
 * PREVIEW
 * =========================================================
 */
function previewAgencyReceivableExportPayloadTHSV2(
  request
) {
  const payload =
    getAgencyReceivableExportPayloadTHSV2(
      request || {
        metric:
          'RECEIVABLE_OUTSTANDING',

        template:
          'MANAGERIAL_TOP',

        period:
          'last7',

        topLimit:
          10
      }
    );

  Logger.log(
    JSON.stringify(payload, null, 2)
  );

  return payload;
}


/**
 * =========================================================
 * TEST — BACKEND EXPORT PAYLOAD ADAPTER
 * =========================================================
 */
function testAgencyReceivableExportPayloadTHSV2() {
  const payload =
    getAgencyReceivableExportPayloadTHSV2({
      metric:
        'RECEIVABLE_OUTSTANDING',

      template:
        'MANAGERIAL_TOP',

      period:
        'last7',

      topLimit:
        10
    });

  const privacyPayload =
    getAgencyReceivableExportPayloadTHSV2({
      metric:
        'RECEIVABLE_OUTSTANDING',

      template:
        'PUBLIC_TOP_10',

      period:
        'last7',

      topLimit:
        10
    });

  const aliasPayload =
    getAgencyReceivableExportPayloadTHSV2({
      metric:
        'RECEIVABLE_COLLECTED',

      template:
        'MANAGERIAL_TOP',

      period:
        'last7',

      topLimit:
        10
    });

  const errors = [];

  [
    'metadata',
    'scope',
    'integrity',
    'summary',
    'presentation',
    'rows',
    'pagination',
    'notes'
  ].forEach(function(key) {
    if (
      payload[key] === null ||
      payload[key] === undefined
    ) {
      errors.push(
        'Export contract key tidak tersedia: ' +
        key
      );
    }
  });

  if (
    payload.metadata
      .exportContractVersion !==
    AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
      .CONTRACT_VERSION
  ) {
    errors.push(
      'Export contract version tidak sesuai.'
    );
  }

  if (
    payload.metadata.exportVersion !==
    AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
      .VERSION
  ) {
    errors.push(
      'Export adapter version tidak sesuai.'
    );
  }

  if (
    payload.metadata.readOnly !== true
  ) {
    errors.push(
      'Export payload wajib readOnly.'
    );
  }

  if (
    payload.metadata.internalOnly !== true
  ) {
    errors.push(
      'Export payload wajib internalOnly.'
    );
  }

  if (
    payload.scope.financeBasis !==
    'APPROVED'
  ) {
    errors.push(
      'Finance basis export wajib APPROVED.'
    );
  }

  if (
    privacyPayload.scope.template ===
    AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
      .FORBIDDEN_TEMPLATE
  ) {
    errors.push(
      'PUBLIC_TOP_10 tidak boleh lolos.'
    );
  }

  if (
    aliasPayload.scope.metric !==
    'COLLECTED_RECEIVABLE'
  ) {
    errors.push(
      'Alias RECEIVABLE_COLLECTED tidak dinormalisasi.'
    );
  }

  if (
    payload.integrity.gateStatus ===
    'FAIL'
  ) {
    errors.push(
      'Integrity gate export tidak boleh FAIL.'
    );
  }

  if (
    Math.abs(
      Number(
        payload.integrity
          .equationDifference || 0
      )
    ) > 1
  ) {
    errors.push(
      'Equation difference export melewati tolerance.'
    );
  }

  if (
    !Array.isArray(payload.rows)
  ) {
    errors.push(
      'Export rows wajib berupa array.'
    );
  }

  if (
    !payload.pagination ||
    !Array.isArray(
      payload.pagination.pages
    )
  ) {
    errors.push(
      'Pagination pages wajib berupa array.'
    );
  }

  (payload.pagination.pages || [])
    .forEach(function(page) {
      if (
        Number(page.rowCount || 0) >
        AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
          .ROWS_PER_PAGE
      ) {
        errors.push(
          'Jumlah row per halaman melebihi kontrak.'
        );
      }
    });

  const privacyAudit =
    auditAgencyReceivableExportPrivacyTHSV2_(
      payload
    );

  if (
    privacyAudit.forbiddenFieldCount > 0
  ) {
    errors.push(
      'Forbidden output field terdeteksi: ' +
      privacyAudit.forbiddenPaths.join(', ')
    );
  }

  if (
    payload.metadata
      .financeBasis !== 'APPROVED'
  ) {
    errors.push(
      'Metadata finance basis wajib APPROVED.'
    );
  }

  const result = {
    success:
      errors.length === 0,

    stage:
      AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
        .STAGE,

    contractVersion:
      AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
        .CONTRACT_VERSION,

    exportVersion:
      AGENCY_RECEIVABLE_EXPORT_V2_CONFIG
        .VERSION,

    engineVersion:
      payload.metadata.engineVersion || '',

    validationVersion:
      payload.metadata.validationVersion || '',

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
      payload.rows.length,

    pageCount:
      payload.pagination.pageCount,

    rowsPerPage:
      payload.pagination.rowsPerPage,

    canvas:
      payload.presentation.canvas,

    forbiddenTemplateResolvedTo:
      privacyPayload.scope.template || '',

    aliasMetricResolvedTo:
      aliasPayload.scope.metric || '',

    equationDifference:
      payload.integrity.equationDifference,

    snapshotDifference:
      payload.integrity.snapshotDifference,

    forbiddenFieldCount:
      privacyAudit.forbiddenFieldCount,

    warningCount:
      payload.integrity.warningCount,

    errorCount:
      payload.integrity.errorCount,

    errors:
      errors
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Agency Receivable Export Payload test gagal: ' +
      errors.join(' | ')
    );
  }

  return result;
}
/**
 * =========================================================
 * STAGE 2E.1D.5D.1 — OWNER AGENCY MOBILE EXPORT ADAPTER
 * =========================================================
 *
 * ISOLATED CONTRACT
 * - Memakai Export Payload Adapter 5B.1 sebagai source resmi.
 * - Tidak mengubah Receivable Engine, Validation, Page Adapter,
 *   Dashboard Agency, Selected Agency Detail, atau database.
 * - Metric dikunci COLLECTION_RATE.
 * - Template dikunci FULL_RANKING.
 * - Finance basis wajib APPROVED.
 * - Canvas 1080 x 1920 portrait.
 * - Maksimum 15 agency per halaman.
 * - Payload owner hanya membawa field yang diperlukan renderer.
 */

const AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG = Object.freeze({
  STAGE: '2E.1D.5D.1',
  VERSION: '2E.1D.5D.1-owner-mobile-adapter-v1',
  ENDPOINT: 'getAgencyReceivableOwnerMobileExportPayloadTHSV2',
  TEMPLATE: 'OWNER_AGENCY_MOBILE',
  METRIC: 'COLLECTION_RATE',
  FINANCE_BASIS: 'APPROVED',
  ACCESS_SCOPE: 'AGENCY_OWNER_DISTRIBUTION',
  CANVAS_WIDTH: 1080,
  CANVAS_HEIGHT: 1920,
  ORIENTATION: 'PORTRAIT',
  ROWS_PER_PAGE: 15,
  JPEG_QUALITY: 0.92,
  MAX_ROWS: 20
});

function getAgencyReceivableOwnerMobileExportPayloadTHSV2(request) {
  const row = request || {};

  const sourcePayload = getAgencyReceivableExportPayloadTHSV2({
    metric: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.METRIC,
    template: 'FULL_RANKING',
    period: row.period || AGENCY_RECEIVABLE_EXPORT_V2_CONFIG.DEFAULT_PERIOD,
    startDate: row.startDate || '',
    endDate: row.endDate || '',
    topLimit: Math.min(
      Math.max(Number(row.topLimit || AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.MAX_ROWS), 1),
      AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.MAX_ROWS
    ),
    search: '',
    applySearch: false,
    includeZeroRows: true
  });

  if (!sourcePayload || sourcePayload.success !== true) {
    throw new Error('Owner Agency Mobile payload gagal karena source export tidak valid.');
  }

  if (
    !sourcePayload.scope ||
    sourcePayload.scope.financeBasis !== AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.FINANCE_BASIS
  ) {
    throw new Error('Owner Agency Mobile hanya menerima Finance APPROVED.');
  }

  if (
    sourcePayload.integrity &&
    sourcePayload.integrity.gateStatus === 'FAIL'
  ) {
    throw new Error('Owner Agency Mobile diblokir karena integrity gate FAIL.');
  }

  const ownerRows = (sourcePayload.rows || []).map(function(source) {
    return {
      rank: Number(source.rank || 0),
      agencyId: String(source.agencyId || ''),
      agencyKey: String(source.agencyKey || ''),
      agencyName: String(source.agencyName || ''),
      buyerCount: Number(source.buyerCount || 0),
      unitCount: Number(source.unitCount || 0),
      totalReceivableManaged: Number(source.totalReceivableManaged || 0),
      netCashCollection: Number(source.netCashCollection || 0),
      collectionRate:
        source.collectionRate === null ||
        source.collectionRate === undefined
          ? null
          : Number(source.collectionRate)
    };
  });

  const pagination = buildAgencyReceivableOwnerMobilePaginationTHSV2_(ownerRows);
  const generatedAt = buildAgencyReceivableExportTimestampTHSV2_();
  const periodPart = String(
    sourcePayload.scope && sourcePayload.scope.period || 'all'
  );

  const fileNameBase = sanitizeAgencyReceivableExportFileNameTHSV2_(
    [
      'Owner_Agency_THS',
      'Collection_Rate',
      periodPart,
      generatedAt.replace(/[^0-9]/g, '').slice(0, 14)
    ].join('_')
  );

  return {
    success: true,

    metadata: {
      projectId: sourcePayload.metadata.projectId || 'THS',
      projectName: sourcePayload.metadata.projectName || 'THE HALIMUN SALAK',
      reportFamily: 'OWNER AGENCY COLLECTION REPORT',
      reportTitle: 'Klasemen Collection Rate Agency',
      reportSubtitle: 'Ringkasan efektivitas penagihan untuk Owner Agency.',
      exportStage: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.STAGE,
      exportVersion: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.VERSION,
      exportEndpoint: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.ENDPOINT,
      exportFormat: 'JPG',
      renderMode: 'NATIVE_CANVAS',
      accessScope: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.ACCESS_SCOPE,
      financeBasis: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.FINANCE_BASIS,
      generatedAt: generatedAt,
      timezone: sourcePayload.metadata.timezone || getAgencyReceivableExportTimezoneTHSV2_(),
      fileNameBase: fileNameBase,
      sourceExportVersion: sourcePayload.metadata.exportVersion || '',
      engineVersion: sourcePayload.metadata.engineVersion || '',
      validationVersion: sourcePayload.metadata.validationVersion || '',
      readOnly: true
    },

    scope: {
      metric: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.METRIC,
      metricLabel: 'Collection Rate',
      metricValueField: 'collectionRate',
      metricValueType: 'PERCENT_NULLABLE',
      template: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.TEMPLATE,
      templateLabel: 'Owner Agency Mobile',
      period: sourcePayload.scope.period || '',
      periodLabel: sourcePayload.scope.periodLabel || '',
      startDate: sourcePayload.scope.startDate || '',
      endDate: sourcePayload.scope.endDate || '',
      financeBasis: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.FINANCE_BASIS,
      topLimit: ownerRows.length,
      scopeRule:
        sourcePayload.scope.scopeRule ||
        'Collection dibandingkan dengan piutang yang dikelola selama periode terpilih.'
    },

    integrity: sanitizeAgencyReceivableExportIntegrityTHSV2_(
      sourcePayload.integrity || {}
    ),

    summary: {
      agencyCount: Number(sourcePayload.summary.agencyCount || ownerRows.length),
      returnedRowCount: ownerRows.length,
      netCashCollection: Number(sourcePayload.summary.netCashCollection || 0)
    },

    presentation: {
      canvas: {
        width: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.CANVAS_WIDTH,
        height: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.CANVAS_HEIGHT,
        orientation: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.ORIENTATION,
        jpegQuality: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.JPEG_QUALITY
      },
      rowsPerPage: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.ROWS_PER_PAGE,
      summaryCards: [
        {
          key: 'netCashCollection',
          label: 'Piutang Tertagih',
          valueType: 'MONEY'
        }
      ],
      rowFields: [
        'rank',
        'agencyName',
        'buyerCount',
        'unitCount',
        'totalReceivableManaged',
        'netCashCollection',
        'collectionRate'
      ],
      topThreeTones: ['GOLD', 'SILVER', 'BRONZE']
    },

    rows: ownerRows,
    pagination: pagination,

    notes: {
      warnings: sanitizeAgencyReceivableExportWarningsTHSV2_(
        sourcePayload.notes && sourcePayload.notes.warnings
      ),
      dataQuality: sanitizeAgencyReceivableExportDataQualityTHSV2_(
        sourcePayload.notes && sourcePayload.notes.dataQuality
      ),
      privacy: {
        ownerDistribution: true,
        buyerIdentityIncluded: false,
        unitIdentityIncluded: false,
        transactionIdentityIncluded: false,
        grossCollectionIncluded: false,
        refundIncluded: false,
        closingReceivableIncluded: false,
        publicTop10Allowed: false
      }
    }
  };
}

function buildAgencyReceivableOwnerMobilePaginationTHSV2_(rows) {
  const items = Array.isArray(rows) ? rows : [];
  const pageSize = AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.ROWS_PER_PAGE;
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const pages = [];

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const startIndex = pageIndex * pageSize;
    const pageRows = items.slice(startIndex, startIndex + pageSize);

    pages.push({
      page: pageIndex + 1,
      pageCount: pageCount,
      startRank: pageRows.length ? Number(pageRows[0].rank || 0) : 0,
      endRank: pageRows.length
        ? Number(pageRows[pageRows.length - 1].rank || 0)
        : 0,
      rowCount: pageRows.length,
      rows: pageRows
    });
  }

  return {
    rowCount: items.length,
    rowsPerPage: pageSize,
    pageCount: pageCount,
    pages: pages
  };
}

function previewAgencyReceivableOwnerMobileExportPayloadTHSV2(request) {
  const payload = getAgencyReceivableOwnerMobileExportPayloadTHSV2(
    request || {
      period: 'all',
      topLimit: 20
    }
  );

  Logger.log(JSON.stringify(payload, null, 2));
  return payload;
}

function testAgencyReceivableOwnerMobileExportPayloadTHSV2() {
  const payload = getAgencyReceivableOwnerMobileExportPayloadTHSV2({
    period: 'all',
    topLimit: 20
  });

  const errors = [];
  const canvas = payload.presentation && payload.presentation.canvas || {};

  if (payload.success !== true) errors.push('success bukan true.');
  if (payload.scope.metric !== 'COLLECTION_RATE') errors.push('Metric bukan COLLECTION_RATE.');
  if (payload.scope.template !== 'OWNER_AGENCY_MOBILE') errors.push('Template owner tidak sesuai.');
  if (payload.scope.financeBasis !== 'APPROVED') errors.push('Finance basis bukan APPROVED.');
  if (Number(canvas.width || 0) !== 1080) errors.push('Canvas width bukan 1080.');
  if (Number(canvas.height || 0) !== 1920) errors.push('Canvas height bukan 1920.');
  if (Number(payload.pagination.rowsPerPage || 0) !== 15) errors.push('Rows per page bukan 15.');

  (payload.pagination.pages || []).forEach(function(page) {
    if (Number(page.rowCount || 0) > 15) {
      errors.push('Halaman memiliki lebih dari 15 agency.');
    }
  });

  (payload.rows || []).forEach(function(row, index) {
    [
      'grossCollection',
      'refundOut',
      'closingReceivable',
      'openingReceivable',
      'newBilling'
    ].forEach(function(key) {
      if (Object.prototype.hasOwnProperty.call(row, key)) {
        errors.push('Forbidden owner row field terdeteksi pada row ' + (index + 1) + ': ' + key);
      }
    });
  });

  const result = {
    success: errors.length === 0,
    stage: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.STAGE,
    version: AGENCY_RECEIVABLE_OWNER_MOBILE_V2_CONFIG.VERSION,
    metric: payload.scope.metric,
    template: payload.scope.template,
    financeBasis: payload.scope.financeBasis,
    gateStatus: payload.integrity.gateStatus,
    canvasWidth: canvas.width,
    canvasHeight: canvas.height,
    rowsPerPage: payload.pagination.rowsPerPage,
    rowCount: payload.pagination.rowCount,
    pageCount: payload.pagination.pageCount,
    errors: errors
  };

  Logger.log(JSON.stringify(result, null, 2));

  if (!result.success) {
    throw new Error('Owner Agency Mobile payload test gagal: ' + errors.join(' | '));
  }

  return result;
}
