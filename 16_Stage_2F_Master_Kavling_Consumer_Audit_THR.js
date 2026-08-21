/**
 * =========================================================
 * STAGE 2F.3D.1 — MASTER KAVLING CONSUMER DATA AUDIT
 * READ ONLY
 * Version: 2F.3D.1-v1.0.0
 * =========================================================
 *
 * This verifies server-side data prepared for the read-only consumer.
 * It does NOT verify DOM rendering; use browser verifier for that.
 */

function auditStage2FMasterKavlingConsumerTHR() {
  const flags = getStage2FRuntimeFlagsTHR();
  const catalog = getRuntimeProductCatalogTHR({
    includeInactive: false,
    includeUnsellable: false,
  });
  const rows = getMasterKavling();

  const result = {
    stage: "2F.3D.1",
    version: "2F.3D.1-v1.0.0",
    mode: "READ_ONLY_CONSUMER_AUDIT",
    status: "",
    success: true,
    flags: flags,
    catalog: {
      products: catalog.length,
      codes: catalog.map(function (x) {
        return x.typeCode || "";
      }),
      names: catalog.map(function (x) {
        return x.displayName || x.typeName || x.typeCode || "";
      }),
    },
    payload: {
      rows: rows.length,
      augmented: 0,
      contractValid: 0,
      nup: 0,
      kavling: 0,
      legacyTypePreserved: 0,
      legacyFallback: 0,
      errors: 0,
    },
    errors: [],
    errorSamples: [],
  };

  rows.forEach(function (row) {
    const hasAugmentation =
      Object.prototype.hasOwnProperty.call(row, "unitKind") &&
      Object.prototype.hasOwnProperty.call(row, "typeCode") &&
      Object.prototype.hasOwnProperty.call(row, "typeName") &&
      Object.prototype.hasOwnProperty.call(row, "legalStatusCode") &&
      Object.prototype.hasOwnProperty.call(row, "priceSchemeId") &&
      Object.prototype.hasOwnProperty.call(row, "stage2fContractValid");

    if (hasAugmentation) result.payload.augmented += 1;
    if (row.stage2fContractValid === true) result.payload.contractValid += 1;

    const kind = String(row.unitKind || "")
      .trim()
      .toUpperCase();
    if (kind === "NUP") result.payload.nup += 1;
    if (kind === "KAVLING") result.payload.kavling += 1;

    if (String(row.type || "").trim()) {
      result.payload.legacyTypePreserved += 1;
    }

    if (
      String(row.stage2fResolutionSource || "")
        .trim()
        .toUpperCase() === "LEGACY_FALLBACK"
    ) {
      result.payload.legacyFallback += 1;
    }

    if (!hasAugmentation || row.stage2fContractValid !== true) {
      result.payload.errors += 1;

      if (result.errorSamples.length < 20) {
        result.errorSamples.push({
          idKavling: row.idKavling || "",
          type: row.type || "",
          unitKind: row.unitKind || "",
          typeCode: row.typeCode || "",
          priceSchemeId: row.priceSchemeId || "",
          resolutionSource: row.stage2fResolutionSource || "",
          contractValid: row.stage2fContractValid,
          contractErrors: row.stage2fContractErrors || [],
        });
      }
    }
  });

  if (catalog.length !== 6) {
    result.errors.push({
      code: "PRODUCT_CATALOG_COUNT_MISMATCH",
      expected: 6,
      actual: catalog.length,
    });
  }

  const expectedCodes = ["SUP", "PRE", "DIA", "GLD", "SLV", "BRZ"];
  const actualCodes = catalog.map(function (x) {
    return String(x.typeCode || "")
      .trim()
      .toUpperCase();
  });

  if (JSON.stringify(actualCodes) !== JSON.stringify(expectedCodes)) {
    result.errors.push({
      code: "PRODUCT_CATALOG_ORDER_MISMATCH",
      expected: expectedCodes,
      actual: actualCodes,
    });
  }

  result.success =
    result.errors.length === 0 &&
    result.payload.errors === 0 &&
    result.payload.legacyFallback === 0;

  result.status = result.success ? "PASS" : "FAIL";

  console.log(
    "[STAGE 2F.3D.1][CONSUMER_AUDIT] " +
      JSON.stringify({
        status: result.status,
        success: result.success,
        flags: result.flags,
        catalog: result.catalog,
        payload: result.payload,
        errors: result.errors.length,
        errorSamples: result.errorSamples.length,
      }),
  );

  if (result.errors.length) {
    console.error(
      "[STAGE 2F.3D.1][CONSUMER_AUDIT_ERRORS] " + JSON.stringify(result.errors),
    );
  }

  if (result.errorSamples.length) {
    console.error(
      "[STAGE 2F.3D.1][CONSUMER_AUDIT_SAMPLES] " +
        JSON.stringify(result.errorSamples),
    );
  }

  return result;
}
