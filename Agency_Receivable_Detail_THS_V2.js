/**
 * =========================================================
 * Agency_Receivable_Detail_THS_V2.gs
 * STAGE 2E.1D.4D.1–4D.2
 * FINAL DETAIL CONTRACT & BACKEND AGENCY DETAIL ADAPTER
 * =========================================================
 *
 * PURPOSE
 * Menyediakan detail piutang satu agency yang dipilih dari
 * Dedicated Receivable & Collection Page.
 *
 * LOCKED BOUNDARIES
 * - Dashboard Agency tidak diubah.
 * - Agency Receivable Engine v1.0.2 tidak diubah.
 * - Validation Layer 2E.1D.3 tidak diubah.
 * - Dedicated Page Adapter 2E.1D.4B tidak diubah.
 * - Finance basis hanya APPROVED.
 * - Pending bukan collection.
 * - Mutasi bukan cash baru.
 * - Refund mengurangi net collection.
 * - PUBLIC_TOP_10 dilarang.
 * - Collection Rate denominator nol = null.
 * - Semua perhitungan memakai helper resmi Receivable Engine.
 * - Endpoint bersifat READ ONLY.
 *
 * ARCHITECTURE
 * Frontend
 *   -> getAgencyReceivableAgencyDetailTHSV2()
 *   -> Ranking Engine (agency summary + official integrity)
 *   -> Detail replay memakai pure helper Engine yang sama
 *   -> Agency-only buyer rows dan unit rows
 *   -> Detail reconciliation terhadap agency summary
 *
 * NOTE
 * Endpoint detail bersifat lazy-load. Ia hanya dipanggil ketika
 * operator memilih satu agency. Tidak ada penulisan Google Sheets.
 * =========================================================
 */

const AGENCY_RECEIVABLE_DETAIL_V2_CONFIG = {
  CONTRACT_VERSION:
    '2E.1D.4D.1-detail-contract-v1',

  VERSION:
    '2E.1D.4D.2-detail-adapter-v1',

  STAGE:
    '2E.1D.4D.2',

  ENDPOINT:
    'getAgencyReceivableAgencyDetailTHSV2',

  DEFAULT_METRIC:
    'RECEIVABLE_OUTSTANDING',

  DEFAULT_PERIOD:
    'last7',

  FORCED_TEMPLATE:
    'FULL_RANKING',

  FORBIDDEN_TEMPLATE:
    'PUBLIC_TOP_10',

  MAX_AGENCY_KEY_LENGTH:
    160,

  TOLERANCE_AMOUNT:
    1,

  ALLOWED_METRICS: [
    'RECEIVABLE_OUTSTANDING',
    'COLLECTED_RECEIVABLE',
    'COLLECTION_RATE'
  ]
};


/**
 * =========================================================
 * FINAL DETAIL CONTRACT — PUBLIC ENDPOINT
 * =========================================================
 *
 * request:
 * {
 *   agencyKey: 'ISNINE',
 *   metric: 'RECEIVABLE_OUTSTANDING',
 *   period: 'last7',
 *   startDate: '',
 *   endDate: ''
 * }
 *
 * response:
 * {
 *   success,
 *   metadata,
 *   scope,
 *   integrity,
 *   agency,
 *   movementBridge,
 *   buyerRows,
 *   unitRows,
 *   notes,
 *   ui
 * }
 */
function getAgencyReceivableAgencyDetailTHSV2(
  request
) {
  assertAgencyReceivableDetailDependenciesTHSV2_();

  const filters =
    normalizeAgencyReceivableDetailRequestTHSV2_(
      request || {}
    );

  /*
   * Engine public tetap menjadi sumber agency summary,
   * rank, metadata, scope, dan official integrity.
   */
  const enginePayload =
    getAgencyReceivableRankingPayloadTHSV2({
      metric: filters.metric,
      template:
        AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
          .FORCED_TEMPLATE,
      period: filters.period,
      startDate: filters.startDate,
      endDate: filters.endDate,
      includeZeroRows: true,
      includeUnitRows: false,
      search: '',
      applySearch: false
    });

  const pageIntegrity =
    buildAgencyReceivablePageIntegrityTHSV2_(
      enginePayload
    );

  const selectedAgency =
    findAgencyReceivableDetailAgencyTHSV2_(
      enginePayload.rows || [],
      filters.agencyKey
    );

  if (!selectedAgency) {
    throw new Error(
      'Agency tidak ditemukan pada Receivable roster: ' +
      filters.agencyKey
    );
  }

  /*
   * Detail unit dibangun dengan pure helper Engine yang sama.
   * Engine file tidak diubah dan formula tidak diduplikasi.
   */
  const detailModel =
    buildAgencyReceivableSelectedDetailTHSV2_(
      filters,
      selectedAgency
    );

  const detailReconciliation =
    reconcileAgencyReceivableDetailTHSV2_(
      selectedAgency,
      detailModel.summary
    );

  const errors =
    (pageIntegrity.errors || []).slice();

  const warnings =
    (pageIntegrity.warnings || []).slice();

  if (!detailReconciliation.success) {
    errors.push(
      'DETAIL_RECONCILIATION: selisih maksimum ' +
      detailReconciliation.maxAbsoluteDifference
    );
  }

  const gateStatus =
    errors.length
      ? 'FAIL'
      : (
          warnings.length
            ? 'PASS_WITH_WARNING'
            : 'PASS'
        );

  const canRenderDetail =
    gateStatus !== 'FAIL';

  const agencyOutput =
    sanitizeAgencyReceivableDetailAgencyTHSV2_(
      selectedAgency
    );

  const unitRows =
    canRenderDetail
      ? detailModel.unitRows
      : [];

  const buyerRows =
    canRenderDetail
      ? detailModel.buyerRows
      : [];

  const metadata =
    Object.assign(
      {},
      enginePayload.metadata || {},
      {
        detailAdapter:
          'Agency Receivable Selected Detail Adapter THS V2',

        detailContractVersion:
          AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
            .CONTRACT_VERSION,

        detailVersion:
          AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
            .VERSION,

        detailStage:
          AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
            .STAGE,

        detailEndpoint:
          AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
            .ENDPOINT,

        readOnly: true
      }
    );

  const scope =
    Object.assign(
      {},
      enginePayload.scope || {},
      {
        agencyKey:
          agencyOutput.agencyKey,

        agencyName:
          agencyOutput.agencyName,

        agencyId:
          agencyOutput.agencyId,

        template:
          AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
            .FORCED_TEMPLATE,

        financeBasis:
          'APPROVED'
      }
    );

  return {
    success:
      errors.length === 0,

    metadata:
      metadata,

    scope:
      scope,

    integrity:
      {
        success:
          errors.length === 0,

        gateStatus:
          gateStatus,

        stage:
          AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
            .STAGE,

        detailVersion:
          AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
            .VERSION,

        validationVersion:
          pageIntegrity.validationVersion || '',

        engineVersion:
          pageIntegrity.engineVersion || '',

        dataStatus:
          pageIntegrity.dataStatus || '',

        historicalCoveragePercent:
          pageIntegrity
            .historicalCoveragePercent,

        equationDifference:
          pageIntegrity.equationDifference,

        snapshotDifference:
          pageIntegrity.snapshotDifference,

        detailReconciliation:
          detailReconciliation,

        warningCount:
          warnings.length,

        errorCount:
          errors.length,

        warnings:
          warnings,

        errors:
          errors
      },

    agency:
      agencyOutput,

    movementBridge:
      buildAgencyReceivableDetailMovementBridgeTHSV2_(
        agencyOutput
      ),

    buyerRows:
      buyerRows,

    unitRows:
      unitRows,

    notes:
      {
        definitions:
          (
            enginePayload.notes &&
            enginePayload.notes.definitions
          ) || [],

        warnings:
          (
            enginePayload.notes &&
            enginePayload.notes.warnings
          ) || [],

        agencyWarningCodes:
          agencyOutput.warningCodes || [],

        detailWarningCodes:
          detailModel.warningCodes,

        warningDictionary:
          getAgencyReceivableDetailWarningDictionaryTHSV2_(),

        reconciliation:
          detailReconciliation,

        dataQuality:
          (
            enginePayload.notes &&
            enginePayload.notes.dataQuality
          ) || {}
      },

    ui:
      buildAgencyReceivableDetailUiContractTHSV2_(
        agencyOutput,
        scope,
        gateStatus,
        buyerRows,
        unitRows
      )
  };
}


/**
 * =========================================================
 * REQUEST NORMALIZATION & PRIVACY GUARD
 * =========================================================
 */
function normalizeAgencyReceivableDetailRequestTHSV2_(
  request
) {
  const row = request || {};

  const requestedTemplate =
    String(row.template || '')
      .trim()
      .toUpperCase();

  if (
    requestedTemplate ===
    AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
      .FORBIDDEN_TEMPLATE
  ) {
    throw new Error(
      'PUBLIC_TOP_10 dilarang untuk data detail piutang.'
    );
  }

  const agencyKey =
    normalizeAgencyReceivableKeyTHSV2_(
      row.agencyKey
    );

  if (!agencyKey) {
    throw new Error(
      'agencyKey wajib diisi.'
    );
  }

  if (
    agencyKey.length >
    AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
      .MAX_AGENCY_KEY_LENGTH
  ) {
    throw new Error(
      'agencyKey melebihi batas karakter.'
    );
  }

  const requestedMetric =
    String(
      row.metric ||
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .DEFAULT_METRIC
    )
      .trim()
      .toUpperCase();

  const metric =
    AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
      .ALLOWED_METRICS
      .indexOf(requestedMetric) !== -1
      ? requestedMetric
      : AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
          .DEFAULT_METRIC;

  const period =
    String(
      row.period ||
      row.filter ||
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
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
    agencyKey:
      agencyKey,

    metric:
      metric,

    template:
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .FORCED_TEMPLATE,

    period:
      period || 'all',

    startDate:
      period === 'custom'
        ? startDate
        : '',

    endDate:
      period === 'custom'
        ? endDate
        : ''
  };
}


/**
 * =========================================================
 * SELECTED AGENCY DETAIL REPLAY
 * =========================================================
 * Menggunakan helper resmi Engine v1.0.2.
 * Tidak menulis dan tidak mengubah Engine.
 */
function buildAgencyReceivableSelectedDetailTHSV2_(
  filters,
  selectedAgency
) {
  const range =
    getDashboardDateRange_({
      filter:
        filters.period,
      startDate:
        filters.startDate,
      endDate:
        filters.endDate
    });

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

  const rawTransactions =
    getAllTransactions() || [];

  const dedupedTransactions =
    dedupeManagerialTransactionsV2_(
      rawTransactions
    );

  const rawMapById = {};

  dedupedTransactions.forEach(
    function(row) {
      const id =
        String(
          row.idTransaksi || ''
        ).trim();

      if (id) {
        rawMapById[id] = row;
      }
    }
  );

  const classifiedTransactions =
    dedupedTransactions.map(
      function(row) {
        const classified =
          classifyManagerialLedgerRowTHS_(
            row
          );

        return enrichAgencyReceivableTransactionTHSV2_(
          classified,
          rawMapById[
            String(
              row.idTransaksi || ''
            ).trim()
          ] || row
        );
      }
    );

  const auditLogs =
    getManagerialAuditLogsV2_() || [];

  const priceRevisionLogs =
    getAgencyReceivablePriceRevisionLogsTHSV2_();

  const masterRows =
    (getMasterKavling() || [])
      .filter(
        isManagerialActiveMasterRowV2_
      );

  const unitModels =
    buildAgencyReceivableUnitModelsTHSV2_({
      transactions:
        classifiedTransactions,

      auditLogs:
        auditLogs,

      priceRevisionLogs:
        priceRevisionLogs,

      masterRows:
        masterRows
    });

  const unitRows = [];
  const warningSet = {};

  unitModels.forEach(function(model) {
    const simulation =
      simulateAgencyReceivableUnitTHSV2_(
        model,
        {
          startTimestamp:
            startTimestamp,

          endTimestamp:
            endTimestamp,

          isAllPeriod:
            !range.start &&
            !range.end
        }
      );

    if (!simulation.isRelevant) {
      return;
    }

    const selectedContributions =
      (simulation.contributions || [])
        .filter(function(contribution) {
          return (
            contribution.identity &&
            normalizeAgencyReceivableKeyTHSV2_(
              contribution.identity
                .agencyKey ||
              contribution.identity
                .agencyName
            ) ===
              filters.agencyKey
          );
        });

    if (!selectedContributions.length) {
      return;
    }

    const row =
      buildAgencyReceivableSelectedUnitRowTHSV2_(
        model,
        simulation,
        selectedContributions,
        selectedAgency
      );

    unitRows.push(row);

    (row.warningCodes || [])
      .forEach(function(code) {
        if (code) {
          warningSet[code] = true;
        }
      });
  });

  sortAgencyReceivableDetailRowsTHSV2_(
    unitRows,
    filters.metric
  );

  unitRows.forEach(function(row, index) {
    row.detailRank = index + 1;
    row.rankValue =
      getAgencyReceivableDetailMetricValueTHSV2_(
        row,
        filters.metric
      );
  });

  const buyerRows =
    buildAgencyReceivableBuyerRowsTHSV2_(
      unitRows,
      filters.metric
    );

  const summary =
    summarizeAgencyReceivableDetailRowsTHSV2_(
      unitRows,
      selectedAgency
    );

  return {
    summary:
      summary,

    buyerRows:
      buyerRows,

    unitRows:
      unitRows,

    warningCodes:
      Object.keys(warningSet)
  };
}


function buildAgencyReceivableSelectedUnitRowTHSV2_(
  model,
  simulation,
  selectedContributions,
  selectedAgency
) {
  const summary =
    summarizeAgencyReceivableContributionsTHSV2_(
      selectedContributions
    );

  return {
    agencyId:
      selectedAgency.agencyId || '',

    agencyKey:
      selectedAgency.agencyKey || '',

    agencyName:
      selectedAgency.agencyName || '',

    idKavling:
      model.idKavling || '',

    blokNoKavling:
      model.blokNoKavling || '',

    type:
      model.type || '',

    luas:
      Number(model.luas || 0),

    buyerKey:
      model.buyerKey || '',

    buyerName:
      model.buyerName || '',

    openingReceivable:
      Number(
        summary.openingReceivable || 0
      ),

    newBilling:
      Number(
        summary.newBilling || 0
      ),

    positivePriceAdjustment:
      Number(
        summary
          .positivePriceAdjustment || 0
      ),

    negativePriceAdjustment:
      Number(
        summary
          .negativePriceAdjustment || 0
      ),

    cancellationRelief:
      Number(
        summary.cancellationRelief || 0
      ),

    totalReceivableManaged:
      Number(
        summary.totalReceivableManaged || 0
      ),

    grossCollection:
      Number(
        summary.grossCollection || 0
      ),

    partialRefundOut:
      Number(
        summary.partialRefundOut || 0
      ),

    cancellationRefundOut:
      Number(
        summary.cancellationRefundOut || 0
      ),

    refundOut:
      Number(
        summary.refundOut || 0
      ),

    netCashCollection:
      Number(
        summary.netCashCollection || 0
      ),

    eligibleCollection:
      Number(
        summary.eligibleCollection || 0
      ),

    closingReceivableRaw:
      Number(
        summary.closingReceivableRaw || 0
      ),

    closingReceivable:
      Number(
        summary.closingReceivable || 0
      ),

    creditBalance:
      Number(
        summary.creditBalance || 0
      ),

    collectionRate:
      summary.collectionRate === null ||
      summary.collectionRate === undefined
        ? null
        : Number(summary.collectionRate),

    cashInCount:
      Number(
        summary.cashInCount || 0
      ),

    partialRefundCount:
      Number(
        summary.partialRefundCount || 0
      ),

    cancellationCount:
      Number(
        summary.cancellationCount || 0
      ),

    mutationCount:
      Number(
        summary.mutationCount || 0
      ),

    adjustmentCount:
      Number(
        summary.adjustmentCount || 0
      ),

    dataConfidence:
      simulation.dataConfidence || 'FULL',

    warningCodes:
      uniqueAgencyReceivableDetailValuesTHSV2_(
        simulation.warningCodes || []
      ),

    eventCount:
      (model.events || []).length,

    agencyContributionCount:
      selectedContributions.length
  };
}


/**
 * =========================================================
 * BUYER BREAKDOWN
 * =========================================================
 */
function buildAgencyReceivableBuyerRowsTHSV2_(
  unitRows,
  metric
) {
  const map = {};

  (unitRows || []).forEach(function(unit) {
    const buyerKey =
      String(
        unit.buyerKey ||
        unit.buyerName ||
        'UNKNOWN_BUYER'
      ).trim();

    if (!map[buyerKey]) {
      map[buyerKey] = {
        buyerKey:
          buyerKey,

        buyerName:
          unit.buyerName || buyerKey,

        unitCount:
          0,

        totalLuas:
          0,

        openingReceivable:
          0,

        newBilling:
          0,

        positivePriceAdjustment:
          0,

        negativePriceAdjustment:
          0,

        cancellationRelief:
          0,

        totalReceivableManaged:
          0,

        grossCollection:
          0,

        partialRefundOut:
          0,

        cancellationRefundOut:
          0,

        refundOut:
          0,

        netCashCollection:
          0,

        eligibleCollection:
          0,

        closingReceivable:
          0,

        creditBalance:
          0,

        collectionRate:
          null,

        dataConfidence:
          'FULL',

        warningCodes:
          [],

        unitIds:
          [],

        _warningSet:
          {},

        _confidenceSet:
          {}
      };
    }

    const target = map[buyerKey];

    target.unitCount += 1;
    target.totalLuas +=
      Number(unit.luas || 0);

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
      'closingReceivable',
      'creditBalance'
    ].forEach(function(field) {
      target[field] +=
        Number(unit[field] || 0);
    });

    target.unitIds.push(
      unit.idKavling || ''
    );

    target._confidenceSet[
      unit.dataConfidence || 'FULL'
    ] = true;

    (unit.warningCodes || [])
      .forEach(function(code) {
        if (code) {
          target._warningSet[code] = true;
        }
      });
  });

  const rows =
    Object.keys(map)
      .map(function(key) {
        const row = map[key];

        row.totalLuas =
          roundAgencyReceivableDetailTHSV2_(
            row.totalLuas
          );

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
          'closingReceivable',
          'creditBalance'
        ].forEach(function(field) {
          row[field] =
            roundAgencyReceivableDetailTHSV2_(
              row[field]
            );
        });

        row.eligibleCollection =
          roundAgencyReceivableDetailTHSV2_(
            Math.min(
              Math.max(
                row.netCashCollection,
                0
              ),
              row.totalReceivableManaged
            )
          );

        row.collectionRate =
          row.totalReceivableManaged > 0
            ? roundAgencyReceivableDetailTHSV2_(
                (
                  row.eligibleCollection /
                  row.totalReceivableManaged
                ) * 100
              )
            : null;

        if (row._confidenceSet.PARTIAL) {
          row.dataConfidence = 'PARTIAL';
        } else if (
          row._confidenceSet.INFERRED
        ) {
          row.dataConfidence = 'INFERRED';
        } else {
          row.dataConfidence = 'FULL';
        }

        row.warningCodes =
          Object.keys(row._warningSet);

        row.unitIds =
          uniqueAgencyReceivableDetailValuesTHSV2_(
            row.unitIds
          );

        delete row._warningSet;
        delete row._confidenceSet;

        return row;
      });

  sortAgencyReceivableDetailRowsTHSV2_(
    rows,
    metric
  );

  rows.forEach(function(row, index) {
    row.detailRank = index + 1;
    row.rankValue =
      getAgencyReceivableDetailMetricValueTHSV2_(
        row,
        metric
      );
  });

  return rows;
}


/**
 * =========================================================
 * DETAIL SUMMARY & RECONCILIATION
 * =========================================================
 */
function summarizeAgencyReceivableDetailRowsTHSV2_(
  unitRows,
  selectedAgency
) {
  const summary = {
    agencyId:
      selectedAgency.agencyId || '',

    agencyKey:
      selectedAgency.agencyKey || '',

    agencyName:
      selectedAgency.agencyName || '',

    buyerCount:
      0,

    unitCount:
      (unitRows || []).length,

    openingReceivable:
      0,

    newBilling:
      0,

    positivePriceAdjustment:
      0,

    negativePriceAdjustment:
      0,

    cancellationRelief:
      0,

    totalReceivableManaged:
      0,

    grossCollection:
      0,

    partialRefundOut:
      0,

    cancellationRefundOut:
      0,

    refundOut:
      0,

    netCashCollection:
      0,

    eligibleCollection:
      0,

    closingReceivable:
      0,

    creditBalance:
      0,

    collectionRate:
      null
  };

  const buyerSet = {};

  (unitRows || []).forEach(function(row) {
    if (row.buyerKey || row.buyerName) {
      buyerSet[
        String(
          row.buyerKey ||
          row.buyerName
        )
      ] = true;
    }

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
      'closingReceivable',
      'creditBalance'
    ].forEach(function(field) {
      summary[field] +=
        Number(row[field] || 0);
    });
  });

  summary.buyerCount =
    Object.keys(buyerSet).length;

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
    'closingReceivable',
    'creditBalance'
  ].forEach(function(field) {
    summary[field] =
      roundAgencyReceivableDetailTHSV2_(
        summary[field]
      );
  });

  summary.eligibleCollection =
    roundAgencyReceivableDetailTHSV2_(
      Math.min(
        Math.max(
          summary.netCashCollection,
          0
        ),
        summary.totalReceivableManaged
      )
    );

  summary.collectionRate =
    summary.totalReceivableManaged > 0
      ? roundAgencyReceivableDetailTHSV2_(
          (
            summary.eligibleCollection /
            summary.totalReceivableManaged
          ) * 100
        )
      : null;

  return summary;
}


function reconcileAgencyReceivableDetailTHSV2_(
  agencyRow,
  detailSummary
) {
  const fields = [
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
  ];

  const differences = {};
  let maxAbsoluteDifference = 0;

  fields.forEach(function(field) {
    const expected =
      Number(agencyRow[field] || 0);

    const actual =
      Number(detailSummary[field] || 0);

    const difference =
      roundAgencyReceivableDetailTHSV2_(
        actual - expected
      );

    differences[field] = {
      expected:
        expected,

      actual:
        actual,

      difference:
        difference
    };

    maxAbsoluteDifference =
      Math.max(
        maxAbsoluteDifference,
        Math.abs(difference)
      );
  });

  const expectedRate =
    agencyRow.collectionRate === null ||
    agencyRow.collectionRate === undefined
      ? null
      : Number(agencyRow.collectionRate);

  const actualRate =
    detailSummary.collectionRate === null ||
    detailSummary.collectionRate === undefined
      ? null
      : Number(detailSummary.collectionRate);

  const rateDifference =
    expectedRate === null &&
    actualRate === null
      ? 0
      : roundAgencyReceivableDetailTHSV2_(
          Number(actualRate || 0) -
          Number(expectedRate || 0)
        );

  differences.collectionRate = {
    expected:
      expectedRate,

    actual:
      actualRate,

    difference:
      rateDifference
  };

  return {
    success:
      maxAbsoluteDifference <=
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .TOLERANCE_AMOUNT &&
      Math.abs(rateDifference) <= 0.01,

    toleranceAmount:
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .TOLERANCE_AMOUNT,

    maxAbsoluteDifference:
      roundAgencyReceivableDetailTHSV2_(
        maxAbsoluteDifference
      ),

    collectionRateDifference:
      rateDifference,

    differences:
      differences
  };
}


/**
 * =========================================================
 * OUTPUT SANITIZERS & UI CONTRACT
 * =========================================================
 */
function sanitizeAgencyReceivableDetailAgencyTHSV2_(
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
      source.agencyId || '',

    agencyKey:
      source.agencyKey || '',

    agencyName:
      source.agencyName || '',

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
      source.dataConfidence || 'FULL',

    warningCodes:
      uniqueAgencyReceivableDetailValuesTHSV2_(
        source.warningCodes || []
      )
  };
}


function buildAgencyReceivableDetailMovementBridgeTHSV2_(
  agency
) {
  return {
    openingReceivable:
      agency.openingReceivable,

    newBilling:
      agency.newBilling,

    positivePriceAdjustment:
      agency.positivePriceAdjustment,

    negativePriceAdjustment:
      agency.negativePriceAdjustment,

    cancellationRelief:
      agency.cancellationRelief,

    totalReceivableManaged:
      agency.totalReceivableManaged,

    grossCollection:
      agency.grossCollection,

    refundOut:
      agency.refundOut,

    netCashCollection:
      agency.netCashCollection,

    closingReceivable:
      agency.closingReceivable,

    creditBalance:
      agency.creditBalance,

    collectionRate:
      agency.collectionRate
  };
}


function buildAgencyReceivableDetailUiContractTHSV2_(
  agency,
  scope,
  gateStatus,
  buyerRows,
  unitRows
) {
  return {
    title:
      agency.agencyName || 'Detail Agency',

    subtitle:
      'Breakdown piutang dan collection berdasarkan Finance Approved.',

    periodLabel:
      scope.periodLabel || '',

    metric:
      scope.metric || '',

    metricLabel:
      scope.metricLabel || '',

    financeBasisLabel:
      'Finance Approved',

    gateStatus:
      gateStatus,

    canRenderDetail:
      gateStatus !== 'FAIL',

    emptyState:
      gateStatus === 'FAIL'
        ? 'VALIDATION_FAILED'
        : (
            unitRows.length
              ? ''
              : 'NO_AGENCY_DETAIL'
          ),

    buyerCount:
      buyerRows.length,

    unitCount:
      unitRows.length,

    collectionRateDisplay:
      agency.collectionRate === null
        ? 'DASH'
        : 'PERCENT'
  };
}


function getAgencyReceivableDetailWarningDictionaryTHSV2_() {
  return {
    MISSING_INITIAL_PRICE:
      'Harga awal unit belum dapat direkonstruksi penuh.',

    NO_ELIGIBLE_TRANSACTION:
      'Tidak ditemukan transaksi Finance Approved yang memenuhi kontrak.',

    MISSING_AGENCY:
      'Identitas agency belum dapat dipetakan.',

    INFERRED_PRICE_ADJUSTMENT:
      'Perubahan harga disimpulkan dari konteks transaksi.',

    PRICE_EVENT_OPENED_CONTRACT:
      'Kontrak dibuka dari peristiwa perubahan harga.',

    UNMATCHED_MUTATION_PAIR:
      'Pasangan mutasi masuk dan keluar belum lengkap.',

    AGENCY_TRANSFER_IN_PERIOD:
      'Unit berpindah agency di dalam periode terpilih.'
  };
}


/**
 * =========================================================
 * SORTING & HELPERS
 * =========================================================
 */
function findAgencyReceivableDetailAgencyTHSV2_(
  rows,
  agencyKey
) {
  const normalized =
    normalizeAgencyReceivableKeyTHSV2_(
      agencyKey
    );

  return (rows || []).filter(function(row) {
    return (
      normalizeAgencyReceivableKeyTHSV2_(
        row.agencyKey ||
        row.agencyName
      ) === normalized
    );
  })[0] || null;
}


function sortAgencyReceivableDetailRowsTHSV2_(
  rows,
  metric
) {
  rows.sort(function(a, b) {
    const valueA =
      getAgencyReceivableDetailMetricValueTHSV2_(
        a,
        metric
      );

    const valueB =
      getAgencyReceivableDetailMetricValueTHSV2_(
        b,
        metric
      );

    const safeA =
      valueA === null
        ? Number.NEGATIVE_INFINITY
        : Number(valueA || 0);

    const safeB =
      valueB === null
        ? Number.NEGATIVE_INFINITY
        : Number(valueB || 0);

    if (safeA !== safeB) {
      return safeB - safeA;
    }

    const outstandingDifference =
      Number(b.closingReceivable || 0) -
      Number(a.closingReceivable || 0);

    if (outstandingDifference !== 0) {
      return outstandingDifference;
    }

    return String(
      a.buyerName ||
      a.blokNoKavling ||
      a.idKavling ||
      ''
    ).localeCompare(
      String(
        b.buyerName ||
        b.blokNoKavling ||
        b.idKavling ||
        ''
      ),
      'id'
    );
  });
}


function getAgencyReceivableDetailMetricValueTHSV2_(
  row,
  metric
) {
  if (metric === 'COLLECTED_RECEIVABLE') {
    return Number(
      row.netCashCollection || 0
    );
  }

  if (metric === 'COLLECTION_RATE') {
    return row.collectionRate === null ||
      row.collectionRate === undefined
        ? null
        : Number(row.collectionRate);
  }

  return Number(
    row.closingReceivable || 0
  );
}


function uniqueAgencyReceivableDetailValuesTHSV2_(
  values
) {
  const map = {};

  (values || []).forEach(function(value) {
    const key =
      String(value || '').trim();

    if (key) {
      map[key] = true;
    }
  });

  return Object.keys(map);
}


function roundAgencyReceivableDetailTHSV2_(
  value
) {
  const numeric =
    Number(value || 0);

  if (
    typeof roundAgencyReceivableTHSV2_ ===
    'function'
  ) {
    return roundAgencyReceivableTHSV2_(
      numeric
    );
  }

  return Math.round(
    numeric * 100
  ) / 100;
}


/**
 * =========================================================
 * DEPENDENCY GUARD
 * =========================================================
 */
function assertAgencyReceivableDetailDependenciesTHSV2_() {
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
    typeof buildAgencyReceivablePageIntegrityTHSV2_ !==
    'function'
  ) {
    missing.push(
      'buildAgencyReceivablePageIntegrityTHSV2_'
    );
  }

  if (
    typeof getDashboardDateRange_ !==
    'function'
  ) {
    missing.push(
      'getDashboardDateRange_'
    );
  }

  if (
    typeof getAllTransactions !==
    'function'
  ) {
    missing.push(
      'getAllTransactions'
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
    typeof classifyManagerialLedgerRowTHS_ !==
    'function'
  ) {
    missing.push(
      'classifyManagerialLedgerRowTHS_'
    );
  }

  if (
    typeof enrichAgencyReceivableTransactionTHSV2_ !==
    'function'
  ) {
    missing.push(
      'enrichAgencyReceivableTransactionTHSV2_'
    );
  }

  if (
    typeof getManagerialAuditLogsV2_ !==
    'function'
  ) {
    missing.push(
      'getManagerialAuditLogsV2_'
    );
  }

  if (
    typeof getAgencyReceivablePriceRevisionLogsTHSV2_ !==
    'function'
  ) {
    missing.push(
      'getAgencyReceivablePriceRevisionLogsTHSV2_'
    );
  }

  if (
    typeof getMasterKavling !==
    'function'
  ) {
    missing.push(
      'getMasterKavling'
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
    typeof buildAgencyReceivableUnitModelsTHSV2_ !==
    'function'
  ) {
    missing.push(
      'buildAgencyReceivableUnitModelsTHSV2_'
    );
  }

  if (
    typeof simulateAgencyReceivableUnitTHSV2_ !==
    'function'
  ) {
    missing.push(
      'simulateAgencyReceivableUnitTHSV2_'
    );
  }

  if (
    typeof summarizeAgencyReceivableContributionsTHSV2_ !==
    'function'
  ) {
    missing.push(
      'summarizeAgencyReceivableContributionsTHSV2_'
    );
  }

  if (
    typeof normalizeAgencyReceivableKeyTHSV2_ !==
    'function'
  ) {
    missing.push(
      'normalizeAgencyReceivableKeyTHSV2_'
    );
  }

  if (missing.length) {
    throw new Error(
      'Dependency Agency Receivable Detail belum tersedia: ' +
      missing.join(', ')
    );
  }
}


/**
 * =========================================================
 * TEST 1 — FINAL DETAIL CONTRACT
 * =========================================================
 */
function testAgencyReceivableDetailContractTHSV2() {
  assertAgencyReceivableDetailDependenciesTHSV2_();

  const pagePayload =
    getAgencyReceivablePageDataTHSV2({
      metric:
        'RECEIVABLE_OUTSTANDING',
      template:
        'FULL_RANKING',
      period:
        'last7',
      includeZeroRows:
        true,
      includeUnitRows:
        false
    });

  const selected =
    (pagePayload.rankings || [])
      .filter(function(row) {
        return Number(row.unitCount || 0) > 0;
      })[0] ||
    (pagePayload.rankings || [])[0];

  if (!selected) {
    throw new Error(
      'Tidak ada agency untuk menjalankan test detail contract.'
    );
  }

  const payload =
    getAgencyReceivableAgencyDetailTHSV2({
      agencyKey:
        selected.agencyKey,
      metric:
        'RECEIVABLE_OUTSTANDING',
      period:
        'last7'
    });

  const errors = [];

  [
    'metadata',
    'scope',
    'integrity',
    'agency',
    'movementBridge',
    'buyerRows',
    'unitRows',
    'notes',
    'ui'
  ].forEach(function(key) {
    if (
      payload[key] === null ||
      payload[key] === undefined
    ) {
      errors.push(
        'Contract key tidak tersedia: ' +
        key
      );
    }
  });

  if (
    payload.metadata
      .detailContractVersion !==
    AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
      .CONTRACT_VERSION
  ) {
    errors.push(
      'Detail contract version tidak sesuai.'
    );
  }

  if (
    payload.metadata.readOnly !== true
  ) {
    errors.push(
      'Detail endpoint wajib readOnly.'
    );
  }

  if (
    payload.scope.financeBasis !==
    'APPROVED'
  ) {
    errors.push(
      'Finance basis detail wajib APPROVED.'
    );
  }

  if (
    payload.scope.template !==
    AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
      .FORCED_TEMPLATE
  ) {
    errors.push(
      'Detail template wajib FULL_RANKING.'
    );
  }

  if (
    normalizeAgencyReceivableKeyTHSV2_(
      payload.agency.agencyKey
    ) !==
    normalizeAgencyReceivableKeyTHSV2_(
      selected.agencyKey
    )
  ) {
    errors.push(
      'Agency detail tidak sesuai request.'
    );
  }

  const leakedUnit =
    (payload.unitRows || [])
      .filter(function(row) {
        return (
          normalizeAgencyReceivableKeyTHSV2_(
            row.agencyKey
          ) !==
          normalizeAgencyReceivableKeyTHSV2_(
            selected.agencyKey
          )
        );
      })[0];

  if (leakedUnit) {
    errors.push(
      'Unit agency lain bocor ke detail payload.'
    );
  }

  const result = {
    success:
      errors.length === 0,

    stage:
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .STAGE,

    contractVersion:
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .CONTRACT_VERSION,

    detailVersion:
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .VERSION,

    agencyKey:
      payload.agency.agencyKey,

    buyerRows:
      payload.buyerRows.length,

    unitRows:
      payload.unitRows.length,

    gateStatus:
      payload.integrity.gateStatus,

    detailReconciliation:
      payload.integrity
        .detailReconciliation.success,

    maxDifference:
      payload.integrity
        .detailReconciliation
        .maxAbsoluteDifference,

    missingKeys:
      errors
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Agency Receivable Detail Contract test gagal: ' +
      errors.join(' | ')
    );
  }

  return result;
}


/**
 * =========================================================
 * TEST 2 — BACKEND DETAIL ADAPTER
 * =========================================================
 */
function testAgencyReceivableAgencyDetailAdapterTHSV2() {
  const pagePayload =
    getAgencyReceivablePageDataTHSV2({
      metric:
        'RECEIVABLE_OUTSTANDING',
      template:
        'FULL_RANKING',
      period:
        'last7',
      includeZeroRows:
        true,
      includeUnitRows:
        false
    });

  const selected =
    (pagePayload.rankings || [])
      .filter(function(row) {
        return Number(row.unitCount || 0) > 0;
      })[0] ||
    (pagePayload.rankings || [])[0];

  if (!selected) {
    throw new Error(
      'Tidak ada agency untuk menjalankan adapter test.'
    );
  }

  const payload =
    getAgencyReceivableAgencyDetailTHSV2({
      agencyKey:
        selected.agencyKey,
      metric:
        pagePayload.scope.metric,
      period:
        pagePayload.scope.period,
      startDate:
        pagePayload.scope.startDate,
      endDate:
        pagePayload.scope.endDate
    });

  const errors = [];

  if (
    payload.integrity.gateStatus ===
    'FAIL'
  ) {
    errors.push(
      'Detail integrity gate FAIL.'
    );
  }

  if (
    !payload.integrity
      .detailReconciliation.success
  ) {
    errors.push(
      'Agency summary dan unit detail tidak reconcile.'
    );
  }

  if (
    payload.agency.collectionRate === null &&
    Number(
      payload.agency
        .totalReceivableManaged || 0
    ) > 0
  ) {
    errors.push(
      'Collection Rate null pada denominator positif.'
    );
  }

  if (
    payload.agency.collectionRate !== null &&
    Number(
      payload.agency
        .totalReceivableManaged || 0
    ) <= 0
  ) {
    errors.push(
      'Collection Rate wajib null pada denominator nol.'
    );
  }

  const result = {
    success:
      errors.length === 0,

    stage:
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .STAGE,

    detailVersion:
      AGENCY_RECEIVABLE_DETAIL_V2_CONFIG
        .VERSION,

    agencyKey:
      payload.agency.agencyKey,

    agencyName:
      payload.agency.agencyName,

    rank:
      payload.agency.rank,

    buyerCount:
      payload.agency.buyerCount,

    unitCount:
      payload.agency.unitCount,

    returnedBuyerRows:
      payload.buyerRows.length,

    returnedUnitRows:
      payload.unitRows.length,

    totalReceivableManaged:
      payload.agency
        .totalReceivableManaged,

    netCashCollection:
      payload.agency.netCashCollection,

    closingReceivable:
      payload.agency.closingReceivable,

    collectionRate:
      payload.agency.collectionRate,

    reconciliationDifference:
      payload.integrity
        .detailReconciliation
        .maxAbsoluteDifference,

    gateStatus:
      payload.integrity.gateStatus,

    errors:
      errors
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  if (!result.success) {
    throw new Error(
      'Agency Receivable Detail Adapter test gagal: ' +
      errors.join(' | ')
    );
  }

  return result;
}
