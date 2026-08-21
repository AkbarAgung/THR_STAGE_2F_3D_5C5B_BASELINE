/**
 * =========================================================
 * STAGE 2F.3D.2 — DETAIL KAVLING CONSUMER DATA AUDIT
 * READ ONLY
 * Version: 2F.3D.2-v1.0.0
 * =========================================================
 *
 * Verifies:
 * - getKavlingDetailOptions() is Stage2F-augmented.
 * - Current active options remain backward compatible.
 * - One detail sample returns the augmented kavling payload.
 * - No DB write.
 */

function auditStage2FDetailKavlingConsumerTHR() {
  const flags = getStage2FRuntimeFlagsTHR();
  const options = getKavlingDetailOptions();

  const result = {
    stage: "2F.3D.2",
    version: "2F.3D.2-v1.0.0",
    mode: "READ_ONLY_CONSUMER_AUDIT",
    status: "",
    success: true,
    flags: flags,

    options: {
      rows: options.length,
      augmented: 0,
      contractValid: 0,
      nup: 0,
      kavling: 0,
      legacyTypePreserved: 0,
      legacyFallback: 0,
      errors: 0,
    },

    detailSample: {
      attempted: false,
      idKavling: "",
      loaded: false,
      unitKind: "",
      typeCode: "",
      legalStatusCode: "",
      priceSchemeId: "",
      migrationStatus: "",
      resolutionSource: "",
      contractValid: null,
      summaryExists: false,
      transactionsArray: false,
      logsArray: false,
    },

    errors: [],
    errorSamples: [],
  };

  options.forEach(function (row) {
    const augmented =
      Object.prototype.hasOwnProperty.call(row, "unitKind") &&
      Object.prototype.hasOwnProperty.call(row, "runtimeDomain") &&
      Object.prototype.hasOwnProperty.call(row, "typeCode") &&
      Object.prototype.hasOwnProperty.call(row, "legalStatusCode") &&
      Object.prototype.hasOwnProperty.call(row, "priceSchemeId") &&
      Object.prototype.hasOwnProperty.call(row, "stage2fContractValid");

    if (augmented) {
      result.options.augmented += 1;
    }

    if (row.stage2fContractValid === true) {
      result.options.contractValid += 1;
    }

    const kind = String(row.unitKind || "")
      .trim()
      .toUpperCase();

    if (kind === "NUP") {
      result.options.nup += 1;
    }

    if (kind === "KAVLING") {
      result.options.kavling += 1;
    }

    if (String(row.type || "").trim()) {
      result.options.legacyTypePreserved += 1;
    }

    if (
      String(row.stage2fResolutionSource || "")
        .trim()
        .toUpperCase() === "LEGACY_FALLBACK"
    ) {
      result.options.legacyFallback += 1;
    }

    if (!augmented || row.stage2fContractValid !== true) {
      result.options.errors += 1;

      if (result.errorSamples.length < 20) {
        result.errorSamples.push({
          domain: "DETAIL_OPTION",
          idKavling: row.idKavling || "",
          type: row.type || "",
          unitKind: row.unitKind || "",
          runtimeDomain: row.runtimeDomain || "",
          resolutionSource: row.stage2fResolutionSource || "",
          contractValid: row.stage2fContractValid,
        });
      }
    }
  });

  if (options.length > 0) {
    const sampleId = String(options[0].idKavling || "").trim();

    result.detailSample.attempted = true;
    result.detailSample.idKavling = sampleId;

    if (!sampleId) {
      result.errors.push({
        code: "DETAIL_SAMPLE_ID_EMPTY",
      });
    } else {
      try {
        const detail = getKavlingDetail(sampleId);

        const kav = detail && detail.kavling ? detail.kavling : null;

        result.detailSample.loaded = !!kav;

        if (!kav) {
          result.errors.push({
            code: "DETAIL_SAMPLE_KAVLING_MISSING",
            idKavling: sampleId,
          });
        } else {
          result.detailSample.unitKind = kav.unitKind || "";
          result.detailSample.typeCode = kav.typeCode || "";
          result.detailSample.legalStatusCode = kav.legalStatusCode || "";
          result.detailSample.priceSchemeId = kav.priceSchemeId || "";
          result.detailSample.migrationStatus =
            kav.stage2fMigrationStatus || "";
          result.detailSample.resolutionSource =
            kav.stage2fResolutionSource || "";
          result.detailSample.contractValid = kav.stage2fContractValid;
          result.detailSample.summaryExists = !!(detail && detail.summary);
          result.detailSample.transactionsArray = Array.isArray(
            detail && detail.transactions,
          );
          result.detailSample.logsArray = Array.isArray(detail && detail.logs);

          if (kav.stage2fContractValid !== true) {
            result.errors.push({
              code: "DETAIL_SAMPLE_CONTRACT_INVALID",
              idKavling: sampleId,
              contractErrors: kav.stage2fContractErrors || [],
            });
          }

          // Current staging active pool is NUP.
          if (
            String(kav.unitKind || "")
              .trim()
              .toUpperCase() === "NUP"
          ) {
            if (
              String(kav.typeCode || "").trim() ||
              String(kav.legalStatusCode || "").trim() ||
              String(kav.priceSchemeId || "").trim()
            ) {
              result.errors.push({
                code: "NUP_DETAIL_CANONICAL_FIELDS_NOT_BLANK",
                idKavling: sampleId,
                typeCode: kav.typeCode || "",
                legalStatusCode: kav.legalStatusCode || "",
                priceSchemeId: kav.priceSchemeId || "",
              });
            }
          }
        }
      } catch (error) {
        result.errors.push({
          code: "DETAIL_SAMPLE_LOAD_ERROR",
          idKavling: sampleId,
          message: error && error.message ? error.message : String(error || ""),
        });
      }
    }
  }

  // Locked current staging expectation:
  // getMasterKavling() exposes 150 active NUP rows.
  if (options.length !== 150) {
    result.errors.push({
      code: "CURRENT_ACTIVE_DETAIL_OPTION_COUNT_MISMATCH",
      expected: 150,
      actual: options.length,
    });
  }

  if (result.options.nup !== 150) {
    result.errors.push({
      code: "CURRENT_ACTIVE_NUP_DETAIL_OPTION_COUNT_MISMATCH",
      expected: 150,
      actual: result.options.nup,
    });
  }

  if (result.options.kavling !== 0) {
    result.errors.push({
      code: "CURRENT_ACTIVE_PHYSICAL_DETAIL_OPTION_COUNT_MISMATCH",
      expected: 0,
      actual: result.options.kavling,
    });
  }

  result.success =
    result.errors.length === 0 &&
    result.options.errors === 0 &&
    result.options.legacyFallback === 0;

  result.status = result.success ? "PASS" : "FAIL";

  console.log(
    "[STAGE 2F.3D.2][CONSUMER_AUDIT] " +
      JSON.stringify({
        status: result.status,
        success: result.success,
        flags: result.flags,
        options: result.options,
        detailSample: result.detailSample,
        errors: result.errors.length,
        errorSamples: result.errorSamples.length,
      }),
  );

  if (result.errors.length) {
    console.error(
      "[STAGE 2F.3D.2][CONSUMER_AUDIT_ERRORS] " + JSON.stringify(result.errors),
    );
  }

  if (result.errorSamples.length) {
    console.error(
      "[STAGE 2F.3D.2][CONSUMER_AUDIT_SAMPLES] " +
        JSON.stringify(result.errorSamples),
    );
  }

  return result;
}
