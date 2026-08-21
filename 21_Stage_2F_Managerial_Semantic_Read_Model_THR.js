/**
 * =========================================================
 * STAGE 2F.3D.5B
 * MANAGERIAL SEMANTIC READ MODEL — THR
 * Version: 2F.3D.5B-v1.0.0
 * =========================================================
 *
 * CONTRACT
 * ---------------------------------------------------------
 * READ ONLY.
 *
 * TIDAK:
 * - menulis database;
 * - patch getMasterKavling();
 * - patch getAllTransactions();
 * - patch Shared Managerial Engine V2;
 * - patch Dashboard Manager;
 * - patch PDF;
 * - patch Spreadsheet Export.
 *
 * TUJUAN:
 * Menjadi canonical semantic layer antara Stage 2F Runtime
 * dengan Shared Managerial Engine V2.
 *
 * DOMAIN:
 * - NUP     = PRESALES RIGHT / HAK PILIH
 * - KAVLING = PHYSICAL ASSET
 *
 * RULE UTAMA:
 * - NUP physical area contribution = 0.
 * - Physical KPI hanya berasal dari UNIT_KIND=KAVLING.
 * - Historical transaction context berasal dari snapshot.
 * - Current Master TIDAK dipakai sebagai historical truth.
 * - Financial facts tetap independen dari asset semantics.
 *
 * PUBLIC:
 * - getStage2FManagerialSemanticReadModelTHR()
 * - auditStage2FManagerialSemanticReadModelTHR()
 * - verifyStage2FManagerialSemanticReadModelBaselineTHR()
 * =========================================================
 */

const STAGE2F_MANAGERIAL_SEMANTIC_THR = Object.freeze({
  STAGE: '2F.3D.5B',
  VERSION: '2F.3D.5B-v1.0.0',
  MODE: 'READ_ONLY',
  PROJECT_ID: 'THR',

  UNIT_KIND: Object.freeze({
    NUP: 'NUP',
    KAVLING: 'KAVLING'
  }),

  DOMAIN: Object.freeze({
    PRESALES: 'NUP_PRESALES',
    PHYSICAL: 'PHYSICAL_KAVLING',
    UNKNOWN: 'UNKNOWN'
  }),

  REQUIRED_PRODUCT_CODES: Object.freeze([
    'SUP',
    'PRE',
    'DIA',
    'GLD',
    'SLV',
    'BRZ'
  ]),

  MAX_SAMPLE_ROWS: 20
});


/**
 * =========================================================
 * PUBLIC
 * CANONICAL MANAGERIAL SEMANTIC READ MODEL
 * =========================================================
 */
function getStage2FManagerialSemanticReadModelTHR() {
  const errors = [];
  const warnings = [];

  /**
   * -------------------------------------------------------
   * 1. INVENTORY AUTHORITY
   * -------------------------------------------------------
   *
   * Jangan hitung ulang semantic Dashboard 4A di sini.
   * Consume locked canonical inventory read model.
   */
  let dashboardModel = null;

  try {
    if (
      typeof getStage2FDashboardInventoryReadModelTHR !== 'function'
    ) {
      throw new Error(
        'Stage 2F Dashboard Inventory Read Model 4A tidak tersedia.'
      );
    }

    dashboardModel =
      getStage2FDashboardInventoryReadModelTHR();

    if (
      !dashboardModel ||
      dashboardModel.contractValid !== true
    ) {
      errors.push({
        code: 'MANAGERIAL_DASHBOARD_READ_MODEL_INVALID',
        detail:
          dashboardModel && dashboardModel.errors
            ? dashboardModel.errors
            : []
      });
    }
  } catch (error) {
    errors.push({
      code: 'MANAGERIAL_DASHBOARD_READ_MODEL_EXCEPTION',
      message: stage2fManagerialTextTHR_(
        error && error.message
          ? error.message
          : error
      )
    });
  }


  /**
   * -------------------------------------------------------
   * 2. RUNTIME CATALOG
   * -------------------------------------------------------
   */
  let catalogs = null;

  try {
    if (
      typeof safeLoadStage2FRuntimeCatalogBundleTHR_ !==
      'function'
    ) {
      throw new Error(
        'Stage 2F Runtime Catalog Bundle tidak tersedia.'
      );
    }

    catalogs =
      safeLoadStage2FRuntimeCatalogBundleTHR_();

    if (!catalogs) {
      throw new Error(
        'Runtime catalog menghasilkan payload kosong.'
      );
    }

    if (catalogs.__loadError) {
      errors.push({
        code: 'MANAGERIAL_CATALOG_LOAD_ERROR',
        message: String(catalogs.__loadError)
      });
    }
  } catch (error) {
    errors.push({
      code: 'MANAGERIAL_CATALOG_EXCEPTION',
      message: stage2fManagerialTextTHR_(
        error && error.message
          ? error.message
          : error
      )
    });

    catalogs = {
      products: [],
      legalStatuses: [],
      priceSchemes: []
    };
  }


  /**
   * -------------------------------------------------------
   * 3. CURRENT MASTER CONTEXT
   * -------------------------------------------------------
   *
   * getMasterKavling() sudah Stage 2F augmented.
   * Legacy fields tetap dipertahankan tetapi semantic fields
   * diambil dari runtime context.
   */
  let activeMasterRows = [];

  try {
    if (typeof getMasterKavling !== 'function') {
      throw new Error(
        'getMasterKavling() tidak tersedia.'
      );
    }

    activeMasterRows = getMasterKavling() || [];
  } catch (error) {
    errors.push({
      code: 'MANAGERIAL_MASTER_READ_ERROR',
      message: stage2fManagerialTextTHR_(
        error && error.message
          ? error.message
          : error
      )
    });

    activeMasterRows = [];
  }

  const currentRows = activeMasterRows.map(function(row) {
    return stage2fManagerialNormalizeCurrentRowTHR_(row);
  });

  const currentNupRows = currentRows.filter(function(row) {
    return (
      row.unitKind ===
      STAGE2F_MANAGERIAL_SEMANTIC_THR.UNIT_KIND.NUP
    );
  });

  const currentPhysicalRows = currentRows.filter(function(row) {
    return (
      row.unitKind ===
      STAGE2F_MANAGERIAL_SEMANTIC_THR.UNIT_KIND.KAVLING
    );
  });

  const currentUnknownRows = currentRows.filter(function(row) {
    return (
      row.unitKind !==
        STAGE2F_MANAGERIAL_SEMANTIC_THR.UNIT_KIND.NUP &&
      row.unitKind !==
        STAGE2F_MANAGERIAL_SEMANTIC_THR.UNIT_KIND.KAVLING
    );
  });

  const currentInvalidRows = currentRows.filter(function(row) {
    return row.contractValid !== true;
  });


  /**
   * -------------------------------------------------------
   * 4. HISTORICAL TRANSACTION CONTEXT
   * -------------------------------------------------------
   *
   * getAllTransactions() sudah Stage 2F snapshot augmented.
   */
  let rawTransactions = [];

  try {
    if (typeof getAllTransactions !== 'function') {
      throw new Error(
        'getAllTransactions() tidak tersedia.'
      );
    }

    rawTransactions = getAllTransactions() || [];
  } catch (error) {
    errors.push({
      code: 'MANAGERIAL_TRANSACTION_READ_ERROR',
      message: stage2fManagerialTextTHR_(
        error && error.message
          ? error.message
          : error
      )
    });

    rawTransactions = [];
  }

  const historicalRows = rawTransactions.map(function(row) {
    return stage2fManagerialNormalizeHistoricalRowTHR_(row);
  });

  const historicalNupRows = historicalRows.filter(function(row) {
    return (
      row.unitKind ===
      STAGE2F_MANAGERIAL_SEMANTIC_THR.UNIT_KIND.NUP
    );
  });

  const historicalPhysicalRows =
    historicalRows.filter(function(row) {
      return (
        row.unitKind ===
        STAGE2F_MANAGERIAL_SEMANTIC_THR.UNIT_KIND.KAVLING
      );
    });

  const historicalUnknownRows =
    historicalRows.filter(function(row) {
      return (
        row.unitKind !==
          STAGE2F_MANAGERIAL_SEMANTIC_THR.UNIT_KIND.NUP &&
        row.unitKind !==
          STAGE2F_MANAGERIAL_SEMANTIC_THR.UNIT_KIND.KAVLING
      );
    });

  const historicalContractValidRows =
    historicalRows.filter(function(row) {
      return row.contractValid === true;
    });

  const historicalSafeRows =
    historicalRows.filter(function(row) {
      return row.historicalSafe === true;
    });

  const historicalUnsafeRows =
    historicalRows.filter(function(row) {
      return row.historicalSafe !== true;
    });

  const historicalFallbackRows =
    historicalRows.filter(function(row) {
      return row.legacyFallbackUsed === true;
    });


  /**
   * -------------------------------------------------------
   * 5. SNAPSHOT STATUS BREAKDOWN
   * -------------------------------------------------------
   */
  const snapshotStatusMap = {};

  historicalRows.forEach(function(row) {
    const key =
      row.snapshotStatus || 'EMPTY';

    if (!snapshotStatusMap[key]) {
      snapshotStatusMap[key] = 0;
    }

    snapshotStatusMap[key] += 1;
  });


  /**
   * -------------------------------------------------------
   * 6. CATALOG MODEL
   * -------------------------------------------------------
   */
  const productCatalog =
    ((catalogs && catalogs.products) || [])
      .filter(function(row) {
        return (
          stage2fManagerialCodeTHR_(row.projectId) ===
            STAGE2F_MANAGERIAL_SEMANTIC_THR.PROJECT_ID &&
          row.isActive === true
        );
      })
      .map(function(row) {
        return {
          typeCode:
            stage2fManagerialCodeTHR_(row.typeCode),

          typeName:
            stage2fManagerialTextTHR_(row.typeName),

          displayName:
            stage2fManagerialTextTHR_(
              row.displayName || row.typeName
            ),

          sortOrder:
            row.sortOrder == null
              ? null
              : Number(row.sortOrder),

          isSellable:
            row.isSellable === true
        };
      });

  const legalStatusCatalog =
    ((catalogs && catalogs.legalStatuses) || [])
      .filter(function(row) {
        return (
          stage2fManagerialCodeTHR_(row.projectId) ===
            STAGE2F_MANAGERIAL_SEMANTIC_THR.PROJECT_ID &&
          row.isActive === true
        );
      })
      .map(function(row) {
        return {
          legalStatusCode:
            stage2fManagerialCodeTHR_(
              row.legalStatusCode
            ),

          legalStatusName:
            stage2fManagerialTextTHR_(
              row.legalStatusName
            ),

          displayName:
            stage2fManagerialTextTHR_(
              row.displayName ||
              row.legalStatusName
            ),

          sortOrder:
            row.sortOrder == null
              ? null
              : Number(row.sortOrder)
        };
      });

  const priceSchemeCatalog =
    ((catalogs && catalogs.priceSchemes) || [])
      .filter(function(row) {
        return (
          stage2fManagerialCodeTHR_(row.projectId) ===
            STAGE2F_MANAGERIAL_SEMANTIC_THR.PROJECT_ID &&
          row.isActive === true
        );
      })
      .map(function(row) {
        return {
          priceSchemeId:
            stage2fManagerialCodeTHR_(
              row.priceSchemeId
            ),

          displayName:
            stage2fManagerialTextTHR_(
              row.displayName
            ),

          typeCode:
            stage2fManagerialCodeTHR_(
              row.typeCode
            ),

          legalStatusCode:
            stage2fManagerialCodeTHR_(
              row.legalStatusCode
            ),

          hargaM2Cash:
            stage2fManagerialNullableNumberTHR_(
              row.hargaM2Cash
            ),

          hargaM2Cicilan:
            stage2fManagerialNullableNumberTHR_(
              row.hargaM2Cicilan
            )
        };
      });


  /**
   * -------------------------------------------------------
   * 7. PRODUCT → ACTIVE PHYSICAL BREAKDOWN
   * -------------------------------------------------------
   *
   * ONLY KAVLING contributes here.
   */
  const productTypes = productCatalog.map(function(product) {
    const rows = currentPhysicalRows.filter(function(row) {
      return row.typeCode === product.typeCode;
    });

    return {
      typeCode: product.typeCode,
      typeName: product.typeName,
      displayName: product.displayName,
      sortOrder: product.sortOrder,

      activePhysical: rows.length,

      physicalArea:
        rows.reduce(function(sum, row) {
          return (
            sum +
            Number(
              row.physicalAreaContribution || 0
            )
          );
        }, 0)
    };
  });


  /**
   * -------------------------------------------------------
   * 8. RECONCILIATION
   * -------------------------------------------------------
   */
  const dashboardInventory =
    dashboardModel && dashboardModel.inventory
      ? dashboardModel.inventory
      : {
          presales: {
            total: 0,
            physicalArea: 0
          },
          physical: {
            total: 0,
            totalLuas: 0
          }
        };

  const reconciliation = {
    dashboardContractValid:
      !!(
        dashboardModel &&
        dashboardModel.contractValid === true
      ),

    currentDomainTotalMatches:
      currentRows.length ===
      (
        currentNupRows.length +
        currentPhysicalRows.length +
        currentUnknownRows.length
      ),

    currentNupMatchesDashboard:
      currentNupRows.length ===
      Number(
        dashboardInventory.presales.total || 0
      ),

    currentPhysicalMatchesDashboard:
      currentPhysicalRows.length ===
      Number(
        dashboardInventory.physical.total || 0
      ),

    nupPhysicalAreaZero:
      currentNupRows.every(function(row) {
        return (
          Number(
            row.physicalAreaContribution || 0
          ) === 0
        );
      }),

    physicalAreaMatchesDashboard:
      currentPhysicalRows.reduce(function(sum, row) {
        return (
          sum +
          Number(
            row.physicalAreaContribution || 0
          )
        );
      }, 0) ===
      Number(
        dashboardInventory.physical.totalLuas || 0
      ),

    currentRuntimeContractValid:
      currentInvalidRows.length === 0,

    historicalDomainTotalMatches:
      historicalRows.length ===
      (
        historicalNupRows.length +
        historicalPhysicalRows.length +
        historicalUnknownRows.length
      ),

    historicalRuntimeContractValid:
      historicalContractValidRows.length ===
      historicalRows.length,

    historicalSafeAll:
      historicalSafeRows.length ===
      historicalRows.length,

    historicalLegacyFallbackZero:
      historicalFallbackRows.length === 0,

    historicalNupPhysicalAreaZero:
      historicalNupRows.every(function(row) {
        return (
          Number(
            row.physicalAreaContribution || 0
          ) === 0
        );
      }),

    requiredProductCodesPresent:
      STAGE2F_MANAGERIAL_SEMANTIC_THR
        .REQUIRED_PRODUCT_CODES
        .every(function(code) {
          return productCatalog.some(function(row) {
            return row.typeCode === code;
          });
        })
  };


  /**
   * -------------------------------------------------------
   * 9. TURN FAILED RECONCILIATION INTO CONTRACT ERRORS
   * -------------------------------------------------------
   */
  Object.keys(reconciliation).forEach(function(key) {
    if (reconciliation[key] !== true) {
      errors.push({
        code:
          'MANAGERIAL_SEMANTIC_RECONCILIATION_FAILED',
        check: key
      });
    }
  });

  if (currentUnknownRows.length > 0) {
    warnings.push({
      code: 'MANAGERIAL_CURRENT_UNKNOWN_UNIT_KIND',
      count: currentUnknownRows.length
    });
  }

  if (historicalUnknownRows.length > 0) {
    warnings.push({
      code: 'MANAGERIAL_HISTORICAL_UNKNOWN_UNIT_KIND',
      count: historicalUnknownRows.length
    });
  }

  if (historicalUnsafeRows.length > 0) {
    warnings.push({
      code: 'MANAGERIAL_HISTORICAL_UNSAFE',
      count: historicalUnsafeRows.length
    });
  }

  if (historicalFallbackRows.length > 0) {
    warnings.push({
      code: 'MANAGERIAL_HISTORICAL_LEGACY_FALLBACK',
      count: historicalFallbackRows.length
    });
  }


  /**
   * -------------------------------------------------------
   * 10. FINAL CANONICAL MODEL
   * -------------------------------------------------------
   */
  return {
    stage:
      STAGE2F_MANAGERIAL_SEMANTIC_THR.STAGE,

    version:
      STAGE2F_MANAGERIAL_SEMANTIC_THR.VERSION,

    mode:
      STAGE2F_MANAGERIAL_SEMANTIC_THR.MODE,

    projectId:
      STAGE2F_MANAGERIAL_SEMANTIC_THR.PROJECT_ID,

    generatedAt:
      stage2fManagerialNowTHR_(),

    success:
      errors.length === 0,

    contractValid:
      errors.length === 0,


    /**
     * CANONICAL ACTIVE SUBJECT CONTEXTS
     *
     * Dipakai 5C untuk merge ke Managerial portfolio.
     */
    current: {
      totalActiveSubjects:
        currentRows.length,

      rows:
        currentRows,

      byDomain: {
        presales:
          currentNupRows.length,

        physical:
          currentPhysicalRows.length,

        unknown:
          currentUnknownRows.length
      }
    },


    /**
     * CANONICAL INVENTORY
     *
     * Authority tetap Dashboard 4A.
     */
    inventory: {
      presales:
        dashboardInventory.presales,

      physical:
        dashboardInventory.physical
    },


    /**
     * DYNAMIC CATALOG
     */
    catalog: {
      products:
        productCatalog,

      legalStatuses:
        legalStatusCatalog,

      priceSchemes:
        priceSchemeCatalog,

      productCount:
        productCatalog.length,

      legalStatusCount:
        legalStatusCatalog.length,

      priceSchemeCount:
        priceSchemeCatalog.length
    },


    /**
     * ACTIVE PHYSICAL PRODUCT DISTRIBUTION
     *
     * NUP NEVER participates.
     */
    productTypes:
      productTypes,


    /**
     * HISTORICAL TRANSACTION SEMANTICS
     */
    historical: {
      totalTransactions:
        historicalRows.length,

      nupTransactions:
        historicalNupRows.length,

      physicalTransactions:
        historicalPhysicalRows.length,

      unknownTransactions:
        historicalUnknownRows.length,

      contractValidCount:
        historicalContractValidRows.length,

      historicalSafeCount:
        historicalSafeRows.length,

      historicalUnsafeCount:
        historicalUnsafeRows.length,

      legacyFallbackCount:
        historicalFallbackRows.length,

      snapshotStatus:
        snapshotStatusMap,

      rows:
        historicalRows
    },


    /**
     * FINANCIAL SEMANTIC BOUNDARY
     *
     * 5B TIDAK menghitung uang.
     * Financial calculation tetap milik Shared Managerial
     * Financial Ledger Engine.
     */
    financial: {
      source:
        'getAllTransactions()',

      transactionRecords:
        historicalRows.length,

      transactionSubjects: {
        presales:
          historicalNupRows.length,

        physical:
          historicalPhysicalRows.length,

        unknown:
          historicalUnknownRows.length
      },

      assetIndependent:
        true,

      amountAggregation:
        'NOT_CALCULATED_IN_2F.3D.5B',

      rule:
        'Financial facts remain valid independently from physical asset classification.'
    },


    /**
     * MIGRATION CONTEXT
     */
    migration:
      dashboardModel && dashboardModel.migration
        ? dashboardModel.migration
        : {},


    /**
     * DIAGNOSTIC / GATES
     */
    diagnostics: {
      reconciliation:
        reconciliation,

      currentInvalidCount:
        currentInvalidRows.length,

      currentInvalidSamples:
        currentInvalidRows
          .slice(
            0,
            STAGE2F_MANAGERIAL_SEMANTIC_THR
              .MAX_SAMPLE_ROWS
          ),

      historicalUnsafeSamples:
        historicalUnsafeRows
          .slice(
            0,
            STAGE2F_MANAGERIAL_SEMANTIC_THR
              .MAX_SAMPLE_ROWS
          ),

      historicalFallbackSamples:
        historicalFallbackRows
          .slice(
            0,
            STAGE2F_MANAGERIAL_SEMANTIC_THR
              .MAX_SAMPLE_ROWS
          )
    },

    warnings:
      warnings,

    errors:
      errors
  };
}


/**
 * =========================================================
 * NORMALIZE — CURRENT MASTER
 * =========================================================
 */
function stage2fManagerialNormalizeCurrentRowTHR_(row) {
  const ctx =
    row && row.stage2fRuntimeContext
      ? row.stage2fRuntimeContext
      : {};

  const unitKind =
    stage2fManagerialCodeTHR_(
      ctx.unitKind ||
      row.unitKind
    );

  const legacyArea =
    stage2fManagerialNumberTHR_(
      row.luas
    );

  const physicalAreaContribution =
    unitKind ===
    STAGE2F_MANAGERIAL_SEMANTIC_THR
      .UNIT_KIND.KAVLING
      ? legacyArea
      : 0;

  return {
    idKavling:
      stage2fManagerialTextTHR_(
        row.idKavling
      ),

    blokNoKavling:
      stage2fManagerialTextTHR_(
        row.blokNoKavling
      ),

    unitKind:
      unitKind,

    domain:
      stage2fManagerialTextTHR_(
        ctx.domain ||
        (
          unitKind === 'NUP'
            ? STAGE2F_MANAGERIAL_SEMANTIC_THR
                .DOMAIN.PRESALES
            : unitKind === 'KAVLING'
              ? STAGE2F_MANAGERIAL_SEMANTIC_THR
                  .DOMAIN.PHYSICAL
              : STAGE2F_MANAGERIAL_SEMANTIC_THR
                  .DOMAIN.UNKNOWN
        )
      ),

    typeCode:
      stage2fManagerialCodeTHR_(
        ctx.typeCode ||
        row.typeCode
      ),

    typeName:
      stage2fManagerialTextTHR_(
        ctx.typeName ||
        row.typeName ||
        row.type
      ),

    legalStatusCode:
      stage2fManagerialCodeTHR_(
        ctx.legalStatusCode ||
        row.legalStatusCode
      ),

    legalStatusName:
      stage2fManagerialTextTHR_(
        ctx.legalStatusName ||
        row.legalStatusName
      ),

    priceSchemeId:
      stage2fManagerialCodeTHR_(
        ctx.priceSchemeId ||
        row.priceSchemeId
      ),

    statusKavling:
      stage2fManagerialTextTHR_(
        row.statusKavling
      ),

    legacyType:
      stage2fManagerialTextTHR_(
        row.type
      ),

    legacyArea:
      legacyArea,

    physicalAreaContribution:
      physicalAreaContribution,

    contractValid:
      row.stage2fContractValid === true,

    resolutionSource:
      stage2fManagerialTextTHR_(
        row.stage2fResolutionSource
      ),

    migrationStatus:
      stage2fManagerialCodeTHR_(
        row.stage2fMigrationStatus
      )
  };
}


/**
 * =========================================================
 * NORMALIZE — HISTORICAL TRANSACTION
 * =========================================================
 */
function stage2fManagerialNormalizeHistoricalRowTHR_(row) {
  const ctx =
    row && row.stage2fRuntimeContext
      ? row.stage2fRuntimeContext
      : {};

  const unitKind =
    stage2fManagerialCodeTHR_(
      ctx.unitKind ||
      row.unitKindSnapshot
    );

  const legacyRecordedArea =
    stage2fManagerialNumberTHR_(
      row.luas
    );

  return {
    idTransaksi:
      stage2fManagerialTextTHR_(
        row.idTransaksi
      ),

    idKavling:
      stage2fManagerialTextTHR_(
        row.idKavling
      ),

    unitKind:
      unitKind,

    domain:
      stage2fManagerialTextTHR_(
        ctx.domain ||
        (
          unitKind === 'NUP'
            ? STAGE2F_MANAGERIAL_SEMANTIC_THR
                .DOMAIN.PRESALES
            : unitKind === 'KAVLING'
              ? STAGE2F_MANAGERIAL_SEMANTIC_THR
                  .DOMAIN.PHYSICAL
              : STAGE2F_MANAGERIAL_SEMANTIC_THR
                  .DOMAIN.UNKNOWN
        )
      ),

    typeCode:
      stage2fManagerialCodeTHR_(
        ctx.typeCode ||
        row.typeCodeSnapshot
      ),

    typeName:
      stage2fManagerialTextTHR_(
        ctx.typeName ||
        row.typeNameSnapshot ||
        row.type
      ),

    legalStatusCode:
      stage2fManagerialCodeTHR_(
        ctx.legalStatusCode ||
        row.legalStatusCodeSnapshot
      ),

    legalStatusName:
      stage2fManagerialTextTHR_(
        ctx.legalStatusName ||
        row.legalStatusNameSnapshot
      ),

    priceSchemeId:
      stage2fManagerialCodeTHR_(
        ctx.priceSchemeId ||
        row.priceSchemeIdSnapshot
      ),

    snapshotStatus:
      stage2fManagerialCodeTHR_(
        ctx.snapshotStatus ||
        row.stage2fSnapshotStatus
      ),

    snapshotAt:
      stage2fManagerialTextTHR_(
        ctx.snapshotAt ||
        row.stage2fSnapshotAt
      ),

    historicalSafe:
      ctx.historicalSafe === true,

    legacyFallbackUsed:
      ctx.legacyFallbackUsed === true,

    resolutionSource:
      stage2fManagerialTextTHR_(
        row.stage2fResolutionSource ||
        ctx.resolutionSource
      ),

    contractValid:
      row.stage2fContractValid === true,

    legacyType:
      stage2fManagerialTextTHR_(
        row.type
      ),

    legacyRecordedArea:
      legacyRecordedArea,

    /**
     * CRITICAL:
     * NUP NEVER contributes physical area.
     */
    physicalAreaContribution:
      unitKind ===
      STAGE2F_MANAGERIAL_SEMANTIC_THR
        .UNIT_KIND.KAVLING
        ? legacyRecordedArea
        : 0,

    paymentStatus:
      stage2fManagerialTextTHR_(
        row.paymentStatus
      ),

    statusTransaksi:
      stage2fManagerialTextTHR_(
        row.statusTransaksi
      ),

    validasiFinance:
      stage2fManagerialTextTHR_(
        row.validasiFinance
      )
  };
}


/**
 * =========================================================
 * PUBLIC — STRUCTURAL AUDIT
 * =========================================================
 */
function auditStage2FManagerialSemanticReadModelTHR() {
  const model =
    getStage2FManagerialSemanticReadModelTHR();

  const result = {
    stage:
      model.stage,

    version:
      model.version,

    mode:
      'READ_ONLY_STRUCTURAL_AUDIT',

    status:
      model.contractValid
        ? 'PASS'
        : 'FAIL',

    success:
      model.contractValid === true,

    current: {
      total:
        model.current.totalActiveSubjects,

      presales:
        model.current.byDomain.presales,

      physical:
        model.current.byDomain.physical,

      unknown:
        model.current.byDomain.unknown
    },

    inventory:
      model.inventory,

    catalog: {
      productCount:
        model.catalog.productCount,

      legalStatusCount:
        model.catalog.legalStatusCount,

      priceSchemeCount:
        model.catalog.priceSchemeCount,

      productCodes:
        model.catalog.products.map(function(row) {
          return row.typeCode;
        })
    },

    historical: {
      total:
        model.historical.totalTransactions,

      nup:
        model.historical.nupTransactions,

      physical:
        model.historical.physicalTransactions,

      unknown:
        model.historical.unknownTransactions,

      contractValid:
        model.historical.contractValidCount,

      historicalSafe:
        model.historical.historicalSafeCount,

      historicalUnsafe:
        model.historical.historicalUnsafeCount,

      legacyFallback:
        model.historical.legacyFallbackCount,

      snapshotStatus:
        model.historical.snapshotStatus
    },

    migration:
      model.migration,

    reconciliation:
      model.diagnostics.reconciliation,

    warnings:
      model.warnings,

    errors:
      model.errors
  };

  console.log(
    '[STAGE 2F.3D.5B][SEMANTIC_AUDIT] ' +
    JSON.stringify(result)
  );

  if (result.warnings.length) {
    console.warn(
      '[STAGE 2F.3D.5B][WARNINGS] ' +
      JSON.stringify(result.warnings)
    );
  }

  if (result.errors.length) {
    console.error(
      '[STAGE 2F.3D.5B][ERRORS] ' +
      JSON.stringify(result.errors)
    );
  }

  return result;
}


/**
 * =========================================================
 * PUBLIC — FROZEN BASELINE VERIFIER
 * =========================================================
 *
 * Exact acceptance based on Official 2F.3D.4C Restore Point.
 *
 * IMPORTANT:
 * This verifier is intentionally frozen.
 * Structural audit above remains future-safe.
 * =========================================================
 */
function verifyStage2FManagerialSemanticReadModelBaselineTHR() {
  const model =
    getStage2FManagerialSemanticReadModelTHR();

  const presales =
    model.inventory.presales || {};

  const physical =
    model.inventory.physical || {};

  const presalesStatus =
    presales.status || {};

  const checks = {
    contractValid:
      model.contractValid === true,

    activeSubjects:
      model.current.totalActiveSubjects === 150,

    activePresales:
      model.current.byDomain.presales === 150,

    activePhysical:
      model.current.byDomain.physical === 0,

    activeUnknown:
      model.current.byDomain.unknown === 0,


    /**
     * NUP baseline
     */
    presalesTotal:
      Number(presales.total || 0) === 150,

    presalesAvailable:
      Number(presalesStatus.available || 0) === 83,

    presalesBF:
      Number(presalesStatus.bf || 0) === 67,

    presalesDP:
      Number(presalesStatus.dp || 0) === 0,

    presalesLunas:
      Number(presalesStatus.lunas || 0) === 0,

    presalesHold:
      Number(presalesStatus.hold || 0) === 0,

    presalesPhysicalArea:
      Number(
        presales.physicalArea || 0
      ) === 0,


    /**
     * Physical baseline
     */
    physicalTotal:
      Number(
        physical.total || 0
      ) === 0,

    physicalArea:
      Number(
        physical.totalLuas || 0
      ) === 0,


    /**
     * Migration baseline
     */
    mappedPhysical:
      Number(
        model.migration.mappedPhysical || 0
      ) === 108,

    nupPresalesCompat:
      Number(
        model.migration.nupPresalesCompat || 0
      ) === 150,


    /**
     * Dynamic Product Catalog
     */
    productCatalogCount:
      model.catalog.productCount === 6,

    productCodes:
      STAGE2F_MANAGERIAL_SEMANTIC_THR
        .REQUIRED_PRODUCT_CODES
        .every(function(code) {
          return model.catalog.products.some(function(row) {
            return row.typeCode === code;
          });
        }),


    /**
     * Historical baseline
     */
    historicalTransactions:
      model.historical.totalTransactions === 68,

    historicalNup:
      model.historical.nupTransactions === 68,

    historicalPhysical:
      model.historical.physicalTransactions === 0,

    historicalUnknown:
      model.historical.unknownTransactions === 0,

    historicalContractValid:
      model.historical.contractValidCount === 68,

    historicalSafe:
      model.historical.historicalSafeCount === 68,

    historicalUnsafeZero:
      model.historical.historicalUnsafeCount === 0,

    legacyFallbackZero:
      model.historical.legacyFallbackCount === 0
  };

  const failed = Object.keys(checks).filter(function(key) {
    return checks[key] !== true;
  });

  const result = {
    stage:
      STAGE2F_MANAGERIAL_SEMANTIC_THR.STAGE,

    version:
      STAGE2F_MANAGERIAL_SEMANTIC_THR.VERSION,

    mode:
      'FROZEN_BASELINE_VERIFIER',

    status:
      failed.length === 0
        ? 'PASS'
        : 'FAIL',

    success:
      failed.length === 0,

    checks:
      checks,

    failedChecks:
      failed,

    actual: {
      current:
        model.current.byDomain,

      presales: {
        total:
          presales.total,

        status:
          presales.status,

        physicalArea:
          presales.physicalArea
      },

      physical: {
        total:
          physical.total,

        totalLuas:
          physical.totalLuas
      },

      migration:
        model.migration,

      productCodes:
        model.catalog.products.map(function(row) {
          return row.typeCode;
        }),

      historical: {
        total:
          model.historical.totalTransactions,

        nup:
          model.historical.nupTransactions,

        physical:
          model.historical.physicalTransactions,

        unknown:
          model.historical.unknownTransactions,

        contractValid:
          model.historical.contractValidCount,

        historicalSafe:
          model.historical.historicalSafeCount,

        historicalUnsafe:
          model.historical.historicalUnsafeCount,

        legacyFallback:
          model.historical.legacyFallbackCount
      }
    },

    reconciliation:
      model.diagnostics.reconciliation,

    warnings:
      model.warnings,

    errors:
      model.errors
  };

  console.log(
    '[STAGE 2F.3D.5B][BASELINE_VERIFY] ' +
    JSON.stringify(result)
  );

  if (!result.success) {
    console.error(
      '[STAGE 2F.3D.5B][BASELINE_FAILED] ' +
      JSON.stringify(result.failedChecks)
    );
  }

  return result;
}


/**
 * =========================================================
 * HELPERS
 * =========================================================
 */

function stage2fManagerialTextTHR_(value) {
  return value == null
    ? ''
    : String(value).trim();
}


function stage2fManagerialCodeTHR_(value) {
  return stage2fManagerialTextTHR_(value)
    .toUpperCase();
}


function stage2fManagerialNumberTHR_(value) {
  const number = Number(value || 0);

  return isFinite(number)
    ? number
    : 0;
}


function stage2fManagerialNullableNumberTHR_(value) {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return null;
  }

  const number = Number(value);

  return isFinite(number)
    ? number
    : null;
}


function stage2fManagerialNowTHR_() {
  const timezone =
    typeof Session !== 'undefined'
      ? (
          Session.getScriptTimeZone() ||
          'Asia/Jakarta'
        )
      : 'Asia/Jakarta';

  return Utilities.formatDate(
    new Date(),
    timezone,
    'yyyy-MM-dd HH:mm:ss'
  );
}