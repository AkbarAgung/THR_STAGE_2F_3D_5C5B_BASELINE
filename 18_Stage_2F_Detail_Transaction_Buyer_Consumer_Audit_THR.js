/**
 * =========================================================
 * STAGE 2F.3D.3 — DETAIL TRANSACTION / BUYER CONSUMER AUDIT
 * READ ONLY
 * Version: 2F.3D.3-v1.0.0
 * =========================================================
 */

function auditStage2FDetailTransactionBuyerConsumerTHR() {
  const flags = getStage2FRuntimeFlagsTHR();

  const transactions = getAllTransactions();
  const buyerOptions = getBuyerDetailOptions();

  const result = {
    stage: "2F.3D.3",
    version: "2F.3D.3-v1.0.0",
    mode: "READ_ONLY_CONSUMER_AUDIT",
    status: "",
    success: true,
    flags: flags,

    transactions: {
      rows: transactions.length,
      augmented: 0,
      contractValid: 0,
      nup: 0,
      physical: 0,
      legacyTypePreserved: 0,
      legacyFallback: 0,
      errors: 0,
    },

    transactionDetailSample: {
      attempted: false,
      idTransaksi: "",
      loaded: false,
      unitKindSnapshot: "",
      snapshotStatus: "",
      transactionDomain: "",
      resolutionSource: "",
      contractValid: null,
      logsArray: false,
    },

    buyerOptions: {
      rows: buyerOptions.length,
      semanticCountsPresent: 0,
      legacyTotalPreserved: 0,
      totalAssetReferences: 0,
      totalNupRights: 0,
      totalPhysicalKavling: 0,
      errors: 0,
    },

    buyerDetailSample: {
      attempted: false,
      idBuyer: "",
      loaded: false,
      totalAssetReferences: 0,
      totalNupRights: 0,
      totalPhysicalKavling: 0,
      totalUnknownReferences: 0,
      assetRows: 0,
      assetContextValid: 0,
      transactionRows: 0,
    },

    errors: [],
    errorSamples: [],
  };

  transactions.forEach(function (trx) {
    const augmented =
      Object.prototype.hasOwnProperty.call(trx, "unitKindSnapshot") &&
      Object.prototype.hasOwnProperty.call(trx, "stage2fSnapshotStatus") &&
      Object.prototype.hasOwnProperty.call(trx, "transactionDomain") &&
      Object.prototype.hasOwnProperty.call(trx, "stage2fContractValid");

    if (augmented) {
      result.transactions.augmented += 1;
    }

    if (trx.stage2fContractValid === true) {
      result.transactions.contractValid += 1;
    }

    const kind = String(trx.unitKindSnapshot || "")
      .trim()
      .toUpperCase();

    if (kind === "NUP") {
      result.transactions.nup += 1;
    }

    if (kind === "KAVLING") {
      result.transactions.physical += 1;
    }

    if (String(trx.type || "").trim()) {
      result.transactions.legacyTypePreserved += 1;
    }

    if (
      String(trx.stage2fResolutionSource || "")
        .trim()
        .toUpperCase() === "LEGACY_FALLBACK"
    ) {
      result.transactions.legacyFallback += 1;
    }

    if (!augmented || trx.stage2fContractValid !== true) {
      result.transactions.errors += 1;

      if (result.errorSamples.length < 20) {
        result.errorSamples.push({
          domain: "TRANSACTION_PAYLOAD",
          idTransaksi: trx.idTransaksi || "",
          idKavling: trx.idKavling || "",
          unitKindSnapshot: trx.unitKindSnapshot || "",
          snapshotStatus: trx.stage2fSnapshotStatus || "",
          resolutionSource: trx.stage2fResolutionSource || "",
          contractValid: trx.stage2fContractValid,
        });
      }
    }
  });

  // Current locked transaction baseline from 2F.2S6:
  if (transactions.length !== 68) {
    result.errors.push({
      code: "TRANSACTION_BASELINE_COUNT_MISMATCH",
      expected: 68,
      actual: transactions.length,
    });
  }

  if (result.transactions.nup !== 68) {
    result.errors.push({
      code: "TRANSACTION_NUP_SNAPSHOT_COUNT_MISMATCH",
      expected: 68,
      actual: result.transactions.nup,
    });
  }

  if (result.transactions.physical !== 0) {
    result.errors.push({
      code: "TRANSACTION_PHYSICAL_SNAPSHOT_COUNT_MISMATCH",
      expected: 0,
      actual: result.transactions.physical,
    });
  }

  if (transactions.length) {
    const sample = transactions[0];

    result.transactionDetailSample.attempted = true;

    result.transactionDetailSample.idTransaksi = sample.idTransaksi || "";

    try {
      const detail = getTransactionDetail(sample.idTransaksi);

      const trx = detail && detail.transaksi ? detail.transaksi : null;

      result.transactionDetailSample.loaded = !!trx;

      if (!trx) {
        result.errors.push({
          code: "TRANSACTION_DETAIL_SAMPLE_MISSING",
          idTransaksi: sample.idTransaksi || "",
        });
      } else {
        result.transactionDetailSample.unitKindSnapshot =
          trx.unitKindSnapshot || "";

        result.transactionDetailSample.snapshotStatus =
          trx.stage2fSnapshotStatus || "";

        result.transactionDetailSample.transactionDomain =
          trx.transactionDomain || "";

        result.transactionDetailSample.resolutionSource =
          trx.stage2fResolutionSource || "";

        result.transactionDetailSample.contractValid = trx.stage2fContractValid;

        result.transactionDetailSample.logsArray = Array.isArray(
          detail && detail.logs,
        );

        if (
          String(trx.unitKindSnapshot || "")
            .trim()
            .toUpperCase() === "NUP" &&
          (String(trx.typeCodeSnapshot || "").trim() ||
            String(trx.legalStatusCodeSnapshot || "").trim() ||
            String(trx.priceSchemeIdSnapshot || "").trim() ||
            trx.hargaM2MasterSnapshot != null ||
            trx.hargaCashDasarSnapshot != null)
        ) {
          result.errors.push({
            code: "NUP_TRANSACTION_SNAPSHOT_PHYSICAL_FIELDS_PRESENT",
            idTransaksi: trx.idTransaksi || "",
          });
        }
      }
    } catch (error) {
      result.errors.push({
        code: "TRANSACTION_DETAIL_SAMPLE_LOAD_ERROR",
        message: error && error.message ? error.message : String(error || ""),
      });
    }
  }

  buyerOptions.forEach(function (buyer) {
    const semantic =
      Object.prototype.hasOwnProperty.call(buyer, "totalAssetReferences") &&
      Object.prototype.hasOwnProperty.call(buyer, "totalNupRights") &&
      Object.prototype.hasOwnProperty.call(buyer, "totalPhysicalKavling");

    if (semantic) {
      result.buyerOptions.semanticCountsPresent += 1;
    }

    if (Object.prototype.hasOwnProperty.call(buyer, "totalKavling")) {
      result.buyerOptions.legacyTotalPreserved += 1;
    }

    result.buyerOptions.totalAssetReferences += Number(
      buyer.totalAssetReferences || 0,
    );

    result.buyerOptions.totalNupRights += Number(buyer.totalNupRights || 0);

    result.buyerOptions.totalPhysicalKavling += Number(
      buyer.totalPhysicalKavling || 0,
    );

    if (!semantic) {
      result.buyerOptions.errors += 1;
    }
  });

  // Current counted/approved buyer portfolio is NUP-only.
  if (result.buyerOptions.totalPhysicalKavling !== 0) {
    result.errors.push({
      code: "BUYER_OPTION_PHYSICAL_COUNT_UNEXPECTED",
      expected: 0,
      actual: result.buyerOptions.totalPhysicalKavling,
    });
  }

  if (
    result.buyerOptions.totalAssetReferences !==
    result.buyerOptions.totalNupRights
  ) {
    result.errors.push({
      code: "BUYER_OPTION_NUP_REFERENCE_RECONCILIATION_FAILED",
      totalAssetReferences: result.buyerOptions.totalAssetReferences,
      totalNupRights: result.buyerOptions.totalNupRights,
    });
  }

  if (buyerOptions.length) {
    const sample = buyerOptions[0];

    result.buyerDetailSample.attempted = true;

    result.buyerDetailSample.idBuyer = sample.idBuyer || "";

    try {
      const detail = getBuyerDetail(sample.idBuyer);

      result.buyerDetailSample.loaded = !!(detail && detail.buyer);

      const summary = detail && detail.summary ? detail.summary : {};

      const assets =
        detail && Array.isArray(detail.kavlings) ? detail.kavlings : [];

      const txRows =
        detail && Array.isArray(detail.transactions) ? detail.transactions : [];

      result.buyerDetailSample.totalAssetReferences = Number(
        summary.totalAssetReferences || 0,
      );

      result.buyerDetailSample.totalNupRights = Number(
        summary.totalNupRights || 0,
      );

      result.buyerDetailSample.totalPhysicalKavling = Number(
        summary.totalPhysicalKavling || 0,
      );

      result.buyerDetailSample.totalUnknownReferences = Number(
        summary.totalUnknownReferences || 0,
      );

      result.buyerDetailSample.assetRows = assets.length;

      result.buyerDetailSample.transactionRows = txRows.length;

      assets.forEach(function (asset) {
        if (asset.stage2fContractValid === true) {
          result.buyerDetailSample.assetContextValid += 1;
        }
      });

      if (result.buyerDetailSample.totalAssetReferences !== assets.length) {
        result.errors.push({
          code: "BUYER_DETAIL_ASSET_COUNT_RECONCILIATION_FAILED",
          summary: result.buyerDetailSample.totalAssetReferences,
          assetRows: assets.length,
        });
      }

      if (result.buyerDetailSample.totalPhysicalKavling !== 0) {
        result.errors.push({
          code: "BUYER_DETAIL_PHYSICAL_COUNT_UNEXPECTED",
          actual: result.buyerDetailSample.totalPhysicalKavling,
        });
      }

      if (result.buyerDetailSample.totalNupRights !== assets.length) {
        result.errors.push({
          code: "BUYER_DETAIL_NUP_COUNT_RECONCILIATION_FAILED",
          nupRights: result.buyerDetailSample.totalNupRights,
          assetRows: assets.length,
        });
      }
    } catch (error) {
      result.errors.push({
        code: "BUYER_DETAIL_SAMPLE_LOAD_ERROR",
        message: error && error.message ? error.message : String(error || ""),
      });
    }
  }

  result.success =
    result.errors.length === 0 &&
    result.transactions.errors === 0 &&
    result.transactions.legacyFallback === 0 &&
    result.buyerOptions.errors === 0;

  result.status = result.success ? "PASS" : "FAIL";

  console.log(
    "[STAGE 2F.3D.3][CONSUMER_AUDIT] " +
      JSON.stringify({
        status: result.status,
        success: result.success,
        flags: result.flags,
        transactions: result.transactions,
        transactionDetailSample: result.transactionDetailSample,
        buyerOptions: result.buyerOptions,
        buyerDetailSample: result.buyerDetailSample,
        errors: result.errors.length,
        errorSamples: result.errorSamples.length,
      }),
  );

  if (result.errors.length) {
    console.error(
      "[STAGE 2F.3D.3][CONSUMER_AUDIT_ERRORS] " + JSON.stringify(result.errors),
    );
  }

  if (result.errorSamples.length) {
    console.error(
      "[STAGE 2F.3D.3][CONSUMER_AUDIT_SAMPLES] " +
        JSON.stringify(result.errorSamples),
    );
  }

  return result;
}
