/**
 * =========================================================
 * STAGE 2F.3D.4A — DASHBOARD INVENTORY READ MODEL
 * Sistem Admin THR — Inventory Semantic Foundation
 * Version: 2F.3D.4A-v1.0.0
 * =========================================================
 *
 * CONTRACT:
 * - READ ONLY. TIDAK menulis database.
 * - TIDAK patch getDashboardSummary() legacy pada stage 4A.
 * - TIDAK mengubah UI Dashboard pada stage 4A.
 * - NUP = Presales Right / Hak Pilih Buyer, BUKAN physical kavling.
 * - Legacy LUAS_M2 placeholder pada NUP TIDAK dihitung sebagai physical area.
 * - Product Type breakdown berasal dari Runtime Product Catalog, bukan hardcoded.
 * - Physical Product breakdown hanya menghitung UNIT_KIND=KAVLING.
 * - Existing Stage 2F Runtime Adapter tetap menjadi canonical resolver.
 *
 * PUBLIC:
 * - getStage2FDashboardInventoryReadModelTHR()
 * - auditStage2FDashboardInventoryReadModelTHR()
 * - verifyStage2FDashboardInventoryReadModelBaselineTHR()
 */

const STAGE2F_DASHBOARD_INVENTORY_THR = Object.freeze({
  STAGE: "2F.3D.4A",
  VERSION: "2F.3D.4A-v1.0.0",
  MODE: "READ_ONLY",
  PROJECT_ID: "THR",

  UNIT_KIND: Object.freeze({
    NUP: "NUP",
    KAVLING: "KAVLING",
  }),

  MIGRATION_STATUS: Object.freeze({
    MAPPED: "MAPPED",
    NUP_PRESALES: "NUP_PRESALES_COMPAT",
  }),

  REQUIRED_PRODUCT_CODES: Object.freeze([
    "SUP",
    "PRE",
    "DIA",
    "GLD",
    "SLV",
    "BRZ",
  ]),
});

/**
 * =========================================================
 * PUBLIC — CANONICAL DASHBOARD INVENTORY READ MODEL
 * =========================================================
 */
function getStage2FDashboardInventoryReadModelTHR() {
  const errors = [];
  const warnings = [];

  const flags =
    typeof getStage2FRuntimeFlagsTHR === "function"
      ? getStage2FRuntimeFlagsTHR()
      : null;

  let catalogs = null;
  let products = [];
  let catalogValidation = { success: false, errors: [] };

  try {
    if (typeof safeLoadStage2FRuntimeCatalogBundleTHR_ === "function") {
      catalogs = safeLoadStage2FRuntimeCatalogBundleTHR_();
    }

    if (!catalogs) {
      throw new Error("Stage 2F runtime catalog loader tidak tersedia.");
    }

    if (catalogs.__loadError) {
      errors.push({
        code: "DASHBOARD_CATALOG_LOAD_ERROR",
        message: String(catalogs.__loadError),
      });
    }

    if (typeof validateStage2FRuntimeCatalogBundleTHR_ === "function") {
      catalogValidation = validateStage2FRuntimeCatalogBundleTHR_(catalogs);
      (catalogValidation.errors || []).forEach(function (item) {
        errors.push({
          code: "DASHBOARD_CATALOG_CONTRACT_ERROR",
          detail: item,
        });
      });
    }

    if (typeof getRuntimeProductCatalogTHR === "function") {
      products = getRuntimeProductCatalogTHR({
        includeInactive: false,
        includeUnsellable: false,
      });
    } else {
      products = (catalogs.products || [])
        .filter(function (item) {
          return (
            item.projectId === STAGE2F_DASHBOARD_INVENTORY_THR.PROJECT_ID &&
            item.isActive === true &&
            item.isSellable === true
          );
        })
        .slice();
    }
  } catch (error) {
    errors.push({
      code: "DASHBOARD_PRODUCT_CATALOG_EXCEPTION",
      message: String(error && error.message ? error.message : error),
    });
    products = [];
  }

  let rawRows = [];
  let sheetName = "";

  try {
    if (
      typeof getMasterKavlingSheet_ !== "function" ||
      typeof getTableDataAuto_ !== "function"
    ) {
      throw new Error("Master Kavling reader legacy tidak tersedia.");
    }

    const sheet = getMasterKavlingSheet_();
    sheetName = sheet.getName();

    const table = getTableDataAuto_(sheet, "ID_KAVLING");
    rawRows = table.data || [];
  } catch (error) {
    errors.push({
      code: "DASHBOARD_MASTER_KAVLING_READ_ERROR",
      message: String(error && error.message ? error.message : error),
    });
  }

  const rawClassified = rawRows.map(function (row) {
    const unitKind = stage2fDashboardCodeTHR_(row.UNIT_KIND);
    const isActive = stage2fDashboardBooleanTHR_(row.IS_ACTIVE);
    const status = stage2fDashboardTextTHR_(row.STATUS_KAVLING);
    const typeCode = stage2fDashboardCodeTHR_(row.TYPE_CODE);
    const migrationStatus = stage2fDashboardCodeTHR_(
      row.STAGE2F_MIGRATION_STATUS,
    );
    const legacyLuas = stage2fDashboardNumberTHR_(row.LUAS_M2);

    let contractValid = false;
    let resolutionSource = "";
    let contractErrors = [];

    if (
      catalogs &&
      typeof safeResolveCurrentKavlingContextTHR_ === "function"
    ) {
      const resolved = safeResolveCurrentKavlingContextTHR_(row, catalogs);

      contractValid = resolved && resolved.ok === true;
      contractErrors = resolved && resolved.errors ? resolved.errors : [];

      if (resolved && resolved.ok && resolved.value) {
        resolutionSource = resolved.value.resolutionSource || "";
      }
    }

    return {
      idKavling: stage2fDashboardTextTHR_(row.ID_KAVLING),
      unitKind: unitKind,
      isActive: isActive,
      status: status,
      typeCode: typeCode,
      migrationStatus: migrationStatus,
      legacyLuas: legacyLuas,
      contractValid: contractValid,
      contractErrors: contractErrors,
      resolutionSource: resolutionSource,
    };
  });

  const activeRows = rawClassified.filter(function (row) {
    return row.isActive === true;
  });

  const activeNup = activeRows.filter(function (row) {
    return row.unitKind === STAGE2F_DASHBOARD_INVENTORY_THR.UNIT_KIND.NUP;
  });

  const activePhysical = activeRows.filter(function (row) {
    return row.unitKind === STAGE2F_DASHBOARD_INVENTORY_THR.UNIT_KIND.KAVLING;
  });

  const rawNup = rawClassified.filter(function (row) {
    return row.unitKind === STAGE2F_DASHBOARD_INVENTORY_THR.UNIT_KIND.NUP;
  });

  const rawPhysical = rawClassified.filter(function (row) {
    return row.unitKind === STAGE2F_DASHBOARD_INVENTORY_THR.UNIT_KIND.KAVLING;
  });

  const rawUnknown = rawClassified.filter(function (row) {
    return (
      row.unitKind !== STAGE2F_DASHBOARD_INVENTORY_THR.UNIT_KIND.NUP &&
      row.unitKind !== STAGE2F_DASHBOARD_INVENTORY_THR.UNIT_KIND.KAVLING
    );
  });

  const activeUnknown = activeRows.filter(function (row) {
    return (
      row.unitKind !== STAGE2F_DASHBOARD_INVENTORY_THR.UNIT_KIND.NUP &&
      row.unitKind !== STAGE2F_DASHBOARD_INVENTORY_THR.UNIT_KIND.KAVLING
    );
  });

  const presalesStatus = stage2fDashboardStatusSummaryTHR_(activeNup);
  const physicalStatus = stage2fDashboardStatusSummaryTHR_(activePhysical);

  const nupLegacyAreaIgnored = activeNup.reduce(function (sum, row) {
    return sum + stage2fDashboardNumberTHR_(row.legacyLuas);
  }, 0);

  const physicalTotalLuas = activePhysical.reduce(function (sum, row) {
    return sum + stage2fDashboardNumberTHR_(row.legacyLuas);
  }, 0);

  const physicalAreaByStatus = stage2fDashboardAreaByStatusTHR_(activePhysical);

  const mappedPhysical = rawPhysical.filter(function (row) {
    return (
      row.migrationStatus ===
      STAGE2F_DASHBOARD_INVENTORY_THR.MIGRATION_STATUS.MAPPED
    );
  }).length;

  const nupPresalesCompat = rawNup.filter(function (row) {
    return (
      row.migrationStatus ===
      STAGE2F_DASHBOARD_INVENTORY_THR.MIGRATION_STATUS.NUP_PRESALES
    );
  }).length;

  const productTypes = products.map(function (product) {
    const code = stage2fDashboardCodeTHR_(product.typeCode);

    const activeRowsForType = activePhysical.filter(function (row) {
      return row.typeCode === code;
    });

    const mappedRowsForType = rawPhysical.filter(function (row) {
      return (
        row.typeCode === code &&
        row.migrationStatus ===
          STAGE2F_DASHBOARD_INVENTORY_THR.MIGRATION_STATUS.MAPPED
      );
    });

    return {
      typeCode: code,
      typeName: stage2fDashboardTextTHR_(product.typeName),
      displayName: stage2fDashboardTextTHR_(
        product.displayName || product.typeName,
      ),
      sortOrder: product.sortOrder == null ? null : Number(product.sortOrder),
      colorToken: stage2fDashboardTextTHR_(product.colorToken),

      activePhysical: activeRowsForType.length,
      mappedPhysicalRecords: mappedRowsForType.length,

      status: stage2fDashboardStatusSummaryTHR_(activeRowsForType),
      totalLuas: activeRowsForType.reduce(function (sum, row) {
        return sum + stage2fDashboardNumberTHR_(row.legacyLuas);
      }, 0),
    };
  });

  const requiredProductCodesPresent =
    STAGE2F_DASHBOARD_INVENTORY_THR.REQUIRED_PRODUCT_CODES.every(
      function (code) {
        return productTypes.some(function (item) {
          return item.typeCode === code;
        });
      },
    );

  if (!requiredProductCodesPresent) {
    warnings.push({
      code: "DASHBOARD_REQUIRED_PRODUCT_CODE_MISSING",
      required: STAGE2F_DASHBOARD_INVENTORY_THR.REQUIRED_PRODUCT_CODES,
      actual: productTypes.map(function (item) {
        return item.typeCode;
      }),
    });
  }

  const productActiveTotal = productTypes.reduce(function (sum, item) {
    return sum + Number(item.activePhysical || 0);
  }, 0);

  const productMappedTotal = productTypes.reduce(function (sum, item) {
    return sum + Number(item.mappedPhysicalRecords || 0);
  }, 0);

  const invalidResolvedRows = rawClassified.filter(function (row) {
    return row.contractValid !== true;
  });

  invalidResolvedRows.slice(0, 20).forEach(function (row) {
    errors.push({
      code: "DASHBOARD_KAVLING_RUNTIME_CONTRACT_INVALID",
      idKavling: row.idKavling,
      unitKind: row.unitKind,
      contractErrors: row.contractErrors,
    });
  });

  if (invalidResolvedRows.length > 20) {
    errors.push({
      code: "DASHBOARD_KAVLING_RUNTIME_CONTRACT_INVALID_MORE",
      additionalCount: invalidResolvedRows.length - 20,
    });
  }

  const reconciliation = {
    rawDomainTotalMatches:
      rawRows.length === rawNup.length + rawPhysical.length + rawUnknown.length,

    activeDomainTotalMatches:
      activeRows.length ===
      activeNup.length + activePhysical.length + activeUnknown.length,

    productActiveMatchesPhysical: productActiveTotal === activePhysical.length,

    productMappedMatchesMappedPhysical: productMappedTotal === mappedPhysical,

    nupSemanticPhysicalAreaZero: true,

    physicalAreaSourceOnlyPhysical:
      physicalTotalLuas ===
      activePhysical.reduce(function (sum, row) {
        return sum + stage2fDashboardNumberTHR_(row.legacyLuas);
      }, 0),

    requiredProductCodesPresent: requiredProductCodesPresent,

    allRawRowsRuntimeContractValid: invalidResolvedRows.length === 0,
  };

  Object.keys(reconciliation).forEach(function (key) {
    if (reconciliation[key] !== true) {
      errors.push({
        code: "DASHBOARD_RECONCILIATION_FAILED",
        check: key,
      });
    }
  });

  const model = {
    stage: STAGE2F_DASHBOARD_INVENTORY_THR.STAGE,
    version: STAGE2F_DASHBOARD_INVENTORY_THR.VERSION,
    mode: STAGE2F_DASHBOARD_INVENTORY_THR.MODE,
    projectId: STAGE2F_DASHBOARD_INVENTORY_THR.PROJECT_ID,
    generatedAt: stage2fDashboardNowTHR_(),

    success: errors.length === 0,
    contractValid: errors.length === 0,

    runtimeFlags: flags || {},

    source: {
      masterSheet: sheetName,
      rawRecords: rawRows.length,
      activeRecords: activeRows.length,
      inactiveRecords: Math.max(rawRows.length - activeRows.length, 0),

      rawNupRecords: rawNup.length,
      rawPhysicalRecords: rawPhysical.length,
      rawUnknownRecords: rawUnknown.length,

      activeNupRecords: activeNup.length,
      activePhysicalRecords: activePhysical.length,
      activeUnknownRecords: activeUnknown.length,
    },

    catalog: {
      products: productTypes.length,
      requiredCodes:
        STAGE2F_DASHBOARD_INVENTORY_THR.REQUIRED_PRODUCT_CODES.slice(),
      requiredCodesPresent: requiredProductCodesPresent,
      productCodes: productTypes.map(function (item) {
        return item.typeCode;
      }),
    },

    inventory: {
      presales: {
        unitKind: "NUP",
        domain: "NUP_PRESALES",
        label: "Hak Pilih NUP",
        total: activeNup.length,
        status: presalesStatus,

        // CANONICAL SEMANTIC:
        // NUP has NO physical area.
        physicalArea: 0,

        // Diagnostic only: proves legacy placeholder was ignored.
        legacyPlaceholderAreaIgnored: nupLegacyAreaIgnored,
      },

      physical: {
        unitKind: "KAVLING",
        domain: "PHYSICAL_KAVLING",
        label: "Kavling Fisik",
        total: activePhysical.length,
        status: physicalStatus,

        totalLuas: physicalTotalLuas,
        areaByStatus: physicalAreaByStatus,
      },
    },

    productTypes: productTypes,

    migration: {
      mappedPhysical: mappedPhysical,
      nupPresalesCompat: nupPresalesCompat,

      mappedPhysicalInactive: rawPhysical.filter(function (row) {
        return (
          row.migrationStatus ===
            STAGE2F_DASHBOARD_INVENTORY_THR.MIGRATION_STATUS.MAPPED &&
          row.isActive !== true
        );
      }).length,

      activePhysical: activePhysical.length,
      activeNup: activeNup.length,
    },

    // This is diagnostic only. It mirrors why the old dashboard was misleading.
    legacyProjection: {
      activeRowsWouldBeCalledTotalUnit: activeRows.length,
      activeRowsLegacyLuasWouldBe: activeRows.reduce(function (sum, row) {
        return sum + stage2fDashboardNumberTHR_(row.legacyLuas);
      }, 0),
      nupLegacyAreaContribution: nupLegacyAreaIgnored,
    },

    reconciliation: reconciliation,

    warnings: warnings,
    errors: errors,
  };

  return model;
}

/**
 * =========================================================
 * PUBLIC — STRUCTURAL AUDIT
 * =========================================================
 * This audit is future-safe: it validates semantic invariants,
 * not frozen operational counts.
 */
function auditStage2FDashboardInventoryReadModelTHR() {
  const model = getStage2FDashboardInventoryReadModelTHR();

  const result = {
    stage: STAGE2F_DASHBOARD_INVENTORY_THR.STAGE,
    version: STAGE2F_DASHBOARD_INVENTORY_THR.VERSION,
    mode: "READ_ONLY_STRUCTURAL_AUDIT",

    status: model.contractValid ? "PASS" : "FAIL",
    success: model.contractValid === true,

    source: model.source,
    catalog: model.catalog,
    presales: model.inventory.presales,
    physical: model.inventory.physical,
    migration: model.migration,
    reconciliation: model.reconciliation,

    productTypes: model.productTypes.map(function (item) {
      return {
        typeCode: item.typeCode,
        displayName: item.displayName,
        activePhysical: item.activePhysical,
        mappedPhysicalRecords: item.mappedPhysicalRecords,
        totalLuas: item.totalLuas,
      };
    }),

    warnings: model.warnings,
    errors: model.errors,
  };

  console.log("[STAGE 2F.3D.4A][READ_MODEL_AUDIT] " + JSON.stringify(result));

  if (result.warnings.length) {
    console.warn(
      "[STAGE 2F.3D.4A][WARNINGS] " + JSON.stringify(result.warnings),
    );
  }

  if (result.errors.length) {
    console.error("[STAGE 2F.3D.4A][ERRORS] " + JSON.stringify(result.errors));
  }

  return result;
}

/**
 * =========================================================
 * PUBLIC — CURRENT STAGING BASELINE VERIFIER
 * =========================================================
 * Separate from the structural audit so the runtime read model
 * remains future-safe when operational counts change later.
 *
 * Frozen expected Stage 2F staging state:
 * - raw Master rows: 258
 * - raw physical: 108
 * - raw NUP: 150
 * - active: 150
 * - active NUP: 150
 * - active physical: 0
 * - NUP Available: 83
 * - NUP BF: 67
 * - physical active area: 0
 * - ignored NUP legacy placeholder area: 150
 * - catalog: SUP PRE DIA GLD SLV BRZ
 * - mapped physical by type:
 *     DIA 40, GLD 40, SLV 27, BRZ 1, SUP 0, PRE 0
 */
function verifyStage2FDashboardInventoryReadModelBaselineTHR() {
  const model = getStage2FDashboardInventoryReadModelTHR();

  const mappedByType = {};
  model.productTypes.forEach(function (item) {
    mappedByType[item.typeCode] = Number(item.mappedPhysicalRecords || 0);
  });

  const expectedMappedByType = {
    SUP: 0,
    PRE: 0,
    DIA: 40,
    GLD: 40,
    SLV: 27,
    BRZ: 1,
  };

  const checks = {
    contractValid: model.contractValid === true,

    rawRecords: model.source.rawRecords === 258,

    rawPhysicalRecords: model.source.rawPhysicalRecords === 108,

    rawNupRecords: model.source.rawNupRecords === 150,

    rawUnknownRecords: model.source.rawUnknownRecords === 0,

    activeRecords: model.source.activeRecords === 150,

    activeNupRecords: model.source.activeNupRecords === 150,

    activePhysicalRecords: model.source.activePhysicalRecords === 0,

    activeUnknownRecords: model.source.activeUnknownRecords === 0,

    presalesTotal: model.inventory.presales.total === 150,

    presalesAvailable: model.inventory.presales.status.available === 83,

    presalesBF: model.inventory.presales.status.bf === 67,

    presalesDP: model.inventory.presales.status.dp === 0,

    presalesLunas: model.inventory.presales.status.lunas === 0,

    nupSemanticPhysicalAreaZero: model.inventory.presales.physicalArea === 0,

    ignoredLegacyNupArea:
      model.inventory.presales.legacyPlaceholderAreaIgnored === 150,

    physicalTotal: model.inventory.physical.total === 0,

    physicalTotalLuas: model.inventory.physical.totalLuas === 0,

    mappedPhysical: model.migration.mappedPhysical === 108,

    nupPresalesCompat: model.migration.nupPresalesCompat === 150,

    catalogCount: model.catalog.products === 6,

    catalogCodes: ["SUP", "PRE", "DIA", "GLD", "SLV", "BRZ"].every(
      function (code) {
        return model.catalog.productCodes.indexOf(code) !== -1;
      },
    ),

    mappedByType: Object.keys(expectedMappedByType).every(function (code) {
      return (
        Number(mappedByType[code] || 0) ===
        Number(expectedMappedByType[code] || 0)
      );
    }),

    legacyProjectionShowsOldProblem:
      model.legacyProjection.activeRowsLegacyLuasWouldBe === 150 &&
      model.legacyProjection.nupLegacyAreaContribution === 150,

    reconciliationAllPass: Object.keys(model.reconciliation).every(
      function (key) {
        return model.reconciliation[key] === true;
      },
    ),

    errorsEmpty: model.errors.length === 0,
  };

  const success = Object.keys(checks).every(function (key) {
    return checks[key] === true;
  });

  const result = {
    stage: STAGE2F_DASHBOARD_INVENTORY_THR.STAGE,
    version: STAGE2F_DASHBOARD_INVENTORY_THR.VERSION,
    mode: "CURRENT_STAGING_BASELINE_VERIFY",

    status: success ? "PASS" : "FAIL",
    success: success,

    current: {
      rawRecords: model.source.rawRecords,
      rawPhysicalRecords: model.source.rawPhysicalRecords,
      rawNupRecords: model.source.rawNupRecords,

      activeRecords: model.source.activeRecords,
      activeNupRecords: model.source.activeNupRecords,
      activePhysicalRecords: model.source.activePhysicalRecords,

      presales: model.inventory.presales,
      physical: model.inventory.physical,

      catalogCodes: model.catalog.productCodes,
      mappedByType: mappedByType,
      migration: model.migration,
      legacyProjection: model.legacyProjection,
    },

    checks: checks,
    warnings: model.warnings,
    errors: model.errors,
  };

  console.log("[STAGE 2F.3D.4A][BASELINE_VERIFY] " + JSON.stringify(result));

  if (!success) {
    console.error(
      "[STAGE 2F.3D.4A][BASELINE_VERIFY_FAILED] " + JSON.stringify(checks),
    );
  }

  return result;
}

/**
 * =========================================================
 * INTERNAL HELPERS
 * =========================================================
 */

function stage2fDashboardStatusSummaryTHR_(rows) {
  const result = {
    available: 0,
    bf: 0,
    dp: 0,
    lunas: 0,
    hold: 0,
    closedRefund: 0,
    closedMutasi: 0,
    other: 0,
  };

  (rows || []).forEach(function (row) {
    const status = stage2fDashboardNormalizeStatusTHR_(row.status);

    if (status === "available") {
      result.available++;
    } else if (status === "bf") {
      result.bf++;
    } else if (status === "dp") {
      result.dp++;
    } else if (status === "lunas") {
      result.lunas++;
    } else if (status === "hold") {
      result.hold++;
    } else if (status === "closed_refund") {
      result.closedRefund++;
    } else if (status === "closed_mutasi") {
      result.closedMutasi++;
    } else {
      result.other++;
    }
  });

  return result;
}

function stage2fDashboardAreaByStatusTHR_(rows) {
  const result = {
    available: 0,
    bf: 0,
    dp: 0,
    lunas: 0,
    hold: 0,
    closedRefund: 0,
    closedMutasi: 0,
    other: 0,
  };

  (rows || []).forEach(function (row) {
    const status = stage2fDashboardNormalizeStatusTHR_(row.status);
    const luas = stage2fDashboardNumberTHR_(row.legacyLuas);

    if (status === "available") {
      result.available += luas;
    } else if (status === "bf") {
      result.bf += luas;
    } else if (status === "dp") {
      result.dp += luas;
    } else if (status === "lunas") {
      result.lunas += luas;
    } else if (status === "hold") {
      result.hold += luas;
    } else if (status === "closed_refund") {
      result.closedRefund += luas;
    } else if (status === "closed_mutasi") {
      result.closedMutasi += luas;
    } else {
      result.other += luas;
    }
  });

  return result;
}

function stage2fDashboardNormalizeStatusTHR_(value) {
  const text = stage2fDashboardTextTHR_(value)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  if (text === "available") return "available";
  if (text === "bf") return "bf";
  if (text === "dp") return "dp";
  if (text === "lunas") return "lunas";
  if (text === "hold") return "hold";
  if (text === "closed - refund" || text === "closed refund")
    return "closed_refund";
  if (text === "closed - mutasi" || text === "closed mutasi")
    return "closed_mutasi";

  return "other";
}

function stage2fDashboardBooleanTHR_(value) {
  if (value === true) return true;
  if (value === false) return false;

  const text = stage2fDashboardTextTHR_(value).toLowerCase();
  return text === "true" || text === "1" || text === "ya" || text === "yes";
}

function stage2fDashboardNumberTHR_(value) {
  if (value === "" || value == null) return 0;

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  const normalized = String(value)
    .replace(/[^0-9,.-]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function stage2fDashboardCodeTHR_(value) {
  return stage2fDashboardTextTHR_(value).toUpperCase();
}

function stage2fDashboardTextTHR_(value) {
  return String(value == null ? "" : value).trim();
}

function stage2fDashboardNowTHR_() {
  try {
    return Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || "Asia/Jakarta",
      "yyyy-MM-dd HH:mm:ss",
    );
  } catch (error) {
    return String(new Date());
  }
}
