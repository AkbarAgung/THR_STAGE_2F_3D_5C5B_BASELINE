/**
 * =========================================================
 * Master_Agency_Setup_THS_V2.gs
 * STAGE 2E.1B.1 — AUTOMATIC MASTER AGENCY SETUP
 * =========================================================
 *
 * TUJUAN
 * 1. Membuat sheet MASTER_AGENCY_THS secara otomatis.
 * 2. Menyusun roster awal dari histori transaksi.
 * 3. Menambahkan agency baru tanpa menghapus atau menimpa roster lama.
 * 4. Membentuk ID stabil AGY-THS-001 dan seterusnya.
 * 5. Menjadi roster resmi untuk Full Ranking Agency.
 *
 * PRINSIP KEAMANAN
 * - Tidak mengubah transaksi.
 * - Tidak menghapus baris Master Agency.
 * - Tidak menimpa nama/display name manual yang sudah terisi.
 * - Tidak mengganti ID Agency lama.
 * - Aman dijalankan berulang kali.
 * - Menggunakan Script Lock untuk mencegah setup ganda.
 *
 * DEPENDENSI
 * - getSpreadsheet_()
 * - getAllTransactions()
 *
 * Opsional:
 * - AGENCY_RANKING_V2_CONFIG
 * - normalizeAgencyKeyTHSV2_()
 * - getAgencyRankingPayloadTHSV2()
 * =========================================================
 */

const MASTER_AGENCY_SETUP_THS_V2_CONFIG = {
  VERSION: '2E.1B.1-master-agency-v1',
  SHEET_NAME: 'MASTER_AGENCY_THS',
  PROJECT_ID: 'THS',
  PROJECT_NAME: 'The Halimun Salak',
  ID_PREFIX: 'AGY-THS-',
  ID_PAD_LENGTH: 3,
  LOCK_TIMEOUT_MS: 30000,
  HEADERS: [
    'ID_AGENCY',
    'AGENCY_KEY',
    'NAMA_AGENCY',
    'DISPLAY_NAME',
    'IS_ACTIVE',
    'PROJECT_ID',
    'SORT_ORDER',
    'CATATAN',
    'CREATED_AT',
    'CREATED_BY',
    'UPDATED_AT',
    'UPDATED_BY'
  ],
  COLORS: {
    HEADER_BG: '#064E3B',
    HEADER_TEXT: '#FFFFFF',
    HEADER_BORDER: '#D4AF37'
  }
};

/**
 * Setup awal Master Agency.
 */
function setupMasterAgencyTHSV2() {
  return runMasterAgencySyncTHSV2_({ mode: 'SETUP' });
}

/**
 * Sinkronisasi rutin agency baru dari histori transaksi.
 */
function syncMasterAgencyFromTransactionsTHSV2() {
  return runMasterAgencySyncTHSV2_({ mode: 'SYNC' });
}

/**
 * Preview read-only. Tidak membuat sheet dan tidak menulis data.
 */
function previewMasterAgencySyncTHSV2() {
  assertMasterAgencySetupDependenciesTHSV2_();

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(getMasterAgencySheetNameTHSV2_());
  const candidates = collectAgencyCandidatesTHSV2_();
  const existing = sheet
    ? readExistingMasterAgencyTHSV2_(sheet)
    : createEmptyMasterAgencyStateTHSV2_();

  const missing = candidates.rows.filter(function(candidate) {
    return !existing.byKey[candidate.agencyKey];
  });

  return {
    success: true,
    mode: 'PREVIEW',
    version: MASTER_AGENCY_SETUP_THS_V2_CONFIG.VERSION,
    sheetExists: !!sheet,
    sheetName: getMasterAgencySheetNameTHSV2_(),
    transactionCount: candidates.transactionCount,
    candidateAgencyCount: candidates.rows.length,
    existingAgencyCount: existing.rows.length,
    missingAgencyCount: missing.length,
    missingAgencies: missing.map(function(row) {
      return {
        agencyKey: row.agencyKey,
        agencyName: row.agencyName,
        transactionCount: row.transactionCount
      };
    }),
    dataQuality: {
      ignoredAgencyValues: candidates.ignoredValues,
      duplicateMasterAgencyKeys: existing.duplicateAgencyKeys,
      duplicateMasterAgencyIds: existing.duplicateAgencyIds,
      missingIdRows: existing.missingIdRows,
      missingKeyRows: existing.missingKeyRows,
      missingNameRows: existing.missingNameRows
    }
  };
}

/**
 * Test final sesudah setup dijalankan. Read-only.
 */
function testMasterAgencySetupTHSV2() {
  assertMasterAgencySetupDependenciesTHSV2_();

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(getMasterAgencySheetNameTHSV2_());

  if (!sheet) {
    throw new Error(
      'Sheet ' + getMasterAgencySheetNameTHSV2_() +
      ' belum tersedia. Jalankan setupMasterAgencyTHSV2 terlebih dahulu.'
    );
  }

  const state = readExistingMasterAgencyTHSV2_(sheet);
  const errors = [];

  if (!state.rows.length) errors.push('Master Agency belum memiliki data.');
  if (state.duplicateAgencyKeys.length) {
    errors.push('Duplicate AGENCY_KEY: ' + state.duplicateAgencyKeys.join(', '));
  }
  if (state.duplicateAgencyIds.length) {
    errors.push('Duplicate ID_AGENCY: ' + state.duplicateAgencyIds.join(', '));
  }
  if (state.missingIdRows.length) {
    errors.push('Baris tanpa ID_AGENCY: ' + state.missingIdRows.join(', '));
  }
  if (state.missingKeyRows.length) {
    errors.push('Baris tanpa AGENCY_KEY: ' + state.missingKeyRows.join(', '));
  }
  if (state.missingNameRows.length) {
    errors.push('Baris tanpa nama agency: ' + state.missingNameRows.join(', '));
  }

  let rankingCheck = {
    available: false,
    rosterSource: '',
    masterAgencyAvailable: false,
    fullRankingRowCount: 0
  };

  if (typeof getAgencyRankingPayloadTHSV2 === 'function') {
    const rankingPayload = getAgencyRankingPayloadTHSV2({
      metric: 'PROJECT_AREA_POINTS',
      template: 'FULL_RANKING',
      financeBasis: 'APPROVED',
      period: 'all'
    });

    rankingCheck = {
      available: true,
      rosterSource:
        rankingPayload.metadata && rankingPayload.metadata.rosterSource
          ? rankingPayload.metadata.rosterSource
          : '',
      masterAgencyAvailable: !!(
        rankingPayload.metadata && rankingPayload.metadata.masterAgencyAvailable
      ),
      fullRankingRowCount: Array.isArray(rankingPayload.rows)
        ? rankingPayload.rows.length
        : 0
    };

    if (rankingCheck.rosterSource !== 'MASTER_AGENCY') {
      errors.push('Agency Ranking Engine belum membaca MASTER_AGENCY.');
    }

    if (!rankingCheck.masterAgencyAvailable) {
      errors.push('metadata.masterAgencyAvailable belum true.');
    }

    const activeMasterCount = state.rows.filter(function(row) {
      return row.isActive;
    }).length;

    if (rankingCheck.fullRankingRowCount < activeMasterCount) {
      errors.push(
        'Full Ranking hanya memiliki ' + rankingCheck.fullRankingRowCount +
        ' row, lebih sedikit dari Master Agency aktif ' + activeMasterCount + '.'
      );
    }
  }

  if (errors.length) {
    throw new Error('FAIL Master Agency Setup: ' + errors.join(' | '));
  }

  const result = {
    success: true,
    test: 'MASTER_AGENCY_SETUP_THS_V2',
    version: MASTER_AGENCY_SETUP_THS_V2_CONFIG.VERSION,
    sheetName: sheet.getName(),
    sheetId: sheet.getSheetId(),
    sheetUrl: ss.getUrl() + '#gid=' + sheet.getSheetId(),
    agencyCount: state.rows.length,
    activeAgencyCount: state.rows.filter(function(row) {
      return row.isActive;
    }).length,
    rankingCheck: rankingCheck,
    dataQuality: {
      duplicateAgencyKeys: [],
      duplicateAgencyIds: [],
      missingIdRows: [],
      missingKeyRows: [],
      missingNameRows: []
    }
  };

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

/**
 * =========================================================
 * SETUP / SYNC ENGINE
 * =========================================================
 */
function runMasterAgencySyncTHSV2_(options) {
  assertMasterAgencySetupDependenciesTHSV2_();

  const config = options || {};
  const mode = String(config.mode || 'SYNC').toUpperCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(MASTER_AGENCY_SETUP_THS_V2_CONFIG.LOCK_TIMEOUT_MS);

  try {
    const ss = getSpreadsheet_();
    const sheetName = getMasterAgencySheetNameTHSV2_();
    let sheet = ss.getSheetByName(sheetName);
    const sheetCreated = !sheet;

    if (!sheet) sheet = ss.insertSheet(sheetName);

    const headerResult = ensureMasterAgencyHeadersTHSV2_(sheet);
    const existing = readExistingMasterAgencyTHSV2_(sheet);
    const candidates = collectAgencyCandidatesTHSV2_();
    const actor = Session.getActiveUser().getEmail() || 'operator';
    const now = new Date();
    const nextIdState = createNextAgencyIdStateTHSV2_(existing.rows);

    const maxSortOrder = existing.rows.reduce(function(maxValue, row) {
      return Math.max(maxValue, Number(row.sortOrder || 0));
    }, 0);

    let nextSortOrder = maxSortOrder + 1;
    const updates = [];
    const newRows = [];

    // Lengkapi field wajib roster lama tanpa menimpa data manual yang terisi.
    existing.rows.forEach(function(row) {
      const patch = {};

      if (!row.agencyId) {
        patch.ID_AGENCY = getNextAgencyIdTHSV2_(nextIdState);
      }
      if (!row.agencyKey && row.agencyName) {
        patch.AGENCY_KEY = normalizeMasterAgencyKeyTHSV2_(row.agencyName);
      }
      if (!row.displayName && row.agencyName) {
        patch.DISPLAY_NAME = row.agencyName;
      }
      if (!row.projectId) {
        patch.PROJECT_ID = MASTER_AGENCY_SETUP_THS_V2_CONFIG.PROJECT_ID;
      }
      if (row.rawIsActive === '') {
        patch.IS_ACTIVE = true;
      }
      if (!Number(row.sortOrder || 0)) {
        patch.SORT_ORDER = nextSortOrder;
        nextSortOrder += 1;
      }

      if (Object.keys(patch).length) {
        patch.UPDATED_AT = now;
        patch.UPDATED_BY = actor;
        updates.push({ rowNumber: row.rowNumber, patch: patch });
      }
    });

    const existingKeys = Object.assign({}, existing.byKey);

    candidates.rows.forEach(function(candidate) {
      if (existingKeys[candidate.agencyKey]) return;

      const agencyId = getNextAgencyIdTHSV2_(nextIdState);
      const note =
        'Ditambahkan otomatis dari histori transaksi. Ditemukan pada ' +
        candidate.transactionCount + ' transaksi.';

      newRows.push({
        ID_AGENCY: agencyId,
        AGENCY_KEY: candidate.agencyKey,
        NAMA_AGENCY: candidate.agencyName,
        DISPLAY_NAME: candidate.agencyName,
        IS_ACTIVE: true,
        PROJECT_ID: MASTER_AGENCY_SETUP_THS_V2_CONFIG.PROJECT_ID,
        SORT_ORDER: nextSortOrder,
        CATATAN: note,
        CREATED_AT: now,
        CREATED_BY: actor,
        UPDATED_AT: '',
        UPDATED_BY: ''
      });

      nextSortOrder += 1;
      existingKeys[candidate.agencyKey] = { agencyId: agencyId };
    });

    applyMasterAgencyUpdatesTHSV2_(sheet, headerResult.headerMap, updates);
    appendMasterAgencyRowsTHSV2_(
      sheet,
      headerResult.headers,
      headerResult.headerMap,
      newRows
    );
    formatMasterAgencySheetTHSV2_(sheet, headerResult.headerMap);
    SpreadsheetApp.flush();

    const finalState = readExistingMasterAgencyTHSV2_(sheet);

    const result = {
      success: true,
      mode: mode,
      version: MASTER_AGENCY_SETUP_THS_V2_CONFIG.VERSION,
      sheetCreated: sheetCreated,
      sheetName: sheet.getName(),
      sheetId: sheet.getSheetId(),
      sheetUrl: ss.getUrl() + '#gid=' + sheet.getSheetId(),
      headerAddedCount: headerResult.addedHeaders.length,
      addedHeaders: headerResult.addedHeaders,
      transactionCount: candidates.transactionCount,
      candidateAgencyCount: candidates.rows.length,
      existingAgencyCountBefore: existing.rows.length,
      addedAgencyCount: newRows.length,
      updatedAgencyCount: updates.length,
      totalAgencyCount: finalState.rows.length,
      addedAgencies: newRows.map(function(row) {
        return {
          agencyId: row.ID_AGENCY,
          agencyKey: row.AGENCY_KEY,
          agencyName: row.NAMA_AGENCY,
          sortOrder: row.SORT_ORDER
        };
      }),
      dataQuality: {
        ignoredAgencyValues: candidates.ignoredValues,
        duplicateAgencyKeys: finalState.duplicateAgencyKeys,
        duplicateAgencyIds: finalState.duplicateAgencyIds,
        missingIdRows: finalState.missingIdRows,
        missingKeyRows: finalState.missingKeyRows,
        missingNameRows: finalState.missingNameRows
      },
      nextAction: [
        'Jalankan testMasterAgencySetupTHSV2()',
        'Jalankan testAgencyRankingEquationsTHSV2()',
        'Jalankan testAgencyRankingPayloadTHSV2()'
      ]
    };

    Logger.log(JSON.stringify(result, null, 2));
    return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * =========================================================
 * TRANSACTION CANDIDATES
 * =========================================================
 */
function collectAgencyCandidatesTHSV2_() {
  const transactions = getAllTransactions() || [];
  const agencyMap = {};
  const ignoredMap = {};

  transactions.forEach(function(row) {
    const rawName = getTransactionAgencyNameTHSV2_(row);
    const agencyKey = normalizeMasterAgencyKeyTHSV2_(rawName);

    if (!agencyKey) {
      const ignored = String(rawName || '').trim();
      if (ignored) ignoredMap[ignored] = true;
      return;
    }

    const displayName = cleanMasterAgencyDisplayNameTHSV2_(rawName);

    if (!agencyMap[agencyKey]) {
      agencyMap[agencyKey] = {
        agencyKey: agencyKey,
        agencyName: displayName,
        transactionCount: 0
      };
    }

    agencyMap[agencyKey].transactionCount += 1;
  });

  const rows = Object.keys(agencyMap)
    .map(function(key) {
      return agencyMap[key];
    })
    .sort(function(a, b) {
      return String(a.agencyName).localeCompare(String(b.agencyName), 'id');
    });

  return {
    transactionCount: transactions.length,
    rows: rows,
    ignoredValues: Object.keys(ignoredMap)
  };
}

function getTransactionAgencyNameTHSV2_(row) {
  const source = row || {};
  const candidates = [
    source.namaAgency,
    source.agencyName,
    source.nama_agency,
    source.NAMA_AGENCY,
    source.agency,
    source.AGENCY
  ];

  for (let i = 0; i < candidates.length; i += 1) {
    const value = String(candidates[i] || '').trim();
    if (value) return value;
  }

  return '';
}

/**
 * =========================================================
 * SHEET HEADERS
 * =========================================================
 */
function ensureMasterAgencyHeadersTHSV2_(sheet) {
  const requiredHeaders = MASTER_AGENCY_SETUP_THS_V2_CONFIG.HEADERS.slice();
  let lastColumn = Math.max(sheet.getLastColumn(), 1);
  let existingHeaders = [];

  if (sheet.getLastRow() >= 1) {
    existingHeaders = sheet
      .getRange(1, 1, 1, lastColumn)
      .getValues()[0]
      .map(function(value) {
        return String(value || '').trim();
      });
  }

  const hasAnyHeader = existingHeaders.some(function(value) {
    return !!value;
  });

  if (!hasAnyHeader) {
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    existingHeaders = requiredHeaders.slice();
    lastColumn = requiredHeaders.length;
  }

  const normalizedExistingMap = {};

  existingHeaders.forEach(function(header, index) {
    const key = normalizeMasterAgencyHeaderTHSV2_(header);
    if (key) normalizedExistingMap[key] = index + 1;
  });

  const addedHeaders = [];

  requiredHeaders.forEach(function(header) {
    const key = normalizeMasterAgencyHeaderTHSV2_(header);
    if (normalizedExistingMap[key]) return;

    lastColumn += 1;
    sheet.getRange(1, lastColumn).setValue(header);
    existingHeaders.push(header);
    normalizedExistingMap[key] = lastColumn;
    addedHeaders.push(header);
  });

  const finalHeaders = sheet
    .getRange(1, 1, 1, sheet.getLastColumn())
    .getValues()[0]
    .map(function(value) {
      return String(value || '').trim();
    });

  return {
    headers: finalHeaders,
    headerMap: buildMasterAgencyHeaderMapTHSV2_(finalHeaders),
    addedHeaders: addedHeaders
  };
}

function buildMasterAgencyHeaderMapTHSV2_(headers) {
  const map = {};

  (headers || []).forEach(function(header, index) {
    const key = normalizeMasterAgencyHeaderTHSV2_(header);
    if (key) map[key] = index + 1;
  });

  return map;
}

function normalizeMasterAgencyHeaderTHSV2_(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '');
}

/**
 * =========================================================
 * READ EXISTING MASTER
 * =========================================================
 */
function readExistingMasterAgencyTHSV2_(sheet) {
  const emptyState = createEmptyMasterAgencyStateTHSV2_();

  if (!sheet || sheet.getLastRow() < 2) return emptyState;

  const lastColumn = sheet.getLastColumn();
  const headers = sheet
    .getRange(1, 1, 1, lastColumn)
    .getValues()[0]
    .map(function(value) {
      return String(value || '').trim();
    });

  const headerMap = buildMasterAgencyHeaderMapTHSV2_(headers);
  const rowCount = sheet.getLastRow() - 1;
  const values = sheet.getRange(2, 1, rowCount, lastColumn).getValues();

  const rows = [];
  const byKey = {};
  const byId = {};
  const duplicateAgencyKeys = [];
  const duplicateAgencyIds = [];
  const missingIdRows = [];
  const missingKeyRows = [];
  const missingNameRows = [];

  values.forEach(function(valuesRow, index) {
    const rowNumber = index + 2;
    const rowHasData = valuesRow.some(function(value) {
      return String(value || '').trim() !== '';
    });

    if (!rowHasData) return;

    const agencyId = getMasterAgencyCellValueTHSV2_(
      valuesRow,
      headerMap,
      'ID_AGENCY'
    );
    const rawKey = getMasterAgencyCellValueTHSV2_(
      valuesRow,
      headerMap,
      'AGENCY_KEY'
    );
    const agencyName = getMasterAgencyCellValueTHSV2_(
      valuesRow,
      headerMap,
      'NAMA_AGENCY'
    );
    const displayName = getMasterAgencyCellValueTHSV2_(
      valuesRow,
      headerMap,
      'DISPLAY_NAME'
    );
    const effectiveName = String(agencyName || displayName || '').trim();
    const agencyKey = normalizeMasterAgencyKeyTHSV2_(rawKey || effectiveName);
    const rawIsActive = getMasterAgencyCellValueTHSV2_(
      valuesRow,
      headerMap,
      'IS_ACTIVE'
    );
    const projectId = getMasterAgencyCellValueTHSV2_(
      valuesRow,
      headerMap,
      'PROJECT_ID'
    );
    const sortOrder = Number(
      getMasterAgencyCellValueTHSV2_(valuesRow, headerMap, 'SORT_ORDER') || 0
    );

    const parsed = {
      rowNumber: rowNumber,
      agencyId: String(agencyId || '').trim(),
      agencyKey: agencyKey,
      agencyName: effectiveName,
      displayName: String(displayName || agencyName || '').trim(),
      rawIsActive: String(
        rawIsActive === null || rawIsActive === undefined ? '' : rawIsActive
      ).trim(),
      isActive: parseMasterAgencyBooleanTHSV2_(rawIsActive, true),
      projectId: String(projectId || '').trim(),
      sortOrder: sortOrder
    };

    rows.push(parsed);

    if (!parsed.agencyId) missingIdRows.push(rowNumber);
    if (!parsed.agencyKey) missingKeyRows.push(rowNumber);
    if (!parsed.agencyName) missingNameRows.push(rowNumber);

    if (parsed.agencyKey) {
      if (byKey[parsed.agencyKey]) {
        duplicateAgencyKeys.push(parsed.agencyKey);
      } else {
        byKey[parsed.agencyKey] = parsed;
      }
    }

    if (parsed.agencyId) {
      if (byId[parsed.agencyId]) {
        duplicateAgencyIds.push(parsed.agencyId);
      } else {
        byId[parsed.agencyId] = parsed;
      }
    }
  });

  return {
    headers: headers,
    headerMap: headerMap,
    rows: rows,
    byKey: byKey,
    byId: byId,
    duplicateAgencyKeys: uniqueMasterAgencyValuesTHSV2_(duplicateAgencyKeys),
    duplicateAgencyIds: uniqueMasterAgencyValuesTHSV2_(duplicateAgencyIds),
    missingIdRows: missingIdRows,
    missingKeyRows: missingKeyRows,
    missingNameRows: missingNameRows
  };
}

function createEmptyMasterAgencyStateTHSV2_() {
  return {
    headers: [],
    headerMap: {},
    rows: [],
    byKey: {},
    byId: {},
    duplicateAgencyKeys: [],
    duplicateAgencyIds: [],
    missingIdRows: [],
    missingKeyRows: [],
    missingNameRows: []
  };
}

/**
 * =========================================================
 * WRITE HELPERS
 * =========================================================
 */
function applyMasterAgencyUpdatesTHSV2_(sheet, headerMap, updates) {
  if (!updates || !updates.length) return;

  updates.forEach(function(update) {
    Object.keys(update.patch || {}).forEach(function(header) {
      const normalizedHeader = normalizeMasterAgencyHeaderTHSV2_(header);
      const column = headerMap[normalizedHeader];
      if (!column) return;
      sheet.getRange(update.rowNumber, column).setValue(update.patch[header]);
    });
  });
}

function appendMasterAgencyRowsTHSV2_(sheet, headers, headerMap, newRows) {
  if (!newRows || !newRows.length) return;

  const lastColumn = headers.length;
  const matrix = newRows.map(function(sourceRow) {
    const row = new Array(lastColumn).fill('');

    Object.keys(sourceRow).forEach(function(header) {
      const normalizedHeader = normalizeMasterAgencyHeaderTHSV2_(header);
      const column = headerMap[normalizedHeader];
      if (!column) return;
      row[column - 1] = sourceRow[header];
    });

    return row;
  });

  const startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, matrix.length, lastColumn).setValues(matrix);
}

/**
 * =========================================================
 * FORMAT SHEET
 * =========================================================
 */
function formatMasterAgencySheetTHSV2_(sheet, headerMap) {
  const lastRow = Math.max(sheet.getLastRow(), 1);
  const lastColumn = Math.max(sheet.getLastColumn(), 1);

  sheet.setFrozenRows(1);

  const headerRange = sheet.getRange(1, 1, 1, lastColumn);
  headerRange
    .setBackground(MASTER_AGENCY_SETUP_THS_V2_CONFIG.COLORS.HEADER_BG)
    .setFontColor(MASTER_AGENCY_SETUP_THS_V2_CONFIG.COLORS.HEADER_TEXT)
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');

  sheet.setRowHeight(1, 36);

  headerRange.setBorder(
    true,
    true,
    true,
    true,
    true,
    true,
    MASTER_AGENCY_SETUP_THS_V2_CONFIG.COLORS.HEADER_BORDER,
    SpreadsheetApp.BorderStyle.SOLID
  );

  const widths = {
    ID_AGENCY: 120,
    AGENCY_KEY: 150,
    NAMA_AGENCY: 180,
    DISPLAY_NAME: 180,
    IS_ACTIVE: 90,
    PROJECT_ID: 95,
    SORT_ORDER: 90,
    CATATAN: 320,
    CREATED_AT: 145,
    CREATED_BY: 180,
    UPDATED_AT: 145,
    UPDATED_BY: 180
  };

  Object.keys(widths).forEach(function(header) {
    setMasterAgencyColumnWidthTHSV2_(sheet, headerMap, header, widths[header]);
  });

  ['CREATED_AT', 'UPDATED_AT'].forEach(function(header) {
    const column = headerMap[header];
    if (column && lastRow >= 2) {
      sheet
        .getRange(2, column, lastRow - 1, 1)
        .setNumberFormat('dd/MM/yyyy HH:mm:ss');
    }
  });

  if (lastRow >= 2) {
    sheet
      .getRange(2, 1, lastRow - 1, lastColumn)
      .setVerticalAlignment('middle')
      .setWrap(true);

    const activeColumn = headerMap.IS_ACTIVE;
    if (activeColumn) {
      const activeRange = sheet.getRange(2, activeColumn, lastRow - 1, 1);
      const rule = SpreadsheetApp
        .newDataValidation()
        .requireCheckbox()
        .setAllowInvalid(false)
        .build();
      activeRange.setDataValidation(rule);
    }
  }

  const existingFilter = sheet.getFilter();

  if (lastRow >= 2) {
    const filterNeedsRefresh = !existingFilter ||
      existingFilter.getRange().getNumRows() !== lastRow ||
      existingFilter.getRange().getNumColumns() !== lastColumn;

    if (filterNeedsRefresh) {
      if (existingFilter) existingFilter.remove();
      sheet.getRange(1, 1, lastRow, lastColumn).createFilter();
    }
  }

  sheet.getRange(1, 1, lastRow, lastColumn).setFontFamily('Arial');
}

function setMasterAgencyColumnWidthTHSV2_(sheet, headerMap, header, width) {
  const column = headerMap[normalizeMasterAgencyHeaderTHSV2_(header)];
  if (!column) return;
  sheet.setColumnWidth(column, width);
}

/**
 * =========================================================
 * ID GENERATOR
 * =========================================================
 */
function createNextAgencyIdStateTHSV2_(rows) {
  let maxNumber = 0;
  const usedIds = {};

  (rows || []).forEach(function(row) {
    const id = String(row.agencyId || '').trim();
    if (!id) return;

    usedIds[id] = true;
    const match = id.match(/^AGY-THS-(\d+)$/i);
    if (!match) return;

    maxNumber = Math.max(maxNumber, Number(match[1] || 0));
  });

  return {
    nextNumber: maxNumber + 1,
    usedIds: usedIds
  };
}

function getNextAgencyIdTHSV2_(state) {
  while (true) {
    const number = state.nextNumber;
    state.nextNumber += 1;

    const id =
      MASTER_AGENCY_SETUP_THS_V2_CONFIG.ID_PREFIX +
      String(number).padStart(
        MASTER_AGENCY_SETUP_THS_V2_CONFIG.ID_PAD_LENGTH,
        '0'
      );

    if (!state.usedIds[id]) {
      state.usedIds[id] = true;
      return id;
    }
  }
}

/**
 * =========================================================
 * VALUE HELPERS
 * =========================================================
 */
function getMasterAgencySheetNameTHSV2_() {
  if (
    typeof AGENCY_RANKING_V2_CONFIG !== 'undefined' &&
    AGENCY_RANKING_V2_CONFIG.MASTER_AGENCY_SHEET_NAME
  ) {
    return AGENCY_RANKING_V2_CONFIG.MASTER_AGENCY_SHEET_NAME;
  }

  return MASTER_AGENCY_SETUP_THS_V2_CONFIG.SHEET_NAME;
}

function normalizeMasterAgencyKeyTHSV2_(value) {
  if (typeof normalizeAgencyKeyTHSV2_ === 'function') {
    return normalizeAgencyKeyTHSV2_(value);
  }

  const text = String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();

  if (
    !text ||
    text === '-' ||
    text === 'N/A' ||
    text === 'NA' ||
    text === 'TANPA AGENCY'
  ) {
    return '';
  }

  return text;
}

function cleanMasterAgencyDisplayNameTHSV2_(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function getMasterAgencyCellValueTHSV2_(valuesRow, headerMap, header) {
  const column = headerMap[normalizeMasterAgencyHeaderTHSV2_(header)];
  if (!column) return '';
  return valuesRow[column - 1];
}

function parseMasterAgencyBooleanTHSV2_(value, defaultValue) {
  if (value === true || value === false) return value;

  const text = String(
    value === null || value === undefined ? '' : value
  )
    .trim()
    .toLowerCase();

  if (!text) return defaultValue;

  if (
    text === 'true' ||
    text === '1' ||
    text === 'ya' ||
    text === 'yes' ||
    text === 'aktif' ||
    text === 'active'
  ) {
    return true;
  }

  if (
    text === 'false' ||
    text === '0' ||
    text === 'tidak' ||
    text === 'no' ||
    text === 'nonaktif' ||
    text === 'inactive'
  ) {
    return false;
  }

  return defaultValue;
}

function uniqueMasterAgencyValuesTHSV2_(values) {
  const map = {};
  const result = [];

  (values || []).forEach(function(value) {
    const text = String(value || '').trim();
    if (!text || map[text]) return;
    map[text] = true;
    result.push(text);
  });

  return result;
}

/**
 * =========================================================
 * DEPENDENCY CHECK
 * =========================================================
 */
function assertMasterAgencySetupDependenciesTHSV2_() {
  const missing = [];

  if (typeof getSpreadsheet_ !== 'function') {
    missing.push('getSpreadsheet_');
  }

  if (typeof getAllTransactions !== 'function') {
    missing.push('getAllTransactions');
  }

  if (missing.length) {
    throw new Error(
      'Dependency Master Agency belum tersedia: ' + missing.join(', ')
    );
  }
}
