/**
 * =========================================================
 * STAGE 2F.2S2 — CODE-MANAGED PRODUCT TYPE SEED
 * Sistem Admin THR — Dynamic Product Architecture
 * Version: 2F.2S2-v1.0.0
 * =========================================================
 *
 * CONTRACT:
 * - STAGING ONLY.
 * - Source of truth: MASTER_PRODUCT_TYPE_THR.
 * - Seed V1 memasukkan 6 Product Type confirmed:
 *   SUP, PRE, DIA, GLD, SLV, BRZ.
 * - NUP BUKAN Product Type dan TIDAK ditulis ke master ini.
 * - Idempotent: existing row identik => SKIP.
 * - Same CODE dengan isi berbeda => CONFLICT / BLOCK.
 * - Duplicate composite key PROJECT_ID + TYPE_CODE => BLOCK.
 * - Tidak pernah overwrite / delete existing row secara diam-diam.
 * - Tidak menyentuh MASTER_KAVLING_THS / TRANSAKSI_BUYER_THS.
 * - COLOR_TOKEN dibiarkan kosong sampai UI color contract dikonfirmasi.
 *
 * PUBLIC FUNCTIONS:
 * 1) previewStage2FProductTypeSeedTHR()   // READ ONLY — jalankan pertama
 * 2) applyStage2FProductTypeSeedTHR()     // WRITE — STAGING ONLY
 * 3) verifyStage2FProductTypeSeedTHR()    // READ ONLY
 * 4) getStage2FProductTypeSeedStatusTHR() // READ ONLY compact status
 */

const STAGE_2F_PRODUCT_TYPE_SEED_THR = Object.freeze({
  VERSION: "2F.2S2-v1.0.0",
  STAGE: "2F.2S2",
  ENVIRONMENT: "STAGING",
  PROJECT_ID: "THR",
  TIMEZONE: "Asia/Jakarta",

  // HARD SAFETY GUARD — jangan pernah ganti dengan Production ID.
  ALLOWED_SPREADSHEET_ID: "1Kjpe5Qsec62acQDF_WnW33YEfUWrgF-gh7lLRn7IFIY",
  ALLOWED_SPREADSHEET_NAME: "STAGING DB — SISTEM ADMIN THR — STAGE 2F",

  SHEET_NAME: "MASTER_PRODUCT_TYPE_THR",
  HEADERS: Object.freeze([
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

  CONFIRMED_SEEDS: Object.freeze([
    Object.freeze({
      PROJECT_ID: "THR",
      TYPE_CODE: "SUP",
      TYPE_NAME: "Superior",
      DISPLAY_NAME: "Superior",
      SORT_ORDER: 10,
      COLOR_TOKEN: "",
      IS_ACTIVE: true,
      IS_SELLABLE: true,
      DESCRIPTION: "Product Type Superior untuk project The Hanami Rivera.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      TYPE_CODE: "PRE",
      TYPE_NAME: "Premium",
      DISPLAY_NAME: "Premium",
      SORT_ORDER: 20,
      COLOR_TOKEN: "",
      IS_ACTIVE: true,
      IS_SELLABLE: true,
      DESCRIPTION: "Product Type Premium untuk project The Hanami Rivera.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      TYPE_CODE: "DIA",
      TYPE_NAME: "Diamond",
      DISPLAY_NAME: "Diamond",
      SORT_ORDER: 30,
      COLOR_TOKEN: "",
      IS_ACTIVE: true,
      IS_SELLABLE: true,
      DESCRIPTION: "Product Type Diamond untuk project The Hanami Rivera.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      TYPE_CODE: "GLD",
      TYPE_NAME: "Gold",
      DISPLAY_NAME: "Gold",
      SORT_ORDER: 40,
      COLOR_TOKEN: "",
      IS_ACTIVE: true,
      IS_SELLABLE: true,
      DESCRIPTION: "Product Type Gold untuk project The Hanami Rivera.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      TYPE_CODE: "SLV",
      TYPE_NAME: "Silver",
      DISPLAY_NAME: "Silver",
      SORT_ORDER: 50,
      COLOR_TOKEN: "",
      IS_ACTIVE: true,
      IS_SELLABLE: true,
      DESCRIPTION: "Product Type Silver untuk project The Hanami Rivera.",
    }),
    Object.freeze({
      PROJECT_ID: "THR",
      TYPE_CODE: "BRZ",
      TYPE_NAME: "Bronze",
      DISPLAY_NAME: "Bronze",
      SORT_ORDER: 60,
      COLOR_TOKEN: "",
      IS_ACTIVE: true,
      IS_SELLABLE: true,
      DESCRIPTION: "Product Type Bronze untuk project The Hanami Rivera.",
    }),
  ]),

  // Dicatat untuk audit saja. Tidak akan pernah ditulis oleh seed ini.
  EXCLUDED_ITEMS: Object.freeze([
    Object.freeze({
      CODE: "NUP",
      STATUS: "EXCLUDED_NOT_PRODUCT_TYPE",
      NOTE: "NUP adalah sales/pre-booking instrument (UNIT_KIND=NUP), bukan Product Type kavling.",
    }),
  ]),
});

/**
 * READ ONLY.
 * Membuat seed plan tanpa menulis apa pun.
 */
function previewStage2FProductTypeSeedTHR() {
  const ss = getStage2FProductTypeSpreadsheetTHR_();
  const plan = buildStage2FProductTypeSeedPlanTHR_(ss);
  logStage2FProductTypeSeedTHR_("PREVIEW", plan);
  return plan;
}

/**
 * WRITE — STAGING ONLY.
 * Hanya INSERT confirmed seed yang belum ada.
 * Tidak pernah overwrite row existing.
 */
function applyStage2FProductTypeSeedTHR() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = getStage2FProductTypeSpreadsheetTHR_();
    const plan = buildStage2FProductTypeSeedPlanTHR_(ss);

    if (plan.errors.length > 0 || plan.conflicts.length > 0) {
      logStage2FProductTypeSeedTHR_("APPLY_BLOCKED", plan);
      throw new Error(
        "STAGE 2F PRODUCT TYPE SEED DIBLOKIR. errors=" +
          plan.errors.length +
          ", conflicts=" +
          plan.conflicts.length +
          ". Jalankan previewStage2FProductTypeSeedTHR() dan review hasilnya.",
      );
    }

    const sheet = ss.getSheetByName(STAGE_2F_PRODUCT_TYPE_SEED_THR.SHEET_NAME);
    if (!sheet) {
      throw new Error(
        "Sheet " +
          STAGE_2F_PRODUCT_TYPE_SEED_THR.SHEET_NAME +
          " tidak ditemukan.",
      );
    }

    const result = {
      success: true,
      stage: STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE,
      version: STAGE_2F_PRODUCT_TYPE_SEED_THR.VERSION,
      environment: STAGE_2F_PRODUCT_TYPE_SEED_THR.ENVIRONMENT,
      mode: "APPLY",
      status: "APPLIED",
      spreadsheetId: ss.getId(),
      spreadsheetName: ss.getName(),
      generatedAt: formatStage2FProductTypeDateTimeTHR_(new Date()),
      inserted: [],
      skipped: Array.from(plan.skipped || []),
      excluded: Array.from(plan.excluded || []),
      warnings: Array.from(plan.warnings || []),
      conflicts: [],
      errors: [],
    };

    const now = new Date();

    plan.actions.forEach((action) => {
      if (action.action !== "INSERT_CONFIRMED_SEED") return;

      const seed = findStage2FProductTypeConfirmedSeedTHR_(
        action.projectId,
        action.typeCode,
      );

      if (!seed) {
        throw new Error(
          "Internal contract error: seed tidak ditemukan untuk " +
            action.projectId +
            " / " +
            action.typeCode,
        );
      }

      const targetRow = Math.max(sheet.getLastRow(), 1) + 1;
      const rowValues = [
        [
          seed.PROJECT_ID,
          seed.TYPE_CODE,
          seed.TYPE_NAME,
          seed.DISPLAY_NAME,
          seed.SORT_ORDER,
          seed.COLOR_TOKEN,
          seed.IS_ACTIVE,
          seed.IS_SELLABLE,
          seed.DESCRIPTION,
          now,
          now,
        ],
      ];

      sheet
        .getRange(
          targetRow,
          1,
          1,
          STAGE_2F_PRODUCT_TYPE_SEED_THR.HEADERS.length,
        )
        .setValues(rowValues);

      sheet
        .getRange(targetRow, 10, 1, 2)
        .setNumberFormat("yyyy-mm-dd hh:mm:ss");

      result.inserted.push({
        row: targetRow,
        projectId: seed.PROJECT_ID,
        typeCode: seed.TYPE_CODE,
        typeName: seed.TYPE_NAME,
      });
    });

    SpreadsheetApp.flush();

    const verify = buildStage2FProductTypeVerifyResultTHR_(ss);

    if (!verify.success) {
      result.success = false;
      result.status = "APPLY_VERIFY_FAILED";
      result.warnings = result.warnings.concat(verify.warnings || []);
      result.conflicts = result.conflicts.concat(verify.conflicts || []);
      result.errors = result.errors.concat(verify.errors || []);

      logStage2FProductTypeSeedTHR_("APPLY_VERIFY_FAILED", result);

      throw new Error(
        "Product Type seed selesai ditulis tetapi verification gagal. " +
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
    };

    logStage2FProductTypeSeedTHR_("APPLY", result);
    return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * READ ONLY.
 * Memverifikasi Product Type master terhadap seed contract.
 */
function verifyStage2FProductTypeSeedTHR() {
  const ss = getStage2FProductTypeSpreadsheetTHR_();
  const result = buildStage2FProductTypeVerifyResultTHR_(ss);
  logStage2FProductTypeSeedTHR_("VERIFY", result);
  return result;
}

/**
 * READ ONLY — compact status.
 */
function getStage2FProductTypeSeedStatusTHR() {
  const ss = getStage2FProductTypeSpreadsheetTHR_();
  const plan = buildStage2FProductTypeSeedPlanTHR_(ss);
  const verify = buildStage2FProductTypeVerifyResultTHR_(ss);

  const status = {
    stage: STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE,
    version: STAGE_2F_PRODUCT_TYPE_SEED_THR.VERSION,
    environment: STAGE_2F_PRODUCT_TYPE_SEED_THR.ENVIRONMENT,
    spreadsheetId: ss.getId(),
    sheet: STAGE_2F_PRODUCT_TYPE_SEED_THR.SHEET_NAME,
    planStatus: plan.status,
    verifyStatus: verify.status,
    confirmedSeeds: STAGE_2F_PRODUCT_TYPE_SEED_THR.CONFIRMED_SEEDS.length,
    excludedItems: STAGE_2F_PRODUCT_TYPE_SEED_THR.EXCLUDED_ITEMS.length,
    actions: plan.actions.length,
    skipped: plan.skipped.length,
    warnings: plan.warnings.length,
    conflicts: plan.conflicts.length,
    errors: plan.errors.length,
  };

  console.log(
    "[STAGE " +
      STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE +
      "][STATUS] " +
      JSON.stringify(status),
  );

  return status;
}

/**
 * =========================================================
 * INTERNAL — PLAN / VERIFY
 * =========================================================
 */

function buildStage2FProductTypeSeedPlanTHR_(ss) {
  const inspection = inspectStage2FProductTypeMasterTHR_(ss);

  const plan = {
    success: true,
    stage: STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE,
    version: STAGE_2F_PRODUCT_TYPE_SEED_THR.VERSION,
    environment: STAGE_2F_PRODUCT_TYPE_SEED_THR.ENVIRONMENT,
    mode: "PREVIEW_READ_ONLY",
    status: "",
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FProductTypeDateTimeTHR_(new Date()),
    actions: [],
    skipped: [],
    excluded: STAGE_2F_PRODUCT_TYPE_SEED_THR.EXCLUDED_ITEMS.map((item) => ({
      code: item.CODE,
      status: item.STATUS,
      note: item.NOTE,
    })),
    warnings: [],
    conflicts: [],
    errors: [],
    existingRowCount: inspection.records.length,
  };

  if (inspection.errors.length > 0) {
    plan.errors = plan.errors.concat(inspection.errors);
  }

  if (inspection.duplicates.length > 0) {
    inspection.duplicates.forEach((dup) => {
      plan.conflicts.push({
        type: "DUPLICATE_BUSINESS_KEY",
        key: dup.key,
        rows: dup.rows,
        message: "Duplicate PROJECT_ID + TYPE_CODE ditemukan.",
      });
    });
  }

  STAGE_2F_PRODUCT_TYPE_SEED_THR.CONFIRMED_SEEDS.forEach((seed) => {
    const key = buildStage2FProductTypeBusinessKeyTHR_(
      seed.PROJECT_ID,
      seed.TYPE_CODE,
    );
    const matches = inspection.byKey[key] || [];

    if (matches.length === 0) {
      plan.actions.push({
        action: "INSERT_CONFIRMED_SEED",
        projectId: seed.PROJECT_ID,
        typeCode: seed.TYPE_CODE,
        typeName: seed.TYPE_NAME,
        sortOrder: seed.SORT_ORDER,
      });
      return;
    }

    if (matches.length > 1) {
      return; // duplicate sudah masuk conflicts
    }

    const comparison = compareStage2FProductTypeRecordWithSeedTHR_(
      matches[0],
      seed,
    );

    if (comparison.matches) {
      plan.skipped.push({
        action: "SKIP_EXISTING_MATCH",
        row: matches[0].row,
        projectId: seed.PROJECT_ID,
        typeCode: seed.TYPE_CODE,
        reason: "Existing row identik dengan Product Type Seed Contract.",
      });
      return;
    }

    plan.conflicts.push({
      type: "EXISTING_SEED_MISMATCH",
      row: matches[0].row,
      key: key,
      differences: comparison.differences,
      message:
        "TYPE_CODE sudah ada tetapi isinya berbeda dengan contract. Tidak akan dioverwrite.",
    });
  });

  // Existing row di luar Seed V1 tidak dihapus.
  inspection.records.forEach((record) => {
    const key = buildStage2FProductTypeBusinessKeyTHR_(
      record.PROJECT_ID,
      record.TYPE_CODE,
    );

    const isConfirmed = STAGE_2F_PRODUCT_TYPE_SEED_THR.CONFIRMED_SEEDS.some(
      (seed) =>
        buildStage2FProductTypeBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.TYPE_CODE,
        ) === key,
    );

    if (isConfirmed) return;

    if (normalizeStage2FProductTypeCodeTHR_(record.TYPE_CODE) === "NUP") {
      plan.warnings.push({
        type: "NUP_PRESENT_AS_PRODUCT_TYPE",
        row: record.row,
        key: key,
        message:
          "NUP ditemukan di MASTER_PRODUCT_TYPE_THR. Contract Stage 2F menetapkan NUP bukan Product Type; script tidak menghapusnya dan meminta review.",
      });
      return;
    }

    plan.warnings.push({
      type: "UNEXPECTED_EXISTING_CODE",
      row: record.row,
      key: key,
      message:
        "Product Type existing di luar Seed V1 dipertahankan dan tidak diubah.",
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

function buildStage2FProductTypeVerifyResultTHR_(ss) {
  const inspection = inspectStage2FProductTypeMasterTHR_(ss);

  const result = {
    success: true,
    stage: STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE,
    version: STAGE_2F_PRODUCT_TYPE_SEED_THR.VERSION,
    environment: STAGE_2F_PRODUCT_TYPE_SEED_THR.ENVIRONMENT,
    mode: "VERIFY_READ_ONLY",
    status: "",
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FProductTypeDateTimeTHR_(new Date()),
    confirmedSeedCount: STAGE_2F_PRODUCT_TYPE_SEED_THR.CONFIRMED_SEEDS.length,
    matchedSeedCount: 0,
    excludedItemCount: STAGE_2F_PRODUCT_TYPE_SEED_THR.EXCLUDED_ITEMS.length,
    unexpectedExistingCount: 0,
    warnings: [],
    conflicts: [],
    errors: [],
  };

  if (inspection.errors.length > 0) {
    result.errors = result.errors.concat(inspection.errors);
  }

  if (inspection.duplicates.length > 0) {
    inspection.duplicates.forEach((dup) => {
      result.conflicts.push({
        type: "DUPLICATE_BUSINESS_KEY",
        key: dup.key,
        rows: dup.rows,
      });
    });
  }

  STAGE_2F_PRODUCT_TYPE_SEED_THR.CONFIRMED_SEEDS.forEach((seed) => {
    const key = buildStage2FProductTypeBusinessKeyTHR_(
      seed.PROJECT_ID,
      seed.TYPE_CODE,
    );

    const matches = inspection.byKey[key] || [];

    if (matches.length === 0) {
      result.errors.push({
        type: "MISSING_CONFIRMED_SEED",
        key: key,
        message: "Confirmed Product Type seed belum ada di master.",
      });
      return;
    }

    if (matches.length > 1) return;

    const comparison = compareStage2FProductTypeRecordWithSeedTHR_(
      matches[0],
      seed,
    );

    if (!comparison.matches) {
      result.conflicts.push({
        type: "CONFIRMED_SEED_MISMATCH",
        row: matches[0].row,
        key: key,
        differences: comparison.differences,
      });
      return;
    }

    result.matchedSeedCount += 1;
  });

  inspection.records.forEach((record) => {
    const key = buildStage2FProductTypeBusinessKeyTHR_(
      record.PROJECT_ID,
      record.TYPE_CODE,
    );

    const confirmed = STAGE_2F_PRODUCT_TYPE_SEED_THR.CONFIRMED_SEEDS.some(
      (seed) =>
        buildStage2FProductTypeBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.TYPE_CODE,
        ) === key,
    );

    if (confirmed) return;

    result.unexpectedExistingCount += 1;

    const isNup =
      normalizeStage2FProductTypeCodeTHR_(record.TYPE_CODE) === "NUP";

    result.warnings.push({
      type: isNup ? "NUP_PRESENT_AS_PRODUCT_TYPE" : "UNEXPECTED_EXISTING_CODE",
      row: record.row,
      key: key,
      message: isNup
        ? "NUP ada di Product Type Master padahal contract menetapkannya sebagai non-Product Type."
        : "Product Type existing di luar Seed V1 dipertahankan.",
    });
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
 * INTERNAL — INSPECTION / COMPARISON
 * =========================================================
 */

function inspectStage2FProductTypeMasterTHR_(ss) {
  const cfg = STAGE_2F_PRODUCT_TYPE_SEED_THR;

  const result = {
    sheet: null,
    headerMatches: false,
    records: [],
    byKey: {},
    duplicates: [],
    errors: [],
  };

  const sheet = ss.getSheetByName(cfg.SHEET_NAME);

  if (!sheet) {
    result.errors.push({
      type: "MISSING_SHEET",
      sheet: cfg.SHEET_NAME,
      message: "Jalankan dan LOCK 2F.2S1 Schema Setup lebih dulu.",
    });
    return result;
  }

  result.sheet = sheet;

  const actualHeaders = sheet
    .getRange(1, 1, 1, cfg.HEADERS.length)
    .getDisplayValues()[0]
    .map((value) => String(value || "").trim());

  const expectedHeaders = Array.from(cfg.HEADERS);
  const headerDifferences = [];

  expectedHeaders.forEach((header, index) => {
    if (actualHeaders[index] !== header) {
      headerDifferences.push({
        column: index + 1,
        expected: header,
        actual: actualHeaders[index],
      });
    }
  });

  if (headerDifferences.length > 0) {
    result.errors.push({
      type: "HEADER_MISMATCH",
      sheet: cfg.SHEET_NAME,
      differences: headerDifferences,
      message: "Header MASTER_PRODUCT_TYPE_THR tidak sesuai contract 2F.2S2.",
    });
    return result;
  }

  result.headerMatches = true;

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return result;

  const values = sheet
    .getRange(2, 1, lastRow - 1, cfg.HEADERS.length)
    .getValues();

  values.forEach((row, offset) => {
    const hasData = row.some((value) => {
      if (value instanceof Date) return true;
      return (
        String(value === null || value === undefined ? "" : value).trim() !== ""
      );
    });

    if (!hasData) return;

    const record = {
      row: offset + 2,
      PROJECT_ID: normalizeStage2FProductTypeCodeTHR_(row[0]),
      TYPE_CODE: normalizeStage2FProductTypeCodeTHR_(row[1]),
      TYPE_NAME: normalizeStage2FProductTypeTextTHR_(row[2]),
      DISPLAY_NAME: normalizeStage2FProductTypeTextTHR_(row[3]),
      SORT_ORDER: normalizeStage2FProductTypeIntegerTHR_(row[4]),
      COLOR_TOKEN: normalizeStage2FProductTypeTextTHR_(row[5]),
      IS_ACTIVE: normalizeStage2FProductTypeBooleanTHR_(row[6]),
      IS_SELLABLE: normalizeStage2FProductTypeBooleanTHR_(row[7]),
      DESCRIPTION: normalizeStage2FProductTypeTextTHR_(row[8]),
      CREATED_AT: row[9],
      UPDATED_AT: row[10],
    };

    if (!record.PROJECT_ID || !record.TYPE_CODE) {
      result.errors.push({
        type: "INVALID_BUSINESS_KEY",
        row: record.row,
        projectId: record.PROJECT_ID,
        typeCode: record.TYPE_CODE,
        message:
          "Existing Product Type row wajib memiliki PROJECT_ID dan TYPE_CODE.",
      });
    }

    if (
      record.SORT_ORDER === null ||
      record.IS_ACTIVE === null ||
      record.IS_SELLABLE === null
    ) {
      result.errors.push({
        type: "INVALID_REQUIRED_VALUE",
        row: record.row,
        message:
          "SORT_ORDER, IS_ACTIVE, dan IS_SELLABLE harus valid pada Product Type row.",
      });
    }

    result.records.push(record);

    const key = buildStage2FProductTypeBusinessKeyTHR_(
      record.PROJECT_ID,
      record.TYPE_CODE,
    );

    if (!result.byKey[key]) result.byKey[key] = [];
    result.byKey[key].push(record);
  });

  Object.keys(result.byKey).forEach((key) => {
    if (result.byKey[key].length > 1) {
      result.duplicates.push({
        key: key,
        rows: result.byKey[key].map((record) => record.row),
      });
    }
  });

  return result;
}

function compareStage2FProductTypeRecordWithSeedTHR_(record, seed) {
  const expected = {
    PROJECT_ID: normalizeStage2FProductTypeCodeTHR_(seed.PROJECT_ID),
    TYPE_CODE: normalizeStage2FProductTypeCodeTHR_(seed.TYPE_CODE),
    TYPE_NAME: normalizeStage2FProductTypeTextTHR_(seed.TYPE_NAME),
    DISPLAY_NAME: normalizeStage2FProductTypeTextTHR_(seed.DISPLAY_NAME),
    SORT_ORDER: normalizeStage2FProductTypeIntegerTHR_(seed.SORT_ORDER),
    COLOR_TOKEN: normalizeStage2FProductTypeTextTHR_(seed.COLOR_TOKEN),
    IS_ACTIVE: normalizeStage2FProductTypeBooleanTHR_(seed.IS_ACTIVE),
    IS_SELLABLE: normalizeStage2FProductTypeBooleanTHR_(seed.IS_SELLABLE),
    DESCRIPTION: normalizeStage2FProductTypeTextTHR_(seed.DESCRIPTION),
  };

  const actual = {
    PROJECT_ID: record.PROJECT_ID,
    TYPE_CODE: record.TYPE_CODE,
    TYPE_NAME: record.TYPE_NAME,
    DISPLAY_NAME: record.DISPLAY_NAME,
    SORT_ORDER: record.SORT_ORDER,
    COLOR_TOKEN: record.COLOR_TOKEN,
    IS_ACTIVE: record.IS_ACTIVE,
    IS_SELLABLE: record.IS_SELLABLE,
    DESCRIPTION: record.DESCRIPTION,
  };

  const differences = [];

  Object.keys(expected).forEach((field) => {
    if (actual[field] !== expected[field]) {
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

function findStage2FProductTypeConfirmedSeedTHR_(projectId, typeCode) {
  const key = buildStage2FProductTypeBusinessKeyTHR_(projectId, typeCode);

  return (
    STAGE_2F_PRODUCT_TYPE_SEED_THR.CONFIRMED_SEEDS.find(
      (seed) =>
        buildStage2FProductTypeBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.TYPE_CODE,
        ) === key,
    ) || null
  );
}

/**
 * =========================================================
 * INTERNAL — SAFETY / NORMALIZATION / LOGGING
 * =========================================================
 */

function getStage2FProductTypeSpreadsheetTHR_() {
  const cfg = STAGE_2F_PRODUCT_TYPE_SEED_THR;

  if (
    typeof APP_CONFIG === "undefined" ||
    !APP_CONFIG ||
    !APP_CONFIG.spreadsheetId
  ) {
    throw new Error(
      "APP_CONFIG.spreadsheetId tidak tersedia. Product Type Seed diblokir.",
    );
  }

  const appSpreadsheetId = String(APP_CONFIG.spreadsheetId || "").trim();

  if (appSpreadsheetId !== cfg.ALLOWED_SPREADSHEET_ID) {
    throw new Error(
      "SAFETY BLOCK: APP_CONFIG menunjuk ke spreadsheet yang bukan Staging Stage 2F. " +
        "Actual=" +
        appSpreadsheetId,
    );
  }

  const ss = SpreadsheetApp.openById(cfg.ALLOWED_SPREADSHEET_ID);

  if (ss.getId() !== cfg.ALLOWED_SPREADSHEET_ID) {
    throw new Error(
      "SAFETY BLOCK: Spreadsheet ID runtime tidak cocok dengan whitelist Staging.",
    );
  }

  if (ss.getName() !== cfg.ALLOWED_SPREADSHEET_NAME) {
    throw new Error(
      "SAFETY BLOCK: Nama spreadsheet runtime tidak cocok. Expected='" +
        cfg.ALLOWED_SPREADSHEET_NAME +
        "', actual='" +
        ss.getName() +
        "'.",
    );
  }

  return ss;
}

function buildStage2FProductTypeBusinessKeyTHR_(projectId, typeCode) {
  return (
    normalizeStage2FProductTypeCodeTHR_(projectId) +
    "|" +
    normalizeStage2FProductTypeCodeTHR_(typeCode)
  );
}

function normalizeStage2FProductTypeCodeTHR_(value) {
  return String(value === null || value === undefined ? "" : value)
    .trim()
    .toUpperCase();
}

function normalizeStage2FProductTypeTextTHR_(value) {
  return String(value === null || value === undefined ? "" : value).trim();
}

function normalizeStage2FProductTypeIntegerTHR_(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : null;
}

function normalizeStage2FProductTypeBooleanTHR_(value) {
  if (value === true || value === false) return value;

  const text = String(value === null || value === undefined ? "" : value)
    .trim()
    .toUpperCase();

  if (text === "TRUE") return true;
  if (text === "FALSE") return false;
  return null;
}

function formatStage2FProductTypeDateTimeTHR_(date) {
  return Utilities.formatDate(
    date,
    STAGE_2F_PRODUCT_TYPE_SEED_THR.TIMEZONE,
    "yyyy-MM-dd HH:mm:ss",
  );
}

function logStage2FProductTypeSeedTHR_(label, payload) {
  const summary = {
    label: label,
    stage: payload.stage || STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE,
    version: payload.version || STAGE_2F_PRODUCT_TYPE_SEED_THR.VERSION,
    environment:
      payload.environment || STAGE_2F_PRODUCT_TYPE_SEED_THR.ENVIRONMENT,
    mode: payload.mode || label,
    status: payload.status || "",
    success: payload.success !== false,
    actions: payload.actions ? payload.actions.length : undefined,
    inserted: payload.inserted ? payload.inserted.length : undefined,
    skipped: payload.skipped ? payload.skipped.length : undefined,
    excluded: payload.excluded ? payload.excluded.length : undefined,
    warnings: payload.warnings ? payload.warnings.length : 0,
    conflicts: payload.conflicts ? payload.conflicts.length : 0,
    errors: payload.errors ? payload.errors.length : 0,
    spreadsheetId: payload.spreadsheetId || "",
  };

  console.log(
    "[STAGE " +
      STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE +
      "][" +
      label +
      "] " +
      JSON.stringify(summary),
  );

  if (payload.warnings && payload.warnings.length) {
    console.warn(
      "[STAGE " +
        STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE +
        "][WARNINGS] " +
        JSON.stringify(payload.warnings),
    );
  }

  if (payload.conflicts && payload.conflicts.length) {
    console.error(
      "[STAGE " +
        STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE +
        "][CONFLICTS] " +
        JSON.stringify(payload.conflicts),
    );
  }

  if (payload.errors && payload.errors.length) {
    console.error(
      "[STAGE " +
        STAGE_2F_PRODUCT_TYPE_SEED_THR.STAGE +
        "][ERRORS] " +
        JSON.stringify(payload.errors),
    );
  }
}
