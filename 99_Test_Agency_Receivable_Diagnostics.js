/**
 * =========================================================
 * 99_Test_Agency_Receivable_Diagnostics.gs
 * STAGE 2E.1D.2 — UNIT RECONCILIATION DIAGNOSTIC
 * =========================================================
 *
 * PURPOSE
 * Menemukan unit/kavling yang menyebabkan selisih:
 *
 * Opening + New Billing + Adjustment Naik
 * - Adjustment Turun - Gross Collection
 * + Partial Refund - Cancellation Relief
 *
 * tidak sama dengan:
 *
 * Closing Receivable - Credit Balance
 *
 * READ ONLY.
 * Tidak mengubah engine atau database.
 */


/**
 * Jalankan function ini dari Apps Script.
 *
 * Output dibuat ringkas agar tidak terkena:
 * "Logging output too large. Truncating output."
 */
function diagnoseAgencyReceivableReconciliationTHSV2() {
  assertAgencyReceivableDependenciesTHSV2_();

  const filters =
    normalizeAgencyReceivableFiltersTHSV2_({
      metric: 'RECEIVABLE_OUTSTANDING',
      template: 'FULL_RANKING',
      period: 'all',
      includeZeroRows: true,
      includeUnitRows: true
    });

  const range = getDashboardDateRange_({
    filter: filters.period,
    startDate: filters.startDate,
    endDate: filters.endDate
  });

  const rawTransactions =
    getAllTransactions() || [];

  const dedupedTransactions =
    dedupeManagerialTransactionsV2_(
      rawTransactions
    );

  const rawMapById = {};

  dedupedTransactions.forEach(function(row) {
    const id =
      String(row.idTransaksi || '').trim();

    if (id) rawMapById[id] = row;
  });

  const classifiedTransactions =
    dedupedTransactions.map(function(row) {
      const classified =
        classifyManagerialLedgerRowTHS_(row);

      return enrichAgencyReceivableTransactionTHSV2_(
        classified,
        rawMapById[
          String(row.idTransaksi || '').trim()
        ] || row
      );
    });

  const auditLogs =
    getManagerialAuditLogsV2_() || [];

  const priceRevisionLogs =
    getAgencyReceivablePriceRevisionLogsTHSV2_();

  const masterRows =
    (getMasterKavling() || [])
      .filter(isManagerialActiveMasterRowV2_);

  const rosterResult =
    getAgencyReceivableRosterTHSV2_();

  const currentSnapshot =
    buildAgencyReceivableCurrentSnapshotTHSV2_(
      masterRows,
      classifiedTransactions,
      auditLogs
    );

  const model =
    buildAgencyReceivableModelTHSV2_({
      filters: filters,
      range: range,
      transactions: classifiedTransactions,
      auditLogs: auditLogs,
      priceRevisionLogs: priceRevisionLogs,
      masterRows: masterRows,
      rosterResult: rosterResult,
      currentSnapshot: currentSnapshot
    });

  const unitDifferences =
    (model.unitRows || [])
      .map(function(row) {
        const equationClosing =
          roundAgencyReceivableTHSV2_(
            Number(row.openingReceivable || 0) +
            Number(row.newBilling || 0) +
            Number(
              row.positivePriceAdjustment || 0
            ) -
            Number(
              row.negativePriceAdjustment || 0
            ) -
            Number(row.grossCollection || 0) +
            Number(row.partialRefundOut || 0) -
            Number(row.cancellationRelief || 0)
          );

        const computedClosing =
          roundAgencyReceivableTHSV2_(
            Number(row.closingReceivable || 0) -
            Number(row.creditBalance || 0)
          );

        const difference =
          roundAgencyReceivableTHSV2_(
            equationClosing -
            computedClosing
          );

        return {
          idKavling: row.idKavling,
          blokNoKavling: row.blokNoKavling,
          buyerName: row.buyerName,

          openingReceivable:
            row.openingReceivable,
          newBilling:
            row.newBilling,
          positivePriceAdjustment:
            row.positivePriceAdjustment,
          negativePriceAdjustment:
            row.negativePriceAdjustment,
          grossCollection:
            row.grossCollection,
          partialRefundOut:
            row.partialRefundOut,
          cancellationRefundOut:
            row.cancellationRefundOut,
          cancellationRelief:
            row.cancellationRelief,

          closingReceivable:
            row.closingReceivable,
          creditBalance:
            row.creditBalance,

          equationClosing:
            equationClosing,
          computedClosing:
            computedClosing,
          difference:
            difference,

          dataConfidence:
            row.dataConfidence,
          warningCodes:
            row.warningCodes || [],
          eventCount:
            row.eventCount
        };
      })
      .filter(function(row) {
        return (
          Math.abs(
            Number(row.difference || 0)
          ) > 1
        );
      })
      .sort(function(a, b) {
        return (
          Math.abs(
            Number(b.difference || 0)
          ) -
          Math.abs(
            Number(a.difference || 0)
          )
        );
      });

  const totalUnitDifference =
    roundAgencyReceivableTHSV2_(
      unitDifferences.reduce(
        function(sum, row) {
          return (
            sum +
            Number(row.difference || 0)
          );
        },
        0
      )
    );

  const result = {
    success:
      unitDifferences.length === 0,

    diagnostic:
      'AGENCY_RECEIVABLE_UNIT_RECONCILIATION',

    engineVersion:
      AGENCY_RECEIVABLE_V2_CONFIG.VERSION,

    projectDifference:
      model.reconciliation.difference,

    totalUnitDifference:
      totalUnitDifference,

    affectedUnitCount:
      unitDifferences.length,

    affectedUnits:
      unitDifferences.slice(0, 20),

    projectSummary: {
      openingReceivable:
        model.summary.openingReceivable,
      newBilling:
        model.summary.newBilling,
      positivePriceAdjustment:
        model.summary
          .positivePriceAdjustment,
      negativePriceAdjustment:
        model.summary
          .negativePriceAdjustment,
      grossCollection:
        model.summary.grossCollection,
      partialRefundOut:
        model.summary.partialRefundOut,
      cancellationRefundOut:
        model.summary
          .cancellationRefundOut,
      cancellationRelief:
        model.summary.cancellationRelief,
      closingReceivable:
        model.summary.closingReceivable,
      creditBalance:
        model.summary.creditBalance
    },

    currentSnapshot: {
      estimatedBilling:
        currentSnapshot.estimatedBilling,
      appliedBalance:
        currentSnapshot.appliedBalance,
      outstandingEstimate:
        currentSnapshot.outstandingEstimate,
      unitCount:
        currentSnapshot.unitCount
    }
  };

  /*
   * Logger dibuat dua bagian dan dibatasi maksimal 20 unit,
   * sehingga tetap mudah dibaca.
   */
  Logger.log(
    JSON.stringify(
      {
        success: result.success,
        engineVersion:
          result.engineVersion,
        projectDifference:
          result.projectDifference,
        totalUnitDifference:
          result.totalUnitDifference,
        affectedUnitCount:
          result.affectedUnitCount,
        projectSummary:
          result.projectSummary,
        currentSnapshot:
          result.currentSnapshot
      },
      null,
      2
    )
  );

  Logger.log(
    'AFFECTED UNITS:\n' +
    JSON.stringify(
      result.affectedUnits,
      null,
      2
    )
  );

  return result;
}


/**
 * Diagnostic ringkas khusus event unit.
 *
 * Gunakan setelah diagnoseAgencyReceivableReconciliationTHSV2()
 * menunjukkan ID kavling tertentu.
 *
 * Contoh:
 * inspectAgencyReceivableUnitEventsTHSV2('THS-E-004')
 */
function inspectAgencyReceivableUnitEventsTHSV2(
  idKavling
) {
  const targetId =
    String(idKavling || '').trim();

  if (!targetId) {
    throw new Error(
      'ID Kavling wajib diisi.'
    );
  }

  const rawTransactions =
    getAllTransactions() || [];

  const dedupedTransactions =
    dedupeManagerialTransactionsV2_(
      rawTransactions
    );

  const rawMapById = {};

  dedupedTransactions.forEach(function(row) {
    const id =
      String(row.idTransaksi || '').trim();

    if (id) rawMapById[id] = row;
  });

  const classifiedTransactions =
    dedupedTransactions
      .map(function(row) {
        const classified =
          classifyManagerialLedgerRowTHS_(row);

        return enrichAgencyReceivableTransactionTHSV2_(
          classified,
          rawMapById[
            String(
              row.idTransaksi || ''
            ).trim()
          ] || row
        );
      })
      .filter(function(row) {
        return (
          String(row.idKavling || '').trim() ===
          targetId
        );
      });

  const auditLogs =
    (getManagerialAuditLogsV2_() || [])
      .filter(function(row) {
        return (
          String(row.idKavling || '').trim() ===
          targetId
        );
      });

  const priceRevisionLogs =
    getAgencyReceivablePriceRevisionLogsTHSV2_()
      .filter(function(row) {
        return (
          String(row.idKavling || '').trim() ===
          targetId
        );
      });

  const masterRow =
    (getMasterKavling() || [])
      .filter(function(row) {
        return (
          String(row.idKavling || '').trim() ===
          targetId
        );
      })[0] || {};

  const model =
    buildSingleAgencyReceivableUnitModelTHSV2_({
      idKavling: targetId,
      transactions:
        classifiedTransactions,
      logs:
        auditLogs,
      revisions:
        priceRevisionLogs,
      master:
        masterRow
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

  const compactEvents =
    (model.events || []).map(
      function(event) {
        return {
          type: event.type,
          date: event.date,
          timestamp: event.timestamp,
          agency:
            event.identity
              ? event.identity.agencyName
              : '',
          price: event.price || 0,
          amount: event.amount || 0,
          transferredApplied:
            event.transferredApplied || 0,
          closeReason:
            event.closeReason || '',
          refundAmount:
            event.refundAmount || 0,
          source: event.source || '',
          sourceId: event.sourceId || ''
        };
      }
    );

  const result = {
    idKavling: targetId,
    buyerName: model.buyerName,
    blokNoKavling:
      model.blokNoKavling,
    dataConfidence:
      model.dataConfidence,
    warningCodes:
      simulation.warningCodes,
    events: compactEvents,
    contributions:
      simulation.contributions,
    closingReceivableRaw:
      simulation.closingReceivableRaw,
    closingReceivable:
      simulation.closingReceivable,
    creditBalance:
      simulation.creditBalance
  };

  Logger.log(
    JSON.stringify(result, null, 2)
  );

  return result;
}
