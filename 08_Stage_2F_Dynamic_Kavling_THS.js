/**
 * =========================================================
 * STAGE 2F.1A — READ-ONLY DATABASE STRUCTURE AUDIT
 * Sistem Admin THS — Dynamic Kavling Architecture
 * Version: 2F.1A-v1.0.0
 * =========================================================
 * SAFETY CONTRACT:
 * - READ ONLY. Tidak menulis, menambah, menghapus, memindahkan,
 *   mengurutkan, atau memformat cell/sheet apa pun.
 * - Tidak memanggil function ensure/setup/save/update/delete existing.
 * - Aman dijalankan berulang kali pada DB testing maupun DB real.
 *
 * PUBLIC FUNCTIONS:
 * 1) auditStage2FDatabaseReadinessTHS()
 * 2) testStage2FMasterKavlingStructureTHS()
 * 3) testStage2FMasterTypeHargaStructureTHS()
 * 4) testStage2FTransactionStructureTHS()
 * 5) testStage2FReferenceIntegrityTHS()
 * 6) logStage2FAuditSummaryTHS()
 */

const STAGE_2F_AUDIT_CONFIG = Object.freeze({
  VERSION: '2F.1A-v1.0.0',
  STAGE: '2F.1A',
  MODE: 'READ_ONLY',
  TIMEZONE: 'Asia/Jakarta',
  MAX_SAMPLE_VALUES: 12,
  MAX_DETAIL_ITEMS: 100,
  SHEETS: Object.freeze({
    MASTER_KAVLING: Object.freeze({
      name: 'MASTER_KAVLING_THS',
      requiredHeader: 'ID_KAVLING',
      primaryKey: 'ID_KAVLING',
      importantHeaders: Object.freeze([
        'ID_KAVLING', 'ID_PROJECT', 'BLOK', 'NO_KAVLING', 'NO_SITEPLAN',
        'TYPE', 'LUAS_M2', 'HARGA_M2_CASH', 'HARGA_CASH_DASAR',
        'HARGA_M2_CICILAN', 'HARGA_CICILAN_DASAR', 'SPARE_DISKON_DEV',
        'HARGA_MIN_SETELAH_DISKON', 'STATUS_KAVLING', 'STATUS_LAHAN',
        'STATUS_VALIDASI_DIMENSI', 'IS_ACTIVE', 'LAST_UPDATE'
      ]),
      futureHeaders: Object.freeze([
        'TYPE_CODE', 'TYPE_NAME', 'STATUS_LEGALITAS', 'PRICE_SCHEME_ID'
      ])
    }),
    MASTER_TYPE_HARGA: Object.freeze({
      name: 'MASTER_TYPE_HARGA',
      requiredHeader: 'TYPE',
      primaryKey: 'TYPE',
      importantHeaders: Object.freeze([
        'TYPE', 'HARGA_M2_CASH', 'HARGA_M2_CICILAN', 'SPARE_DISKON_DEV',
        'MINIMAL_BF', 'MINIMAL_DP_PERSEN', 'FEE_AGENCY_PERSEN', 'IS_ACTIVE'
      ]),
      futureHeaders: Object.freeze([
        'PRICE_SCHEME_ID', 'DISPLAY_NAME', 'TYPE_CODE', 'TYPE_NAME',
        'STATUS_LEGALITAS', 'URUTAN_PRIORITY', 'COLOR_TOKEN'
      ])
    }),
    TRANSAKSI: Object.freeze({
      name: 'TRANSAKSI_BUYER_THS',
      requiredHeader: 'ID_TRANSAKSI',
      primaryKey: 'ID_TRANSAKSI',
      importantHeaders: Object.freeze([
        'ID_TRANSAKSI', 'ID_BUYER', 'ID_KAVLING', 'TYPE', 'LUAS_M2',
        'HARGA_KESEPAKATAN', 'NOMINAL_BAYAR', 'SISA_BAYAR',
        'PAYMENT_STATUS', 'STATUS_TRANSAKSI', 'VALIDASI_FINANCE',
        'CREATED_BY', 'CREATED_AT'
      ]),
      futureHeaders: Object.freeze([
        'TYPE_CODE_SNAPSHOT', 'TYPE_NAME_SNAPSHOT', 'LEGAL_STATUS_SNAPSHOT',
        'PRICE_SCHEME_ID_SNAPSHOT', 'HARGA_M2_MASTER_SNAPSHOT',
        'HARGA_CASH_DASAR_SNAPSHOT'
      ])
    })
  })
});

/**
 * MAIN AUDIT — read-only.
 * Jalankan function ini dari Apps Script editor.
 */
function auditStage2FDatabaseReadinessTHS() {
  const startedAt = new Date();
  const ss = getStage2FSpreadsheetReadOnlyTHS_();

  const audit = {
    success: true,
    stage: STAGE_2F_AUDIT_CONFIG.STAGE,
    version: STAGE_2F_AUDIT_CONFIG.VERSION,
    mode: STAGE_2F_AUDIT_CONFIG.MODE,
    spreadsheet: {
      id: ss.getId(),
      name: ss.getName(),
      timezone: ss.getSpreadsheetTimeZone() || STAGE_2F_AUDIT_CONFIG.TIMEZONE,
      sheetCount: ss.getSheets().length
    },
    generatedAt: formatStage2FDateTimeTHS_(startedAt),
    sheets: {},
    domainAudit: {},
    referenceAudit: {},
    migrationReadiness: {},
    warnings: [],
    errors: [],
    signature: ''
  };

  const configs = STAGE_2F_AUDIT_CONFIG.SHEETS;

  Object.keys(configs).forEach(key => {
    const sheetConfig = configs[key];
    const result = auditStage2FSheetStructureTHS_(ss, sheetConfig);
    audit.sheets[key] = result;

    if (!result.exists) {
      audit.errors.push('Sheet tidak ditemukan: ' + sheetConfig.name);
      return;
    }

    if (!result.headerFound) {
      audit.errors.push(
        'Header utama ' + sheetConfig.requiredHeader +
        ' tidak ditemukan di ' + sheetConfig.name
      );
    }

    if (result.duplicateNormalizedHeaders.length) {
      audit.errors.push(
        sheetConfig.name + ' memiliki duplicate normalized header: ' +
        result.duplicateNormalizedHeaders.join(', ')
      );
    }

    if (result.duplicatePrimaryKeys.length) {
      audit.errors.push(
        sheetConfig.name + ' memiliki duplicate primary key: ' +
        result.duplicatePrimaryKeys.length + ' nilai'
      );
    }

    if (result.blankPrimaryKeyRows.length) {
      audit.warnings.push(
        sheetConfig.name + ' memiliki ' +
        result.blankPrimaryKeyRows.length + ' baris dengan primary key kosong.'
      );
    }

    if (result.missingImportantHeaders.length) {
      audit.warnings.push(
        sheetConfig.name + ' belum memiliki header existing yang diharapkan: ' +
        result.missingImportantHeaders.join(', ')
      );
    }
  });

  audit.domainAudit = auditStage2FDomainValuesTHS_(audit.sheets);
  audit.referenceAudit = auditStage2FReferenceIntegrityTHS_(audit.sheets);

  audit.warnings = audit.warnings
    .concat(audit.domainAudit.warnings || [])
    .concat(audit.referenceAudit.warnings || []);

  audit.errors = audit.errors
    .concat(audit.domainAudit.errors || [])
    .concat(audit.referenceAudit.errors || []);

  audit.migrationReadiness = buildStage2FMigrationReadinessTHS_(audit);
  audit.signature = buildStage2FAuditSignatureTHS_(audit);
  audit.durationMs = new Date().getTime() - startedAt.getTime();
  audit.success = audit.errors.length === 0;

  logStage2FAuditSummaryTHS_(audit);
  return audit;
}

/**
 * Compact logger. Bisa dipanggil tanpa parameter untuk menjalankan audit.
 */
function logStage2FAuditSummaryTHS(auditResult) {
  const result = auditResult || auditStage2FDatabaseReadinessTHS();
  logStage2FAuditSummaryTHS_(result);
  return {
    stage: result.stage,
    version: result.version,
    mode: result.mode,
    status: result.migrationReadiness.status,
    canContinueToDryRun: result.migrationReadiness.canContinueToDryRun,
    warningCount: result.warnings.length,
    errorCount: result.errors.length,
    signature: result.signature
  };
}

function testStage2FMasterKavlingStructureTHS() {
  return runStage2FSingleSheetAuditTHS_('MASTER_KAVLING');
}

function testStage2FMasterTypeHargaStructureTHS() {
  return runStage2FSingleSheetAuditTHS_('MASTER_TYPE_HARGA');
}

function testStage2FTransactionStructureTHS() {
  return runStage2FSingleSheetAuditTHS_('TRANSAKSI');
}

function testStage2FReferenceIntegrityTHS() {
  const ss = getStage2FSpreadsheetReadOnlyTHS_();
  const master = auditStage2FSheetStructureTHS_(
    ss,
    STAGE_2F_AUDIT_CONFIG.SHEETS.MASTER_KAVLING
  );
  const trx = auditStage2FSheetStructureTHS_(
    ss,
    STAGE_2F_AUDIT_CONFIG.SHEETS.TRANSAKSI
  );

  const result = auditStage2FReferenceIntegrityTHS_({
    MASTER_KAVLING: master,
    TRANSAKSI: trx
  });

  console.log('[STAGE 2F.1A] Reference audit | orphan=' +
    result.orphanTransactionCount +
    ' | blankTrxKavling=' + result.blankTransactionKavlingCount +
    ' | snapshotMismatch=' + result.snapshotMismatchCount
  );

  return result;
}

function runStage2FSingleSheetAuditTHS_(sheetKey) {
  const config = STAGE_2F_AUDIT_CONFIG.SHEETS[sheetKey];
  if (!config) throw new Error('Unknown Stage 2F sheet key: ' + sheetKey);

  const ss = getStage2FSpreadsheetReadOnlyTHS_();
  const result = auditStage2FSheetStructureTHS_(ss, config);

  console.log(
    '[STAGE 2F.1A] ' + config.name +
    ' | exists=' + result.exists +
    ' | headerFound=' + result.headerFound +
    ' | rows=' + result.dataRowCount +
    ' | cols=' + result.columnCount +
    ' | duplicateHeaders=' + result.duplicateNormalizedHeaders.length +
    ' | duplicatePK=' + result.duplicatePrimaryKeys.length
  );

  return result;
}

function auditStage2FSheetStructureTHS_(ss, config) {
  const sheet = ss.getSheetByName(config.name);

  const base = {
    sheetName: config.name,
    exists: Boolean(sheet),
    sheetId: sheet ? sheet.getSheetId() : null,
    headerFound: false,
    headerRow: null,
    rowCount: 0,
    dataRowCount: 0,
    columnCount: 0,
    headers: [],
    normalizedHeaders: [],
    duplicateNormalizedHeaders: [],
    emptyHeaderColumns: [],
    missingImportantHeaders: [],
    futureHeadersPresent: [],
    futureHeadersMissing: config.futureHeaders.slice(),
    primaryKey: config.primaryKey,
    duplicatePrimaryKeys: [],
    blankPrimaryKeyRows: [],
    columnProfiles: {},
    formulaSummary: {
      formulaCellCount: 0,
      columnsWithFormula: []
    },
    rawRows: [],
    normalizedRows: []
  };

  if (!sheet) return base;

  const range = sheet.getDataRange();
  const values = range.getValues();
  const formulas = range.getFormulas();

  base.rowCount = values.length;
  base.columnCount = values.length ? values[0].length : 0;

  const headerRowIndex = findStage2FHeaderRowTHS_(values, config.requiredHeader);
  if (headerRowIndex < 0) return base;

  base.headerFound = true;
  base.headerRow = headerRowIndex + 1;

  const rawHeaders = values[headerRowIndex].map(value => String(value || '').trim());
  const normalizedHeaders = rawHeaders.map(normalizeStage2FHeaderTHS_);

  base.headers = rawHeaders.map((rawName, index) => ({
    index: index + 1,
    rawName: rawName,
    normalizedName: normalizedHeaders[index],
    empty: !normalizedHeaders[index]
  }));
  base.normalizedHeaders = normalizedHeaders;
  base.emptyHeaderColumns = base.headers
    .filter(item => item.empty)
    .map(item => item.index);
  base.duplicateNormalizedHeaders = findStage2FDuplicatesTHS_(
    normalizedHeaders.filter(Boolean)
  );

  base.missingImportantHeaders = config.importantHeaders.filter(header => {
    return !normalizedHeaders.includes(header);
  });
  base.futureHeadersPresent = config.futureHeaders.filter(header => {
    return normalizedHeaders.includes(header);
  });
  base.futureHeadersMissing = config.futureHeaders.filter(header => {
    return !normalizedHeaders.includes(header);
  });

  const dataRows = values.slice(headerRowIndex + 1);
  const dataFormulas = formulas.slice(headerRowIndex + 1);

  const normalizedRows = [];
  const rawRows = [];

  dataRows.forEach((row, relativeIndex) => {
    const isBlank = row.every(cell => String(cell || '').trim() === '');
    if (isBlank) return;

    const normalized = { _rowNumber: headerRowIndex + relativeIndex + 2 };
    const raw = { _rowNumber: headerRowIndex + relativeIndex + 2 };

    normalizedHeaders.forEach((header, colIndex) => {
      if (!header) return;
      normalized[header] = row[colIndex];
      raw[header] = row[colIndex];
    });

    normalizedRows.push(normalized);
    rawRows.push(raw);
  });

  base.dataRowCount = normalizedRows.length;
  base.rawRows = rawRows;
  base.normalizedRows = normalizedRows;

  const primaryValues = {};
  normalizedRows.forEach(row => {
    const value = String(row[config.primaryKey] || '').trim();
    if (!value) {
      base.blankPrimaryKeyRows.push(row._rowNumber);
      return;
    }
    if (!primaryValues[value]) primaryValues[value] = [];
    primaryValues[value].push(row._rowNumber);
  });

  base.duplicatePrimaryKeys = Object.keys(primaryValues)
    .filter(value => primaryValues[value].length > 1)
    .slice(0, STAGE_2F_AUDIT_CONFIG.MAX_DETAIL_ITEMS)
    .map(value => ({ value: value, rows: primaryValues[value] }));

  base.columnProfiles = buildStage2FColumnProfilesTHS_(
    normalizedRows,
    normalizedHeaders
  );

  const formulaColumns = {};
  let formulaCount = 0;
  dataFormulas.forEach(row => {
    row.forEach((formula, colIndex) => {
      if (!formula) return;
      formulaCount += 1;
      const header = normalizedHeaders[colIndex] || ('COLUMN_' + (colIndex + 1));
      formulaColumns[header] = (formulaColumns[header] || 0) + 1;
    });
  });

  base.formulaSummary = {
    formulaCellCount: formulaCount,
    columnsWithFormula: Object.keys(formulaColumns).map(header => ({
      header: header,
      count: formulaColumns[header]
    }))
  };

  return base;
}

function buildStage2FColumnProfilesTHS_(rows, headers) {
  const profiles = {};

  headers.filter(Boolean).forEach(header => {
    const uniqueMap = {};
    const samples = [];
    const types = { string: 0, number: 0, boolean: 0, date: 0, blank: 0, other: 0 };
    let nonEmptyCount = 0;

    rows.forEach(row => {
      const value = row[header];
      const blank = value === null || value === undefined || String(value).trim() === '';

      if (blank) {
        types.blank += 1;
        return;
      }

      nonEmptyCount += 1;
      const type = detectStage2FValueTypeTHS_(value);
      types[type] = (types[type] || 0) + 1;

      const key = serializeStage2FValueTHS_(value);
      uniqueMap[key] = (uniqueMap[key] || 0) + 1;

      if (samples.length < STAGE_2F_AUDIT_CONFIG.MAX_SAMPLE_VALUES &&
          !samples.some(item => item.value === key)) {
        samples.push({ value: key, count: 0 });
      }
    });

    samples.forEach(sample => {
      sample.count = uniqueMap[sample.value] || 0;
    });

    profiles[header] = {
      nonEmptyCount: nonEmptyCount,
      blankCount: rows.length - nonEmptyCount,
      uniqueCount: Object.keys(uniqueMap).length,
      detectedTypes: types,
      samples: samples
    };
  });

  return profiles;
}

function auditStage2FDomainValuesTHS_(sheets) {
  const warnings = [];
  const errors = [];
  const master = sheets.MASTER_KAVLING;
  const price = sheets.MASTER_TYPE_HARGA;

  const result = {
    masterKavling: {
      typeValues: [],
      suspectedCombinedTypes: [],
      statusKavlingValues: [],
      statusLahanValues: [],
      isActiveValues: []
    },
    masterTypeHarga: {
      typeValues: [],
      suspectedCombinedTypes: []
    },
    warnings: warnings,
    errors: errors
  };

  if (master && master.headerFound) {
    result.masterKavling.typeValues = countStage2FValuesTHS_(master.normalizedRows, 'TYPE');
    result.masterKavling.statusKavlingValues = countStage2FValuesTHS_(master.normalizedRows, 'STATUS_KAVLING');
    result.masterKavling.statusLahanValues = countStage2FValuesTHS_(master.normalizedRows, 'STATUS_LAHAN');
    result.masterKavling.isActiveValues = countStage2FValuesTHS_(master.normalizedRows, 'IS_ACTIVE');
    result.masterKavling.suspectedCombinedTypes = result.masterKavling.typeValues
      .filter(item => isStage2FCombinedTypeTHS_(item.value));

    if (result.masterKavling.suspectedCombinedTypes.length) {
      warnings.push(
        'MASTER_KAVLING_THS memiliki TYPE gabungan type/legalitas: ' +
        result.masterKavling.suspectedCombinedTypes.map(item => item.value).join(', ')
      );
    }
  }

  if (price && price.headerFound) {
    result.masterTypeHarga.typeValues = countStage2FValuesTHS_(price.normalizedRows, 'TYPE');
    result.masterTypeHarga.suspectedCombinedTypes = result.masterTypeHarga.typeValues
      .filter(item => isStage2FCombinedTypeTHS_(item.value));

    if (result.masterTypeHarga.suspectedCombinedTypes.length) {
      warnings.push(
        'MASTER_TYPE_HARGA memakai TYPE gabungan sebagai scheme legacy: ' +
        result.masterTypeHarga.suspectedCombinedTypes.map(item => item.value).join(', ')
      );
    }
  }

  return result;
}

function auditStage2FReferenceIntegrityTHS_(sheets) {
  const warnings = [];
  const errors = [];
  const master = sheets.MASTER_KAVLING;
  const trx = sheets.TRANSAKSI;

  const result = {
    masterKavlingCount: master && master.headerFound ? master.dataRowCount : 0,
    transactionCount: trx && trx.headerFound ? trx.dataRowCount : 0,
    orphanTransactionCount: 0,
    orphanTransactions: [],
    blankTransactionKavlingCount: 0,
    blankTransactionKavlingRows: [],
    snapshotMismatchCount: 0,
    snapshotMismatches: [],
    warnings: warnings,
    errors: errors
  };

  if (!master || !master.headerFound || !trx || !trx.headerFound) {
    warnings.push('Reference audit tidak lengkap karena master atau transaksi belum dapat dibaca.');
    return result;
  }

  const masterMap = {};
  master.normalizedRows.forEach(row => {
    const id = String(row.ID_KAVLING || '').trim();
    if (id) masterMap[id] = row;
  });

  trx.normalizedRows.forEach(row => {
    const id = String(row.ID_KAVLING || '').trim();
    if (!id) {
      result.blankTransactionKavlingRows.push(row._rowNumber);
      return;
    }

    const masterRow = masterMap[id];
    if (!masterRow) {
      result.orphanTransactions.push({
        rowNumber: row._rowNumber,
        idTransaksi: String(row.ID_TRANSAKSI || ''),
        idKavling: id
      });
      return;
    }

    const trxType = normalizeStage2FTextTHS_(row.TYPE);
    const masterType = normalizeStage2FTextTHS_(masterRow.TYPE);
    const trxLuas = Number(row.LUAS_M2 || 0);
    const masterLuas = Number(masterRow.LUAS_M2 || 0);

    const typeMismatch = Boolean(trxType && masterType && trxType !== masterType);
    const luasMismatch = trxLuas > 0 && masterLuas > 0 && trxLuas !== masterLuas;

    if (typeMismatch || luasMismatch) {
      result.snapshotMismatches.push({
        rowNumber: row._rowNumber,
        idTransaksi: String(row.ID_TRANSAKSI || ''),
        idKavling: id,
        transactionType: row.TYPE || '',
        currentMasterType: masterRow.TYPE || '',
        transactionLuas: trxLuas,
        currentMasterLuas: masterLuas,
        typeMismatch: typeMismatch,
        luasMismatch: luasMismatch,
        classification: 'HISTORICAL_REVIEW_ONLY'
      });
    }
  });

  result.orphanTransactions = result.orphanTransactions
    .slice(0, STAGE_2F_AUDIT_CONFIG.MAX_DETAIL_ITEMS);
  result.blankTransactionKavlingRows = result.blankTransactionKavlingRows
    .slice(0, STAGE_2F_AUDIT_CONFIG.MAX_DETAIL_ITEMS);
  result.snapshotMismatches = result.snapshotMismatches
    .slice(0, STAGE_2F_AUDIT_CONFIG.MAX_DETAIL_ITEMS);

  result.orphanTransactionCount = result.orphanTransactions.length;
  result.blankTransactionKavlingCount = result.blankTransactionKavlingRows.length;
  result.snapshotMismatchCount = result.snapshotMismatches.length;

  if (result.orphanTransactionCount) {
    errors.push(
      'Ditemukan transaksi yang merujuk ID_KAVLING yang tidak ada di master: ' +
      result.orphanTransactionCount
    );
  }

  if (result.blankTransactionKavlingCount) {
    warnings.push(
      'Ditemukan transaksi dengan ID_KAVLING kosong: ' +
      result.blankTransactionKavlingCount
    );
  }

  if (result.snapshotMismatchCount) {
    warnings.push(
      'Ditemukan perbedaan snapshot TYPE/LUAS terhadap master saat ini: ' +
      result.snapshotMismatchCount +
      '. Ini hanya review historis, bukan otomatis error.'
    );
  }

  return result;
}

function buildStage2FMigrationReadinessTHS_(audit) {
  const criticalErrors = audit.errors.length;
  const warnings = audit.warnings.length;

  if (criticalErrors > 0) {
    return {
      status: 'FAIL',
      canContinueToDryRun: false,
      reason: 'Terdapat error integritas/struktur yang harus diselesaikan sebelum dry-run.',
      errorCount: criticalErrors,
      warningCount: warnings
    };
  }

  if (warnings > 0) {
    return {
      status: 'PASS_WITH_WARNING',
      canContinueToDryRun: true,
      reason: 'Struktur dapat dilanjutkan ke dry-run setelah warning direview.',
      errorCount: 0,
      warningCount: warnings
    };
  }

  return {
    status: 'PASS',
    canContinueToDryRun: true,
    reason: 'Struktur dan referensi utama lolos audit.',
    errorCount: 0,
    warningCount: 0
  };
}

function buildStage2FAuditSignatureTHS_(audit) {
  const compact = {
    spreadsheetId: audit.spreadsheet.id,
    stage: audit.stage,
    version: audit.version,
    sheets: {}
  };

  Object.keys(audit.sheets).forEach(key => {
    const sheet = audit.sheets[key];
    compact.sheets[key] = {
      sheetName: sheet.sheetName,
      sheetId: sheet.sheetId,
      headerRow: sheet.headerRow,
      dataRowCount: sheet.dataRowCount,
      columnCount: sheet.columnCount,
      normalizedHeaders: sheet.normalizedHeaders,
      primaryKey: sheet.primaryKey,
      duplicatePrimaryKeyCount: sheet.duplicatePrimaryKeys.length,
      blankPrimaryKeyCount: sheet.blankPrimaryKeyRows.length,
      formulaCellCount: sheet.formulaSummary.formulaCellCount
    };
  });

  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify(compact),
    Utilities.Charset.UTF_8
  );

  return bytes.map(byte => {
    const value = byte < 0 ? byte + 256 : byte;
    return value.toString(16).padStart(2, '0');
  }).join('');
}

function getStage2FSpreadsheetReadOnlyTHS_() {
  if (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.spreadsheetId) {
    return SpreadsheetApp.openById(APP_CONFIG.spreadsheetId);
  }

  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error(
      'Spreadsheet tidak ditemukan. Pastikan APP_CONFIG.spreadsheetId terisi.'
    );
  }
  return active;
}

function findStage2FHeaderRowTHS_(values, requiredHeader) {
  const target = normalizeStage2FHeaderTHS_(requiredHeader);
  for (let rowIndex = 0; rowIndex < values.length; rowIndex++) {
    const normalized = values[rowIndex].map(normalizeStage2FHeaderTHS_);
    if (normalized.includes(target)) return rowIndex;
  }
  return -1;
}

function normalizeStage2FHeaderTHS_(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/\n/g, '_')
    .replace(/__+/g, '_');
}

function normalizeStage2FTextTHS_(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function detectStage2FValueTypeTHS_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value)) {
    return 'date';
  }
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'string') return 'string';
  return 'other';
}

function serializeStage2FValueTHS_(value) {
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value)) {
    return formatStage2FDateTimeTHS_(value);
  }
  return String(value);
}

function findStage2FDuplicatesTHS_(values) {
  const count = {};
  values.forEach(value => {
    count[value] = (count[value] || 0) + 1;
  });
  return Object.keys(count).filter(value => count[value] > 1);
}

function countStage2FValuesTHS_(rows, header) {
  const map = {};
  rows.forEach(row => {
    const raw = row[header];
    const value = String(raw === null || raw === undefined ? '' : raw).trim();
    const key = value || '(BLANK)';
    map[key] = (map[key] || 0) + 1;
  });

  return Object.keys(map)
    .map(value => ({ value: value, count: map[value] }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return String(a.value).localeCompare(String(b.value));
    });
}

function isStage2FCombinedTypeTHS_(value) {
  const text = normalizeStage2FTextTHS_(value);
  return /\b(ajb|shm|girik|hgb|shgb)\b/.test(text);
}

function formatStage2FDateTimeTHS_(date) {
  return Utilities.formatDate(
    date,
    STAGE_2F_AUDIT_CONFIG.TIMEZONE,
    'yyyy-MM-dd HH:mm:ss'
  );
}

function logStage2FAuditSummaryTHS_(result) {
  const sheetParts = Object.keys(result.sheets).map(key => {
    const item = result.sheets[key];
    return key + '=' + (item.exists ? item.dataRowCount + 'r/' + item.columnCount + 'c' : 'MISSING');
  });

  console.log(
    '[STAGE 2F.1A] ' + result.migrationReadiness.status +
    ' | mode=' + result.mode +
    ' | ' + sheetParts.join(' | ') +
    ' | warnings=' + result.warnings.length +
    ' | errors=' + result.errors.length +
    ' | signature=' + result.signature.substring(0, 16)
  );

  if (result.errors.length) {
    console.log('[STAGE 2F.1A][ERRORS] ' + result.errors.join(' || '));
  }

  if (result.warnings.length) {
    console.log('[STAGE 2F.1A][WARNINGS] ' + result.warnings.join(' || '));
  }
}
