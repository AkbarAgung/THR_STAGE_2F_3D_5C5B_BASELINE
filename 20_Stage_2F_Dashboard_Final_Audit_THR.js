/**
 * =========================================================
 * STAGE 2F.3D.4C — FINAL DASHBOARD AUDIT
 * & BROWSER RECONCILIATION
 * Sistem Admin THR
 * Version: 2F.3D.4C-v1.0.0
 * =========================================================
 *
 * DEPENDENCIES:
 * - 2F.3D.4A Dashboard Inventory Read Model
 * - 2F.3D.4B Dashboard Semantic UI Consumer
 * - 2F.3D.4B-R1 Dashboard Micro UI Polish
 * - 2F.3D.4B-R1.1 Runtime Stability Patch
 *
 * CONTRACT:
 * - READ ONLY.
 * - NO database write.
 * - NO patch to Code.gs.
 * - NO transaction / finance / harga deal modification.
 * - NO mutation / NUP transfer modification.
 * - NO managerial / agency / receivable modification.
 *
 * PUBLIC:
 * - auditStage2FDashboardFinalTHR()
 * - verifyStage2FDashboardFinalBaselineTHR()
 */

const STAGE2F_DASHBOARD_FINAL_AUDIT_THR = Object.freeze({
  STAGE: "2F.3D.4C",
  VERSION: "2F.3D.4C-v1.0.0",
  MODE: "READ_ONLY_FINAL_AUDIT",

  EXPECTED_BASELINE: Object.freeze({
    ACTIVE_MASTER: 150,

    PRESALES_TOTAL: 150,
    PRESALES_AVAILABLE: 83,
    PRESALES_BF: 67,
    PRESALES_DP: 0,
    PRESALES_LUNAS: 0,
    PRESALES_HOLD: 0,

    PHYSICAL_ACTIVE: 0,
    PHYSICAL_AREA: 0,

    CATALOG_CODES: Object.freeze(["SUP", "PRE", "DIA", "GLD", "SLV", "BRZ"]),
  }),
});

/**
 * =========================================================
 * PUBLIC — FINAL STRUCTURAL AUDIT
 * =========================================================
 *
 * Future-safe structural audit.
 * Tidak mengunci operational counts tertentu.
 *
 * Current staging count verification dipisahkan ke:
 * verifyStage2FDashboardFinalBaselineTHR()
 */
function auditStage2FDashboardFinalTHR() {
  const errors = [];
  const warnings = [];

  let model = null;
  let readModelAudit = null;

  try {
    if (typeof getStage2FDashboardInventoryReadModelTHR !== "function") {
      throw new Error(
        "getStage2FDashboardInventoryReadModelTHR() tidak tersedia.",
      );
    }

    model = getStage2FDashboardInventoryReadModelTHR();
  } catch (error) {
    errors.push({
      code: "FINAL_DASHBOARD_READ_MODEL_LOAD_ERROR",
      message: stage2fDashboardFinalErrorMessageTHR_(error),
    });
  }

  try {
    if (typeof auditStage2FDashboardInventoryReadModelTHR === "function") {
      readModelAudit = auditStage2FDashboardInventoryReadModelTHR();
    } else {
      warnings.push({
        code: "READ_MODEL_AUDIT_FUNCTION_NOT_AVAILABLE",
      });
    }
  } catch (error) {
    errors.push({
      code: "READ_MODEL_AUDIT_EXCEPTION",
      message: stage2fDashboardFinalErrorMessageTHR_(error),
    });
  }

  const source = model && model.source ? model.source : {};

  const inventory = model && model.inventory ? model.inventory : {};

  const presales = inventory.presales || {};

  const physical = inventory.physical || {};

  const presalesStatus = presales.status || {};

  const physicalStatus = physical.status || {};

  const catalog = model && model.catalog ? model.catalog : {};

  const productTypes =
    model && Array.isArray(model.productTypes) ? model.productTypes : [];

  const migration = model && model.migration ? model.migration : {};

  const reconciliation =
    model && model.reconciliation ? model.reconciliation : {};

  const catalogCodes = Array.isArray(catalog.productCodes)
    ? catalog.productCodes.map(stage2fDashboardFinalCodeTHR_).filter(Boolean)
    : [];

  const productTypeCodes = productTypes
    .map(function (item) {
      return stage2fDashboardFinalCodeTHR_(item && item.typeCode);
    })
    .filter(Boolean);

  const activeProductTotal = productTypes.reduce(function (sum, item) {
    return sum + stage2fDashboardFinalNumberTHR_(item && item.activePhysical);
  }, 0);

  const activeProductArea = productTypes.reduce(function (sum, item) {
    return sum + stage2fDashboardFinalNumberTHR_(item && item.totalLuas);
  }, 0);

  const reconciliationKeys = Object.keys(reconciliation);

  const reconciliationAllPass =
    reconciliationKeys.length > 0 &&
    reconciliationKeys.every(function (key) {
      return reconciliation[key] === true;
    });

  const checks = {
    modelLoaded: !!model,

    modelContractValid: !!model && model.contractValid === true,

    readModelAuditPass:
      !!readModelAudit &&
      readModelAudit.status === "PASS" &&
      readModelAudit.success === true,

    /**
     * DOMAIN BALANCE
     */
    rawDomainBalanced:
      stage2fDashboardFinalNumberTHR_(source.rawRecords) ===
      stage2fDashboardFinalNumberTHR_(source.rawNupRecords) +
        stage2fDashboardFinalNumberTHR_(source.rawPhysicalRecords) +
        stage2fDashboardFinalNumberTHR_(source.rawUnknownRecords),

    activeDomainBalanced:
      stage2fDashboardFinalNumberTHR_(source.activeRecords) ===
      stage2fDashboardFinalNumberTHR_(source.activeNupRecords) +
        stage2fDashboardFinalNumberTHR_(source.activePhysicalRecords) +
        stage2fDashboardFinalNumberTHR_(source.activeUnknownRecords),

    /**
     * NUP SEMANTIC GUARD
     */
    presalesMatchesActiveNup:
      stage2fDashboardFinalNumberTHR_(presales.total) ===
      stage2fDashboardFinalNumberTHR_(source.activeNupRecords),

    nupPhysicalAreaZero:
      stage2fDashboardFinalNumberTHR_(presales.physicalArea) === 0,

    /**
     * PHYSICAL INVENTORY GUARD
     */
    physicalMatchesActivePhysical:
      stage2fDashboardFinalNumberTHR_(physical.total) ===
      stage2fDashboardFinalNumberTHR_(source.activePhysicalRecords),

    productActiveMatchesPhysical:
      activeProductTotal === stage2fDashboardFinalNumberTHR_(physical.total),

    productAreaMatchesPhysical:
      activeProductArea === stage2fDashboardFinalNumberTHR_(physical.totalLuas),

    /**
     * CATALOG MUST REMAIN DYNAMIC
     */
    catalogCountMatchesProductTypes:
      stage2fDashboardFinalNumberTHR_(catalog.products) === productTypes.length,

    catalogCodesMatchProductTypes: stage2fDashboardFinalSameSetTHR_(
      catalogCodes,
      productTypeCodes,
    ),

    catalogCodesUnique:
      stage2fDashboardFinalUniqueTHR_(catalogCodes).length ===
      catalogCodes.length,

    productTypeCodesUnique:
      stage2fDashboardFinalUniqueTHR_(productTypeCodes).length ===
      productTypeCodes.length,

    /**
     * MIGRATION CONTRACT
     */
    mappedPhysicalNotGreaterThanRawPhysical:
      stage2fDashboardFinalNumberTHR_(migration.mappedPhysical) <=
      stage2fDashboardFinalNumberTHR_(source.rawPhysicalRecords),

    nupCompatNotGreaterThanRawNup:
      stage2fDashboardFinalNumberTHR_(migration.nupPresalesCompat) <=
      stage2fDashboardFinalNumberTHR_(source.rawNupRecords),

    /**
     * EXISTING 4A RECONCILIATION MUST STAY PASS
     */
    reconciliationPresent: reconciliationKeys.length > 0,

    reconciliationAllPass: reconciliationAllPass,

    /**
     * MODEL ITSELF MUST REPORT NO ERRORS
     */
    modelErrorsEmpty:
      !model || !Array.isArray(model.errors) || model.errors.length === 0,
  };

  if (model && Array.isArray(model.warnings) && model.warnings.length) {
    model.warnings.forEach(function (item) {
      warnings.push({
        code: "READ_MODEL_WARNING",
        detail: item,
      });
    });
  }

  if (model && Array.isArray(model.errors) && model.errors.length) {
    model.errors.forEach(function (item) {
      errors.push({
        code: "READ_MODEL_ERROR",
        detail: item,
      });
    });
  }

  Object.keys(checks).forEach(function (key) {
    if (checks[key] !== true) {
      errors.push({
        code: "FINAL_DASHBOARD_CHECK_FAILED",
        check: key,
      });
    }
  });

  const success =
    Object.keys(checks).every(function (key) {
      return checks[key] === true;
    }) && errors.length === 0;

  const result = {
    stage: STAGE2F_DASHBOARD_FINAL_AUDIT_THR.STAGE,

    version: STAGE2F_DASHBOARD_FINAL_AUDIT_THR.VERSION,

    mode: STAGE2F_DASHBOARD_FINAL_AUDIT_THR.MODE,

    status: success ? "PASS" : "FAIL",

    success: success,

    source: {
      rawRecords: stage2fDashboardFinalNumberTHR_(source.rawRecords),

      rawNupRecords: stage2fDashboardFinalNumberTHR_(source.rawNupRecords),

      rawPhysicalRecords: stage2fDashboardFinalNumberTHR_(
        source.rawPhysicalRecords,
      ),

      activeRecords: stage2fDashboardFinalNumberTHR_(source.activeRecords),

      activeNupRecords: stage2fDashboardFinalNumberTHR_(
        source.activeNupRecords,
      ),

      activePhysicalRecords: stage2fDashboardFinalNumberTHR_(
        source.activePhysicalRecords,
      ),
    },

    inventory: {
      presales: {
        total: stage2fDashboardFinalNumberTHR_(presales.total),

        physicalArea: stage2fDashboardFinalNumberTHR_(presales.physicalArea),

        status: {
          available: stage2fDashboardFinalNumberTHR_(presalesStatus.available),

          bf: stage2fDashboardFinalNumberTHR_(presalesStatus.bf),

          dp: stage2fDashboardFinalNumberTHR_(presalesStatus.dp),

          lunas: stage2fDashboardFinalNumberTHR_(presalesStatus.lunas),

          hold: stage2fDashboardFinalNumberTHR_(presalesStatus.hold),
        },
      },

      physical: {
        total: stage2fDashboardFinalNumberTHR_(physical.total),

        totalLuas: stage2fDashboardFinalNumberTHR_(physical.totalLuas),

        status: {
          available: stage2fDashboardFinalNumberTHR_(physicalStatus.available),

          bf: stage2fDashboardFinalNumberTHR_(physicalStatus.bf),

          dp: stage2fDashboardFinalNumberTHR_(physicalStatus.dp),

          lunas: stage2fDashboardFinalNumberTHR_(physicalStatus.lunas),

          hold: stage2fDashboardFinalNumberTHR_(physicalStatus.hold),
        },
      },
    },

    catalog: {
      count: productTypes.length,
      codes: productTypeCodes,
    },

    migration: {
      mappedPhysical: stage2fDashboardFinalNumberTHR_(migration.mappedPhysical),

      nupPresalesCompat: stage2fDashboardFinalNumberTHR_(
        migration.nupPresalesCompat,
      ),
    },

    checks: checks,
    warnings: warnings,
    errors: errors,
  };

  console.log("[STAGE 2F.3D.4C][FINAL_AUDIT] " + JSON.stringify(result));

  if (warnings.length) {
    console.warn("[STAGE 2F.3D.4C][WARNINGS] " + JSON.stringify(warnings));
  }

  if (errors.length) {
    console.error("[STAGE 2F.3D.4C][ERRORS] " + JSON.stringify(errors));
  }

  return result;
}

/**
 * =========================================================
 * PUBLIC — CURRENT STAGING BASELINE VERIFY
 * =========================================================
 *
 * Frozen ONLY for final Stage 2F staging acceptance.
 * Future operational changes do not change the structural
 * contract above.
 */
function verifyStage2FDashboardFinalBaselineTHR() {
  const expected = STAGE2F_DASHBOARD_FINAL_AUDIT_THR.EXPECTED_BASELINE;

  let finalAudit = null;
  let baseline4A = null;
  let model = null;

  let verifierError = "";

  try {
    finalAudit = auditStage2FDashboardFinalTHR();

    model = getStage2FDashboardInventoryReadModelTHR();

    if (
      typeof verifyStage2FDashboardInventoryReadModelBaselineTHR === "function"
    ) {
      baseline4A = verifyStage2FDashboardInventoryReadModelBaselineTHR();
    }
  } catch (error) {
    verifierError = stage2fDashboardFinalErrorMessageTHR_(error);
  }

  const source = model && model.source ? model.source : {};

  const inventory = model && model.inventory ? model.inventory : {};

  const presales = inventory.presales || {};

  const physical = inventory.physical || {};

  const presalesStatus = presales.status || {};

  const catalogCodes =
    model && model.catalog && Array.isArray(model.catalog.productCodes)
      ? model.catalog.productCodes.map(stage2fDashboardFinalCodeTHR_)
      : [];

  const checks = {
    finalAuditPass:
      !!finalAudit &&
      finalAudit.status === "PASS" &&
      finalAudit.success === true,

    baseline4APass:
      !!baseline4A &&
      baseline4A.status === "PASS" &&
      baseline4A.success === true,

    activeMaster:
      stage2fDashboardFinalNumberTHR_(source.activeRecords) ===
      expected.ACTIVE_MASTER,

    presalesTotal:
      stage2fDashboardFinalNumberTHR_(presales.total) ===
      expected.PRESALES_TOTAL,

    presalesAvailable:
      stage2fDashboardFinalNumberTHR_(presalesStatus.available) ===
      expected.PRESALES_AVAILABLE,

    presalesBF:
      stage2fDashboardFinalNumberTHR_(presalesStatus.bf) ===
      expected.PRESALES_BF,

    presalesDP:
      stage2fDashboardFinalNumberTHR_(presalesStatus.dp) ===
      expected.PRESALES_DP,

    presalesLunas:
      stage2fDashboardFinalNumberTHR_(presalesStatus.lunas) ===
      expected.PRESALES_LUNAS,

    presalesHold:
      stage2fDashboardFinalNumberTHR_(presalesStatus.hold) ===
      expected.PRESALES_HOLD,

    physicalActive:
      stage2fDashboardFinalNumberTHR_(physical.total) ===
      expected.PHYSICAL_ACTIVE,

    physicalArea:
      stage2fDashboardFinalNumberTHR_(physical.totalLuas) ===
      expected.PHYSICAL_AREA,

    catalogCodes: stage2fDashboardFinalSameSetTHR_(
      catalogCodes,
      expected.CATALOG_CODES,
    ),

    warningsEmpty:
      !!finalAudit &&
      Array.isArray(finalAudit.warnings) &&
      finalAudit.warnings.length === 0,

    errorsEmpty:
      !!finalAudit &&
      Array.isArray(finalAudit.errors) &&
      finalAudit.errors.length === 0,

    verifierErrorEmpty: verifierError === "",
  };

  const success = Object.keys(checks).every(function (key) {
    return checks[key] === true;
  });

  const result = {
    stage: STAGE2F_DASHBOARD_FINAL_AUDIT_THR.STAGE,

    version: STAGE2F_DASHBOARD_FINAL_AUDIT_THR.VERSION,

    mode: "CURRENT_STAGING_FINAL_BASELINE_VERIFY",

    status: success ? "PASS" : "FAIL",

    success: success,

    current: {
      activeMaster: stage2fDashboardFinalNumberTHR_(source.activeRecords),

      presales: {
        total: stage2fDashboardFinalNumberTHR_(presales.total),

        available: stage2fDashboardFinalNumberTHR_(presalesStatus.available),

        bf: stage2fDashboardFinalNumberTHR_(presalesStatus.bf),

        dp: stage2fDashboardFinalNumberTHR_(presalesStatus.dp),

        lunas: stage2fDashboardFinalNumberTHR_(presalesStatus.lunas),

        hold: stage2fDashboardFinalNumberTHR_(presalesStatus.hold),
      },

      physical: {
        total: stage2fDashboardFinalNumberTHR_(physical.total),

        totalLuas: stage2fDashboardFinalNumberTHR_(physical.totalLuas),
      },

      catalogCodes: catalogCodes,
    },

    checks: checks,

    finalAudit: finalAudit,

    baseline4A: baseline4A,

    verifierError: verifierError,
  };

  console.log("[STAGE 2F.3D.4C][BASELINE_VERIFY] " + JSON.stringify(result));

  if (!success) {
    console.error(
      "[STAGE 2F.3D.4C][BASELINE_VERIFY_FAILED] " + JSON.stringify(checks),
    );
  }

  return result;
}

/**
 * =========================================================
 * INTERNAL HELPERS
 * =========================================================
 */

function stage2fDashboardFinalTextTHR_(value) {
  return String(value == null ? "" : value).trim();
}

function stage2fDashboardFinalCodeTHR_(value) {
  return stage2fDashboardFinalTextTHR_(value).toUpperCase();
}

function stage2fDashboardFinalNumberTHR_(value) {
  const number = Number(value || 0);

  return Number.isFinite(number) ? number : 0;
}

function stage2fDashboardFinalUniqueTHR_(values) {
  const seen = {};

  return (values || []).filter(function (value) {
    const key = stage2fDashboardFinalCodeTHR_(value);

    if (!key || seen[key]) {
      return false;
    }

    seen[key] = true;

    return true;
  });
}

function stage2fDashboardFinalSameSetTHR_(a, b) {
  const left = stage2fDashboardFinalUniqueTHR_(a)
    .map(stage2fDashboardFinalCodeTHR_)
    .sort();

  const right = stage2fDashboardFinalUniqueTHR_(b)
    .map(stage2fDashboardFinalCodeTHR_)
    .sort();

  if (left.length !== right.length) {
    return false;
  }

  return left.every(function (value, index) {
    return value === right[index];
  });
}

function stage2fDashboardFinalErrorMessageTHR_(error) {
  return String(error && error.message ? error.message : error || "");
}
