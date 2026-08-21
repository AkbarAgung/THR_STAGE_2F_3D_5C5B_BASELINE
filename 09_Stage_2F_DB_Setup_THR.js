/**
 * =========================================================
 * STAGE 2F.2S1 — CODE-MANAGED DATABASE SCHEMA SETUP
 * Sistem Admin THR — Dynamic Product Architecture
 * Version: 2F.2S1-v1.0.0
 * =========================================================
 *
 * SCOPE:
 * - STAGING ONLY.
 * - Membuat 3 master baru (jika belum ada).
 * - Menambahkan kolom Stage 2F ke MASTER_KAVLING_THS dan
 *   TRANSAKSI_BUYER_THS secara additive.
 * - TIDAK memetakan/mengubah nilai data existing.
 * - TIDAK mengisi Product Type / Legalitas / Price Scheme.
 * - TIDAK mengubah harga, transaksi, buyer, finance, agency,
 *   status kavling, atau historical log existing.
 *
 * PUBLIC FUNCTIONS:
 * 1) previewStage2FDbSetupTHR()   // READ ONLY — jalankan pertama
 * 2) applyStage2FDbSetupTHR()     // WRITE — STAGING ONLY
 * 3) verifyStage2FDbSetupTHR()    // READ ONLY
 * 4) getStage2FDbSetupStatusTHR() // READ ONLY compact status
 */

const STAGE_2F_DB_SETUP_THR = Object.freeze({
  VERSION: "2F.2S1-v1.0.0",
  STAGE: "2F.2S1",
  ENVIRONMENT: "STAGING",
  TIMEZONE: "Asia/Jakarta",

  // HARD SAFETY GUARD — JANGAN ganti dengan Production ID.
  ALLOWED_SPREADSHEET_ID: "1Kjpe5Qsec62acQDF_WnW33YEfUWrgF-gh7lLRn7IFIY",
  ALLOWED_SPREADSHEET_NAME: "STAGING DB — SISTEM ADMIN THR — STAGE 2F",

  NEW_MASTER_SHEETS: Object.freeze([
    Object.freeze({
      name: "MASTER_PRODUCT_TYPE_THR",
      headers: Object.freeze([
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
    }),
    Object.freeze({
      name: "MASTER_LEGAL_STATUS_THR",
      headers: Object.freeze([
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
    }),
    Object.freeze({
      name: "MASTER_PRICE_SCHEME_THR",
      headers: Object.freeze([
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
    }),
  ]),

  EXISTING_SHEET_EXTENSIONS: Object.freeze([
    Object.freeze({
      name: "MASTER_KAVLING_THS",
      requiredHeader: "ID_KAVLING",
      appendHeaders: Object.freeze([
        "UNIT_KIND",
        "TYPE_CODE",
        "TYPE_NAME",
        "LEGAL_STATUS_CODE",
        "PRICE_SCHEME_ID",
        "STAGE2F_MIGRATION_STATUS",
        "STAGE2F_MIGRATED_AT",
      ]),
    }),
    Object.freeze({
      name: "TRANSAKSI_BUYER_THS",
      requiredHeader: "ID_TRANSAKSI",
      appendHeaders: Object.freeze([
        "UNIT_KIND_SNAPSHOT",
        "TYPE_CODE_SNAPSHOT",
        "TYPE_NAME_SNAPSHOT",
        "LEGAL_STATUS_CODE_SNAPSHOT",
        "LEGAL_STATUS_NAME_SNAPSHOT",
        "PRICE_SCHEME_ID_SNAPSHOT",
        "HARGA_M2_MASTER_SNAPSHOT",
        "HARGA_CASH_DASAR_SNAPSHOT",
        "STAGE2F_SNAPSHOT_STATUS",
        "STAGE2F_SNAPSHOT_AT",
      ]),
    }),
  ]),
});

/**
 * READ ONLY.
 * Membuat execution plan tanpa menulis apa pun.
 */
function previewStage2FDbSetupTHR() {
  const ss = getStage2FDbSetupSpreadsheetTHR_();
  const plan = buildStage2FDbSetupPlanTHR_(ss);
  logStage2FDbSetupTHR_("PREVIEW", plan);
  return plan;
}

/**
 * WRITE — STAGING ONLY.
 * Hanya menjalankan plan jika tidak ada conflict/error.
 */
function applyStage2FDbSetupTHR() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = getStage2FDbSetupSpreadsheetTHR_();
    const beforePlan = buildStage2FDbSetupPlanTHR_(ss);

    if (beforePlan.errors.length > 0 || beforePlan.conflicts.length > 0) {
      logStage2FDbSetupTHR_("APPLY_BLOCKED", beforePlan);
      throw new Error(
        "STAGE 2F DB SETUP DIBLOKIR. errors=" +
          beforePlan.errors.length +
          ", conflicts=" +
          beforePlan.conflicts.length +
          ". Jalankan previewStage2FDbSetupTHR() dan review hasilnya.",
      );
    }

    const result = {
      success: true,
      stage: STAGE_2F_DB_SETUP_THR.STAGE,
      version: STAGE_2F_DB_SETUP_THR.VERSION,
      mode: "APPLY",
      environment: STAGE_2F_DB_SETUP_THR.ENVIRONMENT,
      spreadsheetId: ss.getId(),
      spreadsheetName: ss.getName(),
      generatedAt: formatStage2FDbDateTimeTHR_(new Date()),
      actionsExecuted: [],
      skipped: [],
      warnings: [],
      errors: [],
      integrity: {
        existingSheets: {},
      },
    };

    // Snapshot data-row count existing BEFORE schema write.
    STAGE_2F_DB_SETUP_THR.EXISTING_SHEET_EXTENSIONS.forEach((cfg) => {
      const state = inspectStage2FExistingSheetTHR_(ss, cfg);
      result.integrity.existingSheets[cfg.name] = {
        headerRow: state.headerRow,
        dataRowCountBefore: state.dataRowCount,
        dataRowCountAfter: null,
      };
    });

    // 1) Create/initialize new master sheets.
    STAGE_2F_DB_SETUP_THR.NEW_MASTER_SHEETS.forEach((cfg) => {
      const state = inspectStage2FNewMasterSheetTHR_(ss, cfg);

      if (state.status === "MISSING") {
        createStage2FMasterSheetTHR_(ss, cfg);
        result.actionsExecuted.push({
          action: "CREATE_SHEET",
          sheet: cfg.name,
          columns: cfg.headers.length,
        });
        return;
      }

      if (state.status === "EMPTY") {
        initializeStage2FMasterSheetHeadersTHR_(state.sheet, cfg);
        result.actionsExecuted.push({
          action: "INITIALIZE_HEADERS",
          sheet: cfg.name,
          columns: cfg.headers.length,
        });
        return;
      }

      result.skipped.push({
        action: "SKIP_MASTER",
        sheet: cfg.name,
        reason: "Schema sudah sesuai.",
      });
    });

    // 2) Append Stage 2F headers to existing tables.
    STAGE_2F_DB_SETUP_THR.EXISTING_SHEET_EXTENSIONS.forEach((cfg) => {
      const state = inspectStage2FExistingSheetTHR_(ss, cfg);

      if (state.extensionStatus === "ABSENT") {
        appendStage2FHeadersTHR_(
          state.sheet,
          state.headerRow,
          state.rightmostHeaderColumn,
          cfg.appendHeaders,
        );
        result.actionsExecuted.push({
          action: "APPEND_HEADERS",
          sheet: cfg.name,
          startColumn: state.rightmostHeaderColumn + 1,
          addedHeaders: Array.from(cfg.appendHeaders),
        });
        return;
      }

      result.skipped.push({
        action: "SKIP_EXTENSION",
        sheet: cfg.name,
        reason: "Kolom Stage 2F sudah lengkap dan berurutan.",
      });
    });

    SpreadsheetApp.flush();

    // Verify row count unchanged on existing sheets.
    STAGE_2F_DB_SETUP_THR.EXISTING_SHEET_EXTENSIONS.forEach((cfg) => {
      const afterState = inspectStage2FExistingSheetTHR_(ss, cfg);
      const item = result.integrity.existingSheets[cfg.name];
      item.dataRowCountAfter = afterState.dataRowCount;
      item.rowCountUnchanged =
        item.dataRowCountBefore === item.dataRowCountAfter;

      if (!item.rowCountUnchanged) {
        result.errors.push(
          cfg.name +
            " data row count berubah: before=" +
            item.dataRowCountBefore +
            ", after=" +
            item.dataRowCountAfter,
        );
      }
    });

    const verification = verifyStage2FDbSetupTHR_();
    result.verification = verification;

    if (!verification.success || result.errors.length > 0) {
      result.success = false;
    }

    logStage2FDbSetupTHR_("APPLY", result);
    return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * READ ONLY.
 * Memastikan schema Stage 2F.2S1 sudah lengkap dan existing rows tetap ada.
 */
function verifyStage2FDbSetupTHR() {
  const result = verifyStage2FDbSetupTHR_();
  logStage2FDbSetupTHR_("VERIFY", result);
  return result;
}

/**
 * READ ONLY compact status.
 */
function getStage2FDbSetupStatusTHR() {
  const ss = getStage2FDbSetupSpreadsheetTHR_();
  const plan = buildStage2FDbSetupPlanTHR_(ss);
  const verification = verifyStage2FDbSetupTHR_();

  const result = {
    stage: STAGE_2F_DB_SETUP_THR.STAGE,
    version: STAGE_2F_DB_SETUP_THR.VERSION,
    environment: STAGE_2F_DB_SETUP_THR.ENVIRONMENT,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    planStatus: plan.status,
    canApply: plan.canApply,
    ready: verification.success,
    plannedActions: plan.actions.length,
    warningCount: plan.warnings.length,
    conflictCount: plan.conflicts.length,
    errorCount: plan.errors.length,
  };

  logStage2FDbSetupTHR_("STATUS", result);
  return result;
}

// =========================================================
// PLAN / INSPECTION
// =========================================================

function buildStage2FDbSetupPlanTHR_(ss) {
  const plan = {
    success: true,
    stage: STAGE_2F_DB_SETUP_THR.STAGE,
    version: STAGE_2F_DB_SETUP_THR.VERSION,
    mode: "PREVIEW_READ_ONLY",
    environment: STAGE_2F_DB_SETUP_THR.ENVIRONMENT,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FDbDateTimeTHR_(new Date()),
    actions: [],
    skipped: [],
    warnings: [],
    conflicts: [],
    errors: [],
    currentState: {
      newMasterSheets: {},
      existingSheets: {},
    },
  };

  STAGE_2F_DB_SETUP_THR.NEW_MASTER_SHEETS.forEach((cfg) => {
    const state = inspectStage2FNewMasterSheetTHR_(ss, cfg);
    plan.currentState.newMasterSheets[cfg.name] =
      compactStage2FMasterStateTHR_(state);

    if (state.status === "MISSING") {
      plan.actions.push({
        action: "CREATE_SHEET",
        sheet: cfg.name,
        headers: Array.from(cfg.headers),
      });
      return;
    }

    if (state.status === "EMPTY") {
      plan.actions.push({
        action: "INITIALIZE_HEADERS",
        sheet: cfg.name,
        headers: Array.from(cfg.headers),
      });
      return;
    }

    if (state.status === "READY") {
      plan.skipped.push({
        action: "SKIP_MASTER",
        sheet: cfg.name,
        reason: "Schema sudah sesuai.",
      });
      return;
    }

    plan.conflicts.push({
      sheet: cfg.name,
      reason: "Sheet sudah ada tetapi header tidak sesuai contract Stage 2F.",
      currentHeaders: state.currentHeaders,
      expectedHeaders: Array.from(cfg.headers),
    });
  });

  STAGE_2F_DB_SETUP_THR.EXISTING_SHEET_EXTENSIONS.forEach((cfg) => {
    const state = inspectStage2FExistingSheetTHR_(ss, cfg);
    plan.currentState.existingSheets[cfg.name] =
      compactStage2FExistingStateTHR_(state);

    if (!state.exists) {
      plan.errors.push("Sheet existing tidak ditemukan: " + cfg.name);
      return;
    }

    if (state.headerRow < 1) {
      plan.errors.push(
        "Header " + cfg.requiredHeader + " tidak ditemukan di " + cfg.name,
      );
      return;
    }

    if (state.duplicateNormalizedHeaders.length > 0) {
      plan.errors.push(
        cfg.name +
          " memiliki duplicate normalized header: " +
          state.duplicateNormalizedHeaders.join(", "),
      );
      return;
    }

    if (state.extensionStatus === "ABSENT") {
      plan.actions.push({
        action: "APPEND_HEADERS",
        sheet: cfg.name,
        headerRow: state.headerRow,
        startColumn: state.rightmostHeaderColumn + 1,
        headers: Array.from(cfg.appendHeaders),
        dataRowCountWillRemain: state.dataRowCount,
      });
      return;
    }

    if (state.extensionStatus === "READY") {
      plan.skipped.push({
        action: "SKIP_EXTENSION",
        sheet: cfg.name,
        reason: "Kolom Stage 2F sudah lengkap dan berurutan.",
      });
      return;
    }

    plan.conflicts.push({
      sheet: cfg.name,
      reason: state.extensionReason,
      foundTargetHeaders: state.foundTargetHeaders,
      expectedHeaders: Array.from(cfg.appendHeaders),
    });
  });

  plan.success = plan.errors.length === 0 && plan.conflicts.length === 0;
  plan.canApply = plan.success;

  if (!plan.success) {
    plan.status = "BLOCKED";
  } else if (plan.actions.length === 0) {
    plan.status = "ALREADY_APPLIED";
  } else {
    plan.status = "READY_TO_APPLY";
  }

  return plan;
}

function inspectStage2FNewMasterSheetTHR_(ss, cfg) {
  const sheet = ss.getSheetByName(cfg.name);
  if (!sheet) {
    return {
      status: "MISSING",
      sheet: null,
      currentHeaders: [],
    };
  }

  const maxCols = sheet.getMaxColumns();
  const row1 = sheet.getRange(1, 1, 1, maxCols).getValues()[0];
  const currentHeaders = trimRightStage2FHeadersTHR_(row1);

  if (currentHeaders.length === 0) {
    return {
      status: "EMPTY",
      sheet: sheet,
      currentHeaders: [],
    };
  }

  const currentNorm = currentHeaders.map(normalizeStage2FDbHeaderTHR_);
  const expectedNorm = Array.from(cfg.headers).map(
    normalizeStage2FDbHeaderTHR_,
  );
  const exact = arraysEqualStage2FTHR_(currentNorm, expectedNorm);

  return {
    status: exact ? "READY" : "CONFLICT",
    sheet: sheet,
    currentHeaders: currentHeaders,
  };
}

function inspectStage2FExistingSheetTHR_(ss, cfg) {
  const sheet = ss.getSheetByName(cfg.name);
  if (!sheet) {
    return {
      exists: false,
      sheet: null,
      headerRow: -1,
      dataRowCount: 0,
      rightmostHeaderColumn: 0,
      duplicateNormalizedHeaders: [],
      extensionStatus: "CONFLICT",
      extensionReason: "Sheet tidak ditemukan.",
      foundTargetHeaders: [],
    };
  }

  const headerRow = findStage2FDbHeaderRowTHR_(sheet, cfg.requiredHeader);
  if (headerRow < 1) {
    return {
      exists: true,
      sheet: sheet,
      headerRow: -1,
      dataRowCount: 0,
      rightmostHeaderColumn: 0,
      duplicateNormalizedHeaders: [],
      extensionStatus: "CONFLICT",
      extensionReason: "Required header tidak ditemukan.",
      foundTargetHeaders: [],
    };
  }

  const maxCols = sheet.getMaxColumns();
  const rawHeaders = sheet.getRange(headerRow, 1, 1, maxCols).getValues()[0];
  const rightmostHeaderColumn =
    findRightmostStage2FHeaderColumnTHR_(rawHeaders);
  const headers = rawHeaders.slice(0, rightmostHeaderColumn);
  const normalizedHeaders = headers.map(normalizeStage2FDbHeaderTHR_);
  const duplicates = findStage2FDuplicateStringsTHR_(
    normalizedHeaders.filter(Boolean),
  );

  const targetHeaders = Array.from(cfg.appendHeaders);
  const targetNorm = targetHeaders.map(normalizeStage2FDbHeaderTHR_);
  const present = targetNorm.filter((header) =>
    normalizedHeaders.includes(header),
  );

  let extensionStatus = "ABSENT";
  let extensionReason = "Belum ada kolom Stage 2F.";

  if (present.length === targetNorm.length) {
    const positions = targetNorm.map((header) =>
      normalizedHeaders.indexOf(header),
    );
    const contiguous = positions.every((pos, idx) => {
      if (idx === 0) return true;
      return pos === positions[idx - 1] + 1;
    });
    const ordered = positions.every((pos) => pos >= 0);

    if (ordered && contiguous) {
      extensionStatus = "READY";
      extensionReason = "Kolom Stage 2F lengkap dan berurutan.";
    } else {
      extensionStatus = "PARTIAL_CONFLICT";
      extensionReason =
        "Semua target header ada tetapi tidak berada dalam urutan/kelompok yang sesuai contract.";
    }
  } else if (present.length > 0) {
    extensionStatus = "PARTIAL_CONFLICT";
    extensionReason =
      "Sebagian kolom Stage 2F sudah ada. Setup tidak akan menebak/menyisipkan otomatis.";
  }

  const lastRow = sheet.getLastRow();
  const dataRowCount = Math.max(0, lastRow - headerRow);

  return {
    exists: true,
    sheet: sheet,
    headerRow: headerRow,
    dataRowCount: dataRowCount,
    rightmostHeaderColumn: rightmostHeaderColumn,
    normalizedHeaders: normalizedHeaders,
    duplicateNormalizedHeaders: duplicates,
    extensionStatus: extensionStatus,
    extensionReason: extensionReason,
    foundTargetHeaders: present,
  };
}

// =========================================================
// WRITE HELPERS — NEW SCHEMA ONLY
// =========================================================

function createStage2FMasterSheetTHR_(ss, cfg) {
  const sheet = ss.insertSheet(cfg.name);
  initializeStage2FMasterSheetHeadersTHR_(sheet, cfg);
  return sheet;
}

function initializeStage2FMasterSheetHeadersTHR_(sheet, cfg) {
  ensureStage2FSheetColumnCapacityTHR_(sheet, cfg.headers.length);
  const range = sheet.getRange(1, 1, 1, cfg.headers.length);
  range.setValues([Array.from(cfg.headers)]);
  styleStage2FNewHeaderRangeTHR_(range);
  sheet.setFrozenRows(1);
}

function appendStage2FHeadersTHR_(
  sheet,
  headerRow,
  rightmostHeaderColumn,
  headers,
) {
  const startColumn = rightmostHeaderColumn + 1;
  const endColumn = startColumn + headers.length - 1;
  ensureStage2FSheetColumnCapacityTHR_(sheet, endColumn);

  const range = sheet.getRange(headerRow, startColumn, 1, headers.length);
  range.setValues([Array.from(headers)]);
  styleStage2FNewHeaderRangeTHR_(range);
}

function ensureStage2FSheetColumnCapacityTHR_(sheet, requiredColumns) {
  const maxColumns = sheet.getMaxColumns();
  if (requiredColumns <= maxColumns) return;
  sheet.insertColumnsAfter(maxColumns, requiredColumns - maxColumns);
}

function styleStage2FNewHeaderRangeTHR_(range) {
  range
    .setFontWeight("bold")
    .setBackground("#173F5F")
    .setFontColor("#FFFFFF")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");
}

// =========================================================
// VERIFY
// =========================================================

function verifyStage2FDbSetupTHR_() {
  const ss = getStage2FDbSetupSpreadsheetTHR_();
  const result = {
    success: true,
    stage: STAGE_2F_DB_SETUP_THR.STAGE,
    version: STAGE_2F_DB_SETUP_THR.VERSION,
    mode: "VERIFY_READ_ONLY",
    environment: STAGE_2F_DB_SETUP_THR.ENVIRONMENT,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FDbDateTimeTHR_(new Date()),
    checks: [],
    warnings: [],
    errors: [],
  };

  STAGE_2F_DB_SETUP_THR.NEW_MASTER_SHEETS.forEach((cfg) => {
    const state = inspectStage2FNewMasterSheetTHR_(ss, cfg);
    const pass = state.status === "READY";
    result.checks.push({
      check: "MASTER_SCHEMA",
      sheet: cfg.name,
      status: pass ? "PASS" : "FAIL",
      currentStatus: state.status,
    });

    if (!pass) {
      result.errors.push(cfg.name + " belum sesuai schema Stage 2F.");
    }
  });

  STAGE_2F_DB_SETUP_THR.EXISTING_SHEET_EXTENSIONS.forEach((cfg) => {
    const state = inspectStage2FExistingSheetTHR_(ss, cfg);
    const pass =
      state.exists &&
      state.headerRow > 0 &&
      state.duplicateNormalizedHeaders.length === 0 &&
      state.extensionStatus === "READY";

    result.checks.push({
      check: "EXISTING_EXTENSION",
      sheet: cfg.name,
      status: pass ? "PASS" : "FAIL",
      headerRow: state.headerRow,
      dataRowCount: state.dataRowCount,
      extensionStatus: state.extensionStatus,
    });

    if (!pass) {
      result.errors.push(
        cfg.name +
          " extension belum valid: " +
          (state.extensionReason || "unknown"),
      );
    }
  });

  result.success = result.errors.length === 0;
  result.status = result.success ? "PASS" : "FAIL";
  return result;
}

// =========================================================
// SAFETY / GENERIC HELPERS
// =========================================================

function getStage2FDbSetupSpreadsheetTHR_() {
  if (typeof APP_CONFIG === "undefined" || !APP_CONFIG.spreadsheetId) {
    throw new Error(
      "STAGE 2F SETUP DIBLOKIR: APP_CONFIG.spreadsheetId tidak tersedia.",
    );
  }

  if (
    String(APP_CONFIG.spreadsheetId).trim() !==
    STAGE_2F_DB_SETUP_THR.ALLOWED_SPREADSHEET_ID
  ) {
    throw new Error(
      "STAGE 2F SETUP DIBLOKIR: APP_CONFIG bukan Staging DB yang diizinkan. Current=" +
        APP_CONFIG.spreadsheetId,
    );
  }

  const ss = SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);

  if (ss.getId() !== STAGE_2F_DB_SETUP_THR.ALLOWED_SPREADSHEET_ID) {
    throw new Error("STAGE 2F SETUP DIBLOKIR: Spreadsheet ID mismatch.");
  }

  if (ss.getName() !== STAGE_2F_DB_SETUP_THR.ALLOWED_SPREADSHEET_NAME) {
    throw new Error(
      "STAGE 2F SETUP DIBLOKIR: Nama spreadsheet staging tidak sesuai. Current=" +
        ss.getName(),
    );
  }

  return ss;
}

function findStage2FDbHeaderRowTHR_(sheet, requiredHeader) {
  const lastRow = Math.max(1, Math.min(sheet.getLastRow(), 20));
  const lastCol = Math.max(1, sheet.getLastColumn());
  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const target = normalizeStage2FDbHeaderTHR_(requiredHeader);

  for (let r = 0; r < values.length; r++) {
    const rowNorm = values[r].map(normalizeStage2FDbHeaderTHR_);
    if (rowNorm.includes(target)) return r + 1;
  }
  return -1;
}

function findRightmostStage2FHeaderColumnTHR_(rowValues) {
  for (let i = rowValues.length - 1; i >= 0; i--) {
    if (normalizeStage2FDbHeaderTHR_(rowValues[i])) return i + 1;
  }
  return 0;
}

function trimRightStage2FHeadersTHR_(rowValues) {
  const rightmost = findRightmostStage2FHeaderColumnTHR_(rowValues);
  return rowValues
    .slice(0, rightmost)
    .map((value) => String(value || "").trim());
}

function normalizeStage2FDbHeaderTHR_(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_")
    .replace(/\n/g, "_")
    .replace(/__+/g, "_");
}

function findStage2FDuplicateStringsTHR_(values) {
  const counts = {};
  values.forEach((value) => {
    counts[value] = (counts[value] || 0) + 1;
  });
  return Object.keys(counts).filter((key) => counts[key] > 1);
}

function arraysEqualStage2FTHR_(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function compactStage2FMasterStateTHR_(state) {
  return {
    status: state.status,
    currentHeaders: state.currentHeaders || [],
  };
}

function compactStage2FExistingStateTHR_(state) {
  return {
    exists: state.exists,
    headerRow: state.headerRow,
    dataRowCount: state.dataRowCount,
    rightmostHeaderColumn: state.rightmostHeaderColumn,
    extensionStatus: state.extensionStatus,
    extensionReason: state.extensionReason,
    foundTargetHeaders: state.foundTargetHeaders,
    duplicateNormalizedHeaders: state.duplicateNormalizedHeaders,
  };
}

function formatStage2FDbDateTimeTHR_(date) {
  return Utilities.formatDate(
    date,
    STAGE_2F_DB_SETUP_THR.TIMEZONE,
    "yyyy-MM-dd HH:mm:ss",
  );
}

function logStage2FDbSetupTHR_(label, payload) {
  const summary = {
    label: label,
    stage: payload.stage || STAGE_2F_DB_SETUP_THR.STAGE,
    version: payload.version || STAGE_2F_DB_SETUP_THR.VERSION,
    environment: payload.environment || STAGE_2F_DB_SETUP_THR.ENVIRONMENT,
    mode: payload.mode || "",
    status: payload.status || payload.planStatus || "",
    success: typeof payload.success === "boolean" ? payload.success : undefined,
    actions:
      payload.actionsExecuted && Array.isArray(payload.actionsExecuted)
        ? payload.actionsExecuted.length
        : payload.actions && Array.isArray(payload.actions)
          ? payload.actions.length
          : undefined,
    skipped:
      payload.skipped && Array.isArray(payload.skipped)
        ? payload.skipped.length
        : undefined,
    warnings:
      payload.warnings && Array.isArray(payload.warnings)
        ? payload.warnings.length
        : undefined,
    conflicts:
      payload.conflicts && Array.isArray(payload.conflicts)
        ? payload.conflicts.length
        : undefined,
    errors:
      payload.errors && Array.isArray(payload.errors)
        ? payload.errors.length
        : undefined,
    spreadsheetId: payload.spreadsheetId || "",
  };

  console.log(
    "[STAGE " +
      STAGE_2F_DB_SETUP_THR.STAGE +
      "][" +
      label +
      "] " +
      JSON.stringify(summary),
  );

  if (payload.conflicts && payload.conflicts.length) {
    console.warn(
      "[STAGE " +
        STAGE_2F_DB_SETUP_THR.STAGE +
        "][CONFLICTS] " +
        JSON.stringify(payload.conflicts),
    );
  }

  if (payload.errors && payload.errors.length) {
    console.error(
      "[STAGE " +
        STAGE_2F_DB_SETUP_THR.STAGE +
        "][ERRORS] " +
        JSON.stringify(payload.errors),
    );
  }
}
