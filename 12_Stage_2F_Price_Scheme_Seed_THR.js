/**
 * =========================================================
 * STAGE 2F.2S4 — CODE-MANAGED PRICE SCHEME SEED V1
 * Sistem Admin THR — Dynamic Product / Legal / Pricing Architecture
 * Version: 2F.2S4-v1.0.0
 * =========================================================
 *
 * LOCKED CONTRACT:
 * - STAGING ONLY.
 * - Source of truth: MASTER_PRICE_SCHEME_THR.
 * - PRICE SCHEME bukan Product Type dan bukan Legal Status.
 * - Legacy standard scheme memakai LEGAL_STATUS_CODE kosong/NULL
 *   yang bermakna "Belum Diklasifikasikan", BUKAN SHM.
 * - Explicit legacy "Gold AJB" / "Silver AJB" direlasikan ke AJB.
 * - NUP tidak masuk Product Price Scheme.
 * - Premium / Superior belum memiliki confirmed Price Scheme V1.
 * - Blank legacy values tetap blank; TIDAK dikonversi menjadi 0.
 * - Idempotent: existing row identik => SKIP.
 * - Same PRICE_SCHEME_ID dengan isi berbeda => CONFLICT / BLOCK.
 * - Duplicate PRICE_SCHEME_ID => BLOCK.
 * - Referential Integrity:
 *     TYPE_CODE wajib ada di MASTER_PRODUCT_TYPE_THR.
 *     LEGAL_STATUS_CODE jika terisi wajib ada di MASTER_LEGAL_STATUS_THR.
 * - Tidak overwrite / delete existing row secara diam-diam.
 * - Tidak menyentuh MASTER_KAVLING_THS atau TRANSAKSI_BUYER_THS.
 *
 * PUBLIC FUNCTIONS:
 * 1) previewStage2FPriceSchemeSeedTHR()    // READ ONLY — RUN FIRST
 * 2) applyStage2FPriceSchemeSeedTHR()      // WRITE — STAGING ONLY
 * 3) verifyStage2FPriceSchemeSeedTHR()     // READ ONLY
 * 4) getStage2FPriceSchemeSeedStatusTHR()  // READ ONLY compact status
 */

const STAGE_2F_PRICE_SCHEME_SEED_THR = Object.freeze({
  VERSION: "2F.2S4-v1.0.0",
  STAGE: "2F.2S4",
  ENVIRONMENT: "STAGING",
  PROJECT_ID: "THR",
  TIMEZONE: "Asia/Jakarta",

  // HARD SAFETY GUARD — STAGING ONLY.
  ALLOWED_SPREADSHEET_ID: "1Kjpe5Qsec62acQDF_WnW33YEfUWrgF-gh7lLRn7IFIY",
  ALLOWED_SPREADSHEET_NAME: "STAGING DB — SISTEM ADMIN THR — STAGE 2F",

  PRICE_SHEET: "MASTER_PRICE_SCHEME_THR",
  PRODUCT_SHEET: "MASTER_PRODUCT_TYPE_THR",
  LEGAL_SHEET: "MASTER_LEGAL_STATUS_THR",

  PRICE_HEADERS: Object.freeze([
    "PROJECT_ID",
    "PRICE_SCHEME_ID",
    "DISPLAY_NAME",
    "TYPE_CODE",
    "LEGAL_STATUS_CODE",
    "HARGA_M2_CASH",
    "HARGA_M2_CICILAN",
    "SPARE_DISKON_DEV",
    "MINIMAL_BF",
    "MINIMAL_DP_PERSEN",
    "FEE_AGENCY_PERSEN",
    "EFFECTIVE_FROM",
    "EFFECTIVE_TO",
    "IS_ACTIVE",
    "CATATAN",
    "CREATED_AT",
    "UPDATED_AT",
  ]),

  PRODUCT_HEADERS: Object.freeze([
    "PROJECT_ID",
    "TYPE_CODE",
    "TYPE_NAME",
    "DISPLAY_NAME",
    "SORT_ORDER",
    "COLOR_TOKEN",
    "IS_ACTIVE",
    "IS_SELLABLE",
    "DESCRIPTION",
    "CREATED_AT",
    "UPDATED_AT",
  ]),

  LEGAL_HEADERS: Object.freeze([
    "PROJECT_ID",
    "LEGAL_STATUS_CODE",
    "LEGAL_STATUS_NAME",
    "DISPLAY_NAME",
    "SORT_ORDER",
    "IS_ACTIVE",
    "DESCRIPTION",
    "CREATED_AT",
    "UPDATED_AT",
  ]),

  CONFIRMED_SEEDS: Object.freeze([
    Object.freeze({
      PROJECT_ID: "THR",
      PRICE_SCHEME_ID: "DIA_STD_001",
      DISPLAY_NAME: "Diamond — Standard",
      TYPE_CODE: "DIA",
      LEGAL_STATUS_CODE: "",
      HARGA_M2_CASH: 1350000,
      HARGA_M2_CICILAN: "",
      SPARE_DISKON_DEV: "",
      MINIMAL_BF: "",
      MINIMAL_DP_PERSEN: 0.4,
      FEE_AGENCY_PERSEN: 0.2,
      EFFECTIVE_FROM: "",
      EFFECTIVE_TO: "",
      IS_ACTIVE: true,
      CATATAN:
        "Imported from legacy MASTER_TYPE_HARGA during Stage 2F migration. Legalitas legacy standard belum diklasifikasikan.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      PRICE_SCHEME_ID: "GLD_STD_001",
      DISPLAY_NAME: "Gold — Standard",
      TYPE_CODE: "GLD",
      LEGAL_STATUS_CODE: "",
      HARGA_M2_CASH: 1250000,
      HARGA_M2_CICILAN: "",
      SPARE_DISKON_DEV: "",
      MINIMAL_BF: "",
      MINIMAL_DP_PERSEN: 0.4,
      FEE_AGENCY_PERSEN: 0.2,
      EFFECTIVE_FROM: "",
      EFFECTIVE_TO: "",
      IS_ACTIVE: true,
      CATATAN:
        "Imported from legacy MASTER_TYPE_HARGA during Stage 2F migration. Legalitas legacy standard belum diklasifikasikan.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      PRICE_SCHEME_ID: "SLV_STD_001",
      DISPLAY_NAME: "Silver — Standard",
      TYPE_CODE: "SLV",
      LEGAL_STATUS_CODE: "",
      HARGA_M2_CASH: 1050000,
      HARGA_M2_CICILAN: "",
      SPARE_DISKON_DEV: "",
      MINIMAL_BF: "",
      MINIMAL_DP_PERSEN: 0.4,
      FEE_AGENCY_PERSEN: 0.2,
      EFFECTIVE_FROM: "",
      EFFECTIVE_TO: "",
      IS_ACTIVE: true,
      CATATAN:
        "Imported from legacy MASTER_TYPE_HARGA during Stage 2F migration. Legalitas legacy standard belum diklasifikasikan.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      PRICE_SCHEME_ID: "BRZ_STD_001",
      DISPLAY_NAME: "Bronze — Standard",
      TYPE_CODE: "BRZ",
      LEGAL_STATUS_CODE: "",
      HARGA_M2_CASH: 950000,
      HARGA_M2_CICILAN: "",
      SPARE_DISKON_DEV: "",
      MINIMAL_BF: "",
      MINIMAL_DP_PERSEN: 0.4,
      FEE_AGENCY_PERSEN: 0.2,
      EFFECTIVE_FROM: "",
      EFFECTIVE_TO: "",
      IS_ACTIVE: true,
      CATATAN:
        "Imported from legacy MASTER_TYPE_HARGA during Stage 2F migration. Legalitas legacy standard belum diklasifikasikan.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      PRICE_SCHEME_ID: "GLD_AJB_001",
      DISPLAY_NAME: "Gold — AJB",
      TYPE_CODE: "GLD",
      LEGAL_STATUS_CODE: "AJB",
      HARGA_M2_CASH: 2000000,
      HARGA_M2_CICILAN: "",
      SPARE_DISKON_DEV: "",
      MINIMAL_BF: "",
      MINIMAL_DP_PERSEN: 0.4,
      FEE_AGENCY_PERSEN: 0.2,
      EFFECTIVE_FROM: "",
      EFFECTIVE_TO: "",
      IS_ACTIVE: true,
      CATATAN:
        "Imported from explicit legacy scheme Gold AJB in MASTER_TYPE_HARGA during Stage 2F migration.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      PRICE_SCHEME_ID: "SLV_AJB_001",
      DISPLAY_NAME: "Silver — AJB",
      TYPE_CODE: "SLV",
      LEGAL_STATUS_CODE: "AJB",
      HARGA_M2_CASH: 1800000,
      HARGA_M2_CICILAN: "",
      SPARE_DISKON_DEV: "",
      MINIMAL_BF: "",
      MINIMAL_DP_PERSEN: 0.4,
      FEE_AGENCY_PERSEN: 0.2,
      EFFECTIVE_FROM: "",
      EFFECTIVE_TO: "",
      IS_ACTIVE: true,
      CATATAN:
        "Imported from explicit legacy scheme Silver AJB in MASTER_TYPE_HARGA during Stage 2F migration.",
    }),
  ]),

  RESERVED_ITEMS: Object.freeze([
    Object.freeze({
      CODE: "PRE_*",
      STATUS: "RESERVED_NO_CONFIRMED_PRICE",
      NOTE: "Premium adalah Product Type confirmed, tetapi Price Scheme belum dikonfirmasi.",
    }),
    Object.freeze({
      CODE: "SUP_*",
      STATUS: "RESERVED_NO_CONFIRMED_PRICE",
      NOTE: "Superior adalah Product Type confirmed, tetapi Price Scheme belum dikonfirmasi.",
    }),
  ]),

  EXCLUDED_ITEMS: Object.freeze([
    Object.freeze({
      CODE: "NUP",
      STATUS: "EXCLUDED_NOT_PRODUCT_PRICE_SCHEME",
      NOTE: "NUP adalah sales/pre-booking instrument dan tidak masuk MASTER_PRICE_SCHEME_THR.",
    }),
  ]),
});

/**
 * READ ONLY.
 * Membuat rencana seed dan menjalankan FK/schema validation tanpa write.
 */
function previewStage2FPriceSchemeSeedTHR() {
  const ss = getStage2FPriceSchemeSpreadsheetTHR_();
  const plan = buildStage2FPriceSchemeSeedPlanTHR_(ss);
  logStage2FPriceSchemeSeedTHR_("PREVIEW", plan);
  return plan;
}

/**
 * WRITE — STAGING ONLY.
 * INSERT confirmed seed yang belum ada.
 * Tidak pernah overwrite row existing.
 */
function applyStage2FPriceSchemeSeedTHR() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = getStage2FPriceSchemeSpreadsheetTHR_();
    const plan = buildStage2FPriceSchemeSeedPlanTHR_(ss);

    if (plan.errors.length > 0 || plan.conflicts.length > 0) {
      logStage2FPriceSchemeSeedTHR_("APPLY_BLOCKED", plan);
      throw new Error(
        "STAGE 2F PRICE SCHEME SEED DIBLOKIR. errors=" +
          plan.errors.length +
          ", conflicts=" +
          plan.conflicts.length +
          ". Jalankan previewStage2FPriceSchemeSeedTHR() dan review hasilnya.",
      );
    }

    const sheet = ss.getSheetByName(STAGE_2F_PRICE_SCHEME_SEED_THR.PRICE_SHEET);

    if (!sheet) {
      throw new Error(
        "Sheet " +
          STAGE_2F_PRICE_SCHEME_SEED_THR.PRICE_SHEET +
          " tidak ditemukan.",
      );
    }

    const result = {
      success: true,
      stage: STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE,
      version: STAGE_2F_PRICE_SCHEME_SEED_THR.VERSION,
      environment: STAGE_2F_PRICE_SCHEME_SEED_THR.ENVIRONMENT,
      mode: "APPLY",
      status: "APPLIED",
      spreadsheetId: ss.getId(),
      spreadsheetName: ss.getName(),
      generatedAt: formatStage2FPriceSchemeDateTimeTHR_(new Date()),
      inserted: [],
      skipped: Array.from(plan.skipped || []),
      reserved: Array.from(plan.reserved || []),
      excluded: Array.from(plan.excluded || []),
      warnings: Array.from(plan.warnings || []),
      conflicts: [],
      errors: [],
    };

    const now = new Date();

    plan.actions.forEach((action) => {
      if (action.action !== "INSERT_CONFIRMED_SEED") return;

      const seed = findStage2FPriceSchemeConfirmedSeedTHR_(
        action.projectId,
        action.priceSchemeId,
      );

      if (!seed) {
        throw new Error(
          "Internal contract error: Price Scheme seed tidak ditemukan untuk " +
            action.projectId +
            " / " +
            action.priceSchemeId,
        );
      }

      const targetRow = Math.max(sheet.getLastRow(), 1) + 1;

      sheet
        .getRange(
          targetRow,
          1,
          1,
          STAGE_2F_PRICE_SCHEME_SEED_THR.PRICE_HEADERS.length,
        )
        .setValues([
          [
            seed.PROJECT_ID,
            seed.PRICE_SCHEME_ID,
            seed.DISPLAY_NAME,
            seed.TYPE_CODE,
            seed.LEGAL_STATUS_CODE,
            seed.HARGA_M2_CASH,
            seed.HARGA_M2_CICILAN,
            seed.SPARE_DISKON_DEV,
            seed.MINIMAL_BF,
            seed.MINIMAL_DP_PERSEN,
            seed.FEE_AGENCY_PERSEN,
            seed.EFFECTIVE_FROM,
            seed.EFFECTIVE_TO,
            seed.IS_ACTIVE,
            seed.CATATAN,
            now,
            now,
          ],
        ]);

      // Format angka & timestamp tanpa mengubah nilai.
      sheet.getRange(targetRow, 6).setNumberFormat("#,##0");
      sheet.getRange(targetRow, 7, 1, 3).setNumberFormat("#,##0");
      sheet.getRange(targetRow, 10, 1, 2).setNumberFormat("0.00%");
      sheet
        .getRange(targetRow, 16, 1, 2)
        .setNumberFormat("yyyy-mm-dd hh:mm:ss");

      result.inserted.push({
        row: targetRow,
        projectId: seed.PROJECT_ID,
        priceSchemeId: seed.PRICE_SCHEME_ID,
        typeCode: seed.TYPE_CODE,
        legalStatusCode: seed.LEGAL_STATUS_CODE || null,
      });
    });

    SpreadsheetApp.flush();

    const verify = buildStage2FPriceSchemeVerifyResultTHR_(ss);

    if (!verify.success) {
      result.success = false;
      result.status = "APPLY_VERIFY_FAILED";
      result.warnings = result.warnings.concat(verify.warnings || []);
      result.conflicts = result.conflicts.concat(verify.conflicts || []);
      result.errors = result.errors.concat(verify.errors || []);

      logStage2FPriceSchemeSeedTHR_("APPLY_VERIFY_FAILED", result);

      throw new Error(
        "Price Scheme seed selesai ditulis tetapi verification gagal. " +
          "errors=" +
          result.errors.length +
          ", conflicts=" +
          result.conflicts.length,
      );
    }

    result.status = verify.warnings.length > 0 ? "PASS_WITH_WARNING" : "PASS";
    result.verification = {
      status: verify.status,
      confirmedSeedCount: verify.confirmedSeedCount,
      matchedSeedCount: verify.matchedSeedCount,
      unexpectedExistingCount: verify.unexpectedExistingCount,
      activeLogicalDuplicateCount: verify.activeLogicalDuplicateCount,
    };

    logStage2FPriceSchemeSeedTHR_("APPLY", result);
    return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * READ ONLY.
 */
function verifyStage2FPriceSchemeSeedTHR() {
  const ss = getStage2FPriceSchemeSpreadsheetTHR_();
  const result = buildStage2FPriceSchemeVerifyResultTHR_(ss);
  logStage2FPriceSchemeSeedTHR_("VERIFY", result);
  return result;
}

/**
 * READ ONLY — compact status.
 */
function getStage2FPriceSchemeSeedStatusTHR() {
  const ss = getStage2FPriceSchemeSpreadsheetTHR_();
  const plan = buildStage2FPriceSchemeSeedPlanTHR_(ss);
  const verify = buildStage2FPriceSchemeVerifyResultTHR_(ss);

  const status = {
    stage: STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE,
    version: STAGE_2F_PRICE_SCHEME_SEED_THR.VERSION,
    environment: STAGE_2F_PRICE_SCHEME_SEED_THR.ENVIRONMENT,
    spreadsheetId: ss.getId(),
    sheet: STAGE_2F_PRICE_SCHEME_SEED_THR.PRICE_SHEET,
    planStatus: plan.status,
    verifyStatus: verify.status,
    confirmedSeeds: STAGE_2F_PRICE_SCHEME_SEED_THR.CONFIRMED_SEEDS.length,
    reservedItems: STAGE_2F_PRICE_SCHEME_SEED_THR.RESERVED_ITEMS.length,
    excludedItems: STAGE_2F_PRICE_SCHEME_SEED_THR.EXCLUDED_ITEMS.length,
    actions: plan.actions.length,
    skipped: plan.skipped.length,
    warnings: plan.warnings.length,
    conflicts: plan.conflicts.length,
    errors: plan.errors.length,
  };

  console.log(
    "[STAGE " +
      STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE +
      "][STATUS] " +
      JSON.stringify(status),
  );

  return status;
}

/**
 * =========================================================
 * PLAN / VERIFY
 * =========================================================
 */

function buildStage2FPriceSchemeSeedPlanTHR_(ss) {
  const inspection = inspectStage2FPriceSchemeMasterTHR_(ss);
  const fk = inspectStage2FPriceSchemeParentsTHR_(ss);

  const plan = {
    success: true,
    stage: STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE,
    version: STAGE_2F_PRICE_SCHEME_SEED_THR.VERSION,
    environment: STAGE_2F_PRICE_SCHEME_SEED_THR.ENVIRONMENT,
    mode: "PREVIEW_READ_ONLY",
    status: "",
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FPriceSchemeDateTimeTHR_(new Date()),
    actions: [],
    skipped: [],
    reserved: STAGE_2F_PRICE_SCHEME_SEED_THR.RESERVED_ITEMS.map((item) => ({
      code: item.CODE,
      status: item.STATUS,
      note: item.NOTE,
    })),
    excluded: STAGE_2F_PRICE_SCHEME_SEED_THR.EXCLUDED_ITEMS.map((item) => ({
      code: item.CODE,
      status: item.STATUS,
      note: item.NOTE,
    })),
    warnings: [],
    conflicts: [],
    errors: [],
    existingRowCount: inspection.records.length,
  };

  plan.errors = plan.errors
    .concat(inspection.errors || [])
    .concat(fk.errors || []);

  inspection.duplicates.forEach((dup) => {
    plan.conflicts.push({
      type: "DUPLICATE_PRICE_SCHEME_ID",
      key: dup.key,
      rows: dup.rows,
      message: "Duplicate PROJECT_ID + PRICE_SCHEME_ID ditemukan.",
    });
  });

  STAGE_2F_PRICE_SCHEME_SEED_THR.CONFIRMED_SEEDS.forEach((seed) => {
    validateStage2FPriceSchemeSeedBusinessRulesTHR_(seed, plan.errors);

    validateStage2FPriceSchemeSeedFkTHR_(seed, fk, plan.errors);

    const key = buildStage2FPriceSchemeBusinessKeyTHR_(
      seed.PROJECT_ID,
      seed.PRICE_SCHEME_ID,
    );

    const matches = inspection.byKey[key] || [];

    if (matches.length === 0) {
      plan.actions.push({
        action: "INSERT_CONFIRMED_SEED",
        projectId: seed.PROJECT_ID,
        priceSchemeId: seed.PRICE_SCHEME_ID,
        typeCode: seed.TYPE_CODE,
        legalStatusCode: seed.LEGAL_STATUS_CODE || null,
        cashPrice: seed.HARGA_M2_CASH,
      });
      return;
    }

    if (matches.length > 1) return;

    const comparison = compareStage2FPriceSchemeRecordWithSeedTHR_(
      matches[0],
      seed,
    );

    if (comparison.matches) {
      plan.skipped.push({
        action: "SKIP_EXISTING_MATCH",
        row: matches[0].row,
        projectId: seed.PROJECT_ID,
        priceSchemeId: seed.PRICE_SCHEME_ID,
        reason: "Existing row identik dengan Price Scheme Seed Contract.",
      });
      return;
    }

    plan.conflicts.push({
      type: "EXISTING_SCHEME_MISMATCH",
      row: matches[0].row,
      key: key,
      differences: comparison.differences,
      message:
        "PRICE_SCHEME_ID sudah ada tetapi isinya berbeda dengan contract. Tidak akan dioverwrite.",
    });
  });

  // Existing row di luar Seed V1 dipertahankan.
  inspection.records.forEach((record) => {
    const key = buildStage2FPriceSchemeBusinessKeyTHR_(
      record.PROJECT_ID,
      record.PRICE_SCHEME_ID,
    );

    const confirmed = STAGE_2F_PRICE_SCHEME_SEED_THR.CONFIRMED_SEEDS.some(
      (seed) =>
        buildStage2FPriceSchemeBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.PRICE_SCHEME_ID,
        ) === key,
    );

    if (!confirmed) {
      plan.warnings.push({
        type: "UNEXPECTED_EXISTING_SCHEME",
        row: record.row,
        key: key,
        message:
          "Price Scheme existing di luar Seed V1 dipertahankan dan tidak diubah.",
      });
    }
  });

  // Pada tahap initial Seed V1, active logical duplicate adalah conflict
  // agar tidak ada dua active scheme untuk type+legal combination yang sama.
  inspection.activeLogicalDuplicates.forEach((dup) => {
    plan.conflicts.push({
      type: "MULTIPLE_ACTIVE_LOGICAL_SCHEME",
      logicalKey: dup.key,
      rows: dup.rows,
      schemeIds: dup.schemeIds,
      message:
        "Ditemukan lebih dari satu active scheme untuk PROJECT + TYPE + LEGAL yang sama.",
    });
  });

  plan.success = plan.errors.length === 0 && plan.conflicts.length === 0;

  if (!plan.success) {
    plan.status = "BLOCKED";
  } else if (plan.actions.length > 0) {
    plan.status = "READY_TO_APPLY";
  } else {
    plan.status = "ALREADY_APPLIED";
  }

  return plan;
}

function buildStage2FPriceSchemeVerifyResultTHR_(ss) {
  const inspection = inspectStage2FPriceSchemeMasterTHR_(ss);
  const fk = inspectStage2FPriceSchemeParentsTHR_(ss);

  const result = {
    success: true,
    stage: STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE,
    version: STAGE_2F_PRICE_SCHEME_SEED_THR.VERSION,
    environment: STAGE_2F_PRICE_SCHEME_SEED_THR.ENVIRONMENT,
    mode: "VERIFY_READ_ONLY",
    status: "",
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FPriceSchemeDateTimeTHR_(new Date()),
    confirmedSeedCount: STAGE_2F_PRICE_SCHEME_SEED_THR.CONFIRMED_SEEDS.length,
    matchedSeedCount: 0,
    reservedItemCount: STAGE_2F_PRICE_SCHEME_SEED_THR.RESERVED_ITEMS.length,
    excludedItemCount: STAGE_2F_PRICE_SCHEME_SEED_THR.EXCLUDED_ITEMS.length,
    unexpectedExistingCount: 0,
    activeLogicalDuplicateCount: inspection.activeLogicalDuplicates.length,
    warnings: [],
    conflicts: [],
    errors: [],
  };

  result.errors = result.errors
    .concat(inspection.errors || [])
    .concat(fk.errors || []);

  inspection.duplicates.forEach((dup) => {
    result.conflicts.push({
      type: "DUPLICATE_PRICE_SCHEME_ID",
      key: dup.key,
      rows: dup.rows,
    });
  });

  inspection.activeLogicalDuplicates.forEach((dup) => {
    result.conflicts.push({
      type: "MULTIPLE_ACTIVE_LOGICAL_SCHEME",
      logicalKey: dup.key,
      rows: dup.rows,
      schemeIds: dup.schemeIds,
    });
  });

  STAGE_2F_PRICE_SCHEME_SEED_THR.CONFIRMED_SEEDS.forEach((seed) => {
    validateStage2FPriceSchemeSeedBusinessRulesTHR_(seed, result.errors);

    validateStage2FPriceSchemeSeedFkTHR_(seed, fk, result.errors);

    const key = buildStage2FPriceSchemeBusinessKeyTHR_(
      seed.PROJECT_ID,
      seed.PRICE_SCHEME_ID,
    );
    const matches = inspection.byKey[key] || [];

    if (matches.length === 0) {
      result.errors.push({
        type: "MISSING_CONFIRMED_SCHEME",
        key: key,
        message: "Confirmed Price Scheme seed belum ada.",
      });
      return;
    }

    if (matches.length > 1) return;

    const comparison = compareStage2FPriceSchemeRecordWithSeedTHR_(
      matches[0],
      seed,
    );

    if (!comparison.matches) {
      result.conflicts.push({
        type: "CONFIRMED_SCHEME_MISMATCH",
        row: matches[0].row,
        key: key,
        differences: comparison.differences,
      });
      return;
    }

    result.matchedSeedCount += 1;
  });

  inspection.records.forEach((record) => {
    const key = buildStage2FPriceSchemeBusinessKeyTHR_(
      record.PROJECT_ID,
      record.PRICE_SCHEME_ID,
    );

    const confirmed = STAGE_2F_PRICE_SCHEME_SEED_THR.CONFIRMED_SEEDS.some(
      (seed) =>
        buildStage2FPriceSchemeBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.PRICE_SCHEME_ID,
        ) === key,
    );

    if (!confirmed) {
      result.unexpectedExistingCount += 1;
      result.warnings.push({
        type: "UNEXPECTED_EXISTING_SCHEME",
        row: record.row,
        key: key,
        message: "Price Scheme existing di luar Seed V1 dipertahankan.",
      });
    }
  });

  result.success = result.errors.length === 0 && result.conflicts.length === 0;

  if (!result.success) {
    result.status = "FAIL";
  } else if (result.warnings.length > 0) {
    result.status = "PASS_WITH_WARNING";
  } else {
    result.status = "PASS";
  }

  return result;
}

/**
 * =========================================================
 * PRICE MASTER INSPECTION
 * =========================================================
 */

function inspectStage2FPriceSchemeMasterTHR_(ss) {
  const cfg = STAGE_2F_PRICE_SCHEME_SEED_THR;
  const result = {
    records: [],
    byKey: {},
    duplicates: [],
    activeLogicalDuplicates: [],
    errors: [],
  };

  const sheet = ss.getSheetByName(cfg.PRICE_SHEET);
  if (!sheet) {
    result.errors.push({
      type: "MISSING_PRICE_SCHEME_SHEET",
      sheet: cfg.PRICE_SHEET,
      message: "Jalankan dan LOCK 2F.2S1 Schema Setup lebih dulu.",
    });
    return result;
  }

  const headerErrors = validateStage2FPriceSchemeHeadersTHR_(
    sheet,
    cfg.PRICE_HEADERS,
    cfg.PRICE_SHEET,
  );
  result.errors = result.errors.concat(headerErrors);

  if (headerErrors.length > 0) return result;

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return result;

  const values = sheet
    .getRange(2, 1, lastRow - 1, cfg.PRICE_HEADERS.length)
    .getValues();

  values.forEach((row, offset) => {
    if (!rowHasStage2FPriceSchemeDataTHR_(row)) return;

    const record = {
      row: offset + 2,
      PROJECT_ID: normalizeStage2FPriceCodeTHR_(row[0]),
      PRICE_SCHEME_ID: normalizeStage2FPriceCodeTHR_(row[1]),
      DISPLAY_NAME: normalizeStage2FPriceTextTHR_(row[2]),
      TYPE_CODE: normalizeStage2FPriceCodeTHR_(row[3]),
      LEGAL_STATUS_CODE: normalizeStage2FPriceCodeTHR_(row[4]),
      HARGA_M2_CASH: normalizeStage2FNullableNumberTHR_(row[5]),
      HARGA_M2_CICILAN: normalizeStage2FNullableNumberTHR_(row[6]),
      SPARE_DISKON_DEV: normalizeStage2FNullableNumberTHR_(row[7]),
      MINIMAL_BF: normalizeStage2FNullableNumberTHR_(row[8]),
      MINIMAL_DP_PERSEN: normalizeStage2FNullableNumberTHR_(row[9]),
      FEE_AGENCY_PERSEN: normalizeStage2FNullableNumberTHR_(row[10]),
      EFFECTIVE_FROM: normalizeStage2FNullableDateTHR_(row[11]),
      EFFECTIVE_TO: normalizeStage2FNullableDateTHR_(row[12]),
      IS_ACTIVE: normalizeStage2FPriceBooleanTHR_(row[13]),
      CATATAN: normalizeStage2FPriceTextTHR_(row[14]),
      CREATED_AT: row[15],
      UPDATED_AT: row[16],
    };

    if (!record.PROJECT_ID || !record.PRICE_SCHEME_ID || !record.TYPE_CODE) {
      result.errors.push({
        type: "INVALID_REQUIRED_KEY",
        row: record.row,
        message: "PROJECT_ID, PRICE_SCHEME_ID, dan TYPE_CODE wajib terisi.",
      });
    }

    if (record.IS_ACTIVE === null) {
      result.errors.push({
        type: "INVALID_IS_ACTIVE",
        row: record.row,
      });
    }

    result.records.push(record);

    const key = buildStage2FPriceSchemeBusinessKeyTHR_(
      record.PROJECT_ID,
      record.PRICE_SCHEME_ID,
    );

    if (!result.byKey[key]) result.byKey[key] = [];
    result.byKey[key].push(record);
  });

  Object.keys(result.byKey).forEach((key) => {
    if (result.byKey[key].length > 1) {
      result.duplicates.push({
        key: key,
        rows: result.byKey[key].map((x) => x.row),
      });
    }
  });

  const activeByLogicalKey = {};
  result.records.forEach((record) => {
    if (record.IS_ACTIVE !== true) return;

    const logicalKey = buildStage2FPriceLogicalKeyTHR_(
      record.PROJECT_ID,
      record.TYPE_CODE,
      record.LEGAL_STATUS_CODE,
    );

    if (!activeByLogicalKey[logicalKey]) {
      activeByLogicalKey[logicalKey] = [];
    }
    activeByLogicalKey[logicalKey].push(record);
  });

  Object.keys(activeByLogicalKey).forEach((key) => {
    const rows = activeByLogicalKey[key];
    if (rows.length > 1) {
      result.activeLogicalDuplicates.push({
        key: key,
        rows: rows.map((x) => x.row),
        schemeIds: rows.map((x) => x.PRICE_SCHEME_ID),
      });
    }
  });

  return result;
}

/**
 * =========================================================
 * PARENT MASTER / FK INSPECTION
 * =========================================================
 */

function inspectStage2FPriceSchemeParentsTHR_(ss) {
  const cfg = STAGE_2F_PRICE_SCHEME_SEED_THR;

  const result = {
    productsByKey: {},
    legalByKey: {},
    errors: [],
  };

  const productSheet = ss.getSheetByName(cfg.PRODUCT_SHEET);
  const legalSheet = ss.getSheetByName(cfg.LEGAL_SHEET);

  if (!productSheet) {
    result.errors.push({
      type: "MISSING_PRODUCT_MASTER",
      sheet: cfg.PRODUCT_SHEET,
    });
  }

  if (!legalSheet) {
    result.errors.push({
      type: "MISSING_LEGAL_MASTER",
      sheet: cfg.LEGAL_SHEET,
    });
  }

  if (!productSheet || !legalSheet) return result;

  const productHeaderErrors = validateStage2FPriceSchemeHeadersTHR_(
    productSheet,
    cfg.PRODUCT_HEADERS,
    cfg.PRODUCT_SHEET,
  );

  const legalHeaderErrors = validateStage2FPriceSchemeHeadersTHR_(
    legalSheet,
    cfg.LEGAL_HEADERS,
    cfg.LEGAL_SHEET,
  );

  result.errors = result.errors
    .concat(productHeaderErrors)
    .concat(legalHeaderErrors);

  if (result.errors.length > 0) return result;

  const productLastRow = productSheet.getLastRow();
  if (productLastRow > 1) {
    const values = productSheet
      .getRange(2, 1, productLastRow - 1, cfg.PRODUCT_HEADERS.length)
      .getValues();

    values.forEach((row, offset) => {
      if (!rowHasStage2FPriceSchemeDataTHR_(row)) return;

      const projectId = normalizeStage2FPriceCodeTHR_(row[0]);
      const typeCode = normalizeStage2FPriceCodeTHR_(row[1]);
      const isActive = normalizeStage2FPriceBooleanTHR_(row[6]);
      const isSellable = normalizeStage2FPriceBooleanTHR_(row[7]);

      const key = projectId + "|" + typeCode;
      if (result.productsByKey[key]) {
        result.errors.push({
          type: "DUPLICATE_PRODUCT_TYPE_PARENT",
          key: key,
          rows: [result.productsByKey[key].row, offset + 2],
        });
      } else {
        result.productsByKey[key] = {
          row: offset + 2,
          projectId: projectId,
          typeCode: typeCode,
          isActive: isActive,
          isSellable: isSellable,
        };
      }
    });
  }

  const legalLastRow = legalSheet.getLastRow();
  if (legalLastRow > 1) {
    const values = legalSheet
      .getRange(2, 1, legalLastRow - 1, cfg.LEGAL_HEADERS.length)
      .getValues();

    values.forEach((row, offset) => {
      if (!rowHasStage2FPriceSchemeDataTHR_(row)) return;

      const projectId = normalizeStage2FPriceCodeTHR_(row[0]);
      const legalCode = normalizeStage2FPriceCodeTHR_(row[1]);
      const isActive = normalizeStage2FPriceBooleanTHR_(row[5]);

      const key = projectId + "|" + legalCode;
      if (result.legalByKey[key]) {
        result.errors.push({
          type: "DUPLICATE_LEGAL_PARENT",
          key: key,
          rows: [result.legalByKey[key].row, offset + 2],
        });
      } else {
        result.legalByKey[key] = {
          row: offset + 2,
          projectId: projectId,
          legalStatusCode: legalCode,
          isActive: isActive,
        };
      }
    });
  }

  return result;
}

function validateStage2FPriceSchemeSeedFkTHR_(seed, fk, errors) {
  const productKey =
    normalizeStage2FPriceCodeTHR_(seed.PROJECT_ID) +
    "|" +
    normalizeStage2FPriceCodeTHR_(seed.TYPE_CODE);

  const product = fk.productsByKey[productKey];

  if (!product) {
    errors.push({
      type: "MISSING_PRODUCT_TYPE_FK",
      priceSchemeId: seed.PRICE_SCHEME_ID,
      requiredParent: productKey,
      message: "TYPE_CODE parent belum ada di MASTER_PRODUCT_TYPE_THR.",
    });
  } else if (product.isActive !== true || product.isSellable !== true) {
    errors.push({
      type: "INACTIVE_OR_UNSELLABLE_PRODUCT_FK",
      priceSchemeId: seed.PRICE_SCHEME_ID,
      requiredParent: productKey,
    });
  }

  const legalCode = normalizeStage2FPriceCodeTHR_(seed.LEGAL_STATUS_CODE);

  // NULL/blank legalitas adalah valid untuk legacy standard scheme.
  if (!legalCode) return;

  const legalKey =
    normalizeStage2FPriceCodeTHR_(seed.PROJECT_ID) + "|" + legalCode;

  const legal = fk.legalByKey[legalKey];

  if (!legal) {
    errors.push({
      type: "MISSING_LEGAL_STATUS_FK",
      priceSchemeId: seed.PRICE_SCHEME_ID,
      requiredParent: legalKey,
      message: "LEGAL_STATUS_CODE parent belum ada di MASTER_LEGAL_STATUS_THR.",
    });
  } else if (legal.isActive !== true) {
    errors.push({
      type: "INACTIVE_LEGAL_STATUS_FK",
      priceSchemeId: seed.PRICE_SCHEME_ID,
      requiredParent: legalKey,
    });
  }
}

/**
 * =========================================================
 * BUSINESS RULES
 * =========================================================
 */

function validateStage2FPriceSchemeSeedBusinessRulesTHR_(seed, errors) {
  const cash = normalizeStage2FNullableNumberTHR_(seed.HARGA_M2_CASH);
  const dp = normalizeStage2FNullableNumberTHR_(seed.MINIMAL_DP_PERSEN);
  const fee = normalizeStage2FNullableNumberTHR_(seed.FEE_AGENCY_PERSEN);

  if (cash === null || cash <= 0) {
    errors.push({
      type: "INVALID_CASH_PRICE",
      priceSchemeId: seed.PRICE_SCHEME_ID,
      value: seed.HARGA_M2_CASH,
    });
  }

  if (dp === null || dp < 0 || dp > 1) {
    errors.push({
      type: "INVALID_MIN_DP_PERCENT",
      priceSchemeId: seed.PRICE_SCHEME_ID,
      value: seed.MINIMAL_DP_PERSEN,
    });
  }

  if (fee === null || fee < 0 || fee > 1) {
    errors.push({
      type: "INVALID_AGENCY_FEE_PERCENT",
      priceSchemeId: seed.PRICE_SCHEME_ID,
      value: seed.FEE_AGENCY_PERSEN,
    });
  }

  ["HARGA_M2_CICILAN", "SPARE_DISKON_DEV", "MINIMAL_BF"].forEach((field) => {
    const value = seed[field];

    // blank/null adalah valid. Jika terisi harus number >= 0.
    if (value === "" || value === null || value === undefined) {
      return;
    }

    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) {
      errors.push({
        type: "INVALID_OPTIONAL_NUMBER",
        priceSchemeId: seed.PRICE_SCHEME_ID,
        field: field,
        value: value,
      });
    }
  });
}

/**
 * =========================================================
 * COMPARISON
 * =========================================================
 */

function compareStage2FPriceSchemeRecordWithSeedTHR_(record, seed) {
  const expected = {
    PROJECT_ID: normalizeStage2FPriceCodeTHR_(seed.PROJECT_ID),
    PRICE_SCHEME_ID: normalizeStage2FPriceCodeTHR_(seed.PRICE_SCHEME_ID),
    DISPLAY_NAME: normalizeStage2FPriceTextTHR_(seed.DISPLAY_NAME),
    TYPE_CODE: normalizeStage2FPriceCodeTHR_(seed.TYPE_CODE),
    LEGAL_STATUS_CODE: normalizeStage2FPriceCodeTHR_(seed.LEGAL_STATUS_CODE),
    HARGA_M2_CASH: normalizeStage2FNullableNumberTHR_(seed.HARGA_M2_CASH),
    HARGA_M2_CICILAN: normalizeStage2FNullableNumberTHR_(seed.HARGA_M2_CICILAN),
    SPARE_DISKON_DEV: normalizeStage2FNullableNumberTHR_(seed.SPARE_DISKON_DEV),
    MINIMAL_BF: normalizeStage2FNullableNumberTHR_(seed.MINIMAL_BF),
    MINIMAL_DP_PERSEN: normalizeStage2FNullableNumberTHR_(
      seed.MINIMAL_DP_PERSEN,
    ),
    FEE_AGENCY_PERSEN: normalizeStage2FNullableNumberTHR_(
      seed.FEE_AGENCY_PERSEN,
    ),
    EFFECTIVE_FROM: normalizeStage2FNullableDateTHR_(seed.EFFECTIVE_FROM),
    EFFECTIVE_TO: normalizeStage2FNullableDateTHR_(seed.EFFECTIVE_TO),
    IS_ACTIVE: normalizeStage2FPriceBooleanTHR_(seed.IS_ACTIVE),
    CATATAN: normalizeStage2FPriceTextTHR_(seed.CATATAN),
  };

  const actual = {
    PROJECT_ID: record.PROJECT_ID,
    PRICE_SCHEME_ID: record.PRICE_SCHEME_ID,
    DISPLAY_NAME: record.DISPLAY_NAME,
    TYPE_CODE: record.TYPE_CODE,
    LEGAL_STATUS_CODE: record.LEGAL_STATUS_CODE,
    HARGA_M2_CASH: record.HARGA_M2_CASH,
    HARGA_M2_CICILAN: record.HARGA_M2_CICILAN,
    SPARE_DISKON_DEV: record.SPARE_DISKON_DEV,
    MINIMAL_BF: record.MINIMAL_BF,
    MINIMAL_DP_PERSEN: record.MINIMAL_DP_PERSEN,
    FEE_AGENCY_PERSEN: record.FEE_AGENCY_PERSEN,
    EFFECTIVE_FROM: record.EFFECTIVE_FROM,
    EFFECTIVE_TO: record.EFFECTIVE_TO,
    IS_ACTIVE: record.IS_ACTIVE,
    CATATAN: record.CATATAN,
  };

  const differences = [];

  Object.keys(expected).forEach((field) => {
    if (!stage2FPriceValuesEqualTHR_(actual[field], expected[field])) {
      differences.push({
        field: field,
        expected: expected[field],
        actual: actual[field],
      });
    }
  });

  return {
    matches: differences.length === 0,
    differences: differences,
  };
}

function findStage2FPriceSchemeConfirmedSeedTHR_(projectId, priceSchemeId) {
  const key = buildStage2FPriceSchemeBusinessKeyTHR_(projectId, priceSchemeId);

  return (
    STAGE_2F_PRICE_SCHEME_SEED_THR.CONFIRMED_SEEDS.find(
      (seed) =>
        buildStage2FPriceSchemeBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.PRICE_SCHEME_ID,
        ) === key,
    ) || null
  );
}

/**
 * =========================================================
 * SAFETY / HEADER / NORMALIZATION
 * =========================================================
 */

function getStage2FPriceSchemeSpreadsheetTHR_() {
  const cfg = STAGE_2F_PRICE_SCHEME_SEED_THR;

  if (
    typeof APP_CONFIG === "undefined" ||
    !APP_CONFIG ||
    !APP_CONFIG.spreadsheetId
  ) {
    throw new Error(
      "APP_CONFIG.spreadsheetId tidak tersedia. Price Scheme Seed diblokir.",
    );
  }

  const appSpreadsheetId = String(APP_CONFIG.spreadsheetId || "").trim();

  if (appSpreadsheetId !== cfg.ALLOWED_SPREADSHEET_ID) {
    throw new Error(
      "SAFETY BLOCK: APP_CONFIG bukan Staging Stage 2F. Actual=" +
        appSpreadsheetId,
    );
  }

  const ss = SpreadsheetApp.openById(cfg.ALLOWED_SPREADSHEET_ID);

  if (
    ss.getId() !== cfg.ALLOWED_SPREADSHEET_ID ||
    ss.getName() !== cfg.ALLOWED_SPREADSHEET_NAME
  ) {
    throw new Error(
      "SAFETY BLOCK: Runtime spreadsheet tidak cocok dengan whitelist Staging.",
    );
  }

  return ss;
}

function validateStage2FPriceSchemeHeadersTHR_(
  sheet,
  expectedHeaders,
  sheetName,
) {
  const actual = sheet
    .getRange(1, 1, 1, expectedHeaders.length)
    .getDisplayValues()[0]
    .map((x) => String(x || "").trim());

  const errors = [];
  const differences = [];

  expectedHeaders.forEach((header, index) => {
    if (actual[index] !== header) {
      differences.push({
        column: index + 1,
        expected: header,
        actual: actual[index],
      });
    }
  });

  if (differences.length > 0) {
    errors.push({
      type: "HEADER_MISMATCH",
      sheet: sheetName,
      differences: differences,
    });
  }

  return errors;
}

function buildStage2FPriceSchemeBusinessKeyTHR_(projectId, priceSchemeId) {
  return (
    normalizeStage2FPriceCodeTHR_(projectId) +
    "|" +
    normalizeStage2FPriceCodeTHR_(priceSchemeId)
  );
}

function buildStage2FPriceLogicalKeyTHR_(projectId, typeCode, legalStatusCode) {
  return [
    normalizeStage2FPriceCodeTHR_(projectId),
    normalizeStage2FPriceCodeTHR_(typeCode),
    normalizeStage2FPriceCodeTHR_(legalStatusCode) || "__UNCLASSIFIED__",
  ].join("|");
}

function normalizeStage2FPriceCodeTHR_(value) {
  return String(value === null || value === undefined ? "" : value)
    .trim()
    .toUpperCase();
}

function normalizeStage2FPriceTextTHR_(value) {
  return String(value === null || value === undefined ? "" : value).trim();
}

function normalizeStage2FNullableNumberTHR_(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizeStage2FNullableDateTHR_(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date && !isNaN(value.getTime())) {
    return value.getTime();
  }

  const parsed = new Date(value);
  return !isNaN(parsed.getTime()) ? parsed.getTime() : null;
}

function normalizeStage2FPriceBooleanTHR_(value) {
  if (value === true || value === false) return value;

  const text = String(value === null || value === undefined ? "" : value)
    .trim()
    .toUpperCase();

  if (text === "TRUE") return true;
  if (text === "FALSE") return false;
  return null;
}

function rowHasStage2FPriceSchemeDataTHR_(row) {
  return row.some((value) => {
    if (value instanceof Date) return true;
    return (
      String(value === null || value === undefined ? "" : value).trim() !== ""
    );
  });
}

function stage2FPriceValuesEqualTHR_(a, b) {
  if (a === null && b === null) return true;
  return a === b;
}

function formatStage2FPriceSchemeDateTimeTHR_(date) {
  return Utilities.formatDate(
    date,
    STAGE_2F_PRICE_SCHEME_SEED_THR.TIMEZONE,
    "yyyy-MM-dd HH:mm:ss",
  );
}

/**
 * =========================================================
 * STRUCTURED LOGGING
 * =========================================================
 */

function logStage2FPriceSchemeSeedTHR_(label, payload) {
  const summary = {
    label: label,
    stage: payload.stage || STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE,
    version: payload.version || STAGE_2F_PRICE_SCHEME_SEED_THR.VERSION,
    environment:
      payload.environment || STAGE_2F_PRICE_SCHEME_SEED_THR.ENVIRONMENT,
    mode: payload.mode || label,
    status: payload.status || "",
    success: payload.success !== false,
    actions: payload.actions ? payload.actions.length : undefined,
    inserted: payload.inserted ? payload.inserted.length : undefined,
    skipped: payload.skipped ? payload.skipped.length : undefined,
    reserved: payload.reserved ? payload.reserved.length : undefined,
    excluded: payload.excluded ? payload.excluded.length : undefined,
    warnings: payload.warnings ? payload.warnings.length : 0,
    conflicts: payload.conflicts ? payload.conflicts.length : 0,
    errors: payload.errors ? payload.errors.length : 0,
    spreadsheetId: payload.spreadsheetId || "",
  };

  console.log(
    "[STAGE " +
      STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE +
      "][" +
      label +
      "] " +
      JSON.stringify(summary),
  );

  if (payload.warnings && payload.warnings.length) {
    console.warn(
      "[STAGE " +
        STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE +
        "][WARNINGS] " +
        JSON.stringify(payload.warnings),
    );
  }

  if (payload.conflicts && payload.conflicts.length) {
    console.error(
      "[STAGE " +
        STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE +
        "][CONFLICTS] " +
        JSON.stringify(payload.conflicts),
    );
  }

  if (payload.errors && payload.errors.length) {
    console.error(
      "[STAGE " +
        STAGE_2F_PRICE_SCHEME_SEED_THR.STAGE +
        "][ERRORS] " +
        JSON.stringify(payload.errors),
    );
  }
}
