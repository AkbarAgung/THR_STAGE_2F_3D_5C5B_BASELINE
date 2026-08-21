/**
 * STAGE 2F.2S5A–2F.2S5D — LEGACY MASTER KAVLING MAPPING
 * DIAGNOSTIC + CONTROLLED APPLY + INDEPENDENT VERIFY
 * Staging Only
 * Mapping Engine: 2F.2S5A-v1.0.0
 * Controlled Apply: 2F.2S5C-v1.0.0
 * Independent Verify: 2F.2S5D-v1.0.0
 *
 * NUP = Presales Selection Right / Hak Pilih Buyer.
 *
 * WRITE SCOPE LOCK:
 * - APPLY hanya boleh menulis MASTER_KAVLING_THS kolom X:AD.
 * - Legacy columns A:W tidak pernah ditulis oleh migration ini.
 * - 108 Physical Kavling => normalized product/legal/price mapping.
 * - 150 NUP => Presales Selection Right / Hak Pilih Buyer.
 * - Tidak ada rename ID_PROJECT / ID_KAVLING.
 * - Tidak ada partial migration.
 */

const STAGE2F_S5A_THR = Object.freeze({
  stage: "2F.2S5A",
  version: "2F.2S5A-v1.0.0",
  spreadsheetId: "1Kjpe5Qsec62acQDF_WnW33YEfUWrgF-gh7lLRn7IFIY",
  spreadsheetName: "STAGING DB — SISTEM ADMIN THR — STAGE 2F",
  masterSheet: "MASTER_KAVLING_THS",
  headerRow: 4,
  productSheet: "MASTER_PRODUCT_TYPE_THR",
  legalSheet: "MASTER_LEGAL_STATUS_THR",
  priceSheet: "MASTER_PRICE_SCHEME_THR",
  projectId: "THR",
  sampleLimit: 25,

  matrix: Object.freeze([
    {
      type: "DIAMOND",
      price: 1350000,
      unitKind: "KAVLING",
      typeCode: "DIA",
      typeName: "Diamond",
      legal: "",
      scheme: "DIA_STD_001",
    },
    {
      type: "GOLD",
      price: 1250000,
      unitKind: "KAVLING",
      typeCode: "GLD",
      typeName: "Gold",
      legal: "",
      scheme: "GLD_STD_001",
    },
    {
      type: "SILVER",
      price: 1050000,
      unitKind: "KAVLING",
      typeCode: "SLV",
      typeName: "Silver",
      legal: "",
      scheme: "SLV_STD_001",
    },
    {
      type: "BRONZE",
      price: 950000,
      unitKind: "KAVLING",
      typeCode: "BRZ",
      typeName: "Bronze",
      legal: "",
      scheme: "BRZ_STD_001",
    },
    {
      type: "GOLD",
      price: 2000000,
      unitKind: "KAVLING",
      typeCode: "GLD",
      typeName: "Gold",
      legal: "AJB",
      scheme: "GLD_AJB_001",
    },
    {
      type: "SILVER",
      price: 1800000,
      unitKind: "KAVLING",
      typeCode: "SLV",
      typeName: "Silver",
      legal: "AJB",
      scheme: "SLV_AJB_001",
    },
  ]),
});

function previewStage2FLegacyKavlingMappingTHR() {
  const ss = getStage2FS5ASpreadsheetTHR_();
  const payload = buildStage2FS5ADiagnosticTHR_(ss);
  logStage2FS5ATHR_("PREVIEW", payload);
  return payload;
}

function getStage2FLegacyKavlingMappingStatusTHR() {
  const ss = getStage2FS5ASpreadsheetTHR_();
  const p = buildStage2FS5ADiagnosticTHR_(ss);
  const out = {
    stage: p.stage,
    version: p.version,
    environment: "STAGING",
    mode: "STATUS_READ_ONLY",
    status: p.status,
    success: p.success,
    scannedRows: p.summary.scannedRows,
    physicalKavling: p.summary.physicalKavling,
    nupPresalesRights: p.summary.nupPresalesRights,
    autoMappable: p.summary.autoMappable,
    nupPresalesCompat: p.summary.nupPresalesCompat,
    reviewRequired: p.summary.reviewRequired,
    alreadyMappedMatch: p.summary.alreadyMappedMatch,
    warnings: p.warnings.length,
    conflicts: p.conflicts.length,
    errors: p.errors.length,
    spreadsheetId: ss.getId(),
  };
  console.log("[STAGE 2F.2S5A][STATUS] " + JSON.stringify(out));
  return out;
}

function buildStage2FS5ADiagnosticTHR_(ss) {
  const result = {
    stage: STAGE2F_S5A_THR.stage,
    version: STAGE2F_S5A_THR.version,
    environment: "STAGING",
    mode: "PREVIEW_READ_ONLY",
    status: "",
    success: true,
    spreadsheetId: ss.getId(),
    summary: {
      scannedRows: 0,
      physicalKavling: 0,
      nupPresalesRights: 0,
      autoMappable: 0,
      nupPresalesCompat: 0,
      reviewRequired: 0,
      alreadyMappedMatch: 0,
      existingStage2FBlank: 0,
      existingStage2FPopulated: 0,
    },
    breakdownByPriceScheme: {},
    breakdownByLegacyType: {},
    breakdownByCandidateStatus: {},
    reviewRequiredRows: [],
    sampleAutoMappable: [],
    sampleNupPresalesCompat: [],
    warnings: [],
    conflicts: [],
    errors: [],
  };

  const parents = inspectStage2FS5AParentsTHR_(ss);
  const master = inspectStage2FS5AMasterTHR_(ss);
  result.errors.push(...parents.errors, ...master.errors);

  if (result.errors.length) {
    result.success = false;
    result.status = "FAIL";
    return result;
  }

  master.records.forEach((r) => {
    const c = classifyStage2FS5ARowTHR_(r, parents);

    result.summary.scannedRows++;
    incStage2FS5A_(result.breakdownByLegacyType, r.legacyType || "(BLANK)");
    incStage2FS5A_(result.breakdownByCandidateStatus, c.status);

    if (c.unitKind === "NUP") result.summary.nupPresalesRights++;
    if (c.unitKind === "KAVLING") result.summary.physicalKavling++;

    if (r.stage2fAnyPopulated) result.summary.existingStage2FPopulated++;
    else result.summary.existingStage2FBlank++;

    if (c.priceSchemeId)
      incStage2FS5A_(result.breakdownByPriceScheme, c.priceSchemeId);

    if (c.status === "AUTO_MAPPABLE") {
      result.summary.autoMappable++;
      pushSampleStage2FS5A_(result.sampleAutoMappable, detailStage2FS5A_(r, c));
    } else if (c.status === "NUP_PRESALES_COMPAT") {
      result.summary.nupPresalesCompat++;
      pushSampleStage2FS5A_(
        result.sampleNupPresalesCompat,
        detailStage2FS5A_(r, c),
      );
    } else if (c.status === "ALREADY_MAPPED_MATCH") {
      result.summary.alreadyMappedMatch++;
    } else if (c.status === "REVIEW_REQUIRED") {
      result.summary.reviewRequired++;
      result.reviewRequiredRows.push(detailStage2FS5A_(r, c));
    }

    if (c.warnings.length) result.warnings.push(...c.warnings);
    if (c.conflicts.length) result.conflicts.push(...c.conflicts);
    if (c.errors.length) result.errors.push(...c.errors);
  });

  if (
    result.summary.physicalKavling + result.summary.nupPresalesRights !==
    result.summary.scannedRows
  ) {
    result.errors.push({
      type: "DOMAIN_RECONCILIATION_FAILED",
      scannedRows: result.summary.scannedRows,
      physicalKavling: result.summary.physicalKavling,
      nupPresalesRights: result.summary.nupPresalesRights,
    });
  }

  result.success = result.errors.length === 0 && result.conflicts.length === 0;
  if (!result.success) result.status = "FAIL";
  else if (result.summary.reviewRequired > 0)
    result.status = "PASS_WITH_REVIEW_REQUIRED";
  else if (result.warnings.length > 0) result.status = "PASS_WITH_WARNING";
  else result.status = "PASS";

  return result;
}

function classifyStage2FS5ARowTHR_(r, parents) {
  const c = {
    status: "",
    unitKind: "",
    typeCode: "",
    typeName: "",
    legalStatusCode: "",
    priceSchemeId: "",
    migrationStatusCandidate: "",
    reasons: [],
    warnings: [],
    conflicts: [],
    errors: [],
  };

  if (isStage2FS5ANupTHR_(r)) {
    c.unitKind = "NUP";
    c.migrationStatusCandidate = "NUP_PRESALES_COMPAT";
    c.reasons.push(
      "NUP = Presales Selection Right / Hak Pilih Buyer; bukan physical inventory.",
    );

    const existing = compareStage2FS5AExistingTHR_(r, c);
    if (existing.conflicts.length) {
      c.status = "REVIEW_REQUIRED";
      c.conflicts.push(...existing.conflicts);
      return c;
    }

    c.status = existing.exact ? "ALREADY_MAPPED_MATCH" : "NUP_PRESALES_COMPAT";
    return c;
  }

  c.unitKind = "KAVLING";

  const rule = STAGE2F_S5A_THR.matrix.find(
    (x) =>
      x.type === r.legacyType && Number(x.price) === Number(r.legacyCashPrice),
  );

  if (!rule) {
    c.status = "REVIEW_REQUIRED";
    c.migrationStatusCandidate = "REVIEW_REQUIRED";
    c.reasons.push(
      "Tidak ada exact mapping untuk kombinasi TYPE + HARGA_M2_CASH.",
    );
    return c;
  }

  c.typeCode = rule.typeCode;
  c.typeName = rule.typeName;
  c.legalStatusCode = rule.legal;
  c.priceSchemeId = rule.scheme;
  c.migrationStatusCandidate = "MAPPED";

  const fkErrors = validateStage2FS5AFkTHR_(r, c, parents);
  if (fkErrors.length) {
    c.status = "REVIEW_REQUIRED";
    c.errors.push(...fkErrors);
    return c;
  }

  const existing = compareStage2FS5AExistingTHR_(r, c);
  if (existing.conflicts.length) {
    c.status = "REVIEW_REQUIRED";
    c.conflicts.push(...existing.conflicts);
    return c;
  }

  c.status = existing.exact ? "ALREADY_MAPPED_MATCH" : "AUTO_MAPPABLE";
  c.reasons.push("Exact TYPE + HARGA_M2_CASH match dan FK parent valid.");
  return c;
}

function inspectStage2FS5AMasterTHR_(ss) {
  const cfg = STAGE2F_S5A_THR;
  const out = { records: [], errors: [] };
  const sh = ss.getSheetByName(cfg.masterSheet);
  if (!sh) {
    out.errors.push({ type: "MISSING_MASTER_SHEET", sheet: cfg.masterSheet });
    return out;
  }

  const lastCol = sh.getLastColumn();
  const lastRow = sh.getLastRow();
  const headers = sh
    .getRange(cfg.headerRow, 1, 1, lastCol)
    .getDisplayValues()[0]
    .map((v) => String(v || "").trim());
  const h = {};
  headers.forEach((name, i) => {
    if (!name) return;
    if (h[name] !== undefined)
      out.errors.push({ type: "DUPLICATE_HEADER", header: name });
    else h[name] = i;
  });

  const required = [
    "ID_PROJECT",
    "ID_KAVLING",
    "BLOK",
    "TYPE",
    "HARGA_M2_CASH",
    "IS_ACTIVE",
    "UNIT_KIND",
    "TYPE_CODE",
    "TYPE_NAME",
    "LEGAL_STATUS_CODE",
    "PRICE_SCHEME_ID",
    "STAGE2F_MIGRATION_STATUS",
    "STAGE2F_MIGRATED_AT",
  ];
  required.forEach((name) => {
    if (h[name] === undefined)
      out.errors.push({ type: "MISSING_HEADER", header: name });
  });
  if (out.errors.length || lastRow <= cfg.headerRow) return out;

  const rows = sh
    .getRange(cfg.headerRow + 1, 1, lastRow - cfg.headerRow, lastCol)
    .getValues();
  rows.forEach((row, idx) => {
    if (!row.some((v) => String(v ?? "").trim() !== "")) return;

    const r = {
      row: cfg.headerRow + 1 + idx,
      idProject: normCodeS5A_(row[h.ID_PROJECT]),
      idKavling: normTextS5A_(row[h.ID_KAVLING]),
      blok: normCodeS5A_(row[h.BLOK]),
      legacyType: normCodeS5A_(row[h.TYPE]),
      legacyCashPrice: normNumS5A_(row[h.HARGA_M2_CASH]),
      isActive: normBoolS5A_(row[h.IS_ACTIVE]),
      existingUnitKind: normCodeS5A_(row[h.UNIT_KIND]),
      existingTypeCode: normCodeS5A_(row[h.TYPE_CODE]),
      existingTypeName: normTextS5A_(row[h.TYPE_NAME]),
      existingLegalStatusCode: normCodeS5A_(row[h.LEGAL_STATUS_CODE]),
      existingPriceSchemeId: normCodeS5A_(row[h.PRICE_SCHEME_ID]),
      existingMigrationStatus: normCodeS5A_(row[h.STAGE2F_MIGRATION_STATUS]),
      existingMigratedAt: row[h.STAGE2F_MIGRATED_AT],
    };

    r.stage2fAnyPopulated = [
      r.existingUnitKind,
      r.existingTypeCode,
      r.existingTypeName,
      r.existingLegalStatusCode,
      r.existingPriceSchemeId,
      r.existingMigrationStatus,
      r.existingMigratedAt,
    ].some((v) => v instanceof Date || String(v ?? "").trim() !== "");

    if (!r.idKavling)
      out.errors.push({ type: "MISSING_ID_KAVLING", row: r.row });
    out.records.push(r);
  });
  return out;
}

function inspectStage2FS5AParentsTHR_(ss) {
  const out = { product: {}, legal: {}, price: {}, errors: [] };

  readParentStage2FS5A_(
    ss,
    STAGE2F_S5A_THR.productSheet,
    11,
    (row, rowNo) => {
      const key = normCodeS5A_(row[0]) + "|" + normCodeS5A_(row[1]);
      if (out.product[key])
        out.errors.push({ type: "DUPLICATE_PRODUCT_PARENT", key: key });
      else out.product[key] = { row: rowNo, typeCode: normCodeS5A_(row[1]) };
    },
    out.errors,
  );

  readParentStage2FS5A_(
    ss,
    STAGE2F_S5A_THR.legalSheet,
    9,
    (row, rowNo) => {
      const key = normCodeS5A_(row[0]) + "|" + normCodeS5A_(row[1]);
      if (out.legal[key])
        out.errors.push({ type: "DUPLICATE_LEGAL_PARENT", key: key });
      else out.legal[key] = { row: rowNo, legalCode: normCodeS5A_(row[1]) };
    },
    out.errors,
  );

  readParentStage2FS5A_(
    ss,
    STAGE2F_S5A_THR.priceSheet,
    17,
    (row, rowNo) => {
      const key = normCodeS5A_(row[0]) + "|" + normCodeS5A_(row[1]);
      if (out.price[key])
        out.errors.push({ type: "DUPLICATE_PRICE_PARENT", key: key });
      else
        out.price[key] = {
          row: rowNo,
          scheme: normCodeS5A_(row[1]),
          typeCode: normCodeS5A_(row[3]),
          legal: normCodeS5A_(row[4]),
          cash: normNumS5A_(row[5]),
        };
    },
    out.errors,
  );

  return out;
}

function readParentStage2FS5A_(ss, sheetName, width, handler, errors) {
  const sh = ss.getSheetByName(sheetName);
  if (!sh) {
    errors.push({ type: "MISSING_PARENT_SHEET", sheet: sheetName });
    return;
  }
  if (sh.getLastRow() <= 1) return;
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, width).getValues();
  rows.forEach((row, idx) => {
    if (!row.some((v) => String(v ?? "").trim() !== "")) return;
    handler(row, idx + 2);
  });
}

function validateStage2FS5AFkTHR_(r, c, p) {
  const errors = [];
  const project = STAGE2F_S5A_THR.projectId;

  const productKey = project + "|" + c.typeCode;
  if (!p.product[productKey]) {
    errors.push({
      type: "MISSING_PRODUCT_FK",
      row: r.row,
      idKavling: r.idKavling,
      requiredParent: productKey,
    });
  }

  if (c.legalStatusCode) {
    const legalKey = project + "|" + c.legalStatusCode;
    if (!p.legal[legalKey]) {
      errors.push({
        type: "MISSING_LEGAL_FK",
        row: r.row,
        idKavling: r.idKavling,
        requiredParent: legalKey,
      });
    }
  }

  const priceKey = project + "|" + c.priceSchemeId;
  const price = p.price[priceKey];
  if (!price) {
    errors.push({
      type: "MISSING_PRICE_FK",
      row: r.row,
      idKavling: r.idKavling,
      requiredParent: priceKey,
    });
  } else {
    if (price.typeCode !== c.typeCode) {
      errors.push({
        type: "PRICE_TYPE_MISMATCH",
        row: r.row,
        scheme: c.priceSchemeId,
      });
    }
    if (price.legal !== c.legalStatusCode) {
      errors.push({
        type: "PRICE_LEGAL_MISMATCH",
        row: r.row,
        scheme: c.priceSchemeId,
      });
    }
    if (Number(price.cash) !== Number(r.legacyCashPrice)) {
      errors.push({
        type: "PRICE_CASH_MISMATCH",
        row: r.row,
        scheme: c.priceSchemeId,
      });
    }
  }
  return errors;
}

function compareStage2FS5AExistingTHR_(r, c) {
  const expected = {
    UNIT_KIND: normCodeS5A_(c.unitKind),
    TYPE_CODE: normCodeS5A_(c.typeCode),
    TYPE_NAME: normTextS5A_(c.typeName),
    LEGAL_STATUS_CODE: normCodeS5A_(c.legalStatusCode),
    PRICE_SCHEME_ID: normCodeS5A_(c.priceSchemeId),
  };
  const actual = {
    UNIT_KIND: r.existingUnitKind,
    TYPE_CODE: r.existingTypeCode,
    TYPE_NAME: r.existingTypeName,
    LEGAL_STATUS_CODE: r.existingLegalStatusCode,
    PRICE_SCHEME_ID: r.existingPriceSchemeId,
  };

  const conflicts = [];
  let populated = 0,
    matched = 0;

  Object.keys(expected).forEach((field) => {
    if (!actual[field]) return;
    populated++;
    if (actual[field] === expected[field]) matched++;
    else
      conflicts.push({
        type: "EXISTING_STAGE2F_FIELD_CONFLICT",
        row: r.row,
        idKavling: r.idKavling,
        field: field,
        existing: actual[field],
        candidate: expected[field],
      });
  });

  return {
    conflicts: conflicts,
    exact: populated === 5 && matched === 5 && conflicts.length === 0,
  };
}

function isStage2FS5ANupTHR_(r) {
  const id = normCodeS5A_(r.idKavling);
  return (
    r.legacyType === "NUP" || r.blok === "NUP" || /^THR-NUP-\d+$/i.test(id)
  );
}

function detailStage2FS5A_(r, c) {
  return {
    row: r.row,
    idProjectExisting: r.idProject,
    idKavling: r.idKavling,
    blok: r.blok,
    legacyType: r.legacyType,
    legacyCashPrice: r.legacyCashPrice,
    isActive: r.isActive,
    candidateStatus: c.status,
    unitKind: c.unitKind,
    typeCode: c.typeCode || null,
    typeName: c.typeName || null,
    legalStatusCode: c.legalStatusCode || null,
    priceSchemeId: c.priceSchemeId || null,
    migrationStatusCandidate: c.migrationStatusCandidate || null,
    reasons: c.reasons,
    conflicts: c.conflicts,
    errors: c.errors,
  };
}

function getStage2FS5ASpreadsheetTHR_() {
  if (
    typeof APP_CONFIG === "undefined" ||
    !APP_CONFIG ||
    !APP_CONFIG.spreadsheetId
  ) {
    throw new Error("APP_CONFIG.spreadsheetId tidak tersedia.");
  }
  if (
    String(APP_CONFIG.spreadsheetId).trim() !== STAGE2F_S5A_THR.spreadsheetId
  ) {
    throw new Error("SAFETY BLOCK: bukan Staging DB Stage 2F.");
  }

  const ss = SpreadsheetApp.openById(STAGE2F_S5A_THR.spreadsheetId);
  if (
    ss.getId() !== STAGE2F_S5A_THR.spreadsheetId ||
    ss.getName() !== STAGE2F_S5A_THR.spreadsheetName
  ) {
    throw new Error(
      "SAFETY BLOCK: runtime spreadsheet tidak cocok whitelist Staging.",
    );
  }
  return ss;
}

function incStage2FS5A_(obj, key) {
  key = String(key || "(BLANK)");
  obj[key] = (obj[key] || 0) + 1;
}

function pushSampleStage2FS5A_(arr, item) {
  if (arr.length < STAGE2F_S5A_THR.sampleLimit) arr.push(item);
}

function normCodeS5A_(v) {
  return String(v ?? "")
    .trim()
    .toUpperCase();
}
function normTextS5A_(v) {
  return String(v ?? "").trim();
}
function normNumS5A_(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function normBoolS5A_(v) {
  if (v === true || v === false) return v;
  const s = String(v ?? "")
    .trim()
    .toUpperCase();
  if (s === "TRUE") return true;
  if (s === "FALSE") return false;
  return null;
}

function logStage2FS5ATHR_(label, p) {
  console.log(
    "[STAGE 2F.2S5A][" +
      label +
      "] " +
      JSON.stringify({
        stage: p.stage,
        version: p.version,
        environment: p.environment,
        mode: p.mode,
        status: p.status,
        success: p.success,
        scannedRows: p.summary.scannedRows,
        physicalKavling: p.summary.physicalKavling,
        nupPresalesRights: p.summary.nupPresalesRights,
        autoMappable: p.summary.autoMappable,
        nupPresalesCompat: p.summary.nupPresalesCompat,
        reviewRequired: p.summary.reviewRequired,
        alreadyMappedMatch: p.summary.alreadyMappedMatch,
        warnings: p.warnings.length,
        conflicts: p.conflicts.length,
        errors: p.errors.length,
        spreadsheetId: p.spreadsheetId,
      }),
  );

  console.log(
    "[STAGE 2F.2S5A][BREAKDOWN_PRICE_SCHEME] " +
      JSON.stringify(p.breakdownByPriceScheme),
  );
  console.log(
    "[STAGE 2F.2S5A][BREAKDOWN_LEGACY_TYPE] " +
      JSON.stringify(p.breakdownByLegacyType),
  );

  if (p.reviewRequiredRows.length) {
    console.warn(
      "[STAGE 2F.2S5A][REVIEW_REQUIRED] " +
        JSON.stringify(p.reviewRequiredRows),
    );
  }
  if (p.conflicts.length) {
    console.error("[STAGE 2F.2S5A][CONFLICTS] " + JSON.stringify(p.conflicts));
  }
  if (p.errors.length) {
    console.error("[STAGE 2F.2S5A][ERRORS] " + JSON.stringify(p.errors));
  }
}
/**
 * =========================================================
 * STAGE 2F.2S5C — CONTROLLED MAPPING APPLY
 * Version: 2F.2S5C-v1.0.0
 * =========================================================
 *
 * SAFETY CONTRACT:
 * - Fresh diagnostic wajib PASS sebelum write.
 * - First-run baseline HARUS persis:
 *     scanned=258
 *     physical=108
 *     NUP=150
 *     AUTO_MAPPABLE=108
 *     NUP_PRESALES_COMPAT=150
 *     REVIEW=0 / warnings=0 / conflicts=0 / errors=0
 *     Stage2F columns blank=258
 * - Rerun yang sudah fully mapped => NO WRITE / ALREADY_APPLIED.
 * - Source fingerprint dicek ulang sebelum write.
 * - Satu batch timestamp untuk seluruh 258 row.
 * - Satu setValues() ke X:AD.
 * - Immediate read-back verification wajib PASS.
 * - Jika immediate verification gagal, script mencoba mengembalikan
 *   X:AD ke snapshot sebelum write (compensating rollback).
 */

const STAGE2F_S5C_THR = Object.freeze({
  stage: "2F.2S5C",
  version: "2F.2S5C-v1.0.0",
  verifyStage: "2F.2S5D",
  verifyVersion: "2F.2S5D-v1.0.0",

  writeStartColumn: 24, // X
  writeColumnCount: 7, // X:AD

  expected: Object.freeze({
    scannedRows: 258,
    physicalKavling: 108,
    nupPresalesRights: 150,
    autoMappable: 108,
    nupPresalesCompat: 150,
    reviewRequired: 0,
    alreadyMappedMatchFirstRun: 0,
    existingStage2FBlankFirstRun: 258,
    existingStage2FPopulatedFirstRun: 0,
  }),

  expectedSchemeCounts: Object.freeze({
    DIA_STD_001: 40,
    GLD_STD_001: 38,
    SLV_STD_001: 15,
    BRZ_STD_001: 1,
    GLD_AJB_001: 2,
    SLV_AJB_001: 12,
  }),
});

/**
 * WRITE — STAGING ONLY.
 * Controlled mapping dari legacy A:W ke normalized X:AD.
 */
function applyStage2FLegacyKavlingMappingTHR() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = getStage2FS5ASpreadsheetTHR_();

    // 1) Fresh diagnostic — bukan memakai cache preview lama.
    const diagnostic = buildStage2FS5ADiagnosticTHR_(ss);
    const preflight = validateStage2FS5CPreflightTHR_(diagnostic);

    if (!preflight.success) {
      logStage2FS5CApplyTHR_("APPLY_BLOCKED", preflight);
      throw new Error(
        "STAGE 2F.2S5C APPLY DIBLOKIR. " +
          "Fresh diagnostic/preflight tidak memenuhi locked baseline. " +
          "errors=" +
          preflight.errors.length +
          ", conflicts=" +
          preflight.conflicts.length,
      );
    }

    // 2) Idempotent rerun: seluruh 258 row sudah exact mapped.
    if (preflight.alreadyApplied) {
      const verifyExisting = buildStage2FS5DVerifyTHR_(ss);
      logStage2FS5CApplyTHR_("ALREADY_APPLIED", {
        stage: STAGE2F_S5C_THR.stage,
        version: STAGE2F_S5C_THR.version,
        environment: "STAGING",
        mode: "APPLY",
        status: verifyExisting.success ? "ALREADY_APPLIED" : "VERIFY_FAILED",
        success: verifyExisting.success,
        spreadsheetId: ss.getId(),
        scannedRows: verifyExisting.summary.scannedRows,
        writtenRows: 0,
        mapped: verifyExisting.summary.mappedPhysical,
        nupPresalesCompat: verifyExisting.summary.nupPresalesCompat,
        warnings: verifyExisting.warnings,
        conflicts: verifyExisting.conflicts,
        errors: verifyExisting.errors,
      });

      if (!verifyExisting.success) {
        throw new Error(
          "Mapping terlihat sudah pernah diaplikasikan, tetapi independent verification gagal.",
        );
      }

      return {
        stage: STAGE2F_S5C_THR.stage,
        version: STAGE2F_S5C_THR.version,
        environment: "STAGING",
        mode: "APPLY",
        status: "ALREADY_APPLIED",
        success: true,
        writtenRows: 0,
        verify: verifyExisting,
      };
    }

    const sheet = ss.getSheetByName(STAGE2F_S5A_THR.masterSheet);
    if (!sheet) throw new Error("MASTER_KAVLING_THS tidak ditemukan.");

    // 3) Reinspect + source fingerprint.
    const masterBefore = inspectStage2FS5AMasterTHR_(ss);
    if (masterBefore.errors.length) {
      throw new Error(
        "Source inspection gagal sebelum write: " +
          JSON.stringify(masterBefore.errors),
      );
    }

    validateStage2FS5CContiguousRowsTHR_(sheet, masterBefore.records);

    const fingerprintBefore = computeStage2FS5CSourceFingerprintTHR_(
      masterBefore.records,
    );

    // Snapshot X:AD untuk compensating rollback bila immediate verify gagal.
    const firstDataRow = STAGE2F_S5A_THR.headerRow + 1;
    const rowCount = masterBefore.records.length;

    const stage2fBefore = sheet
      .getRange(
        firstDataRow,
        STAGE2F_S5C_THR.writeStartColumn,
        rowCount,
        STAGE2F_S5C_THR.writeColumnCount,
      )
      .getValues();

    const parents = inspectStage2FS5AParentsTHR_(ss);
    if (parents.errors.length) {
      throw new Error(
        "Parent master berubah/tidak valid sebelum write: " +
          JSON.stringify(parents.errors),
      );
    }

    // 4) Build seluruh 258×7 payload di memory.
    const batchTimestamp = new Date();
    const writeMatrix = [];
    const writeSummary = {
      mappedPhysical: 0,
      nupPresalesCompat: 0,
      schemeCounts: {},
    };

    masterBefore.records.forEach((record) => {
      const candidate = classifyStage2FS5ARowTHR_(record, parents);

      if (
        candidate.status !== "AUTO_MAPPABLE" &&
        candidate.status !== "NUP_PRESALES_COMPAT"
      ) {
        throw new Error(
          "NO PARTIAL MIGRATION: row " +
            record.row +
            " / " +
            record.idKavling +
            " tidak lagi clean-mappable. status=" +
            candidate.status,
        );
      }

      if (candidate.unitKind === "NUP") {
        writeMatrix.push([
          "NUP",
          "",
          "",
          "",
          "",
          "NUP_PRESALES_COMPAT",
          batchTimestamp,
        ]);
        writeSummary.nupPresalesCompat += 1;
      } else {
        writeMatrix.push([
          "KAVLING",
          candidate.typeCode,
          candidate.typeName,
          candidate.legalStatusCode || "",
          candidate.priceSchemeId,
          "MAPPED",
          batchTimestamp,
        ]);
        writeSummary.mappedPhysical += 1;
        incStage2FS5A_(writeSummary.schemeCounts, candidate.priceSchemeId);
      }
    });

    validateStage2FS5CWriteMatrixTHR_(writeMatrix, writeSummary);

    // 5) Source stability guard — read source lagi tepat sebelum write.
    const masterImmediatelyBeforeWrite = inspectStage2FS5AMasterTHR_(ss);

    if (masterImmediatelyBeforeWrite.errors.length) {
      throw new Error(
        "Source berubah menjadi invalid sebelum write: " +
          JSON.stringify(masterImmediatelyBeforeWrite.errors),
      );
    }

    const fingerprintImmediatelyBeforeWrite =
      computeStage2FS5CSourceFingerprintTHR_(
        masterImmediatelyBeforeWrite.records,
      );

    if (fingerprintBefore !== fingerprintImmediatelyBeforeWrite) {
      throw new Error(
        "SOURCE STABILITY BLOCK: legacy source berubah antara preflight dan write.",
      );
    }

    // Stage2F target harus masih blank untuk first-run.
    const targetImmediatelyBeforeWrite = sheet
      .getRange(
        firstDataRow,
        STAGE2F_S5C_THR.writeStartColumn,
        rowCount,
        STAGE2F_S5C_THR.writeColumnCount,
      )
      .getValues();

    if (
      !stage2FS5CMatrixEqualTHR_(stage2fBefore, targetImmediatelyBeforeWrite)
    ) {
      throw new Error(
        "TARGET STABILITY BLOCK: X:AD berubah setelah preflight.",
      );
    }

    // 6) THE ONLY WRITE — single batch X:AD.
    sheet
      .getRange(
        firstDataRow,
        STAGE2F_S5C_THR.writeStartColumn,
        rowCount,
        STAGE2F_S5C_THR.writeColumnCount,
      )
      .setValues(writeMatrix);

    // Timestamp format AD.
    sheet
      .getRange(firstDataRow, STAGE2F_S5C_THR.writeStartColumn + 6, rowCount, 1)
      .setNumberFormat("yyyy-mm-dd hh:mm:ss");

    SpreadsheetApp.flush();

    // 7) Immediate independent verification.
    const verify = buildStage2FS5DVerifyTHR_(ss);

    if (!verify.success) {
      // Compensating rollback hanya ke X:AD snapshot sebelum write.
      let rollbackSucceeded = false;
      let rollbackError = "";

      try {
        sheet
          .getRange(
            firstDataRow,
            STAGE2F_S5C_THR.writeStartColumn,
            rowCount,
            STAGE2F_S5C_THR.writeColumnCount,
          )
          .setValues(stage2fBefore);
        SpreadsheetApp.flush();
        rollbackSucceeded = true;
      } catch (rollbackEx) {
        rollbackError = String(
          rollbackEx && rollbackEx.message ? rollbackEx.message : rollbackEx,
        );
      }

      const failed = {
        stage: STAGE2F_S5C_THR.stage,
        version: STAGE2F_S5C_THR.version,
        environment: "STAGING",
        mode: "APPLY",
        status: rollbackSucceeded
          ? "VERIFY_FAILED_ROLLED_BACK"
          : "CRITICAL_VERIFY_FAILED_ROLLBACK_FAILED",
        success: false,
        spreadsheetId: ss.getId(),
        scannedRows: diagnostic.summary.scannedRows,
        writtenRows: rowCount,
        mapped: writeSummary.mappedPhysical,
        nupPresalesCompat: writeSummary.nupPresalesCompat,
        batchTimestamp: formatStage2FS5CDateTHR_(batchTimestamp),
        sourceFingerprint: fingerprintBefore,
        rollbackSucceeded: rollbackSucceeded,
        rollbackError: rollbackError,
        warnings: verify.warnings,
        conflicts: verify.conflicts,
        errors: verify.errors,
      };

      logStage2FS5CApplyTHR_("APPLY_VERIFY_FAILED", failed);

      throw new Error(
        "Immediate verification gagal. rollbackSucceeded=" + rollbackSucceeded,
      );
    }

    const result = {
      stage: STAGE2F_S5C_THR.stage,
      version: STAGE2F_S5C_THR.version,
      environment: "STAGING",
      mode: "APPLY",
      status: "PASS",
      success: true,
      spreadsheetId: ss.getId(),
      scannedRows: diagnostic.summary.scannedRows,
      writtenRows: rowCount,
      physicalKavling: diagnostic.summary.physicalKavling,
      nupPresalesRights: diagnostic.summary.nupPresalesRights,
      mapped: writeSummary.mappedPhysical,
      nupPresalesCompat: writeSummary.nupPresalesCompat,
      schemeCounts: writeSummary.schemeCounts,
      batchTimestamp: formatStage2FS5CDateTHR_(batchTimestamp),
      sourceFingerprint: fingerprintBefore,
      warnings: [],
      conflicts: [],
      errors: [],
      verification: {
        stage: verify.stage,
        status: verify.status,
        mappedPhysical: verify.summary.mappedPhysical,
        nupPresalesCompat: verify.summary.nupPresalesCompat,
        uniqueMigrationTimestampCount:
          verify.summary.uniqueMigrationTimestampCount,
      },
    };

    logStage2FS5CApplyTHR_("APPLY", result);
    return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * =========================================================
 * STAGE 2F.2S5D — INDEPENDENT VERIFY (READ ONLY)
 * =========================================================
 */
function verifyStage2FLegacyKavlingMappingTHR() {
  const ss = getStage2FS5ASpreadsheetTHR_();
  const result = buildStage2FS5DVerifyTHR_(ss);
  logStage2FS5DVerifyTHR_("VERIFY", result);
  return result;
}

function buildStage2FS5DVerifyTHR_(ss) {
  const cfg = STAGE2F_S5C_THR;

  const result = {
    stage: cfg.verifyStage,
    version: cfg.verifyVersion,
    environment: "STAGING",
    mode: "VERIFY_READ_ONLY",
    status: "",
    success: true,
    spreadsheetId: ss.getId(),
    summary: {
      scannedRows: 0,
      mappedPhysical: 0,
      nupPresalesCompat: 0,
      schemeCounts: {},
      uniqueMigrationTimestampCount: 0,
    },
    warnings: [],
    conflicts: [],
    errors: [],
  };

  const master = inspectStage2FS5AMasterTHR_(ss);
  const parents = inspectStage2FS5AParentsTHR_(ss);

  result.errors.push(...master.errors, ...parents.errors);
  if (result.errors.length) {
    result.success = false;
    result.status = "FAIL";
    return result;
  }

  result.summary.scannedRows = master.records.length;
  const timestamps = {};

  master.records.forEach((r) => {
    const expected = expectedStage2FS5CForRecordTHR_(r, parents);

    if (!expected.success) {
      result.errors.push(...expected.errors);
      return;
    }

    if (expected.unitKind === "NUP") {
      result.summary.nupPresalesCompat++;

      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "UNIT_KIND",
        r.existingUnitKind,
        "NUP",
      );
      verifyStage2FS5DFieldTHR_(result, r, "TYPE_CODE", r.existingTypeCode, "");
      verifyStage2FS5DFieldTHR_(result, r, "TYPE_NAME", r.existingTypeName, "");
      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "LEGAL_STATUS_CODE",
        r.existingLegalStatusCode,
        "",
      );
      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "PRICE_SCHEME_ID",
        r.existingPriceSchemeId,
        "",
      );
      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "STAGE2F_MIGRATION_STATUS",
        r.existingMigrationStatus,
        "NUP_PRESALES_COMPAT",
      );
    } else {
      result.summary.mappedPhysical++;
      incStage2FS5A_(result.summary.schemeCounts, expected.priceSchemeId);

      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "UNIT_KIND",
        r.existingUnitKind,
        "KAVLING",
      );
      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "TYPE_CODE",
        r.existingTypeCode,
        expected.typeCode,
      );
      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "TYPE_NAME",
        r.existingTypeName,
        expected.typeName,
      );
      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "LEGAL_STATUS_CODE",
        r.existingLegalStatusCode,
        expected.legalStatusCode,
      );
      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "PRICE_SCHEME_ID",
        r.existingPriceSchemeId,
        expected.priceSchemeId,
      );
      verifyStage2FS5DFieldTHR_(
        result,
        r,
        "STAGE2F_MIGRATION_STATUS",
        r.existingMigrationStatus,
        "MAPPED",
      );
    }

    if (!isStage2FS5CValidDateTHR_(r.existingMigratedAt)) {
      result.conflicts.push({
        type: "MISSING_OR_INVALID_MIGRATED_AT",
        row: r.row,
        idKavling: r.idKavling,
        actual: r.existingMigratedAt,
      });
    } else {
      const key = String(r.existingMigratedAt.getTime());
      timestamps[key] = true;
    }
  });

  result.summary.uniqueMigrationTimestampCount = Object.keys(timestamps).length;

  if (
    result.summary.scannedRows !== cfg.expected.scannedRows ||
    result.summary.mappedPhysical !== cfg.expected.physicalKavling ||
    result.summary.nupPresalesCompat !== cfg.expected.nupPresalesRights
  ) {
    result.errors.push({
      type: "MIGRATION_COUNT_RECONCILIATION_FAILED",
      actual: result.summary,
      expected: {
        scannedRows: cfg.expected.scannedRows,
        mappedPhysical: cfg.expected.physicalKavling,
        nupPresalesCompat: cfg.expected.nupPresalesRights,
      },
    });
  }

  Object.keys(cfg.expectedSchemeCounts).forEach((scheme) => {
    const actual = result.summary.schemeCounts[scheme] || 0;
    const expected = cfg.expectedSchemeCounts[scheme];

    if (actual !== expected) {
      result.errors.push({
        type: "PRICE_SCHEME_COUNT_MISMATCH",
        priceSchemeId: scheme,
        actual: actual,
        expected: expected,
      });
    }
  });

  const unexpectedSchemes = Object.keys(result.summary.schemeCounts).filter(
    (scheme) => cfg.expectedSchemeCounts[scheme] === undefined,
  );

  if (unexpectedSchemes.length) {
    result.errors.push({
      type: "UNEXPECTED_PRICE_SCHEMES_AFTER_MAPPING",
      schemes: unexpectedSchemes,
    });
  }

  if (result.summary.uniqueMigrationTimestampCount !== 1) {
    result.conflicts.push({
      type: "MIGRATION_BATCH_TIMESTAMP_MISMATCH",
      uniqueMigrationTimestampCount:
        result.summary.uniqueMigrationTimestampCount,
    });
  }

  result.success = result.errors.length === 0 && result.conflicts.length === 0;

  result.status = result.success ? "PASS" : "FAIL";
  return result;
}

/**
 * =========================================================
 * S5C PREFLIGHT / BUILD / SAFETY HELPERS
 * =========================================================
 */

function validateStage2FS5CPreflightTHR_(d) {
  const cfg = STAGE2F_S5C_THR;

  const out = {
    stage: cfg.stage,
    version: cfg.version,
    environment: "STAGING",
    mode: "PREFLIGHT_READ_ONLY",
    status: "",
    success: true,
    alreadyApplied: false,
    spreadsheetId: d.spreadsheetId,
    warnings: [],
    conflicts: [],
    errors: [],
  };

  if (!d.success) {
    out.errors.push({
      type: "FRESH_DIAGNOSTIC_NOT_PASS",
      diagnosticStatus: d.status,
    });
  }

  if (d.warnings.length) {
    out.errors.push({
      type: "DIAGNOSTIC_WARNINGS_NOT_ALLOWED_FOR_APPLY",
      count: d.warnings.length,
    });
  }
  if (d.conflicts.length) {
    out.conflicts.push(...d.conflicts);
  }
  if (d.errors.length) {
    out.errors.push(...d.errors);
  }
  if (d.summary.reviewRequired !== 0) {
    out.errors.push({
      type: "REVIEW_REQUIRED_NOT_ZERO",
      actual: d.summary.reviewRequired,
    });
  }

  // Fully mapped idempotent state.
  const alreadyApplied =
    d.summary.scannedRows === cfg.expected.scannedRows &&
    d.summary.physicalKavling === cfg.expected.physicalKavling &&
    d.summary.nupPresalesRights === cfg.expected.nupPresalesRights &&
    d.summary.autoMappable === 0 &&
    d.summary.nupPresalesCompat === 0 &&
    d.summary.reviewRequired === 0 &&
    d.summary.alreadyMappedMatch === cfg.expected.scannedRows &&
    d.summary.existingStage2FPopulated === cfg.expected.scannedRows;

  if (out.errors.length === 0 && out.conflicts.length === 0 && alreadyApplied) {
    out.alreadyApplied = true;
    out.status = "ALREADY_APPLIED";
    return out;
  }

  // Locked first-run baseline.
  const checks = [
    ["scannedRows", d.summary.scannedRows, cfg.expected.scannedRows],
    [
      "physicalKavling",
      d.summary.physicalKavling,
      cfg.expected.physicalKavling,
    ],
    [
      "nupPresalesRights",
      d.summary.nupPresalesRights,
      cfg.expected.nupPresalesRights,
    ],
    ["autoMappable", d.summary.autoMappable, cfg.expected.autoMappable],
    [
      "nupPresalesCompat",
      d.summary.nupPresalesCompat,
      cfg.expected.nupPresalesCompat,
    ],
    ["reviewRequired", d.summary.reviewRequired, cfg.expected.reviewRequired],
    [
      "alreadyMappedMatch",
      d.summary.alreadyMappedMatch,
      cfg.expected.alreadyMappedMatchFirstRun,
    ],
    [
      "existingStage2FBlank",
      d.summary.existingStage2FBlank,
      cfg.expected.existingStage2FBlankFirstRun,
    ],
    [
      "existingStage2FPopulated",
      d.summary.existingStage2FPopulated,
      cfg.expected.existingStage2FPopulatedFirstRun,
    ],
  ];

  checks.forEach((x) => {
    if (x[1] !== x[2]) {
      out.errors.push({
        type: "LOCKED_BASELINE_MISMATCH",
        field: x[0],
        actual: x[1],
        expected: x[2],
      });
    }
  });

  Object.keys(cfg.expectedSchemeCounts).forEach((scheme) => {
    const actual = d.breakdownByPriceScheme[scheme] || 0;
    const expected = cfg.expectedSchemeCounts[scheme];

    if (actual !== expected) {
      out.errors.push({
        type: "LOCKED_SCHEME_BASELINE_MISMATCH",
        priceSchemeId: scheme,
        actual: actual,
        expected: expected,
      });
    }
  });

  out.success = out.errors.length === 0 && out.conflicts.length === 0;

  out.status = out.success ? "READY_TO_APPLY" : "BLOCKED";

  return out;
}

function expectedStage2FS5CForRecordTHR_(r, parents) {
  const out = {
    success: true,
    unitKind: "",
    typeCode: "",
    typeName: "",
    legalStatusCode: "",
    priceSchemeId: "",
    errors: [],
  };

  if (isStage2FS5ANupTHR_(r)) {
    out.unitKind = "NUP";
    return out;
  }

  const rule = STAGE2F_S5A_THR.matrix.find(
    (x) =>
      x.type === r.legacyType && Number(x.price) === Number(r.legacyCashPrice),
  );

  if (!rule) {
    out.success = false;
    out.errors.push({
      type: "VERIFY_MAPPING_RULE_NOT_FOUND",
      row: r.row,
      idKavling: r.idKavling,
      legacyType: r.legacyType,
      legacyCashPrice: r.legacyCashPrice,
    });
    return out;
  }

  out.unitKind = "KAVLING";
  out.typeCode = rule.typeCode;
  out.typeName = rule.typeName;
  out.legalStatusCode = rule.legal;
  out.priceSchemeId = rule.scheme;

  const candidate = {
    unitKind: out.unitKind,
    typeCode: out.typeCode,
    typeName: out.typeName,
    legalStatusCode: out.legalStatusCode,
    priceSchemeId: out.priceSchemeId,
  };

  const fkErrors = validateStage2FS5AFkTHR_(r, candidate, parents);

  if (fkErrors.length) {
    out.success = false;
    out.errors.push(...fkErrors);
  }

  return out;
}

function validateStage2FS5CWriteMatrixTHR_(matrix, summary) {
  const cfg = STAGE2F_S5C_THR;

  if (matrix.length !== cfg.expected.scannedRows) {
    throw new Error(
      "WRITE MATRIX BLOCK: rows=" +
        matrix.length +
        ", expected=" +
        cfg.expected.scannedRows,
    );
  }

  if (
    summary.mappedPhysical !== cfg.expected.physicalKavling ||
    summary.nupPresalesCompat !== cfg.expected.nupPresalesRights
  ) {
    throw new Error("WRITE MATRIX RECONCILIATION FAILED.");
  }

  Object.keys(cfg.expectedSchemeCounts).forEach((scheme) => {
    const actual = summary.schemeCounts[scheme] || 0;
    const expected = cfg.expectedSchemeCounts[scheme];

    if (actual !== expected) {
      throw new Error(
        "WRITE MATRIX SCHEME COUNT FAILED: " +
          scheme +
          " actual=" +
          actual +
          " expected=" +
          expected,
      );
    }
  });

  const unexpected = Object.keys(summary.schemeCounts).filter(
    (scheme) => cfg.expectedSchemeCounts[scheme] === undefined,
  );

  if (unexpected.length) {
    throw new Error(
      "WRITE MATRIX punya unexpected schemes: " + unexpected.join(","),
    );
  }
}

function validateStage2FS5CContiguousRowsTHR_(sheet, records) {
  const expectedDataRows = sheet.getLastRow() - STAGE2F_S5A_THR.headerRow;

  if (
    expectedDataRows !== STAGE2F_S5C_THR.expected.scannedRows ||
    records.length !== STAGE2F_S5C_THR.expected.scannedRows
  ) {
    throw new Error("CONTIGUOUS ROW BLOCK: expected 258 contiguous rows.");
  }

  for (let i = 0; i < records.length; i++) {
    const expectedRow = STAGE2F_S5A_THR.headerRow + 1 + i;

    if (records[i].row !== expectedRow) {
      throw new Error(
        "ROW GAP/ORDER BLOCK at index " +
          i +
          ": actual row=" +
          records[i].row +
          ", expected=" +
          expectedRow,
      );
    }
  }
}

function computeStage2FS5CSourceFingerprintTHR_(records) {
  const source = records
    .map((r) =>
      [
        r.idProject,
        r.idKavling,
        r.blok,
        r.legacyType,
        r.legacyCashPrice === null ? "" : String(r.legacyCashPrice),
        r.isActive === null ? "" : String(r.isActive),
      ].join("|"),
    )
    .join("\n");

  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    source,
    Utilities.Charset.UTF_8,
  );

  return digest
    .map((b) => {
      const n = (b + 256) % 256;
      return ("0" + n.toString(16)).slice(-2);
    })
    .join("");
}

function stage2FS5CMatrixEqualTHR_(a, b) {
  if (!a || !b || a.length !== b.length) return false;

  for (let r = 0; r < a.length; r++) {
    if (a[r].length !== b[r].length) return false;

    for (let c = 0; c < a[r].length; c++) {
      if (!stage2FS5CValueEqualTHR_(a[r][c], b[r][c])) {
        return false;
      }
    }
  }

  return true;
}

function stage2FS5CValueEqualTHR_(a, b) {
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }

  const na = a === null || a === undefined ? "" : a;
  const nb = b === null || b === undefined ? "" : b;

  return String(na) === String(nb);
}

function verifyStage2FS5DFieldTHR_(result, r, field, actual, expected) {
  const normalizedActual =
    field === "TYPE_NAME" ? normTextS5A_(actual) : normCodeS5A_(actual);

  const normalizedExpected =
    field === "TYPE_NAME" ? normTextS5A_(expected) : normCodeS5A_(expected);

  if (normalizedActual !== normalizedExpected) {
    result.conflicts.push({
      type: "POST_MAPPING_FIELD_MISMATCH",
      row: r.row,
      idKavling: r.idKavling,
      field: field,
      actual: normalizedActual,
      expected: normalizedExpected,
    });
  }
}

function isStage2FS5CValidDateTHR_(value) {
  return value instanceof Date && !isNaN(value.getTime());
}

function formatStage2FS5CDateTHR_(date) {
  return Utilities.formatDate(date, "Asia/Jakarta", "yyyy-MM-dd HH:mm:ss");
}

/**
 * Structured APPLY logger.
 */
function logStage2FS5CApplyTHR_(label, p) {
  const warnings = p.warnings || [];
  const conflicts = p.conflicts || [];
  const errors = p.errors || [];

  console.log(
    "[STAGE 2F.2S5C][" +
      label +
      "] " +
      JSON.stringify({
        stage: p.stage || STAGE2F_S5C_THR.stage,
        version: p.version || STAGE2F_S5C_THR.version,
        environment: p.environment || "STAGING",
        mode: p.mode || "APPLY",
        status: p.status || "",
        success: p.success !== false,
        scannedRows: p.scannedRows,
        writtenRows: p.writtenRows,
        physicalKavling: p.physicalKavling,
        nupPresalesRights: p.nupPresalesRights,
        mapped: p.mapped,
        nupPresalesCompat: p.nupPresalesCompat,
        warnings: warnings.length,
        conflicts: conflicts.length,
        errors: errors.length,
        batchTimestamp: p.batchTimestamp || "",
        sourceFingerprint: p.sourceFingerprint || "",
        spreadsheetId: p.spreadsheetId || "",
      }),
  );

  if (conflicts.length) {
    console.error("[STAGE 2F.2S5C][CONFLICTS] " + JSON.stringify(conflicts));
  }

  if (errors.length) {
    console.error("[STAGE 2F.2S5C][ERRORS] " + JSON.stringify(errors));
  }
}

/**
 * Structured independent VERIFY logger.
 */
function logStage2FS5DVerifyTHR_(label, p) {
  console.log(
    "[STAGE 2F.2S5D][" +
      label +
      "] " +
      JSON.stringify({
        stage: p.stage,
        version: p.version,
        environment: p.environment,
        mode: p.mode,
        status: p.status,
        success: p.success,
        scannedRows: p.summary.scannedRows,
        mappedPhysical: p.summary.mappedPhysical,
        nupPresalesCompat: p.summary.nupPresalesCompat,
        uniqueMigrationTimestampCount: p.summary.uniqueMigrationTimestampCount,
        warnings: p.warnings.length,
        conflicts: p.conflicts.length,
        errors: p.errors.length,
        spreadsheetId: p.spreadsheetId,
      }),
  );

  console.log(
    "[STAGE 2F.2S5D][BREAKDOWN_PRICE_SCHEME] " +
      JSON.stringify(p.summary.schemeCounts),
  );

  if (p.conflicts.length) {
    console.error("[STAGE 2F.2S5D][CONFLICTS] " + JSON.stringify(p.conflicts));
  }

  if (p.errors.length) {
    console.error("[STAGE 2F.2S5D][ERRORS] " + JSON.stringify(p.errors));
  }
}
