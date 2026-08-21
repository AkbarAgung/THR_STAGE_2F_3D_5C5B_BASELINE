/**
 * =========================================================
 * STAGE 2F.2S3 — CODE-MANAGED LEGAL STATUS SEED
 * Sistem Admin THR — Dynamic Product Architecture
 * Version: 2F.2S3-v1.0.0
 * =========================================================
 *
 * CONTRACT:
 * - STAGING ONLY.
 * - Source of truth: MASTER_LEGAL_STATUS_THR.
 * - Seed V1 hanya memasukkan Legal Status yang CONFIRMED.
 * - AJB = confirmed seed.
 * - SHM = reserved candidate; TIDAK ditulis sampai dikonfirmasi.
 * - Idempotent: existing row yang identik => SKIP.
 * - Same CODE dengan isi berbeda => CONFLICT / BLOCK.
 * - Duplicate composite key PROJECT_ID + LEGAL_STATUS_CODE => BLOCK.
 * - Tidak pernah overwrite / delete existing row secara diam-diam.
 * - Tidak menyentuh MASTER_KAVLING_THS / TRANSAKSI_BUYER_THS.
 *
 * PUBLIC FUNCTIONS:
 * 1) previewStage2FLegalStatusSeedTHR()   // READ ONLY — jalankan pertama
 * 2) applyStage2FLegalStatusSeedTHR()     // WRITE — STAGING ONLY
 * 3) verifyStage2FLegalStatusSeedTHR()    // READ ONLY
 * 4) getStage2FLegalStatusSeedStatusTHR() // READ ONLY compact status
 */

const STAGE_2F_LEGAL_STATUS_SEED_THR = Object.freeze({
  VERSION: "2F.2S3-v1.0.0",
  STAGE: "2F.2S3",
  ENVIRONMENT: "STAGING",
  PROJECT_ID: "THR",
  TIMEZONE: "Asia/Jakarta",

  // HARD SAFETY GUARD — jangan pernah ganti dengan Production ID.
  ALLOWED_SPREADSHEET_ID: "1Kjpe5Qsec62acQDF_WnW33YEfUWrgF-gh7lLRn7IFIY",
  ALLOWED_SPREADSHEET_NAME: "STAGING DB — SISTEM ADMIN THR — STAGE 2F",

  SHEET_NAME: "MASTER_LEGAL_STATUS_THR",
  HEADERS: Object.freeze([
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

  // Seed yang boleh benar-benar ditulis oleh versi ini.
  CONFIRMED_SEEDS: Object.freeze([
    Object.freeze({
      PROJECT_ID: "THR",
      LEGAL_STATUS_CODE: "AJB",
      LEGAL_STATUS_NAME: "AJB",
      DISPLAY_NAME: "AJB",
      SORT_ORDER: 10,
      IS_ACTIVE: true,
      DESCRIPTION: "Produk/unit dengan skema legalitas AJB.",
    }),
  ]),

  // Hanya dicatat di preview/status. TIDAK akan ditulis.
  RESERVED_CANDIDATES: Object.freeze([
    Object.freeze({
      PROJECT_ID: "THR",
      LEGAL_STATUS_CODE: "SHM",
      LEGAL_STATUS_NAME: "SHM",
      DISPLAY_NAME: "SHM",
      SORT_ORDER: 20,
      IS_ACTIVE: true,
      DESCRIPTION: "Produk/unit dengan skema legalitas SHM.",
      CONFIRMED: false,
      NOTE: "Reserved candidate — belum boleh di-APPLY sampai dikonfirmasi sebagai Legal Status resmi THR.",
    }),
  ]),
});

/**
 * READ ONLY.
 * Membuat seed plan tanpa menulis apa pun.
 */
function previewStage2FLegalStatusSeedTHR() {
  const ss = getStage2FLegalStatusSpreadsheetTHR_();
  const plan = buildStage2FLegalStatusSeedPlanTHR_(ss);
  logStage2FLegalStatusSeedTHR_("PREVIEW", plan);
  return plan;
}

/**
 * WRITE — STAGING ONLY.
 * Hanya INSERT row confirmed yang belum ada.
 * Tidak pernah overwrite row existing.
 */
function applyStage2FLegalStatusSeedTHR() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = getStage2FLegalStatusSpreadsheetTHR_();
    const plan = buildStage2FLegalStatusSeedPlanTHR_(ss);

    if (plan.errors.length > 0 || plan.conflicts.length > 0) {
      logStage2FLegalStatusSeedTHR_("APPLY_BLOCKED", plan);
      throw new Error(
        "STAGE 2F LEGAL STATUS SEED DIBLOKIR. errors=" +
          plan.errors.length +
          ", conflicts=" +
          plan.conflicts.length +
          ". Jalankan previewStage2FLegalStatusSeedTHR() dan review hasilnya.",
      );
    }

    const sheet = ss.getSheetByName(STAGE_2F_LEGAL_STATUS_SEED_THR.SHEET_NAME);
    if (!sheet) {
      throw new Error(
        "Sheet " +
          STAGE_2F_LEGAL_STATUS_SEED_THR.SHEET_NAME +
          " tidak ditemukan.",
      );
    }

    const result = {
      success: true,
      stage: STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE,
      version: STAGE_2F_LEGAL_STATUS_SEED_THR.VERSION,
      environment: STAGE_2F_LEGAL_STATUS_SEED_THR.ENVIRONMENT,
      mode: "APPLY",
      status: "APPLIED",
      spreadsheetId: ss.getId(),
      spreadsheetName: ss.getName(),
      generatedAt: formatStage2FLegalStatusDateTimeTHR_(new Date()),
      inserted: [],
      skipped: Array.from(plan.skipped || []),
      reserved: Array.from(plan.reserved || []),
      warnings: Array.from(plan.warnings || []),
      conflicts: [],
      errors: [],
    };

    const now = new Date();

    plan.actions.forEach((action) => {
      if (action.action !== "INSERT_CONFIRMED_SEED") return;

      const seed = findStage2FLegalStatusConfirmedSeedTHR_(
        action.projectId,
        action.legalStatusCode,
      );

      if (!seed) {
        throw new Error(
          "Internal contract error: seed tidak ditemukan untuk " +
            action.projectId +
            " / " +
            action.legalStatusCode,
        );
      }

      const targetRow = Math.max(sheet.getLastRow(), 1) + 1;
      const rowValues = [
        [
          seed.PROJECT_ID,
          seed.LEGAL_STATUS_CODE,
          seed.LEGAL_STATUS_NAME,
          seed.DISPLAY_NAME,
          seed.SORT_ORDER,
          seed.IS_ACTIVE,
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
          STAGE_2F_LEGAL_STATUS_SEED_THR.HEADERS.length,
        )
        .setValues(rowValues);

      sheet.getRange(targetRow, 8, 1, 2).setNumberFormat("yyyy-mm-dd hh:mm:ss");

      result.inserted.push({
        row: targetRow,
        projectId: seed.PROJECT_ID,
        legalStatusCode: seed.LEGAL_STATUS_CODE,
        legalStatusName: seed.LEGAL_STATUS_NAME,
      });
    });

    SpreadsheetApp.flush();

    const verify = buildStage2FLegalStatusVerifyResultTHR_(ss);
    if (!verify.success) {
      result.success = false;
      result.status = "APPLY_VERIFY_FAILED";
      result.warnings = result.warnings.concat(verify.warnings || []);
      result.conflicts = result.conflicts.concat(verify.conflicts || []);
      result.errors = result.errors.concat(verify.errors || []);
      logStage2FLegalStatusSeedTHR_("APPLY_VERIFY_FAILED", result);
      throw new Error(
        "Legal Status seed selesai ditulis tetapi verification gagal. " +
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

    logStage2FLegalStatusSeedTHR_("APPLY", result);
    return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * READ ONLY.
 * Memverifikasi Legal Status master terhadap seed contract.
 */
function verifyStage2FLegalStatusSeedTHR() {
  const ss = getStage2FLegalStatusSpreadsheetTHR_();
  const result = buildStage2FLegalStatusVerifyResultTHR_(ss);
  logStage2FLegalStatusSeedTHR_("VERIFY", result);
  return result;
}

/**
 * READ ONLY compact status.
 */
function getStage2FLegalStatusSeedStatusTHR() {
  const ss = getStage2FLegalStatusSpreadsheetTHR_();
  const plan = buildStage2FLegalStatusSeedPlanTHR_(ss);
  const verify = buildStage2FLegalStatusVerifyResultTHR_(ss);

  const status = {
    stage: STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE,
    version: STAGE_2F_LEGAL_STATUS_SEED_THR.VERSION,
    environment: STAGE_2F_LEGAL_STATUS_SEED_THR.ENVIRONMENT,
    spreadsheetId: ss.getId(),
    sheet: STAGE_2F_LEGAL_STATUS_SEED_THR.SHEET_NAME,
    planStatus: plan.status,
    verifyStatus: verify.status,
    confirmedSeeds: STAGE_2F_LEGAL_STATUS_SEED_THR.CONFIRMED_SEEDS.length,
    reservedCandidates:
      STAGE_2F_LEGAL_STATUS_SEED_THR.RESERVED_CANDIDATES.length,
    actions: plan.actions.length,
    skipped: plan.skipped.length,
    warnings: plan.warnings.length,
    conflicts: plan.conflicts.length,
    errors: plan.errors.length,
  };

  console.log(
    "[STAGE " +
      STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE +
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

function buildStage2FLegalStatusSeedPlanTHR_(ss) {
  const inspection = inspectStage2FLegalStatusMasterTHR_(ss);

  const plan = {
    success: true,
    stage: STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE,
    version: STAGE_2F_LEGAL_STATUS_SEED_THR.VERSION,
    environment: STAGE_2F_LEGAL_STATUS_SEED_THR.ENVIRONMENT,
    mode: "PREVIEW_READ_ONLY",
    status: "",
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FLegalStatusDateTimeTHR_(new Date()),
    actions: [],
    skipped: [],
    reserved: STAGE_2F_LEGAL_STATUS_SEED_THR.RESERVED_CANDIDATES.map(
      (item) => ({
        projectId: item.PROJECT_ID,
        legalStatusCode: item.LEGAL_STATUS_CODE,
        status: "RESERVED_NOT_APPLIED",
        note: item.NOTE,
      }),
    ),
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
        message: "Duplicate PROJECT_ID + LEGAL_STATUS_CODE ditemukan.",
      });
    });
  }

  STAGE_2F_LEGAL_STATUS_SEED_THR.CONFIRMED_SEEDS.forEach((seed) => {
    const key = buildStage2FLegalStatusBusinessKeyTHR_(
      seed.PROJECT_ID,
      seed.LEGAL_STATUS_CODE,
    );
    const matches = inspection.byKey[key] || [];

    if (matches.length === 0) {
      plan.actions.push({
        action: "INSERT_CONFIRMED_SEED",
        projectId: seed.PROJECT_ID,
        legalStatusCode: seed.LEGAL_STATUS_CODE,
        legalStatusName: seed.LEGAL_STATUS_NAME,
        sortOrder: seed.SORT_ORDER,
      });
      return;
    }

    if (matches.length > 1) {
      return; // Sudah dicatat sebagai duplicate conflict.
    }

    const comparison = compareStage2FLegalStatusRecordWithSeedTHR_(
      matches[0],
      seed,
    );
    if (comparison.matches) {
      plan.skipped.push({
        action: "SKIP_EXISTING_MATCH",
        row: matches[0].row,
        projectId: seed.PROJECT_ID,
        legalStatusCode: seed.LEGAL_STATUS_CODE,
        reason: "Existing row identik dengan seed contract.",
      });
      return;
    }

    plan.conflicts.push({
      type: "EXISTING_SEED_MISMATCH",
      row: matches[0].row,
      key: key,
      differences: comparison.differences,
      message:
        "LEGAL_STATUS_CODE sudah ada tetapi isinya berbeda dengan contract. Tidak akan dioverwrite.",
    });
  });

  // Unexpected existing rows tidak dihapus. Hanya warning/review.
  inspection.records.forEach((record) => {
    const key = buildStage2FLegalStatusBusinessKeyTHR_(
      record.PROJECT_ID,
      record.LEGAL_STATUS_CODE,
    );
    const isConfirmed = STAGE_2F_LEGAL_STATUS_SEED_THR.CONFIRMED_SEEDS.some(
      (seed) =>
        buildStage2FLegalStatusBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.LEGAL_STATUS_CODE,
        ) === key,
    );

    if (isConfirmed) return;

    const reserved = STAGE_2F_LEGAL_STATUS_SEED_THR.RESERVED_CANDIDATES.find(
      (item) =>
        buildStage2FLegalStatusBusinessKeyTHR_(
          item.PROJECT_ID,
          item.LEGAL_STATUS_CODE,
        ) === key,
    );

    if (reserved) {
      plan.warnings.push({
        type: "RESERVED_CANDIDATE_ALREADY_PRESENT",
        row: record.row,
        key: key,
        message:
          "Reserved candidate sudah ada di DB walau belum confirmed oleh contract. Review manual diperlukan; script tidak mengubahnya.",
      });
      return;
    }

    plan.warnings.push({
      type: "UNEXPECTED_EXISTING_CODE",
      row: record.row,
      key: key,
      message:
        "Legal Status existing tidak termasuk Seed V1. Tidak dihapus dan tidak diubah.",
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

function buildStage2FLegalStatusVerifyResultTHR_(ss) {
  const inspection = inspectStage2FLegalStatusMasterTHR_(ss);

  const result = {
    success: true,
    stage: STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE,
    version: STAGE_2F_LEGAL_STATUS_SEED_THR.VERSION,
    environment: STAGE_2F_LEGAL_STATUS_SEED_THR.ENVIRONMENT,
    mode: "VERIFY_READ_ONLY",
    status: "",
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FLegalStatusDateTimeTHR_(new Date()),
    confirmedSeedCount: STAGE_2F_LEGAL_STATUS_SEED_THR.CONFIRMED_SEEDS.length,
    matchedSeedCount: 0,
    reservedCandidateCount:
      STAGE_2F_LEGAL_STATUS_SEED_THR.RESERVED_CANDIDATES.length,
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

  STAGE_2F_LEGAL_STATUS_SEED_THR.CONFIRMED_SEEDS.forEach((seed) => {
    const key = buildStage2FLegalStatusBusinessKeyTHR_(
      seed.PROJECT_ID,
      seed.LEGAL_STATUS_CODE,
    );
    const matches = inspection.byKey[key] || [];

    if (matches.length === 0) {
      result.errors.push({
        type: "MISSING_CONFIRMED_SEED",
        key: key,
        message: "Confirmed seed belum ada di MASTER_LEGAL_STATUS_THR.",
      });
      return;
    }

    if (matches.length > 1) return;

    const comparison = compareStage2FLegalStatusRecordWithSeedTHR_(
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
    const key = buildStage2FLegalStatusBusinessKeyTHR_(
      record.PROJECT_ID,
      record.LEGAL_STATUS_CODE,
    );
    const confirmed = STAGE_2F_LEGAL_STATUS_SEED_THR.CONFIRMED_SEEDS.some(
      (seed) =>
        buildStage2FLegalStatusBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.LEGAL_STATUS_CODE,
        ) === key,
    );

    if (confirmed) return;

    result.unexpectedExistingCount += 1;

    const reserved = STAGE_2F_LEGAL_STATUS_SEED_THR.RESERVED_CANDIDATES.find(
      (item) =>
        buildStage2FLegalStatusBusinessKeyTHR_(
          item.PROJECT_ID,
          item.LEGAL_STATUS_CODE,
        ) === key,
    );

    result.warnings.push({
      type: reserved
        ? "RESERVED_CANDIDATE_PRESENT"
        : "UNEXPECTED_EXISTING_CODE",
      row: record.row,
      key: key,
      message: reserved
        ? "Reserved candidate sudah ada di DB dan belum confirmed oleh Seed V1."
        : "Legal Status existing di luar Seed V1 dipertahankan dan perlu dikelola sebagai master data terpisah.",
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

function inspectStage2FLegalStatusMasterTHR_(ss) {
  const cfg = STAGE_2F_LEGAL_STATUS_SEED_THR;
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
      message: "Header MASTER_LEGAL_STATUS_THR tidak sesuai contract 2F.2S3.",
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
      PROJECT_ID: normalizeStage2FLegalStatusCodeTHR_(row[0]),
      LEGAL_STATUS_CODE: normalizeStage2FLegalStatusCodeTHR_(row[1]),
      LEGAL_STATUS_NAME: normalizeStage2FLegalStatusTextTHR_(row[2]),
      DISPLAY_NAME: normalizeStage2FLegalStatusTextTHR_(row[3]),
      SORT_ORDER: normalizeStage2FLegalStatusIntegerTHR_(row[4]),
      IS_ACTIVE: normalizeStage2FLegalStatusBooleanTHR_(row[5]),
      DESCRIPTION: normalizeStage2FLegalStatusTextTHR_(row[6]),
      CREATED_AT: row[7],
      UPDATED_AT: row[8],
    };

    if (!record.PROJECT_ID || !record.LEGAL_STATUS_CODE) {
      result.errors.push({
        type: "INVALID_BUSINESS_KEY",
        row: record.row,
        projectId: record.PROJECT_ID,
        legalStatusCode: record.LEGAL_STATUS_CODE,
        message:
          "Existing Legal Status row wajib memiliki PROJECT_ID dan LEGAL_STATUS_CODE.",
      });
    }

    result.records.push(record);

    const key = buildStage2FLegalStatusBusinessKeyTHR_(
      record.PROJECT_ID,
      record.LEGAL_STATUS_CODE,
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

function compareStage2FLegalStatusRecordWithSeedTHR_(record, seed) {
  const expected = {
    PROJECT_ID: normalizeStage2FLegalStatusCodeTHR_(seed.PROJECT_ID),
    LEGAL_STATUS_CODE: normalizeStage2FLegalStatusCodeTHR_(
      seed.LEGAL_STATUS_CODE,
    ),
    LEGAL_STATUS_NAME: normalizeStage2FLegalStatusTextTHR_(
      seed.LEGAL_STATUS_NAME,
    ),
    DISPLAY_NAME: normalizeStage2FLegalStatusTextTHR_(seed.DISPLAY_NAME),
    SORT_ORDER: normalizeStage2FLegalStatusIntegerTHR_(seed.SORT_ORDER),
    IS_ACTIVE: normalizeStage2FLegalStatusBooleanTHR_(seed.IS_ACTIVE),
    DESCRIPTION: normalizeStage2FLegalStatusTextTHR_(seed.DESCRIPTION),
  };

  const actual = {
    PROJECT_ID: record.PROJECT_ID,
    LEGAL_STATUS_CODE: record.LEGAL_STATUS_CODE,
    LEGAL_STATUS_NAME: record.LEGAL_STATUS_NAME,
    DISPLAY_NAME: record.DISPLAY_NAME,
    SORT_ORDER: record.SORT_ORDER,
    IS_ACTIVE: record.IS_ACTIVE,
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

function findStage2FLegalStatusConfirmedSeedTHR_(projectId, legalStatusCode) {
  const key = buildStage2FLegalStatusBusinessKeyTHR_(
    projectId,
    legalStatusCode,
  );
  return (
    STAGE_2F_LEGAL_STATUS_SEED_THR.CONFIRMED_SEEDS.find(
      (seed) =>
        buildStage2FLegalStatusBusinessKeyTHR_(
          seed.PROJECT_ID,
          seed.LEGAL_STATUS_CODE,
        ) === key,
    ) || null
  );
}

/**
 * =========================================================
 * INTERNAL — SAFETY / NORMALIZATION / LOGGING
 * =========================================================
 */

function getStage2FLegalStatusSpreadsheetTHR_() {
  const cfg = STAGE_2F_LEGAL_STATUS_SEED_THR;

  if (
    typeof APP_CONFIG === "undefined" ||
    !APP_CONFIG ||
    !APP_CONFIG.spreadsheetId
  ) {
    throw new Error(
      "APP_CONFIG.spreadsheetId tidak tersedia. Legal Status Seed diblokir.",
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

function buildStage2FLegalStatusBusinessKeyTHR_(projectId, legalStatusCode) {
  return (
    normalizeStage2FLegalStatusCodeTHR_(projectId) +
    "|" +
    normalizeStage2FLegalStatusCodeTHR_(legalStatusCode)
  );
}

function normalizeStage2FLegalStatusCodeTHR_(value) {
  return String(value === null || value === undefined ? "" : value)
    .trim()
    .toUpperCase();
}

function normalizeStage2FLegalStatusTextTHR_(value) {
  return String(value === null || value === undefined ? "" : value).trim();
}

function normalizeStage2FLegalStatusIntegerTHR_(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : null;
}

function normalizeStage2FLegalStatusBooleanTHR_(value) {
  if (value === true || value === false) return value;

  const text = String(value === null || value === undefined ? "" : value)
    .trim()
    .toUpperCase();

  if (text === "TRUE") return true;
  if (text === "FALSE") return false;
  return null;
}

function formatStage2FLegalStatusDateTimeTHR_(date) {
  return Utilities.formatDate(
    date,
    STAGE_2F_LEGAL_STATUS_SEED_THR.TIMEZONE,
    "yyyy-MM-dd HH:mm:ss",
  );
}

function logStage2FLegalStatusSeedTHR_(label, payload) {
  const summary = {
    label: label,
    stage: payload.stage || STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE,
    version: payload.version || STAGE_2F_LEGAL_STATUS_SEED_THR.VERSION,
    environment:
      payload.environment || STAGE_2F_LEGAL_STATUS_SEED_THR.ENVIRONMENT,
    mode: payload.mode || label,
    status: payload.status || "",
    success: payload.success !== false,
    actions: payload.actions ? payload.actions.length : undefined,
    inserted: payload.inserted ? payload.inserted.length : undefined,
    skipped: payload.skipped ? payload.skipped.length : undefined,
    reserved: payload.reserved ? payload.reserved.length : undefined,
    warnings: payload.warnings ? payload.warnings.length : 0,
    conflicts: payload.conflicts ? payload.conflicts.length : 0,
    errors: payload.errors ? payload.errors.length : 0,
    spreadsheetId: payload.spreadsheetId || "",
  };

  console.log(
    "[STAGE " +
      STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE +
      "][" +
      label +
      "] " +
      JSON.stringify(summary),
  );

  if (payload.warnings && payload.warnings.length) {
    console.warn(
      "[STAGE " +
        STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE +
        "][WARNINGS] " +
        JSON.stringify(payload.warnings),
    );
  }

  if (payload.conflicts && payload.conflicts.length) {
    console.error(
      "[STAGE " +
        STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE +
        "][CONFLICTS] " +
        JSON.stringify(payload.conflicts),
    );
  }

  if (payload.errors && payload.errors.length) {
    console.error(
      "[STAGE " +
        STAGE_2F_LEGAL_STATUS_SEED_THR.STAGE +
        "][ERRORS] " +
        JSON.stringify(payload.errors),
    );
  }
}
