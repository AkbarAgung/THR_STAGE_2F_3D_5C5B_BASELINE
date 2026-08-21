/**
 * =========================================================
 * STAGE 2F.3C — RUNTIME DATA ADAPTER CORE
 * Sistem Admin THR — Dynamic Product Runtime Foundation
 * Version: 2F.3C-v1.0.0
 * =========================================================
 *
 * LOCKED CONTRACT:
 * - READ / RESOLVE ONLY. File ini TIDAK menulis database.
 * - Feature flag default OFF.
 * - Shadow mode default ON.
 * - Legacy payload tetap dipertahankan 100%.
 * - Stage 2F hanya MENAMBAH canonical runtime context pada 2F.3C.
 * - UNIT_KIND adalah domain discriminator utama.
 * - Current unit context berasal dari MASTER_KAVLING_THS normalized layer.
 * - Historical transaction context berasal dari *_SNAPSHOT fields.
 * - NUP = Presales Selection Right / Hak Pilih Buyer, bukan Product Type.
 * - No silent fallback untuk row yang sudah mengaku migrated tetapi contract-nya rusak.
 *
 * CANONICAL COMPONENTS:
 * 1. Product Catalog Resolver
 * 2. Legal Status Resolver
 * 3. Price Scheme Resolver
 * 4. Current Kavling Context Resolver
 * 5. Historical Transaction Snapshot Resolver
 * 6. Compatibility / Legacy Fallback Resolver
 * 7. Runtime Contract Validator
 *
 * PUBLIC FUNCTIONS:
 * - getStage2FRuntimeFlagsTHR()
 * - getRuntimeProductCatalogTHR()
 * - getRuntimeLegalStatusCatalogTHR()
 * - getRuntimePriceSchemeCatalogTHR()
 * - resolveRuntimeProductTHR(typeCode)
 * - resolveRuntimeLegalStatusTHR(legalStatusCode)
 * - resolveRuntimePriceSchemeTHR(priceSchemeId)
 * - resolveCurrentKavlingContextTHR(idKavlingOrRow)
 * - resolveTransactionSnapshotContextTHR(idTransaksiOrRow)
 * - auditStage2FRuntimeAdapterTHR()
 * - shadowCompareStage2FRuntimeTHR()
 *
 * INTERNAL PAYLOAD AUGMENTERS (dipanggil dari Code.gs patch):
 * - augmentMasterKavlingRuntimePayloadTHR_(legacyPayload, rawRow, catalogs)
 * - augmentTransactionRuntimePayloadTHR_(legacyPayload, rawRow, catalogs)
 */

const STAGE2F_RUNTIME_THR = Object.freeze({
  STAGE: "2F.3C",
  VERSION: "2F.3C-v1.0.0",
  PROJECT_ID: "THR",

  // IMPORTANT: OFF berarti canonical resolver belum mengganti legacy business behavior.
  DEFAULT_ENABLED: false,
  DEFAULT_SHADOW_MODE: true,
  DEFAULT_AUGMENT_PAYLOAD: true,
  STRICT_WHEN_ENABLED: true,

  SHEETS: Object.freeze({
    PRODUCT: "MASTER_PRODUCT_TYPE_THR",
    LEGAL: "MASTER_LEGAL_STATUS_THR",
    PRICE: "MASTER_PRICE_SCHEME_THR",
    KAVLING: "MASTER_KAVLING_THS",
    TRANSACTION: "TRANSAKSI_BUYER_THS",
  }),

  HEADER_ROWS: Object.freeze({
    PRODUCT: 1,
    LEGAL: 1,
    PRICE: 1,
    KAVLING: 4,
    TRANSACTION: 1,
  }),

  MIGRATION_STATUS: Object.freeze({
    KAVLING: "MAPPED",
    NUP: "NUP_PRESALES_COMPAT",
  }),

  SNAPSHOT_STATUS: Object.freeze({
    NUP: "NUP_PRESALES_COMPAT",
  }),

  UNIT_KIND: Object.freeze({
    KAVLING: "KAVLING",
    NUP: "NUP",
  }),

  RESOLUTION_SOURCE: Object.freeze({
    STAGE2F: "STAGE2F",
    SNAPSHOT: "SNAPSHOT",
    NUP_PRESALES: "NUP_PRESALES",
    LEGACY_FALLBACK: "LEGACY_FALLBACK",
    INVALID: "INVALID",
  }),

  ERROR: Object.freeze({
    PRODUCT_NOT_FOUND: "STAGE2F_PRODUCT_NOT_FOUND",
    LEGAL_NOT_FOUND: "STAGE2F_LEGAL_NOT_FOUND",
    PRICE_NOT_FOUND: "STAGE2F_PRICE_SCHEME_NOT_FOUND",
    PRICE_TYPE_MISMATCH: "STAGE2F_PRICE_SCHEME_TYPE_MISMATCH",
    PRICE_LEGAL_MISMATCH: "STAGE2F_PRICE_SCHEME_LEGAL_MISMATCH",
    PRICE_VALUE_MISMATCH: "STAGE2F_PRICE_SCHEME_VALUE_MISMATCH",
    UNIT_KIND_INVALID: "STAGE2F_UNIT_KIND_INVALID",
    SNAPSHOT_INVALID: "STAGE2F_SNAPSHOT_INVALID",
    CONTRACT_ERROR: "STAGE2F_CONTRACT_ERROR",
    DUPLICATE_KEY: "STAGE2F_DUPLICATE_KEY",
  }),
});

/**
 * =========================================================
 * FEATURE FLAGS
 * =========================================================
 */

function getStage2FRuntimeFlagsTHR() {
  const app = typeof APP_CONFIG !== "undefined" && APP_CONFIG ? APP_CONFIG : {};

  return {
    stage: STAGE2F_RUNTIME_THR.STAGE,
    version: STAGE2F_RUNTIME_THR.VERSION,

    // Explicit true only. Missing value remains OFF.
    enabled:
      app.stage2fRuntimeEnabled === true
        ? true
        : STAGE2F_RUNTIME_THR.DEFAULT_ENABLED,

    shadowMode:
      app.stage2fRuntimeShadowMode === false
        ? false
        : STAGE2F_RUNTIME_THR.DEFAULT_SHADOW_MODE,

    augmentPayload:
      app.stage2fRuntimeAugmentPayload === false
        ? false
        : STAGE2F_RUNTIME_THR.DEFAULT_AUGMENT_PAYLOAD,

    strictWhenEnabled: STAGE2F_RUNTIME_THR.STRICT_WHEN_ENABLED,
  };
}

/**
 * =========================================================
 * COMPONENT 1 — PRODUCT CATALOG RESOLVER
 * =========================================================
 */

function getRuntimeProductCatalogTHR(options) {
  const opts = options || {};
  const catalogs = loadStage2FRuntimeCatalogBundleTHR_();

  return catalogs.products
    .filter((item) => opts.includeInactive === true || item.isActive === true)
    .filter(
      (item) => opts.includeUnsellable === true || item.isSellable === true,
    )
    .sort((a, b) => {
      const orderDiff = Number(a.sortOrder || 0) - Number(b.sortOrder || 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.displayName || a.typeName || "").localeCompare(
        String(b.displayName || b.typeName || ""),
      );
    })
    .map((item) => Object.assign({}, item));
}

function resolveRuntimeProductTHR(typeCode, catalogs) {
  const bundle = catalogs || loadStage2FRuntimeCatalogBundleTHR_();
  const code = stage2fRuntimeCodeTHR_(typeCode);

  if (!code) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.PRODUCT_NOT_FOUND,
      "TYPE_CODE kosong.",
      { typeCode: code },
    );
  }

  const product = bundle.productByCode[code];
  if (!product) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.PRODUCT_NOT_FOUND,
      "Product Type tidak ditemukan di MASTER_PRODUCT_TYPE_THR.",
      { typeCode: code },
    );
  }

  return {
    ok: true,
    value: Object.assign({}, product),
    error: null,
  };
}

/**
 * =========================================================
 * COMPONENT 2 — LEGAL STATUS RESOLVER
 * =========================================================
 */

function getRuntimeLegalStatusCatalogTHR(options) {
  const opts = options || {};
  const catalogs = loadStage2FRuntimeCatalogBundleTHR_();

  return catalogs.legalStatuses
    .filter((item) => opts.includeInactive === true || item.isActive === true)
    .sort((a, b) => {
      const orderDiff = Number(a.sortOrder || 0) - Number(b.sortOrder || 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.displayName || a.legalStatusName || "").localeCompare(
        String(b.displayName || b.legalStatusName || ""),
      );
    })
    .map((item) => Object.assign({}, item));
}

function resolveRuntimeLegalStatusTHR(legalStatusCode, catalogs) {
  const bundle = catalogs || loadStage2FRuntimeCatalogBundleTHR_();
  const code = stage2fRuntimeCodeTHR_(legalStatusCode);

  // LOCKED UX CONTRACT: blank = Belum Diklasifikasikan, valid state.
  if (!code) {
    return {
      ok: true,
      value: {
        projectId: STAGE2F_RUNTIME_THR.PROJECT_ID,
        legalStatusCode: "",
        legalStatusName: "",
        displayName: "Belum Diklasifikasikan",
        sortOrder: null,
        isActive: true,
        classified: false,
        description:
          "Legalitas belum diklasifikasikan pada normalized Stage 2F layer.",
      },
      error: null,
    };
  }

  const legal = bundle.legalByCode[code];
  if (!legal) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.LEGAL_NOT_FOUND,
      "Legal Status tidak ditemukan di MASTER_LEGAL_STATUS_THR.",
      { legalStatusCode: code },
    );
  }

  return {
    ok: true,
    value: Object.assign({ classified: true }, legal),
    error: null,
  };
}

/**
 * =========================================================
 * COMPONENT 3 — PRICE SCHEME RESOLVER
 * =========================================================
 */

function getRuntimePriceSchemeCatalogTHR(options) {
  const opts = options || {};
  const catalogs = loadStage2FRuntimeCatalogBundleTHR_();

  return catalogs.priceSchemes
    .filter((item) => opts.includeInactive === true || item.isActive === true)
    .map((item) => Object.assign({}, item));
}

function resolveRuntimePriceSchemeTHR(priceSchemeId, catalogs) {
  const bundle = catalogs || loadStage2FRuntimeCatalogBundleTHR_();
  const id = stage2fRuntimeCodeTHR_(priceSchemeId);

  if (!id) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.PRICE_NOT_FOUND,
      "PRICE_SCHEME_ID kosong.",
      { priceSchemeId: id },
    );
  }

  const scheme = bundle.priceById[id];
  if (!scheme) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.PRICE_NOT_FOUND,
      "Price Scheme tidak ditemukan di MASTER_PRICE_SCHEME_THR.",
      { priceSchemeId: id },
    );
  }

  return {
    ok: true,
    value: Object.assign({}, scheme),
    error: null,
  };
}

/**
 * =========================================================
 * COMPONENT 4 — CURRENT KAVLING CONTEXT RESOLVER
 * =========================================================
 */

function resolveCurrentKavlingContextTHR(idKavlingOrRow, catalogs) {
  const bundle = catalogs || loadStage2FRuntimeCatalogBundleTHR_();
  const rawRow =
    typeof idKavlingOrRow === "object" && idKavlingOrRow !== null
      ? idKavlingOrRow
      : findStage2FRuntimeRowByKeyTHR_(
          STAGE2F_RUNTIME_THR.SHEETS.KAVLING,
          STAGE2F_RUNTIME_THR.HEADER_ROWS.KAVLING,
          "ID_KAVLING",
          String(idKavlingOrRow || ""),
        );

  if (!rawRow) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR,
      "Master Kavling tidak ditemukan.",
      { idKavling: String(idKavlingOrRow || "") },
    );
  }

  return resolveCurrentKavlingContextFromRowTHR_(rawRow, bundle);
}

function resolveCurrentKavlingContextFromRowTHR_(row, catalogs) {
  const flags = getStage2FRuntimeFlagsTHR();
  const unitKind = stage2fRuntimeCodeTHR_(row.UNIT_KIND);
  const migrationStatus = stage2fRuntimeCodeTHR_(row.STAGE2F_MIGRATION_STATUS);
  const idKavling = stage2fRuntimeTextTHR_(row.ID_KAVLING);

  // Canonical Stage 2F row exists.
  if (unitKind) {
    if (unitKind === STAGE2F_RUNTIME_THR.UNIT_KIND.NUP) {
      const errors = [];

      if (migrationStatus !== STAGE2F_RUNTIME_THR.MIGRATION_STATUS.NUP) {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR,
            "NUP mempunyai migration status yang tidak sesuai.",
            { idKavling, migrationStatus },
          ),
        );
      }

      [
        "TYPE_CODE",
        "TYPE_NAME",
        "LEGAL_STATUS_CODE",
        "PRICE_SCHEME_ID",
      ].forEach((field) => {
        if (stage2fRuntimeTextTHR_(row[field])) {
          errors.push(
            stage2fRuntimeErrorTHR_(
              STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR,
              "NUP tidak boleh mempunyai normalized Product/Legal/Price field.",
              { idKavling, field, value: row[field] },
            ),
          );
        }
      });

      if (errors.length) {
        return stage2fRuntimeContractResultTHR_(false, null, errors);
      }

      return stage2fRuntimeContractResultTHR_(
        true,
        {
          idProject: stage2fRuntimeTextTHR_(row.ID_PROJECT),
          idKavling,
          unitKind: "NUP",
          domain: "NUP_PRESALES",
          typeCode: "",
          typeName: "",
          legalStatusCode: "",
          legalStatusName: "",
          legalDisplayName: "",
          priceSchemeId: "",
          product: null,
          legalStatus: null,
          priceScheme: null,
          migrationStatus,
          migratedAt: stage2fRuntimeDateTextTHR_(row.STAGE2F_MIGRATED_AT),
          resolutionSource: STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.NUP_PRESALES,
          legacyFallbackUsed: false,
        },
        [],
      );
    }

    if (unitKind !== STAGE2F_RUNTIME_THR.UNIT_KIND.KAVLING) {
      return stage2fRuntimeErrorResultTHR_(
        STAGE2F_RUNTIME_THR.ERROR.UNIT_KIND_INVALID,
        "UNIT_KIND tidak dikenal.",
        { idKavling, unitKind },
      );
    }

    const typeCode = stage2fRuntimeCodeTHR_(row.TYPE_CODE);
    const typeName = stage2fRuntimeTextTHR_(row.TYPE_NAME);
    const legalCode = stage2fRuntimeCodeTHR_(row.LEGAL_STATUS_CODE);
    const schemeId = stage2fRuntimeCodeTHR_(row.PRICE_SCHEME_ID);
    const errors = [];

    if (migrationStatus !== STAGE2F_RUNTIME_THR.MIGRATION_STATUS.KAVLING) {
      errors.push(
        stage2fRuntimeErrorTHR_(
          STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR,
          "Physical Kavling mempunyai migration status yang tidak sesuai.",
          { idKavling, migrationStatus },
        ),
      );
    }

    const productResult = resolveRuntimeProductTHR(typeCode, catalogs);
    if (!productResult.ok) errors.push(productResult.error);

    const legalResult = resolveRuntimeLegalStatusTHR(legalCode, catalogs);
    if (!legalResult.ok) errors.push(legalResult.error);

    const priceResult = resolveRuntimePriceSchemeTHR(schemeId, catalogs);
    if (!priceResult.ok) errors.push(priceResult.error);

    if (productResult.ok && typeName) {
      const canonicalName = stage2fRuntimeTextTHR_(
        productResult.value.typeName,
      );
      if (
        canonicalName &&
        stage2fRuntimeUpperTHR_(canonicalName) !==
          stage2fRuntimeUpperTHR_(typeName)
      ) {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR,
            "TYPE_NAME tidak cocok dengan Product Catalog.",
            { idKavling, typeCode, typeName, canonicalName },
          ),
        );
      }
    }

    if (priceResult.ok) {
      const scheme = priceResult.value;

      if (stage2fRuntimeCodeTHR_(scheme.typeCode) !== typeCode) {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.PRICE_TYPE_MISMATCH,
            "Price Scheme TYPE_CODE tidak cocok dengan Master Kavling.",
            {
              idKavling,
              typeCode,
              schemeTypeCode: scheme.typeCode,
              priceSchemeId: schemeId,
            },
          ),
        );
      }

      if (stage2fRuntimeCodeTHR_(scheme.legalStatusCode) !== legalCode) {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.PRICE_LEGAL_MISMATCH,
            "Price Scheme LEGAL_STATUS_CODE tidak cocok dengan Master Kavling.",
            {
              idKavling,
              legalStatusCode: legalCode,
              schemeLegalStatusCode: scheme.legalStatusCode,
              priceSchemeId: schemeId,
            },
          ),
        );
      }

      const legacyMasterPrice = stage2fRuntimeNullableNumberTHR_(
        row.HARGA_M2_CASH,
      );
      if (
        legacyMasterPrice !== null &&
        scheme.hargaM2Cash !== null &&
        Number(legacyMasterPrice) !== Number(scheme.hargaM2Cash)
      ) {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.PRICE_VALUE_MISMATCH,
            "HARGA_M2_CASH legacy tidak cocok dengan Price Scheme canonical.",
            {
              idKavling,
              legacyMasterPrice,
              schemePrice: scheme.hargaM2Cash,
              priceSchemeId: schemeId,
            },
          ),
        );
      }
    }

    if (errors.length) {
      return stage2fRuntimeContractResultTHR_(false, null, errors);
    }

    return stage2fRuntimeContractResultTHR_(
      true,
      {
        idProject: stage2fRuntimeTextTHR_(row.ID_PROJECT),
        idKavling,
        unitKind: "KAVLING",
        domain: "PHYSICAL_KAVLING",
        typeCode,
        typeName: productResult.value.typeName,
        legalStatusCode: legalCode,
        legalStatusName: legalResult.value.legalStatusName || "",
        legalDisplayName: legalResult.value.displayName || "",
        priceSchemeId: schemeId,
        product: Object.assign({}, productResult.value),
        legalStatus: Object.assign({}, legalResult.value),
        priceScheme: Object.assign({}, priceResult.value),
        migrationStatus,
        migratedAt: stage2fRuntimeDateTextTHR_(row.STAGE2F_MIGRATED_AT),
        resolutionSource: STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.STAGE2F,
        legacyFallbackUsed: false,
      },
      [],
    );
  }

  // No Stage2F discriminator. Compatibility only.
  return resolveLegacyKavlingCompatibilityTHR_(row, catalogs, flags);
}

/**
 * =========================================================
 * COMPONENT 5 — HISTORICAL TRANSACTION SNAPSHOT RESOLVER
 * =========================================================
 */

function resolveTransactionSnapshotContextTHR(idTransaksiOrRow, catalogs) {
  const bundle = catalogs || loadStage2FRuntimeCatalogBundleTHR_();
  const rawRow =
    typeof idTransaksiOrRow === "object" && idTransaksiOrRow !== null
      ? idTransaksiOrRow
      : findStage2FRuntimeRowByKeyTHR_(
          STAGE2F_RUNTIME_THR.SHEETS.TRANSACTION,
          STAGE2F_RUNTIME_THR.HEADER_ROWS.TRANSACTION,
          "ID_TRANSAKSI",
          String(idTransaksiOrRow || ""),
        );

  if (!rawRow) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.SNAPSHOT_INVALID,
      "Transaction tidak ditemukan.",
      { idTransaksi: String(idTransaksiOrRow || "") },
    );
  }

  return resolveTransactionSnapshotContextFromRowTHR_(rawRow, bundle);
}

function resolveTransactionSnapshotContextFromRowTHR_(row, catalogs) {
  const snapshotStatus = stage2fRuntimeCodeTHR_(row.STAGE2F_SNAPSHOT_STATUS);
  const unitKind = stage2fRuntimeCodeTHR_(row.UNIT_KIND_SNAPSHOT);
  const idTransaksi = stage2fRuntimeTextTHR_(row.ID_TRANSAKSI);
  const idKavling = stage2fRuntimeTextTHR_(row.ID_KAVLING);

  if (snapshotStatus || unitKind) {
    if (
      snapshotStatus === STAGE2F_RUNTIME_THR.SNAPSHOT_STATUS.NUP ||
      unitKind === STAGE2F_RUNTIME_THR.UNIT_KIND.NUP
    ) {
      const errors = [];

      if (unitKind !== "NUP") {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.SNAPSHOT_INVALID,
            "NUP snapshot harus mempunyai UNIT_KIND_SNAPSHOT=NUP.",
            { idTransaksi, idKavling, unitKind },
          ),
        );
      }

      if (snapshotStatus !== STAGE2F_RUNTIME_THR.SNAPSHOT_STATUS.NUP) {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.SNAPSHOT_INVALID,
            "NUP snapshot mempunyai STAGE2F_SNAPSHOT_STATUS yang tidak sesuai.",
            { idTransaksi, idKavling, snapshotStatus },
          ),
        );
      }

      [
        "TYPE_CODE_SNAPSHOT",
        "TYPE_NAME_SNAPSHOT",
        "LEGAL_STATUS_CODE_SNAPSHOT",
        "LEGAL_STATUS_NAME_SNAPSHOT",
        "PRICE_SCHEME_ID_SNAPSHOT",
        "HARGA_M2_MASTER_SNAPSHOT",
        "HARGA_CASH_DASAR_SNAPSHOT",
      ].forEach((field) => {
        if (stage2fRuntimeTextTHR_(row[field])) {
          errors.push(
            stage2fRuntimeErrorTHR_(
              STAGE2F_RUNTIME_THR.ERROR.SNAPSHOT_INVALID,
              "NUP historical snapshot field harus blank.",
              { idTransaksi, idKavling, field, value: row[field] },
            ),
          );
        }
      });

      if (errors.length) {
        return stage2fRuntimeContractResultTHR_(false, null, errors);
      }

      return stage2fRuntimeContractResultTHR_(
        true,
        {
          idTransaksi,
          idKavling,
          unitKind: "NUP",
          domain: "NUP_PRESALES",
          typeCode: "",
          typeName: "",
          legalStatusCode: "",
          legalStatusName: "",
          legalDisplayName: "",
          priceSchemeId: "",
          hargaM2MasterSnapshot: null,
          hargaCashDasarSnapshot: null,
          snapshotStatus,
          snapshotAt: stage2fRuntimeDateTextTHR_(row.STAGE2F_SNAPSHOT_AT),
          resolutionSource: STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.SNAPSHOT,
          historicalSafe: true,
          legacyFallbackUsed: false,
        },
        [],
      );
    }

    if (unitKind !== STAGE2F_RUNTIME_THR.UNIT_KIND.KAVLING) {
      return stage2fRuntimeErrorResultTHR_(
        STAGE2F_RUNTIME_THR.ERROR.SNAPSHOT_INVALID,
        "Physical snapshot mempunyai UNIT_KIND_SNAPSHOT yang tidak dikenal.",
        { idTransaksi, idKavling, unitKind, snapshotStatus },
      );
    }

    const typeCode = stage2fRuntimeCodeTHR_(row.TYPE_CODE_SNAPSHOT);
    const typeName = stage2fRuntimeTextTHR_(row.TYPE_NAME_SNAPSHOT);
    const legalCode = stage2fRuntimeCodeTHR_(row.LEGAL_STATUS_CODE_SNAPSHOT);
    const legalName = stage2fRuntimeTextTHR_(row.LEGAL_STATUS_NAME_SNAPSHOT);
    const schemeId = stage2fRuntimeCodeTHR_(row.PRICE_SCHEME_ID_SNAPSHOT);
    const hargaM2 = stage2fRuntimeNullableNumberTHR_(
      row.HARGA_M2_MASTER_SNAPSHOT,
    );
    const hargaCash = stage2fRuntimeNullableNumberTHR_(
      row.HARGA_CASH_DASAR_SNAPSHOT,
    );
    const errors = [];

    if (!typeCode || !typeName || !schemeId) {
      errors.push(
        stage2fRuntimeErrorTHR_(
          STAGE2F_RUNTIME_THR.ERROR.SNAPSHOT_INVALID,
          "Physical transaction snapshot wajib mempunyai TYPE_CODE, TYPE_NAME, dan PRICE_SCHEME_ID.",
          { idTransaksi, idKavling, typeCode, typeName, schemeId },
        ),
      );
    }

    // Historical snapshot is authoritative. Catalog is only referential validation.
    const productResult = typeCode
      ? resolveRuntimeProductTHR(typeCode, catalogs)
      : null;
    if (productResult && !productResult.ok) errors.push(productResult.error);

    const legalResult = resolveRuntimeLegalStatusTHR(legalCode, catalogs);
    if (!legalResult.ok) errors.push(legalResult.error);

    const priceResult = schemeId
      ? resolveRuntimePriceSchemeTHR(schemeId, catalogs)
      : null;
    if (priceResult && !priceResult.ok) errors.push(priceResult.error);

    if (priceResult && priceResult.ok) {
      if (stage2fRuntimeCodeTHR_(priceResult.value.typeCode) !== typeCode) {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.PRICE_TYPE_MISMATCH,
            "Historical PRICE_SCHEME_ID tidak cocok dengan TYPE_CODE_SNAPSHOT.",
            {
              idTransaksi,
              schemeId,
              typeCode,
              schemeTypeCode: priceResult.value.typeCode,
            },
          ),
        );
      }
      if (
        stage2fRuntimeCodeTHR_(priceResult.value.legalStatusCode) !== legalCode
      ) {
        errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.PRICE_LEGAL_MISMATCH,
            "Historical PRICE_SCHEME_ID tidak cocok dengan LEGAL_STATUS_CODE_SNAPSHOT.",
            {
              idTransaksi,
              schemeId,
              legalCode,
              schemeLegalCode: priceResult.value.legalStatusCode,
            },
          ),
        );
      }
    }

    if (errors.length) {
      return stage2fRuntimeContractResultTHR_(false, null, errors);
    }

    return stage2fRuntimeContractResultTHR_(
      true,
      {
        idTransaksi,
        idKavling,
        unitKind: "KAVLING",
        domain: "PHYSICAL_KAVLING",
        typeCode,
        typeName,
        legalStatusCode: legalCode,
        legalStatusName: legalName,
        legalDisplayName:
          legalResult.value.displayName ||
          legalName ||
          "Belum Diklasifikasikan",
        priceSchemeId: schemeId,
        hargaM2MasterSnapshot: hargaM2,
        hargaCashDasarSnapshot: hargaCash,
        snapshotStatus,
        snapshotAt: stage2fRuntimeDateTextTHR_(row.STAGE2F_SNAPSHOT_AT),
        resolutionSource: STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.SNAPSHOT,
        historicalSafe: true,
        legacyFallbackUsed: false,
      },
      [],
    );
  }

  return resolveLegacyTransactionCompatibilityTHR_(row, catalogs);
}

/**
 * =========================================================
 * COMPONENT 6 — COMPATIBILITY / LEGACY FALLBACK RESOLVER
 * =========================================================
 */

function resolveLegacyKavlingCompatibilityTHR_(row, catalogs, flags) {
  const idKavling = stage2fRuntimeTextTHR_(row.ID_KAVLING);
  const legacyType = stage2fRuntimeTextTHR_(row.TYPE);
  const legacyTypeUpper = stage2fRuntimeUpperTHR_(legacyType);

  // Compatibility only: legacy NUP recognition.
  if (
    legacyTypeUpper === "NUP" ||
    stage2fRuntimeUpperTHR_(row.BLOK) === "NUP" ||
    /^THR-NUP-\d+$/i.test(idKavling)
  ) {
    return stage2fRuntimeContractResultTHR_(
      true,
      {
        idProject: stage2fRuntimeTextTHR_(row.ID_PROJECT),
        idKavling,
        unitKind: "NUP",
        domain: "NUP_PRESALES",
        typeCode: "",
        typeName: "",
        legalStatusCode: "",
        legalStatusName: "",
        legalDisplayName: "",
        priceSchemeId: "",
        product: null,
        legalStatus: null,
        priceScheme: null,
        migrationStatus: "",
        migratedAt: "",
        resolutionSource: STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.LEGACY_FALLBACK,
        legacyFallbackUsed: true,
        compatibilityWarning:
          "Legacy NUP inference dipakai karena UNIT_KIND belum tersedia.",
      },
      [],
    );
  }

  const matchingProducts = catalogs.products.filter((product) => {
    return [product.typeName, product.displayName]
      .map(stage2fRuntimeUpperTHR_)
      .includes(legacyTypeUpper);
  });

  if (matchingProducts.length !== 1) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR,
      "Legacy fallback tidak dapat menentukan Product Type secara unik.",
      {
        idKavling,
        legacyType,
        matches: matchingProducts.map((x) => x.typeCode),
      },
    );
  }

  const product = matchingProducts[0];
  const legacyPrice = stage2fRuntimeNullableNumberTHR_(row.HARGA_M2_CASH);

  const schemeMatches = catalogs.priceSchemes.filter((scheme) => {
    return (
      stage2fRuntimeCodeTHR_(scheme.typeCode) === product.typeCode &&
      legacyPrice !== null &&
      scheme.hargaM2Cash !== null &&
      Number(scheme.hargaM2Cash) === Number(legacyPrice)
    );
  });

  if (schemeMatches.length !== 1) {
    return stage2fRuntimeErrorResultTHR_(
      STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR,
      "Legacy fallback tidak dapat menentukan Price Scheme secara unik.",
      {
        idKavling,
        legacyType,
        legacyPrice,
        typeCode: product.typeCode,
        matches: schemeMatches.map((x) => x.priceSchemeId),
      },
    );
  }

  const scheme = schemeMatches[0];
  const legalResult = resolveRuntimeLegalStatusTHR(
    scheme.legalStatusCode,
    catalogs,
  );

  if (!legalResult.ok) {
    return stage2fRuntimeContractResultTHR_(false, null, [legalResult.error]);
  }

  return stage2fRuntimeContractResultTHR_(
    true,
    {
      idProject: stage2fRuntimeTextTHR_(row.ID_PROJECT),
      idKavling,
      unitKind: "KAVLING",
      domain: "PHYSICAL_KAVLING",
      typeCode: product.typeCode,
      typeName: product.typeName,
      legalStatusCode: scheme.legalStatusCode,
      legalStatusName: legalResult.value.legalStatusName || "",
      legalDisplayName: legalResult.value.displayName || "",
      priceSchemeId: scheme.priceSchemeId,
      product: Object.assign({}, product),
      legalStatus: Object.assign({}, legalResult.value),
      priceScheme: Object.assign({}, scheme),
      migrationStatus: "",
      migratedAt: "",
      resolutionSource: STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.LEGACY_FALLBACK,
      legacyFallbackUsed: true,
      compatibilityWarning:
        flags && flags.enabled
          ? "Legacy fallback aktif saat Stage 2F runtime enabled."
          : "Legacy fallback tersedia untuk compatibility/shadow mode.",
    },
    [],
  );
}

function resolveLegacyTransactionCompatibilityTHR_(row, catalogs) {
  const idTransaksi = stage2fRuntimeTextTHR_(row.ID_TRANSAKSI);
  const idKavling = stage2fRuntimeTextTHR_(row.ID_KAVLING);
  const legacyType = stage2fRuntimeUpperTHR_(row.TYPE);
  const blok = stage2fRuntimeUpperTHR_(row.BLOK);

  if (
    legacyType === "NUP" ||
    blok === "NUP" ||
    /^THR-NUP-\d+$/i.test(idKavling)
  ) {
    return stage2fRuntimeContractResultTHR_(
      true,
      {
        idTransaksi,
        idKavling,
        unitKind: "NUP",
        domain: "NUP_PRESALES",
        typeCode: "",
        typeName: "",
        legalStatusCode: "",
        legalStatusName: "",
        legalDisplayName: "",
        priceSchemeId: "",
        hargaM2MasterSnapshot: null,
        hargaCashDasarSnapshot: null,
        snapshotStatus: "",
        snapshotAt: "",
        resolutionSource: STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.LEGACY_FALLBACK,
        historicalSafe: false,
        legacyFallbackUsed: true,
        compatibilityWarning:
          "Transaction belum mempunyai Stage 2F snapshot; legacy NUP identity dipakai sementara.",
      },
      [],
    );
  }

  // Historical physical transaction fallback intentionally does NOT copy current master.
  // Snapshot must remain historical, so compatibility result is intentionally limited.
  return stage2fRuntimeContractResultTHR_(
    true,
    {
      idTransaksi,
      idKavling,
      unitKind: "KAVLING",
      domain: "PHYSICAL_KAVLING",
      typeCode: "",
      typeName: stage2fRuntimeTextTHR_(row.TYPE),
      legalStatusCode: "",
      legalStatusName: "",
      legalDisplayName: "",
      priceSchemeId: "",
      hargaM2MasterSnapshot: null,
      hargaCashDasarSnapshot: null,
      snapshotStatus: "",
      snapshotAt: "",
      resolutionSource: STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.LEGACY_FALLBACK,
      historicalSafe: false,
      legacyFallbackUsed: true,
      compatibilityWarning:
        "Historical physical transaction belum mempunyai canonical snapshot; current master TIDAK dipakai sebagai historical truth.",
    },
    [],
  );
}

/**
 * =========================================================
 * COMPONENT 7 — RUNTIME CONTRACT VALIDATOR
 * =========================================================
 */

function auditStage2FRuntimeAdapterTHR() {
  const flags = getStage2FRuntimeFlagsTHR();
  const catalogs = loadStage2FRuntimeCatalogBundleTHR_();
  const catalogAudit = validateStage2FRuntimeCatalogBundleTHR_(catalogs);

  const masterTable = readStage2FRuntimeTableTHR_(
    STAGE2F_RUNTIME_THR.SHEETS.KAVLING,
    STAGE2F_RUNTIME_THR.HEADER_ROWS.KAVLING,
    "ID_KAVLING",
  );

  const transactionTable = readStage2FRuntimeTableTHR_(
    STAGE2F_RUNTIME_THR.SHEETS.TRANSACTION,
    STAGE2F_RUNTIME_THR.HEADER_ROWS.TRANSACTION,
    "ID_TRANSAKSI",
  );

  const result = {
    stage: STAGE2F_RUNTIME_THR.STAGE,
    version: STAGE2F_RUNTIME_THR.VERSION,
    mode: "READ_ONLY_AUDIT",
    flags,

    catalogs: {
      products: catalogs.products.length,
      legalStatuses: catalogs.legalStatuses.length,
      priceSchemes: catalogs.priceSchemes.length,
    },

    master: {
      rows: masterTable.data.length,
      stage2fResolved: 0,
      nupPresalesResolved: 0,
      legacyFallback: 0,
      contractErrors: 0,
    },

    transactions: {
      rows: transactionTable.data.length,
      snapshotResolved: 0,
      nupPresalesResolved: 0,
      legacyFallback: 0,
      contractErrors: 0,
    },

    warnings: [],
    errors: [].concat(catalogAudit.errors || []),
    errorSamples: [],
  };

  masterTable.data.forEach((row) => {
    const resolved = resolveCurrentKavlingContextFromRowTHR_(row, catalogs);
    if (!resolved.ok) {
      result.master.contractErrors += 1;
      if (result.errorSamples.length < 20) {
        result.errorSamples.push({
          domain: "MASTER_KAVLING",
          id: row.ID_KAVLING || "",
          errors: resolved.errors,
        });
      }
      return;
    }

    const source = resolved.value.resolutionSource;
    if (source === STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.STAGE2F) {
      result.master.stage2fResolved += 1;
    } else if (source === STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.NUP_PRESALES) {
      result.master.nupPresalesResolved += 1;
    } else if (
      source === STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.LEGACY_FALLBACK
    ) {
      result.master.legacyFallback += 1;
    }
  });

  transactionTable.data.forEach((row) => {
    const resolved = resolveTransactionSnapshotContextFromRowTHR_(
      row,
      catalogs,
    );
    if (!resolved.ok) {
      result.transactions.contractErrors += 1;
      if (result.errorSamples.length < 20) {
        result.errorSamples.push({
          domain: "TRANSACTION",
          id: row.ID_TRANSAKSI || "",
          errors: resolved.errors,
        });
      }
      return;
    }

    const source = resolved.value.resolutionSource;
    if (source === STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.SNAPSHOT) {
      result.transactions.snapshotResolved += 1;
      if (resolved.value.unitKind === "NUP") {
        result.transactions.nupPresalesResolved += 1;
      }
    } else if (
      source === STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.LEGACY_FALLBACK
    ) {
      result.transactions.legacyFallback += 1;
    }
  });

  result.success =
    result.errors.length === 0 &&
    result.master.contractErrors === 0 &&
    result.transactions.contractErrors === 0;

  result.status = result.success ? "PASS" : "FAIL";

  console.log(
    "[STAGE 2F.3C][AUDIT] " +
      JSON.stringify({
        status: result.status,
        success: result.success,
        flags: result.flags,
        catalogs: result.catalogs,
        master: result.master,
        transactions: result.transactions,
        errors: result.errors.length,
        errorSamples: result.errorSamples.length,
      }),
  );

  if (result.errors.length) {
    console.error(
      "[STAGE 2F.3C][AUDIT_ERRORS] " + JSON.stringify(result.errors),
    );
  }

  if (result.errorSamples.length) {
    console.error(
      "[STAGE 2F.3C][CONTRACT_ERROR_SAMPLES] " +
        JSON.stringify(result.errorSamples),
    );
  }

  return result;
}

function shadowCompareStage2FRuntimeTHR() {
  const audit = auditStage2FRuntimeAdapterTHR();
  const catalogs = loadStage2FRuntimeCatalogBundleTHR_();
  const master = readStage2FRuntimeTableTHR_(
    STAGE2F_RUNTIME_THR.SHEETS.KAVLING,
    STAGE2F_RUNTIME_THR.HEADER_ROWS.KAVLING,
    "ID_KAVLING",
  );
  const transactions = readStage2FRuntimeTableTHR_(
    STAGE2F_RUNTIME_THR.SHEETS.TRANSACTION,
    STAGE2F_RUNTIME_THR.HEADER_ROWS.TRANSACTION,
    "ID_TRANSAKSI",
  );

  const result = {
    stage: STAGE2F_RUNTIME_THR.STAGE,
    version: STAGE2F_RUNTIME_THR.VERSION,
    mode: "SHADOW_COMPARE_READ_ONLY",
    flags: getStage2FRuntimeFlagsTHR(),
    master: {
      rows: master.data.length,
      typeNameMatches: 0,
      priceMatches: 0,
      nupSemanticMatches: 0,
      mismatches: 0,
    },
    transactions: {
      rows: transactions.data.length,
      nupSnapshotMatches: 0,
      legacyFallbackRows: 0,
      mismatches: 0,
    },
    mismatchSamples: [],
    success: audit.success,
  };

  master.data.forEach((row) => {
    const resolved = resolveCurrentKavlingContextFromRowTHR_(row, catalogs);
    if (!resolved.ok) {
      result.master.mismatches += 1;
      pushStage2FRuntimeSampleTHR_(result.mismatchSamples, {
        domain: "MASTER_KAVLING",
        id: row.ID_KAVLING || "",
        reason: "CONTRACT_ERROR",
        errors: resolved.errors,
      });
      return;
    }

    if (resolved.value.unitKind === "NUP") {
      const legacyNup = stage2fRuntimeUpperTHR_(row.TYPE) === "NUP";
      if (legacyNup) result.master.nupSemanticMatches += 1;
      else {
        result.master.mismatches += 1;
        pushStage2FRuntimeSampleTHR_(result.mismatchSamples, {
          domain: "MASTER_KAVLING",
          id: row.ID_KAVLING || "",
          reason: "NUP_LEGACY_SEMANTIC_MISMATCH",
          legacyType: row.TYPE || "",
          unitKind: resolved.value.unitKind,
        });
      }
      return;
    }

    if (
      stage2fRuntimeUpperTHR_(row.TYPE) ===
      stage2fRuntimeUpperTHR_(resolved.value.typeName)
    ) {
      result.master.typeNameMatches += 1;
    } else {
      result.master.mismatches += 1;
      pushStage2FRuntimeSampleTHR_(result.mismatchSamples, {
        domain: "MASTER_KAVLING",
        id: row.ID_KAVLING || "",
        reason: "TYPE_NAME_MISMATCH",
        legacyType: row.TYPE || "",
        stage2fTypeName: resolved.value.typeName,
      });
    }

    const legacyPrice = stage2fRuntimeNullableNumberTHR_(row.HARGA_M2_CASH);
    const canonicalPrice = resolved.value.priceScheme
      ? resolved.value.priceScheme.hargaM2Cash
      : null;

    if (
      legacyPrice !== null &&
      canonicalPrice !== null &&
      Number(legacyPrice) === Number(canonicalPrice)
    ) {
      result.master.priceMatches += 1;
    } else {
      result.master.mismatches += 1;
      pushStage2FRuntimeSampleTHR_(result.mismatchSamples, {
        domain: "MASTER_KAVLING",
        id: row.ID_KAVLING || "",
        reason: "PRICE_MISMATCH",
        legacyPrice,
        canonicalPrice,
      });
    }
  });

  transactions.data.forEach((row) => {
    const resolved = resolveTransactionSnapshotContextFromRowTHR_(
      row,
      catalogs,
    );
    if (!resolved.ok) {
      result.transactions.mismatches += 1;
      pushStage2FRuntimeSampleTHR_(result.mismatchSamples, {
        domain: "TRANSACTION",
        id: row.ID_TRANSAKSI || "",
        reason: "SNAPSHOT_CONTRACT_ERROR",
        errors: resolved.errors,
      });
      return;
    }

    if (
      resolved.value.resolutionSource ===
      STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.LEGACY_FALLBACK
    ) {
      result.transactions.legacyFallbackRows += 1;
      return;
    }

    if (
      resolved.value.unitKind === "NUP" &&
      stage2fRuntimeUpperTHR_(row.TYPE) === "NUP"
    ) {
      result.transactions.nupSnapshotMatches += 1;
    } else {
      result.transactions.mismatches += 1;
      pushStage2FRuntimeSampleTHR_(result.mismatchSamples, {
        domain: "TRANSACTION",
        id: row.ID_TRANSAKSI || "",
        reason: "SNAPSHOT_LEGACY_SEMANTIC_MISMATCH",
        legacyType: row.TYPE || "",
        snapshotUnitKind: resolved.value.unitKind,
      });
    }
  });

  result.success =
    result.success &&
    result.master.mismatches === 0 &&
    result.transactions.mismatches === 0;
  result.status = result.success ? "PASS" : "FAIL";

  console.log(
    "[STAGE 2F.3C][SHADOW_COMPARE] " +
      JSON.stringify({
        status: result.status,
        success: result.success,
        flags: result.flags,
        master: result.master,
        transactions: result.transactions,
        mismatchSamples: result.mismatchSamples.length,
      }),
  );

  if (result.mismatchSamples.length) {
    console.warn(
      "[STAGE 2F.3C][SHADOW_MISMATCHES] " +
        JSON.stringify(result.mismatchSamples),
    );
  }

  return result;
}

/**
 * =========================================================
 * PAYLOAD AUGMENTATION — BACKWARD COMPATIBLE
 * =========================================================
 * Existing fields are NEVER changed here.
 */

function augmentMasterKavlingRuntimePayloadTHR_(
  legacyPayload,
  rawRow,
  catalogs,
) {
  const flags = getStage2FRuntimeFlagsTHR();
  if (!flags.augmentPayload) return legacyPayload;

  const payload = Object.assign({}, legacyPayload);
  const resolved = safeResolveCurrentKavlingContextTHR_(rawRow, catalogs);
  payload.stage2fCatalogLoadError =
    catalogs && catalogs.__loadError ? catalogs.__loadError : "";

  // Raw Stage 2F properties are added even while feature flag OFF.
  payload.unitKind = stage2fRuntimeCodeTHR_(rawRow.UNIT_KIND);
  payload.typeCode = stage2fRuntimeCodeTHR_(rawRow.TYPE_CODE);
  payload.typeName = stage2fRuntimeTextTHR_(rawRow.TYPE_NAME);
  payload.legalStatusCode = stage2fRuntimeCodeTHR_(rawRow.LEGAL_STATUS_CODE);
  payload.priceSchemeId = stage2fRuntimeCodeTHR_(rawRow.PRICE_SCHEME_ID);
  payload.stage2fMigrationStatus = stage2fRuntimeCodeTHR_(
    rawRow.STAGE2F_MIGRATION_STATUS,
  );
  payload.stage2fMigratedAt = stage2fRuntimeDateTextTHR_(
    rawRow.STAGE2F_MIGRATED_AT,
  );

  if (resolved.ok) {
    payload.legalStatusName = resolved.value.legalStatusName || "";
    payload.legalStatusDisplayName = resolved.value.legalDisplayName || "";
    payload.stage2fResolutionSource = resolved.value.resolutionSource || "";
    payload.stage2fContractValid = true;
    payload.stage2fContractErrors = [];
    payload.stage2fRuntimeContext = resolved.value;
  } else {
    payload.legalStatusName = "";
    payload.legalStatusDisplayName = "";
    payload.stage2fResolutionSource =
      STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.INVALID;
    payload.stage2fContractValid = false;
    payload.stage2fContractErrors = resolved.errors || [];
    payload.stage2fRuntimeContext = null;
  }

  // IMPORTANT: legacy payload.type / harga / luas / status are untouched.
  return payload;
}

function augmentTransactionRuntimePayloadTHR_(legacyPayload, rawRow, catalogs) {
  const flags = getStage2FRuntimeFlagsTHR();
  if (!flags.augmentPayload) return legacyPayload;

  const payload = Object.assign({}, legacyPayload);
  const resolved = safeResolveTransactionSnapshotContextTHR_(rawRow, catalogs);
  payload.stage2fCatalogLoadError =
    catalogs && catalogs.__loadError ? catalogs.__loadError : "";

  payload.unitKindSnapshot = stage2fRuntimeCodeTHR_(rawRow.UNIT_KIND_SNAPSHOT);
  payload.typeCodeSnapshot = stage2fRuntimeCodeTHR_(rawRow.TYPE_CODE_SNAPSHOT);
  payload.typeNameSnapshot = stage2fRuntimeTextTHR_(rawRow.TYPE_NAME_SNAPSHOT);
  payload.legalStatusCodeSnapshot = stage2fRuntimeCodeTHR_(
    rawRow.LEGAL_STATUS_CODE_SNAPSHOT,
  );
  payload.legalStatusNameSnapshot = stage2fRuntimeTextTHR_(
    rawRow.LEGAL_STATUS_NAME_SNAPSHOT,
  );
  payload.priceSchemeIdSnapshot = stage2fRuntimeCodeTHR_(
    rawRow.PRICE_SCHEME_ID_SNAPSHOT,
  );
  payload.hargaM2MasterSnapshot = stage2fRuntimeNullableNumberTHR_(
    rawRow.HARGA_M2_MASTER_SNAPSHOT,
  );
  payload.hargaCashDasarSnapshot = stage2fRuntimeNullableNumberTHR_(
    rawRow.HARGA_CASH_DASAR_SNAPSHOT,
  );
  payload.stage2fSnapshotStatus = stage2fRuntimeCodeTHR_(
    rawRow.STAGE2F_SNAPSHOT_STATUS,
  );
  payload.stage2fSnapshotAt = stage2fRuntimeDateTextTHR_(
    rawRow.STAGE2F_SNAPSHOT_AT,
  );

  if (resolved.ok) {
    payload.transactionDomain = resolved.value.domain || "";
    payload.stage2fResolutionSource = resolved.value.resolutionSource || "";
    payload.stage2fContractValid = true;
    payload.stage2fContractErrors = [];
    payload.stage2fRuntimeContext = resolved.value;
  } else {
    payload.transactionDomain = "";
    payload.stage2fResolutionSource =
      STAGE2F_RUNTIME_THR.RESOLUTION_SOURCE.INVALID;
    payload.stage2fContractValid = false;
    payload.stage2fContractErrors = resolved.errors || [];
    payload.stage2fRuntimeContext = null;
  }

  // IMPORTANT: legacy transaction type/luas/pricelist/payment fields are untouched.
  return payload;
}

/**
 * =========================================================
 * CATALOG BUNDLE / VALIDATION
 * =========================================================
 */

function loadStage2FRuntimeCatalogBundleTHR_() {
  const productTable = readStage2FRuntimeTableTHR_(
    STAGE2F_RUNTIME_THR.SHEETS.PRODUCT,
    STAGE2F_RUNTIME_THR.HEADER_ROWS.PRODUCT,
    "TYPE_CODE",
  );
  const legalTable = readStage2FRuntimeTableTHR_(
    STAGE2F_RUNTIME_THR.SHEETS.LEGAL,
    STAGE2F_RUNTIME_THR.HEADER_ROWS.LEGAL,
    "LEGAL_STATUS_CODE",
  );
  const priceTable = readStage2FRuntimeTableTHR_(
    STAGE2F_RUNTIME_THR.SHEETS.PRICE,
    STAGE2F_RUNTIME_THR.HEADER_ROWS.PRICE,
    "PRICE_SCHEME_ID",
  );

  const products = productTable.data.map((row) => ({
    projectId: stage2fRuntimeCodeTHR_(row.PROJECT_ID),
    typeCode: stage2fRuntimeCodeTHR_(row.TYPE_CODE),
    typeName: stage2fRuntimeTextTHR_(row.TYPE_NAME),
    displayName: stage2fRuntimeTextTHR_(row.DISPLAY_NAME),
    sortOrder: stage2fRuntimeNullableNumberTHR_(row.SORT_ORDER),
    colorToken: stage2fRuntimeTextTHR_(row.COLOR_TOKEN),
    isActive: stage2fRuntimeBooleanTHR_(row.IS_ACTIVE),
    isSellable: stage2fRuntimeBooleanTHR_(row.IS_SELLABLE),
    description: stage2fRuntimeTextTHR_(row.DESCRIPTION),
  }));

  const legalStatuses = legalTable.data.map((row) => ({
    projectId: stage2fRuntimeCodeTHR_(row.PROJECT_ID),
    legalStatusCode: stage2fRuntimeCodeTHR_(row.LEGAL_STATUS_CODE),
    legalStatusName: stage2fRuntimeTextTHR_(row.LEGAL_STATUS_NAME),
    displayName: stage2fRuntimeTextTHR_(row.DISPLAY_NAME),
    sortOrder: stage2fRuntimeNullableNumberTHR_(row.SORT_ORDER),
    isActive: stage2fRuntimeBooleanTHR_(row.IS_ACTIVE),
    description: stage2fRuntimeTextTHR_(row.DESCRIPTION),
  }));

  const priceSchemes = priceTable.data.map((row) => ({
    projectId: stage2fRuntimeCodeTHR_(row.PROJECT_ID),
    priceSchemeId: stage2fRuntimeCodeTHR_(row.PRICE_SCHEME_ID),
    displayName: stage2fRuntimeTextTHR_(row.DISPLAY_NAME),
    typeCode: stage2fRuntimeCodeTHR_(row.TYPE_CODE),
    legalStatusCode: stage2fRuntimeCodeTHR_(row.LEGAL_STATUS_CODE),
    hargaM2Cash: stage2fRuntimeNullableNumberTHR_(row.HARGA_M2_CASH),
    hargaM2Cicilan: stage2fRuntimeNullableNumberTHR_(row.HARGA_M2_CICILAN),
    spareDiskonDev: stage2fRuntimeNullableNumberTHR_(row.SPARE_DISKON_DEV),
    minimalBF: stage2fRuntimeNullableNumberTHR_(row.MINIMAL_BF),
    minimalDpPercent: stage2fRuntimeNullableNumberTHR_(row.MINIMAL_DP_PERSEN),
    feeAgencyPercent: stage2fRuntimeNullableNumberTHR_(row.FEE_AGENCY_PERSEN),
    effectiveFrom: stage2fRuntimeDateTextTHR_(row.EFFECTIVE_FROM),
    effectiveTo: stage2fRuntimeDateTextTHR_(row.EFFECTIVE_TO),
    isActive: stage2fRuntimeBooleanTHR_(row.IS_ACTIVE),
    catatan: stage2fRuntimeTextTHR_(row.CATATAN),
  }));

  const bundle = {
    products,
    legalStatuses,
    priceSchemes,
    productByCode: {},
    legalByCode: {},
    priceById: {},
  };

  products.forEach((item) => {
    if (item.projectId !== STAGE2F_RUNTIME_THR.PROJECT_ID) return;
    bundle.productByCode[item.typeCode] = item;
  });

  legalStatuses.forEach((item) => {
    if (item.projectId !== STAGE2F_RUNTIME_THR.PROJECT_ID) return;
    bundle.legalByCode[item.legalStatusCode] = item;
  });

  priceSchemes.forEach((item) => {
    if (item.projectId !== STAGE2F_RUNTIME_THR.PROJECT_ID) return;
    bundle.priceById[item.priceSchemeId] = item;
  });

  return bundle;
}

function validateStage2FRuntimeCatalogBundleTHR_(bundle) {
  const result = { success: true, errors: [] };

  const duplicateProduct = stage2fRuntimeFindDuplicatesTHR_(
    bundle.products
      .filter((x) => x.projectId === STAGE2F_RUNTIME_THR.PROJECT_ID)
      .map((x) => x.typeCode),
  );
  const duplicateLegal = stage2fRuntimeFindDuplicatesTHR_(
    bundle.legalStatuses
      .filter((x) => x.projectId === STAGE2F_RUNTIME_THR.PROJECT_ID)
      .map((x) => x.legalStatusCode),
  );
  const duplicatePrice = stage2fRuntimeFindDuplicatesTHR_(
    bundle.priceSchemes
      .filter((x) => x.projectId === STAGE2F_RUNTIME_THR.PROJECT_ID)
      .map((x) => x.priceSchemeId),
  );

  duplicateProduct.forEach((key) =>
    result.errors.push(
      stage2fRuntimeErrorTHR_(
        STAGE2F_RUNTIME_THR.ERROR.DUPLICATE_KEY,
        "Duplicate TYPE_CODE di Product Catalog.",
        { key },
      ),
    ),
  );
  duplicateLegal.forEach((key) =>
    result.errors.push(
      stage2fRuntimeErrorTHR_(
        STAGE2F_RUNTIME_THR.ERROR.DUPLICATE_KEY,
        "Duplicate LEGAL_STATUS_CODE di Legal Catalog.",
        { key },
      ),
    ),
  );
  duplicatePrice.forEach((key) =>
    result.errors.push(
      stage2fRuntimeErrorTHR_(
        STAGE2F_RUNTIME_THR.ERROR.DUPLICATE_KEY,
        "Duplicate PRICE_SCHEME_ID di Price Scheme Catalog.",
        { key },
      ),
    ),
  );

  bundle.priceSchemes
    .filter((scheme) => scheme.projectId === STAGE2F_RUNTIME_THR.PROJECT_ID)
    .forEach((scheme) => {
      if (!bundle.productByCode[scheme.typeCode]) {
        result.errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.PRODUCT_NOT_FOUND,
            "Price Scheme mereferensikan TYPE_CODE yang tidak ada.",
            { priceSchemeId: scheme.priceSchemeId, typeCode: scheme.typeCode },
          ),
        );
      }

      if (
        scheme.legalStatusCode &&
        !bundle.legalByCode[scheme.legalStatusCode]
      ) {
        result.errors.push(
          stage2fRuntimeErrorTHR_(
            STAGE2F_RUNTIME_THR.ERROR.LEGAL_NOT_FOUND,
            "Price Scheme mereferensikan LEGAL_STATUS_CODE yang tidak ada.",
            {
              priceSchemeId: scheme.priceSchemeId,
              legalStatusCode: scheme.legalStatusCode,
            },
          ),
        );
      }
    });

  result.success = result.errors.length === 0;
  return result;
}

/**
 * Non-breaking loader for payload augmentation.
 * Public catalog/resolver functions remain strict, but legacy gateways must not
 * break merely because Stage 2F catalog configuration has an issue while flag OFF.
 */
function safeLoadStage2FRuntimeCatalogBundleTHR_() {
  try {
    return loadStage2FRuntimeCatalogBundleTHR_();
  } catch (ex) {
    return {
      products: [],
      legalStatuses: [],
      priceSchemes: [],
      productByCode: {},
      legalByCode: {},
      priceById: {},
      __loadError: String(ex && ex.message ? ex.message : ex),
    };
  }
}

/**
 * =========================================================
 * SAFE RESOLUTION FOR PAYLOAD AUGMENTATION
 * =========================================================
 */

function safeResolveCurrentKavlingContextTHR_(row, catalogs) {
  try {
    return resolveCurrentKavlingContextFromRowTHR_(row, catalogs);
  } catch (ex) {
    return stage2fRuntimeContractResultTHR_(false, null, [
      stage2fRuntimeErrorTHR_(
        STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR,
        "Runtime Kavling resolver exception.",
        {
          message: String(ex && ex.message ? ex.message : ex),
          idKavling: row && row.ID_KAVLING ? row.ID_KAVLING : "",
        },
      ),
    ]);
  }
}

function safeResolveTransactionSnapshotContextTHR_(row, catalogs) {
  try {
    return resolveTransactionSnapshotContextFromRowTHR_(row, catalogs);
  } catch (ex) {
    return stage2fRuntimeContractResultTHR_(false, null, [
      stage2fRuntimeErrorTHR_(
        STAGE2F_RUNTIME_THR.ERROR.SNAPSHOT_INVALID,
        "Runtime Transaction Snapshot resolver exception.",
        {
          message: String(ex && ex.message ? ex.message : ex),
          idTransaksi: row && row.ID_TRANSAKSI ? row.ID_TRANSAKSI : "",
        },
      ),
    ]);
  }
}

/**
 * =========================================================
 * GENERIC TABLE READER — READ ONLY
 * =========================================================
 */

function readStage2FRuntimeTableTHR_(sheetName, headerRow, requiredHeader) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);

  if (!sheet) {
    throw new Error("Stage 2F Runtime sheet tidak ditemukan: " + sheetName);
  }

  const values = sheet.getDataRange().getValues();
  const index = Math.max(Number(headerRow || 1) - 1, 0);

  if (values.length <= index) {
    return { headers: [], data: [] };
  }

  const headers = values[index].map((value) => stage2fRuntimeHeaderTHR_(value));
  const required = stage2fRuntimeHeaderTHR_(requiredHeader);

  if (required && !headers.includes(required)) {
    throw new Error(
      "Header " +
        required +
        " tidak ditemukan pada sheet " +
        sheetName +
        " row " +
        String(headerRow),
    );
  }

  const data = values
    .slice(index + 1)
    .filter((row) =>
      row.some(
        (cell) =>
          String(cell === null || cell === undefined ? "" : cell).trim() !== "",
      ),
    )
    .map((row) => {
      const obj = {};
      headers.forEach((header, col) => {
        if (header) obj[header] = row[col];
      });
      return obj;
    });

  return { headers, data };
}

function findStage2FRuntimeRowByKeyTHR_(
  sheetName,
  headerRow,
  keyHeader,
  keyValue,
) {
  const table = readStage2FRuntimeTableTHR_(sheetName, headerRow, keyHeader);
  const key = stage2fRuntimeHeaderTHR_(keyHeader);
  const target = stage2fRuntimeTextTHR_(keyValue);

  return (
    table.data.find((row) => stage2fRuntimeTextTHR_(row[key]) === target) ||
    null
  );
}

/**
 * =========================================================
 * RESULT / ERROR / NORMALIZATION HELPERS
 * =========================================================
 */

function stage2fRuntimeContractResultTHR_(ok, value, errors) {
  return {
    ok: ok === true,
    value: ok === true ? value : null,
    error: ok === true ? null : errors && errors.length ? errors[0] : null,
    errors: errors || [],
  };
}

function stage2fRuntimeErrorResultTHR_(code, message, context) {
  const error = stage2fRuntimeErrorTHR_(code, message, context);
  return stage2fRuntimeContractResultTHR_(false, null, [error]);
}

function stage2fRuntimeErrorTHR_(code, message, context) {
  return {
    code: String(code || STAGE2F_RUNTIME_THR.ERROR.CONTRACT_ERROR),
    message: String(message || ""),
    context: context || {},
  };
}

function stage2fRuntimeHeaderTHR_(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_")
    .replace(/\n/g, "_")
    .replace(/__+/g, "_");
}

function stage2fRuntimeTextTHR_(value) {
  return String(value === null || value === undefined ? "" : value).trim();
}

function stage2fRuntimeCodeTHR_(value) {
  return stage2fRuntimeTextTHR_(value).toUpperCase();
}

function stage2fRuntimeUpperTHR_(value) {
  return stage2fRuntimeTextTHR_(value).toUpperCase();
}

function stage2fRuntimeNullableNumberTHR_(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function stage2fRuntimeBooleanTHR_(value) {
  if (value === true || value === false) return value;
  const text = stage2fRuntimeUpperTHR_(value);
  if (text === "TRUE" || text === "YA" || text === "1") return true;
  if (text === "FALSE" || text === "TIDAK" || text === "0") return false;
  return false;
}

function stage2fRuntimeDateTextTHR_(value) {
  if (!value) return "";
  if (
    Object.prototype.toString.call(value) === "[object Date]" &&
    !isNaN(value.getTime())
  ) {
    return Utilities.formatDate(
      value,
      typeof APP_CONFIG !== "undefined" && APP_CONFIG.timezone
        ? APP_CONFIG.timezone
        : Session.getScriptTimeZone(),
      "yyyy-MM-dd HH:mm:ss",
    );
  }
  return String(value);
}

function stage2fRuntimeFindDuplicatesTHR_(values) {
  const counts = {};
  const duplicates = [];
  values.forEach((value) => {
    const key = String(value || "");
    counts[key] = (counts[key] || 0) + 1;
  });
  Object.keys(counts).forEach((key) => {
    if (key && counts[key] > 1) duplicates.push(key);
  });
  return duplicates;
}

function pushStage2FRuntimeSampleTHR_(target, item) {
  if (target.length < 30) target.push(item);
}

function verifyStage2FRuntimePayloadAugmentationTHR() {
  const flags = getStage2FRuntimeFlagsTHR();

  const master = getMasterKavling();
  const transactions = getAllTransactions();

  const result = {
    stage: '2F.3C',
    mode: 'PAYLOAD_VERIFY_READ_ONLY',
    status: '',
    success: true,
    flags: flags,

    master: {
      rows: master.length,
      nupPayloads: 0,
      contractValid: 0,
      augmented: 0,
      legacyTypePreserved: 0,
      errors: 0
    },

    transactions: {
      rows: transactions.length,
      nupSnapshotPayloads: 0,
      contractValid: 0,
      augmented: 0,
      legacyTypePreserved: 0,
      errors: 0
    },

    errorSamples: []
  };

  master.forEach(row => {
    const augmented =
      Object.prototype.hasOwnProperty.call(row, 'unitKind') &&
      Object.prototype.hasOwnProperty.call(row, 'typeCode') &&
      Object.prototype.hasOwnProperty.call(row, 'priceSchemeId') &&
      Object.prototype.hasOwnProperty.call(row, 'stage2fContractValid');

    if (augmented) {
      result.master.augmented++;
    }

    if (row.unitKind === 'NUP') {
      result.master.nupPayloads++;
    }

    if (row.stage2fContractValid === true) {
      result.master.contractValid++;
    }

    // Legacy field MUST still exist and remain NUP.
    if (row.type === 'NUP') {
      result.master.legacyTypePreserved++;
    }

    if (
      !augmented ||
      row.stage2fContractValid !== true
    ) {
      result.master.errors++;

      if (result.errorSamples.length < 20) {
        result.errorSamples.push({
          domain: 'MASTER_PAYLOAD',
          idKavling: row.idKavling || '',
          type: row.type || '',
          unitKind: row.unitKind || '',
          resolutionSource:
            row.stage2fResolutionSource || '',
          contractValid:
            row.stage2fContractValid
        });
      }
    }
  });

  transactions.forEach(row => {
    const augmented =
      Object.prototype.hasOwnProperty.call(
        row,
        'unitKindSnapshot'
      ) &&
      Object.prototype.hasOwnProperty.call(
        row,
        'stage2fSnapshotStatus'
      ) &&
      Object.prototype.hasOwnProperty.call(
        row,
        'transactionDomain'
      ) &&
      Object.prototype.hasOwnProperty.call(
        row,
        'stage2fContractValid'
      );

    if (augmented) {
      result.transactions.augmented++;
    }

    if (
      row.unitKindSnapshot === 'NUP' &&
      row.stage2fSnapshotStatus ===
        'NUP_PRESALES_COMPAT'
    ) {
      result.transactions.nupSnapshotPayloads++;
    }

    if (row.stage2fContractValid === true) {
      result.transactions.contractValid++;
    }

    // Legacy field MUST remain intact.
    if (row.type === 'NUP') {
      result.transactions.legacyTypePreserved++;
    }

    if (
      !augmented ||
      row.stage2fContractValid !== true
    ) {
      result.transactions.errors++;

      if (result.errorSamples.length < 20) {
        result.errorSamples.push({
          domain: 'TRANSACTION_PAYLOAD',
          idTransaksi: row.idTransaksi || '',
          idKavling: row.idKavling || '',
          type: row.type || '',
          unitKindSnapshot:
            row.unitKindSnapshot || '',
          transactionDomain:
            row.transactionDomain || '',
          resolutionSource:
            row.stage2fResolutionSource || '',
          contractValid:
            row.stage2fContractValid
        });
      }
    }
  });

  result.success =
    result.master.errors === 0 &&
    result.transactions.errors === 0;

  result.status =
    result.success ? 'PASS' : 'FAIL';

  console.log(
    '[STAGE 2F.3C][PAYLOAD_VERIFY] ' +
    JSON.stringify(result)
  );

  return result;
}