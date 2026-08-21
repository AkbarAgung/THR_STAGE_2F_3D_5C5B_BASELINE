/**
 * =========================================================
 * STAGE 2F.2S6A–2F.2S6D — LEGACY TRANSACTION SNAPSHOT
 * Sistem Admin THR — Historical Snapshot Migration Layer
 * Diagnostic: 2F.2S6A-v1.0.0
 * Controlled Apply: 2F.2S6C-v1.0.0
 * Independent Verify: 2F.2S6D-v1.0.0
 * =========================================================
 *
 * READ ONLY CONTRACT:
 * - STAGING ONLY.
 * - TIDAK ADA function APPLY di file ini.
 * - Tidak menulis / mengubah TRANSAKSI_BUYER_THS.
 * - Diagnostic bekerja PER TRANSACTION ROW, bukan per unit unik.
 * - NUP = Presales Selection Right / Hak Pilih Buyer.
 * - Historical transaction (termasuk Void/Error) tetap dianalisis,
 *   tidak dihapus dan tidak dianggap duplicate corruption.
 *
 * CURRENT NUP SNAPSHOT CANDIDATE:
 *   UNIT_KIND_SNAPSHOT             = NUP
 *   TYPE_CODE_SNAPSHOT             = blank
 *   TYPE_NAME_SNAPSHOT             = blank
 *   LEGAL_STATUS_CODE_SNAPSHOT     = blank
 *   LEGAL_STATUS_NAME_SNAPSHOT     = blank
 *   PRICE_SCHEME_ID_SNAPSHOT       = blank
 *   HARGA_M2_MASTER_SNAPSHOT       = blank
 *   HARGA_CASH_DASAR_SNAPSHOT     = blank
 *   STAGE2F_SNAPSHOT_STATUS        = NUP_PRESALES_COMPAT
 *   STAGE2F_SNAPSHOT_AT            = blank (baru diisi saat APPLY stage lain)
 *
 * PENTING:
 * - Harga NUP legacy (contoh Rp6.000.000) TIDAK dipaksa masuk ke
 *   HARGA_M2_MASTER_SNAPSHOT karena NUP bukan product per-m².
 * - Nilai legacy transaksi tetap menjadi historical evidence.
 * - Jika ditemukan physical-kavling transaction legacy pada V1 ini,
 *   diagnostic menandainya REVIEW_REQUIRED agar historical snapshot
 *   tidak ditebak dari current master.
 *
 * PUBLIC FUNCTIONS:
 * 1) previewStage2FLegacyTransactionSnapshotTHR()
 * 2) getStage2FLegacyTransactionSnapshotStatusTHR()
 *
 * KEDUANYA READ ONLY.
 *
 * CATATAN UPGRADE:
 * - Diagnostic 2F.2S6A tetap dipertahankan.
 * - Controlled write hanya melalui applyStage2FLegacyTransactionSnapshotTHR().
 * - Write scope dikunci ke TRANSAKSI_BUYER_THS BB:BK.
 * - Independent verification melalui verifyStage2FLegacyTransactionSnapshotTHR().
 */

const STAGE2F_S6A_THR = Object.freeze({
  stage: "2F.2S6A",
  version: "2F.2S6A-v1.0.0",
  environment: "STAGING",
  timezone: "Asia/Jakarta",

  spreadsheetId: "1Kjpe5Qsec62acQDF_WnW33YEfUWrgF-gh7lLRn7IFIY",
  spreadsheetName: "STAGING DB — SISTEM ADMIN THR — STAGE 2F",

  transactionSheet: "TRANSAKSI_BUYER_THS",
  transactionHeaderRow: 1,

  masterKavlingSheet: "MASTER_KAVLING_THS",
  masterKavlingHeaderRow: 4,

  legalSheet: "MASTER_LEGAL_STATUS_THR",

  snapshotHeaders: Object.freeze([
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

  requiredTransactionHeaders: Object.freeze([
    "ID_TRANSAKSI",
    "ID_KAVLING",
    "BLOK",
    "TYPE",
    "LUAS_M2",
    "PAYMENT_STATUS",
    "HARGA_KESEPAKATAN",
    "NOMINAL_BAYAR",
    "SISA_BAYAR",
    "STATUS_TRANSAKSI",
    "VALIDASI_FINANCE",
    "HARGA_PRICELIST",
    "HARGA_DEAL_AKTIF",
    "STATUS_HARGA_DEAL",
    "HARGA_PRICELIST_ADJUSTED",
    "HARGA_PRICELIST_ORIGINAL",
  ]),

  requiredMasterHeaders: Object.freeze([
    "ID_KAVLING",
    "TYPE",
    "LUAS_M2",
    "HARGA_M2_CASH",
    "HARGA_CASH_DASAR",
    "UNIT_KIND",
    "TYPE_CODE",
    "TYPE_NAME",
    "LEGAL_STATUS_CODE",
    "PRICE_SCHEME_ID",
    "STAGE2F_MIGRATION_STATUS",
    "STAGE2F_MIGRATED_AT",
  ]),

  detailSampleLimit: 25,
});

/**
 * =========================================================
 * PUBLIC — READ ONLY
 * =========================================================
 */

function previewStage2FLegacyTransactionSnapshotTHR() {
  const ss = getStage2FS6ASpreadsheetTHR_();
  const result = buildStage2FS6ADiagnosticTHR_(ss);
  logStage2FS6ATHR_("PREVIEW", result);
  return result;
}

function getStage2FLegacyTransactionSnapshotStatusTHR() {
  const ss = getStage2FS6ASpreadsheetTHR_();
  const p = buildStage2FS6ADiagnosticTHR_(ss);

  const out = {
    stage: p.stage,
    version: p.version,
    environment: p.environment,
    mode: "STATUS_READ_ONLY",
    status: p.status,
    success: p.success,
    spreadsheetId: p.spreadsheetId,

    scannedRows: p.summary.scannedRows,
    uniqueTransactionIds: p.summary.uniqueTransactionIds,
    uniqueKavlingRefs: p.summary.uniqueKavlingRefs,

    nupTransactionRows: p.summary.nupTransactionRows,
    physicalTransactionRows: p.summary.physicalTransactionRows,

    nupPresalesCompat: p.summary.nupPresalesCompat,
    reviewRequired: p.summary.reviewRequired,
    unresolvedMasterRefs: p.summary.unresolvedMasterRefs,

    snapshotBlankRows: p.summary.snapshotBlankRows,
    snapshotPopulatedRows: p.summary.snapshotPopulatedRows,

    duplicateTransactionIdGroups: p.summary.duplicateTransactionIdGroups,
    multiTransactionKavlingGroups: p.summary.multiTransactionKavlingGroups,

    warnings: p.warnings.length,
    conflicts: p.conflicts.length,
    errors: p.errors.length,
  };

  console.log("[STAGE 2F.2S6A][STATUS] " + JSON.stringify(out));
  return out;
}

/**
 * =========================================================
 * CORE DIAGNOSTIC
 * =========================================================
 */

function buildStage2FS6ADiagnosticTHR_(ss) {
  const result = {
    stage: STAGE2F_S6A_THR.stage,
    version: STAGE2F_S6A_THR.version,
    environment: STAGE2F_S6A_THR.environment,
    mode: "PREVIEW_READ_ONLY",
    status: "",
    success: true,
    spreadsheetId: ss.getId(),
    spreadsheetName: ss.getName(),
    generatedAt: formatStage2FS6ADateTHR_(new Date()),

    summary: {
      scannedRows: 0,
      uniqueTransactionIds: 0,
      uniqueKavlingRefs: 0,

      nupTransactionRows: 0,
      physicalTransactionRows: 0,

      nupPresalesCompat: 0,
      reviewRequired: 0,
      unresolvedMasterRefs: 0,

      snapshotBlankRows: 0,
      snapshotPopulatedRows: 0,

      duplicateTransactionIdGroups: 0,
      multiTransactionKavlingGroups: 0,
    },

    breakdownPaymentStatus: {},
    breakdownTransactionStatus: {},
    breakdownFinanceValidation: {},
    breakdownLegacyType: {},
    breakdownCandidateStatus: {},

    priceProfiles: {
      hargaKesepakatan: {},
      nominalBayar: {},
      sisaBayar: {},
      hargaPricelist: {},
      hargaPricelistOriginal: {},
    },

    multiTransactionKavlingRefs: [],
    reviewRequiredRows: [],
    sampleNupPresalesCompat: [],

    warnings: [],
    conflicts: [],
    errors: [],
  };

  const master = inspectStage2FS6AMasterKavlingTHR_(ss);
  const tx = inspectStage2FS6ATransactionsTHR_(ss);

  result.errors.push(...master.errors, ...tx.errors);

  if (result.errors.length) {
    result.success = false;
    result.status = "FAIL";
    return result;
  }

  const transactionIdGroups = {};
  const kavlingRefGroups = {};

  tx.records.forEach((record) => {
    result.summary.scannedRows += 1;

    groupStage2FS6A_(transactionIdGroups, record.idTransaksi, record);
    groupStage2FS6A_(kavlingRefGroups, record.idKavling, record);

    incStage2FS6A_(
      result.breakdownPaymentStatus,
      record.paymentStatus || "(BLANK)",
    );
    incStage2FS6A_(
      result.breakdownTransactionStatus,
      record.statusTransaksi || "(BLANK)",
    );
    incStage2FS6A_(
      result.breakdownFinanceValidation,
      record.validasiFinance || "(BLANK)",
    );
    incStage2FS6A_(result.breakdownLegacyType, record.legacyType || "(BLANK)");

    incStage2FS6A_(
      result.priceProfiles.hargaKesepakatan,
      profileKeyStage2FS6A_(record.hargaKesepakatan),
    );
    incStage2FS6A_(
      result.priceProfiles.nominalBayar,
      profileKeyStage2FS6A_(record.nominalBayar),
    );
    incStage2FS6A_(
      result.priceProfiles.sisaBayar,
      profileKeyStage2FS6A_(record.sisaBayar),
    );
    incStage2FS6A_(
      result.priceProfiles.hargaPricelist,
      profileKeyStage2FS6A_(record.hargaPricelist),
    );
    incStage2FS6A_(
      result.priceProfiles.hargaPricelistOriginal,
      profileKeyStage2FS6A_(record.hargaPricelistOriginal),
    );

    if (record.snapshotAnyPopulated) {
      result.summary.snapshotPopulatedRows += 1;
    } else {
      result.summary.snapshotBlankRows += 1;
    }

    const masterRecord = master.byId[record.idKavling];

    if (!masterRecord) {
      result.summary.unresolvedMasterRefs += 1;
      result.summary.reviewRequired += 1;

      const detail = detailStage2FS6A_(record, null, {
        status: "REVIEW_REQUIRED",
        reason: "ID_KAVLING transaksi tidak ditemukan di MASTER_KAVLING_THS.",
      });

      result.reviewRequiredRows.push(detail);
      incStage2FS6A_(result.breakdownCandidateStatus, "REVIEW_REQUIRED");
      return;
    }

    const candidate = classifyStage2FS6ATransactionTHR_(record, masterRecord);

    incStage2FS6A_(result.breakdownCandidateStatus, candidate.status);

    if (masterRecord.unitKind === "NUP") {
      result.summary.nupTransactionRows += 1;
    } else if (masterRecord.unitKind === "KAVLING") {
      result.summary.physicalTransactionRows += 1;
    }

    if (candidate.status === "NUP_PRESALES_COMPAT") {
      result.summary.nupPresalesCompat += 1;

      pushSampleStage2FS6A_(
        result.sampleNupPresalesCompat,
        detailStage2FS6A_(record, masterRecord, candidate),
      );
    } else if (candidate.status === "REVIEW_REQUIRED") {
      result.summary.reviewRequired += 1;

      result.reviewRequiredRows.push(
        detailStage2FS6A_(record, masterRecord, candidate),
      );
    }

    if (candidate.conflicts.length) {
      result.conflicts.push(...candidate.conflicts);
    }
    if (candidate.errors.length) {
      result.errors.push(...candidate.errors);
    }
    if (candidate.warnings.length) {
      result.warnings.push(...candidate.warnings);
    }
  });

  result.summary.uniqueTransactionIds = Object.keys(transactionIdGroups).length;
  result.summary.uniqueKavlingRefs = Object.keys(kavlingRefGroups).length;

  Object.keys(transactionIdGroups).forEach((key) => {
    const rows = transactionIdGroups[key];
    if (rows.length > 1) {
      result.summary.duplicateTransactionIdGroups += 1;
      result.conflicts.push({
        type: "DUPLICATE_ID_TRANSAKSI",
        idTransaksi: key,
        rows: rows.map((x) => x.row),
      });
    }
  });

  Object.keys(kavlingRefGroups).forEach((key) => {
    const rows = kavlingRefGroups[key];
    if (rows.length > 1) {
      result.summary.multiTransactionKavlingGroups += 1;

      result.multiTransactionKavlingRefs.push({
        idKavling: key,
        rows: rows.map((x) => x.row),
        transactionIds: rows.map((x) => x.idTransaksi),
        transactionStatuses: rows.map((x) => x.statusTransaksi),
      });
    }
  });

  // Transaction history may legitimately have >1 row for same NUP/unit.
  // It is informational, not an error by itself.

  result.success = result.errors.length === 0 && result.conflicts.length === 0;

  if (!result.success) {
    result.status = "FAIL";
  } else if (result.summary.reviewRequired > 0) {
    result.status = "PASS_WITH_REVIEW_REQUIRED";
  } else if (result.warnings.length > 0) {
    result.status = "PASS_WITH_WARNING";
  } else {
    result.status = "PASS";
  }

  return result;
}

/**
 * =========================================================
 * TRANSACTION CLASSIFICATION
 * =========================================================
 */

function classifyStage2FS6ATransactionTHR_(tx, master) {
  const candidate = {
    status: "",
    reason: "",
    snapshot: {
      UNIT_KIND_SNAPSHOT: "",
      TYPE_CODE_SNAPSHOT: "",
      TYPE_NAME_SNAPSHOT: "",
      LEGAL_STATUS_CODE_SNAPSHOT: "",
      LEGAL_STATUS_NAME_SNAPSHOT: "",
      PRICE_SCHEME_ID_SNAPSHOT: "",
      HARGA_M2_MASTER_SNAPSHOT: "",
      HARGA_CASH_DASAR_SNAPSHOT: "",
      STAGE2F_SNAPSHOT_STATUS: "",
      STAGE2F_SNAPSHOT_AT: "",
    },
    warnings: [],
    conflicts: [],
    errors: [],
  };

  if (master.unitKind === "NUP") {
    candidate.status = "NUP_PRESALES_COMPAT";
    candidate.reason =
      "Transaction mereferensikan NUP Presales Selection Right / Hak Pilih Buyer.";

    candidate.snapshot.UNIT_KIND_SNAPSHOT = "NUP";
    candidate.snapshot.STAGE2F_SNAPSHOT_STATUS = "NUP_PRESALES_COMPAT";

    // Cross-check legacy transaction identity.
    if (tx.legacyType !== "NUP" || tx.blok !== "NUP") {
      candidate.status = "REVIEW_REQUIRED";
      candidate.reason =
        "Master mengatakan NUP, tetapi legacy transaction TYPE/BLOK tidak konsisten.";

      candidate.conflicts.push({
        type: "NUP_TRANSACTION_IDENTITY_MISMATCH",
        row: tx.row,
        idTransaksi: tx.idTransaksi,
        idKavling: tx.idKavling,
        legacyType: tx.legacyType,
        blok: tx.blok,
        masterUnitKind: master.unitKind,
      });
      return candidate;
    }

    // NUP snapshot must not inherit product/legal/price-scheme fields.
    if (
      master.typeCode ||
      master.typeName ||
      master.legalStatusCode ||
      master.priceSchemeId
    ) {
      candidate.status = "REVIEW_REQUIRED";
      candidate.reason =
        "Master NUP mempunyai normalized Product/Legal/Price fields yang seharusnya blank.";

      candidate.conflicts.push({
        type: "NUP_MASTER_PRODUCT_FIELDS_NOT_BLANK",
        row: tx.row,
        idTransaksi: tx.idTransaksi,
        idKavling: tx.idKavling,
        masterTypeCode: master.typeCode,
        masterTypeName: master.typeName,
        masterLegalStatusCode: master.legalStatusCode,
        masterPriceSchemeId: master.priceSchemeId,
      });
      return candidate;
    }

    // If snapshot fields are already populated, V1 does not overwrite/reclassify.
    if (tx.snapshotAnyPopulated) {
      candidate.status = "REVIEW_REQUIRED";
      candidate.reason =
        "Snapshot Stage 2F transaksi sudah terisi; diagnostic V1 tidak melakukan silent overwrite.";

      candidate.conflicts.push({
        type: "EXISTING_TRANSACTION_SNAPSHOT_PRESENT",
        row: tx.row,
        idTransaksi: tx.idTransaksi,
        idKavling: tx.idKavling,
      });
      return candidate;
    }

    return candidate;
  }

  if (master.unitKind === "KAVLING") {
    candidate.status = "REVIEW_REQUIRED";
    candidate.reason =
      "Physical-kavling legacy transaction membutuhkan historical snapshot contract terpisah; V1 tidak menebak historical state dari current master.";

    return candidate;
  }

  candidate.status = "REVIEW_REQUIRED";
  candidate.reason =
    "UNIT_KIND master tidak dikenal atau belum ternormalisasi.";

  candidate.errors.push({
    type: "UNKNOWN_MASTER_UNIT_KIND",
    row: tx.row,
    idTransaksi: tx.idTransaksi,
    idKavling: tx.idKavling,
    masterUnitKind: master.unitKind,
  });

  return candidate;
}

/**
 * =========================================================
 * TRANSACTION INSPECTION
 * =========================================================
 */

function inspectStage2FS6ATransactionsTHR_(ss) {
  const cfg = STAGE2F_S6A_THR;
  const out = {
    records: [],
    errors: [],
  };

  const sh = ss.getSheetByName(cfg.transactionSheet);

  if (!sh) {
    out.errors.push({
      type: "MISSING_TRANSACTION_SHEET",
      sheet: cfg.transactionSheet,
    });
    return out;
  }

  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();

  if (lastRow <= cfg.transactionHeaderRow) {
    return out;
  }

  const headers = sh
    .getRange(cfg.transactionHeaderRow, 1, 1, lastCol)
    .getDisplayValues()[0]
    .map((v) => String(v || "").trim());

  const h = buildHeaderMapStage2FS6A_(
    headers,
    cfg.transactionSheet,
    out.errors,
  );

  cfg.requiredTransactionHeaders.concat(cfg.snapshotHeaders).forEach((name) => {
    if (h[name] === undefined) {
      out.errors.push({
        type: "MISSING_TRANSACTION_HEADER",
        header: name,
      });
    }
  });

  if (out.errors.length) return out;

  const rows = sh
    .getRange(
      cfg.transactionHeaderRow + 1,
      1,
      lastRow - cfg.transactionHeaderRow,
      lastCol,
    )
    .getValues();

  rows.forEach((row, idx) => {
    if (!rowHasDataStage2FS6A_(row)) return;

    const r = {
      row: cfg.transactionHeaderRow + 1 + idx,

      idTransaksi: normTextS6A_(row[h["ID_TRANSAKSI"]]),
      idKavling: normTextS6A_(row[h["ID_KAVLING"]]),
      blok: normCodeS6A_(row[h["BLOK"]]),
      legacyType: normCodeS6A_(row[h["TYPE"]]),
      luasM2: normNumS6A_(row[h["LUAS_M2"]]),

      paymentStatus: normCodeS6A_(row[h["PAYMENT_STATUS"]]),
      hargaKesepakatan: normNumS6A_(row[h["HARGA_KESEPAKATAN"]]),
      nominalBayar: normNumS6A_(row[h["NOMINAL_BAYAR"]]),
      sisaBayar: normNumS6A_(row[h["SISA_BAYAR"]]),
      statusTransaksi: normTextS6A_(row[h["STATUS_TRANSAKSI"]]),
      validasiFinance: normCodeS6A_(row[h["VALIDASI_FINANCE"]]),

      hargaPricelist: normNumS6A_(row[h["HARGA_PRICELIST"]]),
      hargaDealAktif: normNumS6A_(row[h["HARGA_DEAL_AKTIF"]]),
      statusHargaDeal: normTextS6A_(row[h["STATUS_HARGA_DEAL"]]),
      hargaPricelistAdjusted: normNumS6A_(row[h["HARGA_PRICELIST_ADJUSTED"]]),
      hargaPricelistOriginal: normNumS6A_(row[h["HARGA_PRICELIST_ORIGINAL"]]),

      existingSnapshot: {},
    };

    cfg.snapshotHeaders.forEach((name) => {
      r.existingSnapshot[name] = row[h[name]];
    });

    r.snapshotAnyPopulated = cfg.snapshotHeaders.some((name) => {
      const v = r.existingSnapshot[name];
      if (v instanceof Date) return true;
      return String(v ?? "").trim() !== "";
    });

    if (!r.idTransaksi) {
      out.errors.push({
        type: "MISSING_ID_TRANSAKSI",
        row: r.row,
      });
    }

    if (!r.idKavling) {
      out.errors.push({
        type: "MISSING_ID_KAVLING_TRANSACTION",
        row: r.row,
        idTransaksi: r.idTransaksi,
      });
    }

    out.records.push(r);
  });

  return out;
}

/**
 * =========================================================
 * MASTER KAVLING INSPECTION
 * =========================================================
 */

function inspectStage2FS6AMasterKavlingTHR_(ss) {
  const cfg = STAGE2F_S6A_THR;
  const out = {
    byId: {},
    errors: [],
  };

  const sh = ss.getSheetByName(cfg.masterKavlingSheet);

  if (!sh) {
    out.errors.push({
      type: "MISSING_MASTER_KAVLING_SHEET",
      sheet: cfg.masterKavlingSheet,
    });
    return out;
  }

  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();

  const headers = sh
    .getRange(cfg.masterKavlingHeaderRow, 1, 1, lastCol)
    .getDisplayValues()[0]
    .map((v) => String(v || "").trim());

  const h = buildHeaderMapStage2FS6A_(
    headers,
    cfg.masterKavlingSheet,
    out.errors,
  );

  cfg.requiredMasterHeaders.forEach((name) => {
    if (h[name] === undefined) {
      out.errors.push({
        type: "MISSING_MASTER_HEADER",
        header: name,
      });
    }
  });

  if (out.errors.length) return out;

  const rows = sh
    .getRange(
      cfg.masterKavlingHeaderRow + 1,
      1,
      lastRow - cfg.masterKavlingHeaderRow,
      lastCol,
    )
    .getValues();

  rows.forEach((row, idx) => {
    if (!rowHasDataStage2FS6A_(row)) return;

    const id = normTextS6A_(row[h["ID_KAVLING"]]);

    if (!id) return;

    if (out.byId[id]) {
      out.errors.push({
        type: "DUPLICATE_MASTER_ID_KAVLING",
        idKavling: id,
        rows: [out.byId[id].row, cfg.masterKavlingHeaderRow + 1 + idx],
      });
      return;
    }

    out.byId[id] = {
      row: cfg.masterKavlingHeaderRow + 1 + idx,
      idKavling: id,
      legacyType: normCodeS6A_(row[h["TYPE"]]),
      luasM2: normNumS6A_(row[h["LUAS_M2"]]),
      hargaM2Cash: normNumS6A_(row[h["HARGA_M2_CASH"]]),
      hargaCashDasar: normNumS6A_(row[h["HARGA_CASH_DASAR"]]),

      unitKind: normCodeS6A_(row[h["UNIT_KIND"]]),
      typeCode: normCodeS6A_(row[h["TYPE_CODE"]]),
      typeName: normTextS6A_(row[h["TYPE_NAME"]]),
      legalStatusCode: normCodeS6A_(row[h["LEGAL_STATUS_CODE"]]),
      priceSchemeId: normCodeS6A_(row[h["PRICE_SCHEME_ID"]]),
      migrationStatus: normCodeS6A_(row[h["STAGE2F_MIGRATION_STATUS"]]),
      migratedAt: row[h["STAGE2F_MIGRATED_AT"]],
    };
  });

  return out;
}

/**
 * =========================================================
 * DETAIL / HELPERS
 * =========================================================
 */

function detailStage2FS6A_(tx, master, candidate) {
  return {
    row: tx.row,
    idTransaksi: tx.idTransaksi,
    idKavling: tx.idKavling,

    legacyType: tx.legacyType,
    paymentStatus: tx.paymentStatus,
    statusTransaksi: tx.statusTransaksi,
    validasiFinance: tx.validasiFinance,

    hargaKesepakatan: tx.hargaKesepakatan,
    nominalBayar: tx.nominalBayar,
    sisaBayar: tx.sisaBayar,
    hargaPricelist: tx.hargaPricelist,
    hargaPricelistOriginal: tx.hargaPricelistOriginal,

    masterUnitKind: master ? master.unitKind : null,
    masterMigrationStatus: master ? master.migrationStatus : null,

    candidateStatus: candidate.status,
    reason: candidate.reason,
    candidateSnapshot: candidate.snapshot || null,
  };
}

function buildHeaderMapStage2FS6A_(headers, sheetName, errors) {
  const h = {};

  headers.forEach((name, idx) => {
    if (!name) return;

    if (h[name] !== undefined) {
      errors.push({
        type: "DUPLICATE_HEADER",
        sheet: sheetName,
        header: name,
        columns: [h[name] + 1, idx + 1],
      });
      return;
    }

    h[name] = idx;
  });

  return h;
}

function groupStage2FS6A_(obj, key, record) {
  const safeKey = String(key || "(BLANK)");
  if (!obj[safeKey]) obj[safeKey] = [];
  obj[safeKey].push(record);
}

function incStage2FS6A_(obj, key) {
  const safeKey = String(key || "(BLANK)");
  obj[safeKey] = (obj[safeKey] || 0) + 1;
}

function pushSampleStage2FS6A_(arr, item) {
  if (arr.length < STAGE2F_S6A_THR.detailSampleLimit) {
    arr.push(item);
  }
}

function profileKeyStage2FS6A_(value) {
  return value === null ? "(BLANK)" : String(value);
}

function rowHasDataStage2FS6A_(row) {
  return row.some((v) => {
    if (v instanceof Date) return true;
    return String(v ?? "").trim() !== "";
  });
}

/**
 * =========================================================
 * SAFETY / NORMALIZATION
 * =========================================================
 */

function getStage2FS6ASpreadsheetTHR_() {
  const cfg = STAGE2F_S6A_THR;

  if (
    typeof APP_CONFIG === "undefined" ||
    !APP_CONFIG ||
    !APP_CONFIG.spreadsheetId
  ) {
    throw new Error("APP_CONFIG.spreadsheetId tidak tersedia.");
  }

  if (String(APP_CONFIG.spreadsheetId).trim() !== cfg.spreadsheetId) {
    throw new Error("SAFETY BLOCK: bukan STAGING DB Stage 2F.");
  }

  const ss = SpreadsheetApp.openById(cfg.spreadsheetId);

  if (
    ss.getId() !== cfg.spreadsheetId ||
    ss.getName() !== cfg.spreadsheetName
  ) {
    throw new Error(
      "SAFETY BLOCK: runtime spreadsheet tidak cocok whitelist STAGING.",
    );
  }

  return ss;
}

function normCodeS6A_(v) {
  return String(v ?? "")
    .trim()
    .toUpperCase();
}

function normTextS6A_(v) {
  return String(v ?? "").trim();
}

function normNumS6A_(v) {
  if (v === "" || v === null || v === undefined) {
    return null;
  }

  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function formatStage2FS6ADateTHR_(date) {
  return Utilities.formatDate(
    date,
    STAGE2F_S6A_THR.timezone,
    "yyyy-MM-dd HH:mm:ss",
  );
}

/**
 * =========================================================
 * STRUCTURED LOGGING
 * =========================================================
 */

function logStage2FS6ATHR_(label, p) {
  console.log(
    "[STAGE 2F.2S6A][" +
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
        uniqueTransactionIds: p.summary.uniqueTransactionIds,
        uniqueKavlingRefs: p.summary.uniqueKavlingRefs,

        nupTransactionRows: p.summary.nupTransactionRows,
        physicalTransactionRows: p.summary.physicalTransactionRows,

        nupPresalesCompat: p.summary.nupPresalesCompat,
        reviewRequired: p.summary.reviewRequired,
        unresolvedMasterRefs: p.summary.unresolvedMasterRefs,

        snapshotBlankRows: p.summary.snapshotBlankRows,
        snapshotPopulatedRows: p.summary.snapshotPopulatedRows,

        duplicateTransactionIdGroups: p.summary.duplicateTransactionIdGroups,
        multiTransactionKavlingGroups: p.summary.multiTransactionKavlingGroups,

        warnings: p.warnings.length,
        conflicts: p.conflicts.length,
        errors: p.errors.length,

        spreadsheetId: p.spreadsheetId,
      }),
  );

  console.log(
    "[STAGE 2F.2S6A][BREAKDOWN_PAYMENT_STATUS] " +
      JSON.stringify(p.breakdownPaymentStatus),
  );

  console.log(
    "[STAGE 2F.2S6A][BREAKDOWN_TRANSACTION_STATUS] " +
      JSON.stringify(p.breakdownTransactionStatus),
  );

  console.log(
    "[STAGE 2F.2S6A][BREAKDOWN_FINANCE_VALIDATION] " +
      JSON.stringify(p.breakdownFinanceValidation),
  );

  console.log(
    "[STAGE 2F.2S6A][PRICE_PROFILES] " + JSON.stringify(p.priceProfiles),
  );

  if (p.multiTransactionKavlingRefs.length) {
    console.log(
      "[STAGE 2F.2S6A][MULTI_TRANSACTION_KAVLING_REFS] " +
        JSON.stringify(p.multiTransactionKavlingRefs),
    );
  }

  if (p.reviewRequiredRows.length) {
    console.warn(
      "[STAGE 2F.2S6A][REVIEW_REQUIRED] " +
        JSON.stringify(p.reviewRequiredRows),
    );
  }

  if (p.conflicts.length) {
    console.error("[STAGE 2F.2S6A][CONFLICTS] " + JSON.stringify(p.conflicts));
  }

  if (p.errors.length) {
    console.error("[STAGE 2F.2S6A][ERRORS] " + JSON.stringify(p.errors));
  }
}

/**
 * =========================================================
 * STAGE 2F.2S6C — CONTROLLED TRANSACTION SNAPSHOT APPLY
 * Version: 2F.2S6C-v1.0.0
 * =========================================================
 *
 * LOCKED BASELINE FIRST RUN:
 * - 68 transaction rows
 * - 68 unique ID_TRANSAKSI
 * - 67 unique ID_KAVLING
 * - 68 NUP transaction rows
 * - 0 physical transaction rows
 * - 68 NUP_PRESALES_COMPAT candidates
 * - 0 review required
 * - 0 unresolved master refs
 * - 68 blank snapshot rows
 * - 0 populated snapshot rows
 * - 0 duplicate transaction ID groups
 * - 1 multi-transaction kavling group (THR-NUP-034)
 * - 0 warnings / conflicts / errors
 *
 * WRITE SCOPE:
 *   TRANSAKSI_BUYER_THS!BB:BK ONLY
 *
 * SNAPSHOT VALUE FOR CURRENT 68 LEGACY NUP TRANSACTIONS:
 *   UNIT_KIND_SNAPSHOT           = NUP
 *   TYPE_CODE_SNAPSHOT           = blank
 *   TYPE_NAME_SNAPSHOT           = blank
 *   LEGAL_STATUS_CODE_SNAPSHOT   = blank
 *   LEGAL_STATUS_NAME_SNAPSHOT   = blank
 *   PRICE_SCHEME_ID_SNAPSHOT     = blank
 *   HARGA_M2_MASTER_SNAPSHOT     = blank
 *   HARGA_CASH_DASAR_SNAPSHOT   = blank
 *   STAGE2F_SNAPSHOT_STATUS      = NUP_PRESALES_COMPAT
 *   STAGE2F_SNAPSHOT_AT          = one batch timestamp
 */

const STAGE2F_S6C_THR = Object.freeze({
  stage: "2F.2S6C",
  version: "2F.2S6C-v1.0.0",

  verifyStage: "2F.2S6D",
  verifyVersion: "2F.2S6D-v1.0.0",

  // BB = 54, BK = 63.
  snapshotStartColumn: 54,
  snapshotColumnCount: 10,

  expected: Object.freeze({
    scannedRows: 68,
    uniqueTransactionIds: 68,
    uniqueKavlingRefs: 67,

    nupTransactionRows: 68,
    physicalTransactionRows: 0,

    nupPresalesCompat: 68,
    reviewRequired: 0,
    unresolvedMasterRefs: 0,

    snapshotBlankRowsFirstRun: 68,
    snapshotPopulatedRowsFirstRun: 0,

    duplicateTransactionIdGroups: 0,
    multiTransactionKavlingGroups: 1,

    activeTransactionRows: 67,
    voidErrorTransactionRows: 1,

    bfRows: 68,
    approvedFinanceRows: 68,

    hargaKesepakatan: 6000000,
    nominalBayar: 3000000,
    sisaBayar: 3000000,
    hargaPricelist: 6000000,
    hargaPricelistOriginal: 6000000,

    multiTransactionKavlingId: "THR-NUP-034",
  }),
});

/**
 * WRITE — STAGING ONLY.
 * Controlled one-batch migration ke BB:BK.
 */
function applyStage2FLegacyTransactionSnapshotTHR() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const ss = getStage2FS6ASpreadsheetTHR_();

    validateStage2FS6CSnapshotHeaderPositionTHR_(ss);

    const txInitial = inspectStage2FS6ATransactionsTHR_(ss);
    const masterInitial = inspectStage2FS6AMasterKavlingTHR_(ss);

    if (txInitial.errors.length || masterInitial.errors.length) {
      const structuralFailure = {
        stage: STAGE2F_S6C_THR.stage,
        version: STAGE2F_S6C_THR.version,
        environment: "STAGING",
        mode: "APPLY",
        status: "BLOCKED",
        success: false,
        spreadsheetId: ss.getId(),
        writtenRows: 0,
        warnings: [],
        conflicts: [],
        errors: [].concat(txInitial.errors).concat(masterInitial.errors),
      };

      logStage2FS6CApplyTHR_("APPLY_BLOCKED", structuralFailure);

      throw new Error("2F.2S6C blocked: structural inspection failed.");
    }

    validateStage2FS6CContiguousTransactionRowsTHR_(ss, txInitial.records);

    const snapshotState = summarizeStage2FS6CSnapshotPopulationTHR_(
      txInitial.records,
    );

    // -----------------------------------------------------
    // IDEMPOTENT RERUN
    // -----------------------------------------------------
    if (
      snapshotState.blankRows === 0 &&
      snapshotState.populatedRows === STAGE2F_S6C_THR.expected.scannedRows
    ) {
      const verifyExisting = buildStage2FS6DVerifyTHR_(ss);

      if (!verifyExisting.success) {
        logStage2FS6CApplyTHR_("ALREADY_APPLIED_VERIFY_FAILED", {
          stage: STAGE2F_S6C_THR.stage,
          version: STAGE2F_S6C_THR.version,
          environment: "STAGING",
          mode: "APPLY",
          status: "BLOCKED",
          success: false,
          spreadsheetId: ss.getId(),
          writtenRows: 0,
          warnings: verifyExisting.warnings,
          conflicts: verifyExisting.conflicts,
          errors: verifyExisting.errors,
        });

        throw new Error(
          "Snapshot sudah terisi tetapi verification tidak PASS.",
        );
      }

      const alreadyApplied = {
        stage: STAGE2F_S6C_THR.stage,
        version: STAGE2F_S6C_THR.version,
        environment: "STAGING",
        mode: "APPLY",
        status: "ALREADY_APPLIED",
        success: true,
        spreadsheetId: ss.getId(),
        scannedRows: verifyExisting.summary.scannedRows,
        writtenRows: 0,
        nupPresalesCompat: verifyExisting.summary.nupPresalesCompat,
        uniqueSnapshotTimestampCount:
          verifyExisting.summary.uniqueSnapshotTimestampCount,
        warnings: [],
        conflicts: [],
        errors: [],
      };

      logStage2FS6CApplyTHR_("ALREADY_APPLIED", alreadyApplied);

      return alreadyApplied;
    }

    // Mixed/partial existing snapshot is never allowed.
    if (
      snapshotState.blankRows !== STAGE2F_S6C_THR.expected.scannedRows ||
      snapshotState.populatedRows !== 0
    ) {
      const partial = {
        stage: STAGE2F_S6C_THR.stage,
        version: STAGE2F_S6C_THR.version,
        environment: "STAGING",
        mode: "APPLY",
        status: "BLOCKED",
        success: false,
        spreadsheetId: ss.getId(),
        writtenRows: 0,
        warnings: [],
        conflicts: [
          {
            type: "PARTIAL_OR_UNEXPECTED_SNAPSHOT_STATE",
            blankRows: snapshotState.blankRows,
            populatedRows: snapshotState.populatedRows,
          },
        ],
        errors: [],
      };

      logStage2FS6CApplyTHR_("APPLY_BLOCKED", partial);

      throw new Error(
        "2F.2S6C blocked: snapshot BB:BK tidak berada pada first-run blank state.",
      );
    }

    // -----------------------------------------------------
    // FRESH DIAGNOSTIC — locked first-run gate.
    // -----------------------------------------------------
    const diagnostic = buildStage2FS6ADiagnosticTHR_(ss);

    const preflight = validateStage2FS6CPreflightTHR_(diagnostic);

    if (!preflight.success) {
      logStage2FS6CApplyTHR_("APPLY_BLOCKED", preflight);

      throw new Error(
        "2F.2S6C APPLY blocked. Fresh diagnostic tidak memenuhi locked baseline.",
      );
    }

    const sheet = ss.getSheetByName(STAGE2F_S6A_THR.transactionSheet);

    if (!sheet) {
      throw new Error("TRANSAKSI_BUYER_THS tidak ditemukan.");
    }

    const firstDataRow = STAGE2F_S6A_THR.transactionHeaderRow + 1;
    const rowCount = STAGE2F_S6C_THR.expected.scannedRows;

    // -----------------------------------------------------
    // SOURCE + TARGET SNAPSHOT BEFORE WRITE
    // -----------------------------------------------------
    const sourceFingerprintBefore = computeStage2FS6CSourceFingerprintTHR_(
      txInitial.records,
      masterInitial,
    );

    const snapshotBefore = sheet
      .getRange(
        firstDataRow,
        STAGE2F_S6C_THR.snapshotStartColumn,
        rowCount,
        STAGE2F_S6C_THR.snapshotColumnCount,
      )
      .getValues();

    if (!stage2FS6CAllSnapshotCellsBlankTHR_(snapshotBefore)) {
      throw new Error(
        "TARGET GUARD: BB:BK tidak seluruhnya blank tepat sebelum build payload.",
      );
    }

    // -----------------------------------------------------
    // BUILD 68x10 IN MEMORY
    // -----------------------------------------------------
    const batchTimestamp = new Date();
    const writeMatrix = [];

    txInitial.records.forEach((tx) => {
      const master = masterInitial.byId[tx.idKavling];

      if (!master) {
        throw new Error(
          "NO PARTIAL MIGRATION: unresolved master ref " + tx.idKavling,
        );
      }

      const candidate = classifyStage2FS6ATransactionTHR_(tx, master);

      if (candidate.status !== "NUP_PRESALES_COMPAT") {
        throw new Error(
          "NO PARTIAL MIGRATION: row " +
            tx.row +
            " / " +
            tx.idTransaksi +
            " tidak lagi clean NUP candidate. status=" +
            candidate.status,
        );
      }

      writeMatrix.push([
        "NUP", // UNIT_KIND_SNAPSHOT
        "", // TYPE_CODE_SNAPSHOT
        "", // TYPE_NAME_SNAPSHOT
        "", // LEGAL_STATUS_CODE_SNAPSHOT
        "", // LEGAL_STATUS_NAME_SNAPSHOT
        "", // PRICE_SCHEME_ID_SNAPSHOT
        "", // HARGA_M2_MASTER_SNAPSHOT
        "", // HARGA_CASH_DASAR_SNAPSHOT
        "NUP_PRESALES_COMPAT", // STAGE2F_SNAPSHOT_STATUS
        batchTimestamp, // STAGE2F_SNAPSHOT_AT
      ]);
    });

    validateStage2FS6CWriteMatrixTHR_(writeMatrix);

    // -----------------------------------------------------
    // SOURCE STABILITY RE-CHECK IMMEDIATELY BEFORE WRITE
    // -----------------------------------------------------
    const txImmediatelyBefore = inspectStage2FS6ATransactionsTHR_(ss);
    const masterImmediatelyBefore = inspectStage2FS6AMasterKavlingTHR_(ss);

    if (
      txImmediatelyBefore.errors.length ||
      masterImmediatelyBefore.errors.length
    ) {
      throw new Error(
        "SOURCE STABILITY BLOCK: source menjadi invalid sebelum write.",
      );
    }

    const sourceFingerprintImmediatelyBefore =
      computeStage2FS6CSourceFingerprintTHR_(
        txImmediatelyBefore.records,
        masterImmediatelyBefore,
      );

    if (sourceFingerprintBefore !== sourceFingerprintImmediatelyBefore) {
      throw new Error(
        "SOURCE STABILITY BLOCK: transaction/master source berubah antara preflight dan write.",
      );
    }

    const targetImmediatelyBefore = sheet
      .getRange(
        firstDataRow,
        STAGE2F_S6C_THR.snapshotStartColumn,
        rowCount,
        STAGE2F_S6C_THR.snapshotColumnCount,
      )
      .getValues();

    if (!stage2FS6CMatrixEqualTHR_(snapshotBefore, targetImmediatelyBefore)) {
      throw new Error(
        "TARGET STABILITY BLOCK: BB:BK berubah setelah preflight.",
      );
    }

    // -----------------------------------------------------
    // THE ONLY WRITE — ONE BATCH BB:BK
    // -----------------------------------------------------
    sheet
      .getRange(
        firstDataRow,
        STAGE2F_S6C_THR.snapshotStartColumn,
        rowCount,
        STAGE2F_S6C_THR.snapshotColumnCount,
      )
      .setValues(writeMatrix);

    // BK timestamp formatting.
    sheet
      .getRange(
        firstDataRow,
        STAGE2F_S6C_THR.snapshotStartColumn + 9,
        rowCount,
        1,
      )
      .setNumberFormat("yyyy-mm-dd hh:mm:ss");

    SpreadsheetApp.flush();

    // -----------------------------------------------------
    // IMMEDIATE INDEPENDENT VERIFICATION
    // -----------------------------------------------------
    const verify = buildStage2FS6DVerifyTHR_(ss);

    if (!verify.success) {
      let rollbackSucceeded = false;
      let rollbackError = "";

      try {
        sheet
          .getRange(
            firstDataRow,
            STAGE2F_S6C_THR.snapshotStartColumn,
            rowCount,
            STAGE2F_S6C_THR.snapshotColumnCount,
          )
          .setValues(snapshotBefore);

        SpreadsheetApp.flush();
        rollbackSucceeded = true;
      } catch (rollbackEx) {
        rollbackError = String(
          rollbackEx && rollbackEx.message ? rollbackEx.message : rollbackEx,
        );
      }

      const failed = {
        stage: STAGE2F_S6C_THR.stage,
        version: STAGE2F_S6C_THR.version,
        environment: "STAGING",
        mode: "APPLY",
        status: rollbackSucceeded
          ? "VERIFY_FAILED_ROLLED_BACK"
          : "CRITICAL_VERIFY_FAILED_ROLLBACK_FAILED",
        success: false,
        spreadsheetId: ss.getId(),
        scannedRows: diagnostic.summary.scannedRows,
        writtenRows: rowCount,
        nupPresalesCompat: diagnostic.summary.nupPresalesCompat,
        batchTimestamp: formatStage2FS6ADateTHR_(batchTimestamp),
        sourceFingerprint: sourceFingerprintBefore,
        rollbackSucceeded: rollbackSucceeded,
        rollbackError: rollbackError,
        warnings: verify.warnings,
        conflicts: verify.conflicts,
        errors: verify.errors,
      };

      logStage2FS6CApplyTHR_("APPLY_VERIFY_FAILED", failed);

      throw new Error(
        "Immediate snapshot verification gagal. rollbackSucceeded=" +
          rollbackSucceeded,
      );
    }

    const result = {
      stage: STAGE2F_S6C_THR.stage,
      version: STAGE2F_S6C_THR.version,
      environment: "STAGING",
      mode: "APPLY",
      status: "PASS",
      success: true,
      spreadsheetId: ss.getId(),

      scannedRows: diagnostic.summary.scannedRows,
      writtenRows: rowCount,

      uniqueTransactionIds: diagnostic.summary.uniqueTransactionIds,
      uniqueKavlingRefs: diagnostic.summary.uniqueKavlingRefs,

      nupTransactionRows: diagnostic.summary.nupTransactionRows,
      physicalTransactionRows: diagnostic.summary.physicalTransactionRows,

      nupPresalesCompat: diagnostic.summary.nupPresalesCompat,

      batchTimestamp: formatStage2FS6ADateTHR_(batchTimestamp),
      sourceFingerprint: sourceFingerprintBefore,

      warnings: [],
      conflicts: [],
      errors: [],

      verification: {
        stage: verify.stage,
        status: verify.status,
        scannedRows: verify.summary.scannedRows,
        nupPresalesCompat: verify.summary.nupPresalesCompat,
        uniqueSnapshotTimestampCount:
          verify.summary.uniqueSnapshotTimestampCount,
      },
    };

    logStage2FS6CApplyTHR_("APPLY", result);

    return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * =========================================================
 * STAGE 2F.2S6D — INDEPENDENT SNAPSHOT VERIFY
 * READ ONLY
 * Version: 2F.2S6D-v1.0.0
 * =========================================================
 */

function verifyStage2FLegacyTransactionSnapshotTHR() {
  const ss = getStage2FS6ASpreadsheetTHR_();
  const result = buildStage2FS6DVerifyTHR_(ss);

  logStage2FS6DVerifyTHR_("VERIFY", result);

  return result;
}

function buildStage2FS6DVerifyTHR_(ss) {
  const result = {
    stage: STAGE2F_S6C_THR.verifyStage,
    version: STAGE2F_S6C_THR.verifyVersion,
    environment: "STAGING",
    mode: "VERIFY_READ_ONLY",
    status: "",
    success: true,
    spreadsheetId: ss.getId(),

    summary: {
      scannedRows: 0,
      uniqueTransactionIds: 0,
      uniqueKavlingRefs: 0,

      nupPresalesCompat: 0,
      physicalSnapshots: 0,

      blankTypeCode: 0,
      blankTypeName: 0,
      blankLegalCode: 0,
      blankLegalName: 0,
      blankPriceScheme: 0,
      blankHargaM2Master: 0,
      blankHargaCashDasar: 0,

      duplicateTransactionIdGroups: 0,
      multiTransactionKavlingGroups: 0,

      uniqueSnapshotTimestampCount: 0,
    },

    warnings: [],
    conflicts: [],
    errors: [],
  };

  try {
    validateStage2FS6CSnapshotHeaderPositionTHR_(ss);
  } catch (ex) {
    result.errors.push({
      type: "SNAPSHOT_HEADER_POSITION_INVALID",
      message: String(ex && ex.message ? ex.message : ex),
    });
  }

  const tx = inspectStage2FS6ATransactionsTHR_(ss);
  const master = inspectStage2FS6AMasterKavlingTHR_(ss);

  result.errors.push(...tx.errors, ...master.errors);

  if (result.errors.length) {
    result.success = false;
    result.status = "FAIL";
    return result;
  }

  result.summary.scannedRows = tx.records.length;

  const transactionGroups = {};
  const kavlingGroups = {};
  const timestamps = {};

  tx.records.forEach((r) => {
    groupStage2FS6A_(transactionGroups, r.idTransaksi, r);
    groupStage2FS6A_(kavlingGroups, r.idKavling, r);

    const m = master.byId[r.idKavling];

    if (!m) {
      result.errors.push({
        type: "UNRESOLVED_MASTER_REF",
        row: r.row,
        idTransaksi: r.idTransaksi,
        idKavling: r.idKavling,
      });
      return;
    }

    if (m.unitKind !== "NUP" || m.migrationStatus !== "NUP_PRESALES_COMPAT") {
      result.conflicts.push({
        type: "MASTER_NUP_CONTRACT_MISMATCH",
        row: r.row,
        idTransaksi: r.idTransaksi,
        idKavling: r.idKavling,
        masterUnitKind: m.unitKind,
        masterMigrationStatus: m.migrationStatus,
      });
    }

    if (r.legacyType !== "NUP" || r.blok !== "NUP") {
      result.conflicts.push({
        type: "LEGACY_TRANSACTION_NUP_IDENTITY_MISMATCH",
        row: r.row,
        idTransaksi: r.idTransaksi,
        idKavling: r.idKavling,
        type: r.legacyType,
        blok: r.blok,
      });
    }

    const s = r.existingSnapshot;

    verifyStage2FS6DTextFieldTHR_(
      result,
      r,
      "UNIT_KIND_SNAPSHOT",
      s["UNIT_KIND_SNAPSHOT"],
      "NUP",
    );

    verifyStage2FS6DBlankFieldTHR_(
      result,
      r,
      "TYPE_CODE_SNAPSHOT",
      s["TYPE_CODE_SNAPSHOT"],
      "blankTypeCode",
    );

    verifyStage2FS6DBlankFieldTHR_(
      result,
      r,
      "TYPE_NAME_SNAPSHOT",
      s["TYPE_NAME_SNAPSHOT"],
      "blankTypeName",
    );

    verifyStage2FS6DBlankFieldTHR_(
      result,
      r,
      "LEGAL_STATUS_CODE_SNAPSHOT",
      s["LEGAL_STATUS_CODE_SNAPSHOT"],
      "blankLegalCode",
    );

    verifyStage2FS6DBlankFieldTHR_(
      result,
      r,
      "LEGAL_STATUS_NAME_SNAPSHOT",
      s["LEGAL_STATUS_NAME_SNAPSHOT"],
      "blankLegalName",
    );

    verifyStage2FS6DBlankFieldTHR_(
      result,
      r,
      "PRICE_SCHEME_ID_SNAPSHOT",
      s["PRICE_SCHEME_ID_SNAPSHOT"],
      "blankPriceScheme",
    );

    verifyStage2FS6DBlankFieldTHR_(
      result,
      r,
      "HARGA_M2_MASTER_SNAPSHOT",
      s["HARGA_M2_MASTER_SNAPSHOT"],
      "blankHargaM2Master",
    );

    verifyStage2FS6DBlankFieldTHR_(
      result,
      r,
      "HARGA_CASH_DASAR_SNAPSHOT",
      s["HARGA_CASH_DASAR_SNAPSHOT"],
      "blankHargaCashDasar",
    );

    verifyStage2FS6DTextFieldTHR_(
      result,
      r,
      "STAGE2F_SNAPSHOT_STATUS",
      s["STAGE2F_SNAPSHOT_STATUS"],
      "NUP_PRESALES_COMPAT",
    );

    if (
      normCodeS6A_(s["UNIT_KIND_SNAPSHOT"]) === "NUP" &&
      normCodeS6A_(s["STAGE2F_SNAPSHOT_STATUS"]) === "NUP_PRESALES_COMPAT"
    ) {
      result.summary.nupPresalesCompat += 1;
    } else {
      result.summary.physicalSnapshots += 1;
    }

    const snapshotAt = s["STAGE2F_SNAPSHOT_AT"];

    if (!(snapshotAt instanceof Date) || isNaN(snapshotAt.getTime())) {
      result.conflicts.push({
        type: "MISSING_OR_INVALID_SNAPSHOT_TIMESTAMP",
        row: r.row,
        idTransaksi: r.idTransaksi,
        idKavling: r.idKavling,
        actual: snapshotAt,
      });
    } else {
      timestamps[String(snapshotAt.getTime())] = true;
    }
  });

  result.summary.uniqueTransactionIds = Object.keys(transactionGroups).length;
  result.summary.uniqueKavlingRefs = Object.keys(kavlingGroups).length;

  Object.keys(transactionGroups).forEach((key) => {
    if (transactionGroups[key].length > 1) {
      result.summary.duplicateTransactionIdGroups += 1;

      result.conflicts.push({
        type: "DUPLICATE_ID_TRANSAKSI",
        idTransaksi: key,
        rows: transactionGroups[key].map((x) => x.row),
      });
    }
  });

  const multiGroups = [];

  Object.keys(kavlingGroups).forEach((key) => {
    if (kavlingGroups[key].length > 1) {
      result.summary.multiTransactionKavlingGroups += 1;

      multiGroups.push({
        idKavling: key,
        rows: kavlingGroups[key].map((x) => x.row),
        transactionStatuses: kavlingGroups[key].map((x) => x.statusTransaksi),
      });
    }
  });

  result.summary.uniqueSnapshotTimestampCount = Object.keys(timestamps).length;

  validateStage2FS6DLockedCountsTHR_(result, multiGroups, tx.records);

  result.success = result.errors.length === 0 && result.conflicts.length === 0;

  result.status = result.success ? "PASS" : "FAIL";

  return result;
}

/**
 * =========================================================
 * S6C PREFLIGHT / STABILITY / MATRIX HELPERS
 * =========================================================
 */

function validateStage2FS6CPreflightTHR_(diagnostic) {
  const e = STAGE2F_S6C_THR.expected;

  const out = {
    stage: STAGE2F_S6C_THR.stage,
    version: STAGE2F_S6C_THR.version,
    environment: "STAGING",
    mode: "PREFLIGHT_READ_ONLY",
    status: "",
    success: true,
    spreadsheetId: diagnostic.spreadsheetId,
    warnings: [],
    conflicts: [],
    errors: [],
  };

  if (!diagnostic.success) {
    out.errors.push({
      type: "FRESH_DIAGNOSTIC_NOT_PASS",
      diagnosticStatus: diagnostic.status,
    });
  }

  if (diagnostic.warnings.length !== 0) {
    out.errors.push({
      type: "DIAGNOSTIC_WARNINGS_NOT_ZERO",
      actual: diagnostic.warnings.length,
    });
  }

  if (diagnostic.conflicts.length !== 0) {
    out.conflicts.push(...diagnostic.conflicts);
  }

  if (diagnostic.errors.length !== 0) {
    out.errors.push(...diagnostic.errors);
  }

  const checks = [
    ["scannedRows", diagnostic.summary.scannedRows, e.scannedRows],
    [
      "uniqueTransactionIds",
      diagnostic.summary.uniqueTransactionIds,
      e.uniqueTransactionIds,
    ],
    [
      "uniqueKavlingRefs",
      diagnostic.summary.uniqueKavlingRefs,
      e.uniqueKavlingRefs,
    ],
    [
      "nupTransactionRows",
      diagnostic.summary.nupTransactionRows,
      e.nupTransactionRows,
    ],
    [
      "physicalTransactionRows",
      diagnostic.summary.physicalTransactionRows,
      e.physicalTransactionRows,
    ],
    [
      "nupPresalesCompat",
      diagnostic.summary.nupPresalesCompat,
      e.nupPresalesCompat,
    ],
    ["reviewRequired", diagnostic.summary.reviewRequired, e.reviewRequired],
    [
      "unresolvedMasterRefs",
      diagnostic.summary.unresolvedMasterRefs,
      e.unresolvedMasterRefs,
    ],
    [
      "snapshotBlankRows",
      diagnostic.summary.snapshotBlankRows,
      e.snapshotBlankRowsFirstRun,
    ],
    [
      "snapshotPopulatedRows",
      diagnostic.summary.snapshotPopulatedRows,
      e.snapshotPopulatedRowsFirstRun,
    ],
    [
      "duplicateTransactionIdGroups",
      diagnostic.summary.duplicateTransactionIdGroups,
      e.duplicateTransactionIdGroups,
    ],
    [
      "multiTransactionKavlingGroups",
      diagnostic.summary.multiTransactionKavlingGroups,
      e.multiTransactionKavlingGroups,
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

  validateStage2FS6CDistributionTHR_(diagnostic, out.errors);

  out.success = out.errors.length === 0 && out.conflicts.length === 0;

  out.status = out.success ? "READY_TO_APPLY" : "BLOCKED";

  return out;
}

function validateStage2FS6CDistributionTHR_(d, errors) {
  const e = STAGE2F_S6C_THR.expected;

  const assertions = [
    ["PAYMENT_STATUS_BF", d.breakdownPaymentStatus["BF"] || 0, e.bfRows],
    [
      "FINANCE_APPROVED",
      d.breakdownFinanceValidation["APPROVED"] || 0,
      e.approvedFinanceRows,
    ],
    [
      "STATUS_AKTIF",
      d.breakdownTransactionStatus["Aktif"] || 0,
      e.activeTransactionRows,
    ],
    [
      "STATUS_VOID_ERROR",
      d.breakdownTransactionStatus["Void - Error"] || 0,
      e.voidErrorTransactionRows,
    ],
    [
      "HARGA_KESEPAKATAN_6000000",
      d.priceProfiles.hargaKesepakatan[String(e.hargaKesepakatan)] || 0,
      e.scannedRows,
    ],
    [
      "NOMINAL_BAYAR_3000000",
      d.priceProfiles.nominalBayar[String(e.nominalBayar)] || 0,
      e.scannedRows,
    ],
    [
      "SISA_BAYAR_3000000",
      d.priceProfiles.sisaBayar[String(e.sisaBayar)] || 0,
      e.scannedRows,
    ],
    [
      "HARGA_PRICELIST_6000000",
      d.priceProfiles.hargaPricelist[String(e.hargaPricelist)] || 0,
      e.scannedRows,
    ],
    [
      "HARGA_PRICELIST_ORIGINAL_6000000",
      d.priceProfiles.hargaPricelistOriginal[
        String(e.hargaPricelistOriginal)
      ] || 0,
      e.scannedRows,
    ],
  ];

  assertions.forEach((x) => {
    if (x[1] !== x[2]) {
      errors.push({
        type: "LOCKED_DISTRIBUTION_MISMATCH",
        field: x[0],
        actual: x[1],
        expected: x[2],
      });
    }
  });

  if (
    d.multiTransactionKavlingRefs.length !== 1 ||
    d.multiTransactionKavlingRefs[0].idKavling !== e.multiTransactionKavlingId
  ) {
    errors.push({
      type: "LOCKED_MULTI_TRANSACTION_GROUP_MISMATCH",
      actual: d.multiTransactionKavlingRefs,
    });
  }
}

function summarizeStage2FS6CSnapshotPopulationTHR_(records) {
  let blankRows = 0;
  let populatedRows = 0;

  records.forEach((r) => {
    if (r.snapshotAnyPopulated) {
      populatedRows += 1;
    } else {
      blankRows += 1;
    }
  });

  return {
    blankRows: blankRows,
    populatedRows: populatedRows,
  };
}

function validateStage2FS6CSnapshotHeaderPositionTHR_(ss) {
  const sh = ss.getSheetByName(STAGE2F_S6A_THR.transactionSheet);

  if (!sh) {
    throw new Error("TRANSAKSI_BUYER_THS tidak ditemukan.");
  }

  const lastCol = sh.getLastColumn();

  if (
    lastCol <
    STAGE2F_S6C_THR.snapshotStartColumn +
      STAGE2F_S6C_THR.snapshotColumnCount -
      1
  ) {
    throw new Error("Snapshot columns BB:BK tidak lengkap.");
  }

  const actual = sh
    .getRange(
      STAGE2F_S6A_THR.transactionHeaderRow,
      STAGE2F_S6C_THR.snapshotStartColumn,
      1,
      STAGE2F_S6C_THR.snapshotColumnCount,
    )
    .getDisplayValues()[0]
    .map((x) => String(x || "").trim());

  const expected = Array.from(STAGE2F_S6A_THR.snapshotHeaders);

  const differences = [];

  expected.forEach((header, idx) => {
    if (actual[idx] !== header) {
      differences.push({
        column: STAGE2F_S6C_THR.snapshotStartColumn + idx,
        expected: header,
        actual: actual[idx],
      });
    }
  });

  if (differences.length) {
    throw new Error(
      "SNAPSHOT HEADER POSITION BLOCK: " + JSON.stringify(differences),
    );
  }
}

function validateStage2FS6CContiguousTransactionRowsTHR_(ss, records) {
  const sh = ss.getSheetByName(STAGE2F_S6A_THR.transactionSheet);

  const expectedRows = STAGE2F_S6C_THR.expected.scannedRows;

  if (
    sh.getLastRow() - STAGE2F_S6A_THR.transactionHeaderRow !== expectedRows ||
    records.length !== expectedRows
  ) {
    throw new Error(
      "CONTIGUOUS ROW BLOCK: expected exactly 68 transaction data rows.",
    );
  }

  for (let i = 0; i < records.length; i++) {
    const expectedRow = STAGE2F_S6A_THR.transactionHeaderRow + 1 + i;

    if (records[i].row !== expectedRow) {
      throw new Error(
        "ROW ORDER/GAP BLOCK: index=" +
          i +
          " actual=" +
          records[i].row +
          " expected=" +
          expectedRow,
      );
    }
  }
}

function computeStage2FS6CSourceFingerprintTHR_(records, master) {
  const source = records
    .map((r) => {
      const m = master.byId[r.idKavling];

      return [
        r.idTransaksi,
        r.idKavling,
        r.blok,
        r.legacyType,
        valueForStage2FS6CFingerprintTHR_(r.luasM2),
        r.paymentStatus,
        r.statusTransaksi,
        r.validasiFinance,
        valueForStage2FS6CFingerprintTHR_(r.hargaKesepakatan),
        valueForStage2FS6CFingerprintTHR_(r.nominalBayar),
        valueForStage2FS6CFingerprintTHR_(r.sisaBayar),
        valueForStage2FS6CFingerprintTHR_(r.hargaPricelist),
        valueForStage2FS6CFingerprintTHR_(r.hargaPricelistAdjusted),
        valueForStage2FS6CFingerprintTHR_(r.hargaPricelistOriginal),
        m ? m.unitKind : "",
        m ? m.migrationStatus : "",
        m ? m.typeCode : "",
        m ? m.legalStatusCode : "",
        m ? m.priceSchemeId : "",
      ].join("|");
    })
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

function valueForStage2FS6CFingerprintTHR_(value) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value);
}

function validateStage2FS6CWriteMatrixTHR_(matrix) {
  if (matrix.length !== STAGE2F_S6C_THR.expected.scannedRows) {
    throw new Error("WRITE MATRIX ROW COUNT FAILED: " + matrix.length);
  }

  matrix.forEach((row, idx) => {
    if (row.length !== STAGE2F_S6C_THR.snapshotColumnCount) {
      throw new Error("WRITE MATRIX COLUMN COUNT FAILED at index " + idx);
    }

    const expected = ["NUP", "", "", "", "", "", "", "", "NUP_PRESALES_COMPAT"];

    for (let col = 0; col < 9; col++) {
      const actual = String(
        row[col] === null || row[col] === undefined ? "" : row[col],
      );

      if (actual !== expected[col]) {
        throw new Error(
          "WRITE MATRIX CONTRACT FAILED rowIndex=" +
            idx +
            " colIndex=" +
            col +
            " actual=" +
            actual,
        );
      }
    }

    if (!(row[9] instanceof Date) || isNaN(row[9].getTime())) {
      throw new Error("WRITE MATRIX timestamp invalid at rowIndex=" + idx);
    }
  });

  const uniqueTs = {};
  matrix.forEach((row) => {
    uniqueTs[String(row[9].getTime())] = true;
  });

  if (Object.keys(uniqueTs).length !== 1) {
    throw new Error("WRITE MATRIX harus memakai satu batch timestamp.");
  }
}

function stage2FS6CAllSnapshotCellsBlankTHR_(matrix) {
  return matrix.every((row) =>
    row.every((v) => {
      if (v instanceof Date) return false;

      return String(v === null || v === undefined ? "" : v).trim() === "";
    }),
  );
}

function stage2FS6CMatrixEqualTHR_(a, b) {
  if (!a || !b || a.length !== b.length) {
    return false;
  }

  for (let r = 0; r < a.length; r++) {
    if (a[r].length !== b[r].length) {
      return false;
    }

    for (let c = 0; c < a[r].length; c++) {
      const av = a[r][c];
      const bv = b[r][c];

      if (av instanceof Date && bv instanceof Date) {
        if (av.getTime() !== bv.getTime()) {
          return false;
        }
      } else {
        const as = String(av === null || av === undefined ? "" : av);

        const bs = String(bv === null || bv === undefined ? "" : bv);

        if (as !== bs) {
          return false;
        }
      }
    }
  }

  return true;
}

/**
 * =========================================================
 * S6D VERIFY HELPERS
 * =========================================================
 */

function verifyStage2FS6DTextFieldTHR_(
  result,
  record,
  field,
  actual,
  expected,
) {
  if (normCodeS6A_(actual) !== normCodeS6A_(expected)) {
    result.conflicts.push({
      type: "SNAPSHOT_FIELD_MISMATCH",
      row: record.row,
      idTransaksi: record.idTransaksi,
      idKavling: record.idKavling,
      field: field,
      actual: normTextS6A_(actual),
      expected: normTextS6A_(expected),
    });
  }
}

function verifyStage2FS6DBlankFieldTHR_(
  result,
  record,
  field,
  actual,
  counterName,
) {
  const blank =
    !(actual instanceof Date) &&
    String(actual === null || actual === undefined ? "" : actual).trim() === "";

  if (blank) {
    result.summary[counterName] += 1;
    return;
  }

  result.conflicts.push({
    type: "SNAPSHOT_FIELD_EXPECTED_BLANK",
    row: record.row,
    idTransaksi: record.idTransaksi,
    idKavling: record.idKavling,
    field: field,
    actual: actual,
  });
}

function validateStage2FS6DLockedCountsTHR_(result, multiGroups, records) {
  const e = STAGE2F_S6C_THR.expected;
  const s = result.summary;

  const checks = [
    ["scannedRows", s.scannedRows, e.scannedRows],
    ["uniqueTransactionIds", s.uniqueTransactionIds, e.uniqueTransactionIds],
    ["uniqueKavlingRefs", s.uniqueKavlingRefs, e.uniqueKavlingRefs],
    ["nupPresalesCompat", s.nupPresalesCompat, e.nupPresalesCompat],
    ["physicalSnapshots", s.physicalSnapshots, 0],
    ["blankTypeCode", s.blankTypeCode, e.scannedRows],
    ["blankTypeName", s.blankTypeName, e.scannedRows],
    ["blankLegalCode", s.blankLegalCode, e.scannedRows],
    ["blankLegalName", s.blankLegalName, e.scannedRows],
    ["blankPriceScheme", s.blankPriceScheme, e.scannedRows],
    ["blankHargaM2Master", s.blankHargaM2Master, e.scannedRows],
    ["blankHargaCashDasar", s.blankHargaCashDasar, e.scannedRows],
    [
      "duplicateTransactionIdGroups",
      s.duplicateTransactionIdGroups,
      e.duplicateTransactionIdGroups,
    ],
    [
      "multiTransactionKavlingGroups",
      s.multiTransactionKavlingGroups,
      e.multiTransactionKavlingGroups,
    ],
    ["uniqueSnapshotTimestampCount", s.uniqueSnapshotTimestampCount, 1],
  ];

  checks.forEach((x) => {
    if (x[1] !== x[2]) {
      result.errors.push({
        type: "SNAPSHOT_VERIFY_COUNT_MISMATCH",
        field: x[0],
        actual: x[1],
        expected: x[2],
      });
    }
  });

  if (
    multiGroups.length !== 1 ||
    multiGroups[0].idKavling !== e.multiTransactionKavlingId
  ) {
    result.errors.push({
      type: "SNAPSHOT_MULTI_TRANSACTION_GROUP_MISMATCH",
      actual: multiGroups,
    });
  }

  // Preserve locked source distributions as another audit layer.
  const statusCounts = {};
  const paymentCounts = {};
  const financeCounts = {};

  records.forEach((r) => {
    incStage2FS6A_(statusCounts, r.statusTransaksi);
    incStage2FS6A_(paymentCounts, r.paymentStatus);
    incStage2FS6A_(financeCounts, r.validasiFinance);
  });

  if (
    (statusCounts["Aktif"] || 0) !== e.activeTransactionRows ||
    (statusCounts["Void - Error"] || 0) !== e.voidErrorTransactionRows
  ) {
    result.errors.push({
      type: "SOURCE_TRANSACTION_STATUS_DISTRIBUTION_CHANGED",
      actual: statusCounts,
    });
  }

  if ((paymentCounts["BF"] || 0) !== e.bfRows) {
    result.errors.push({
      type: "SOURCE_PAYMENT_STATUS_DISTRIBUTION_CHANGED",
      actual: paymentCounts,
    });
  }

  if ((financeCounts["APPROVED"] || 0) !== e.approvedFinanceRows) {
    result.errors.push({
      type: "SOURCE_FINANCE_DISTRIBUTION_CHANGED",
      actual: financeCounts,
    });
  }
}

/**
 * =========================================================
 * STRUCTURED LOGGING — S6C / S6D
 * =========================================================
 */

function logStage2FS6CApplyTHR_(label, p) {
  const warnings = p.warnings || [];
  const conflicts = p.conflicts || [];
  const errors = p.errors || [];

  console.log(
    "[STAGE 2F.2S6C][" +
      label +
      "] " +
      JSON.stringify({
        stage: p.stage || STAGE2F_S6C_THR.stage,
        version: p.version || STAGE2F_S6C_THR.version,
        environment: p.environment || "STAGING",
        mode: p.mode || "APPLY",
        status: p.status || "",
        success: p.success !== false,

        scannedRows: p.scannedRows,
        writtenRows: p.writtenRows,

        uniqueTransactionIds: p.uniqueTransactionIds,
        uniqueKavlingRefs: p.uniqueKavlingRefs,

        nupTransactionRows: p.nupTransactionRows,
        physicalTransactionRows: p.physicalTransactionRows,

        nupPresalesCompat: p.nupPresalesCompat,

        uniqueSnapshotTimestampCount: p.uniqueSnapshotTimestampCount,

        warnings: warnings.length,
        conflicts: conflicts.length,
        errors: errors.length,

        batchTimestamp: p.batchTimestamp || "",
        sourceFingerprint: p.sourceFingerprint || "",
        spreadsheetId: p.spreadsheetId || "",
      }),
  );

  if (conflicts.length) {
    console.error("[STAGE 2F.2S6C][CONFLICTS] " + JSON.stringify(conflicts));
  }

  if (errors.length) {
    console.error("[STAGE 2F.2S6C][ERRORS] " + JSON.stringify(errors));
  }
}

function logStage2FS6DVerifyTHR_(label, p) {
  console.log(
    "[STAGE 2F.2S6D][" +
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
        uniqueTransactionIds: p.summary.uniqueTransactionIds,
        uniqueKavlingRefs: p.summary.uniqueKavlingRefs,

        nupPresalesCompat: p.summary.nupPresalesCompat,
        physicalSnapshots: p.summary.physicalSnapshots,

        blankTypeCode: p.summary.blankTypeCode,
        blankTypeName: p.summary.blankTypeName,
        blankLegalCode: p.summary.blankLegalCode,
        blankLegalName: p.summary.blankLegalName,
        blankPriceScheme: p.summary.blankPriceScheme,
        blankHargaM2Master: p.summary.blankHargaM2Master,
        blankHargaCashDasar: p.summary.blankHargaCashDasar,

        duplicateTransactionIdGroups: p.summary.duplicateTransactionIdGroups,
        multiTransactionKavlingGroups: p.summary.multiTransactionKavlingGroups,

        uniqueSnapshotTimestampCount: p.summary.uniqueSnapshotTimestampCount,

        warnings: p.warnings.length,
        conflicts: p.conflicts.length,
        errors: p.errors.length,

        spreadsheetId: p.spreadsheetId,
      }),
  );

  if (p.conflicts.length) {
    console.error("[STAGE 2F.2S6D][CONFLICTS] " + JSON.stringify(p.conflicts));
  }

  if (p.errors.length) {
    console.error("[STAGE 2F.2S6D][ERRORS] " + JSON.stringify(p.errors));
  }
}
