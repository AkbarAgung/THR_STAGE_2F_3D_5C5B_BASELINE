/**
 * STAGE 2E.2A.2-R1
 * DIAGNOSTIC ONLY — SOURCE BINDING & ASSERTION REPAIR
 *
 * READ ONLY:
 * - tidak memanggil ensureHargaDealColumnsTHS_()
 * - tidak membuat sheet/kolom/log
 * - tidak mengubah fungsi production atau UI
 */

const HARGA_DEAL_DIAG_R1_CONFIG = Object.freeze({
  STAGE: '2E.2A.2-R1',
  VERSION: '2E.2A.2-R1-diagnostic-only-v1',
  SPREADSHEET_ID: '1ZI80pXoLsUue2DM-DneeKe-InVEbHN9_i8kG-s8ixkQ',
  TEST_IDS: ['E-4', 'B-16', 'B-3', 'B-4', 'A-17', 'C-10'],
  STATUS_BELUM_FINAL: 'Belum Final',
  STATUS_FINAL_SPK: 'Final SPK',
  STATUS_REVISI_DEAL: 'Revisi Deal',
  STATUS_LOCKED: 'Locked'
});

function auditHargaDealDiagnosticSourceR1THS() {
  const source = diagHargaDealR1GetSource_();
  const table = diagHargaDealR1ReadTable_(source.sheet);

  const requiredHeaders = {
    ID_KAVLING: table.headers.includes('ID_KAVLING'),
    ID_TRANSAKSI: table.headers.includes('ID_TRANSAKSI'),
    VALIDASI_FINANCE: table.headers.includes('VALIDASI_FINANCE'),
    STATUS_TRANSAKSI: table.headers.includes('STATUS_TRANSAKSI'),
    STATUS_HARGA_DEAL: table.headers.includes('STATUS_HARGA_DEAL'),
    HARGA_DEAL_AKTIF: table.headers.includes('HARGA_DEAL_AKTIF')
  };

  const result = {
    success: Object.keys(requiredHeaders).every(function(key) {
      return requiredHeaders[key] === true;
    }),
    stage: HARGA_DEAL_DIAG_R1_CONFIG.STAGE,
    version: HARGA_DEAL_DIAG_R1_CONFIG.VERSION,
    mode: 'READ_ONLY_SOURCE_AUDIT',
    spreadsheetId: HARGA_DEAL_DIAG_R1_CONFIG.SPREADSHEET_ID,
    spreadsheetName: source.spreadsheet.getName(),
    sheetName: source.sheet.getName(),
    headerRow: table.headerRow,
    rowCount: table.rows.length,
    headers: table.headers,
    requiredHeaders: requiredHeaders
  };

  console.log(JSON.stringify(result, null, 2));
  return result;
}

function diagnoseEffectiveHargaDealStateR1THS(idKavling) {
  const normalizedId = String(idKavling || '').trim();
  if (!normalizedId) throw new Error('ID kavling kosong.');

  const source = diagHargaDealR1GetSource_();
  const table = diagHargaDealR1ReadTable_(source.sheet);

  const evaluatedRows = table.rows
    .filter(function(row) {
      return String(row.ID_KAVLING || '').trim() === normalizedId;
    })
    .map(function(row) {
      const financeApproved = diagHargaDealR1IsFinanceApproved_(row);
      const counted = diagHargaDealR1IsCountedRow_(row);
      return Object.assign({}, row, {
        _diagTimestamp: diagHargaDealR1Timestamp_(row),
        _diagFinanceApproved: financeApproved,
        _diagCounted: counted,
        _diagEligible: financeApproved && counted,
        _diagStatusHargaDeal: diagHargaDealR1NormalizeStatus_(row.STATUS_HARGA_DEAL)
      });
    });

  const eligibleRows = evaluatedRows
    .filter(function(row) { return row._diagEligible; })
    .sort(diagHargaDealR1NewestSort_);

  const latestPaymentRow = eligibleRows.length ? eligibleRows[0] : null;
  const statusRows = eligibleRows.filter(function(row) {
    return diagHargaDealR1IsRecognizedStatus_(row._diagStatusHargaDeal);
  });
  const referenceRow = statusRows.length ? statusRows[0] : latestPaymentRow;

  const effectiveStatus = referenceRow
    ? (referenceRow._diagStatusHargaDeal || HARGA_DEAL_DIAG_R1_CONFIG.STATUS_BELUM_FINAL)
    : HARGA_DEAL_DIAG_R1_CONFIG.STATUS_BELUM_FINAL;

  const hargaDealAktif = referenceRow
    ? diagHargaDealR1ResolveHargaDeal_(referenceRow, effectiveStatus)
    : 0;

  const assertions = diagHargaDealR1BuildAssertions_({
    rawRows: evaluatedRows,
    eligibleRows: eligibleRows,
    referenceRow: referenceRow,
    latestPaymentRow: latestPaymentRow,
    effectiveStatus: effectiveStatus,
    hargaDealAktif: hargaDealAktif
  });

  const result = {
    success: assertions.failed.length === 0,
    stage: HARGA_DEAL_DIAG_R1_CONFIG.STAGE,
    version: HARGA_DEAL_DIAG_R1_CONFIG.VERSION,
    source: {
      spreadsheetId: HARGA_DEAL_DIAG_R1_CONFIG.SPREADSHEET_ID,
      spreadsheetName: source.spreadsheet.getName(),
      sheetName: source.sheet.getName(),
      headerRow: table.headerRow
    },
    idKavling: normalizedId,
    rawRowCount: evaluatedRows.length,
    eligibleRowCount: eligibleRows.length,
    effectiveStatus: effectiveStatus,
    hargaDealAktif: hargaDealAktif,
    isRevisable: [
      HARGA_DEAL_DIAG_R1_CONFIG.STATUS_FINAL_SPK,
      HARGA_DEAL_DIAG_R1_CONFIG.STATUS_REVISI_DEAL
    ].includes(effectiveStatus),
    isLocked: effectiveStatus === HARGA_DEAL_DIAG_R1_CONFIG.STATUS_LOCKED,
    referenceRowNumber: referenceRow ? Number(referenceRow._rowNumber || 0) : 0,
    latestPaymentRowNumber: latestPaymentRow ? Number(latestPaymentRow._rowNumber || 0) : 0,
    assertions: assertions,
    rows: evaluatedRows.sort(diagHargaDealR1NewestSort_).map(diagHargaDealR1PresentRow_)
  };

  console.log(JSON.stringify(result, null, 2));
  return result;
}

function testSharedEffectiveHargaDealResolverR1THS() {
  const results = HARGA_DEAL_DIAG_R1_CONFIG.TEST_IDS.map(function(idKavling) {
    try {
      return diagnoseEffectiveHargaDealStateR1THS(idKavling);
    } catch (error) {
      return {
        success: false,
        stage: HARGA_DEAL_DIAG_R1_CONFIG.STAGE,
        version: HARGA_DEAL_DIAG_R1_CONFIG.VERSION,
        idKavling: idKavling,
        error: String(error && error.message || error)
      };
    }
  });

  const summary = {
    success: results.every(function(item) { return item.success === true; }),
    stage: HARGA_DEAL_DIAG_R1_CONFIG.STAGE,
    version: HARGA_DEAL_DIAG_R1_CONFIG.VERSION,
    mode: 'READ_ONLY_DIAGNOSTIC',
    databaseWrite: false,
    testedIds: HARGA_DEAL_DIAG_R1_CONFIG.TEST_IDS.slice(),
    passedIds: results.filter(function(item) {
      return item.success === true;
    }).map(function(item) {
      return item.idKavling;
    }),
    failedIds: results.filter(function(item) {
      return item.success !== true;
    }).map(function(item) {
      return item.idKavling;
    }),
    results: results
  };

  console.log(JSON.stringify(summary, null, 2));
  return summary;
}

function diagHargaDealR1GetSource_() {
  const spreadsheet = SpreadsheetApp.openById(
    HARGA_DEAL_DIAG_R1_CONFIG.SPREADSHEET_ID
  );

  const candidates = [];

  if (
    typeof TRANSACTION_CONFIG !== 'undefined' &&
    TRANSACTION_CONFIG &&
    TRANSACTION_CONFIG.SHEET_TRANSAKSI
  ) {
    candidates.push(String(TRANSACTION_CONFIG.SHEET_TRANSAKSI));
  }

  ['TRANSAKSI_THS', 'TRANSAKSI', 'DB_TRANSAKSI_THS', 'DATA_TRANSAKSI']
    .forEach(function(name) {
      if (!candidates.includes(name)) candidates.push(name);
    });

  let sheet = null;

  for (let i = 0; i < candidates.length; i++) {
    sheet = spreadsheet.getSheetByName(candidates[i]);
    if (sheet) break;
  }

  if (!sheet) {
    const sheets = spreadsheet.getSheets();
    for (let i = 0; i < sheets.length; i++) {
      const probe = diagHargaDealR1ProbeHeaders_(sheets[i]);
      if (
        probe.headers.includes('ID_KAVLING') &&
        probe.headers.includes('ID_TRANSAKSI')
      ) {
        sheet = sheets[i];
        break;
      }
    }
  }

  if (!sheet) {
    throw new Error('Sheet transaksi tidak ditemukan di DB resmi.');
  }

  return { spreadsheet: spreadsheet, sheet: sheet };
}

function diagHargaDealR1ProbeHeaders_(sheet) {
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  const maxProbeRows = Math.min(Math.max(lastRow, 1), 15);

  if (lastColumn <= 0) return { headerRow: 0, headers: [] };

  const values = sheet
    .getRange(1, 1, maxProbeRows, lastColumn)
    .getDisplayValues();

  for (let r = 0; r < values.length; r++) {
    const headers = values[r].map(diagHargaDealR1NormalizeHeader_);
    if (
      headers.includes('ID_KAVLING') &&
      headers.includes('ID_TRANSAKSI')
    ) {
      return { headerRow: r + 1, headers: headers };
    }
  }

  return { headerRow: 0, headers: [] };
}

function diagHargaDealR1ReadTable_(sheet) {
  const probe = diagHargaDealR1ProbeHeaders_(sheet);
  if (!probe.headerRow) {
    throw new Error('Header transaksi tidak ditemukan pada sheet: ' + sheet.getName());
  }

  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  if (lastRow <= probe.headerRow) {
    return { headerRow: probe.headerRow, headers: probe.headers, rows: [] };
  }

  const values = sheet
    .getRange(probe.headerRow + 1, 1, lastRow - probe.headerRow, lastColumn)
    .getValues();

  const rows = values.map(function(valuesRow, index) {
    const row = { _rowNumber: probe.headerRow + 1 + index };
    probe.headers.forEach(function(header, columnIndex) {
      if (header) row[header] = valuesRow[columnIndex];
    });
    return row;
  });

  return { headerRow: probe.headerRow, headers: probe.headers, rows: rows };
}

function diagHargaDealR1NormalizeHeader_(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '');
}

function diagHargaDealR1NormalizeStatus_(value) {
  const text = String(value || '').trim().toLowerCase();

  if (['belum final', 'belum_final'].includes(text)) {
    return HARGA_DEAL_DIAG_R1_CONFIG.STATUS_BELUM_FINAL;
  }
  if (['final spk', 'final_spk'].includes(text)) {
    return HARGA_DEAL_DIAG_R1_CONFIG.STATUS_FINAL_SPK;
  }
  if (['revisi deal', 'revisi_deal'].includes(text)) {
    return HARGA_DEAL_DIAG_R1_CONFIG.STATUS_REVISI_DEAL;
  }
  if (['locked', 'lock', 'terkunci'].includes(text)) {
    return HARGA_DEAL_DIAG_R1_CONFIG.STATUS_LOCKED;
  }

  return String(value || '').trim();
}

function diagHargaDealR1IsRecognizedStatus_(status) {
  return [
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_BELUM_FINAL,
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_FINAL_SPK,
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_REVISI_DEAL,
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_LOCKED
  ].includes(String(status || '').trim());
}

function diagHargaDealR1IsFinanceApproved_(row) {
  return String(row.VALIDASI_FINANCE || '').trim().toLowerCase() === 'approved';
}

function diagHargaDealR1IsCountedRow_(row) {
  const combined = (
    String(row.STATUS_TRANSAKSI || '') + ' ' +
    String(row.PAYMENT_STATUS || '')
  ).trim().toLowerCase();

  return ![
    'void', 'refund', 'batal', 'cancel',
    'closed', 'mutasi', 'rejected', 'ditolak'
  ].some(function(word) {
    return combined.includes(word);
  });
}

function diagHargaDealR1Timestamp_(row) {
  const candidates = [
    row.CREATED_AT,
    row.TANGGAL_BAYAR,
    row.TIMESTAMP,
    row.TANGGAL_TRANSAKSI
  ];

  for (let i = 0; i < candidates.length; i++) {
    const value = candidates[i];

    if (value instanceof Date && !isNaN(value.getTime())) {
      return value.getTime();
    }

    if (typeof value === 'number' && isFinite(value)) {
      return value;
    }

    const text = String(value || '').trim();
    if (!text) continue;

    const stableMatch = text.match(
      /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/
    );

    if (stableMatch) {
      const date = new Date(
        Number(stableMatch[1]),
        Number(stableMatch[2]) - 1,
        Number(stableMatch[3]),
        Number(stableMatch[4] || 0),
        Number(stableMatch[5] || 0),
        Number(stableMatch[6] || 0)
      );
      if (!isNaN(date.getTime())) return date.getTime();
    }

    const parsed = new Date(text);
    if (!isNaN(parsed.getTime())) return parsed.getTime();
  }

  return 0;
}

function diagHargaDealR1NewestSort_(a, b) {
  const timeDiff =
    Number(b._diagTimestamp || diagHargaDealR1Timestamp_(b)) -
    Number(a._diagTimestamp || diagHargaDealR1Timestamp_(a));

  if (timeDiff !== 0) return timeDiff;

  return Number(b._rowNumber || 0) - Number(a._rowNumber || 0);
}

function diagHargaDealR1ResolveHargaDeal_(row, effectiveStatus) {
  const direct = Number(row.HARGA_DEAL_AKTIF || 0);
  if (direct > 0) return direct;

  if ([
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_FINAL_SPK,
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_REVISI_DEAL,
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_LOCKED
  ].includes(effectiveStatus)) {
    return Number(row.HARGA_KESEPAKATAN || 0);
  }

  return 0;
}

function diagHargaDealR1BuildAssertions_(context) {
  const passed = [];
  const failed = [];
  const warnings = [];

  function assert(name, condition, detail) {
    const item = { name: name, detail: detail || '' };
    (condition ? passed : failed).push(item);
  }

  assert('SOURCE_ROWS_FOUND', context.rawRows.length > 0);
  assert('ELIGIBLE_APPROVED_ROWS_FOUND', context.eligibleRows.length > 0);
  assert('LATEST_PAYMENT_ROW_RESOLVED', Boolean(context.latestPaymentRow));
  assert('REFERENCE_ROW_RESOLVED', Boolean(context.referenceRow));
  assert(
    'REFERENCE_TIMESTAMP_VALID',
    Boolean(context.referenceRow && Number(context.referenceRow._diagTimestamp || 0) > 0)
  );
  assert(
    'EFFECTIVE_STATUS_RECOGNIZED',
    diagHargaDealR1IsRecognizedStatus_(context.effectiveStatus)
  );

  if ([
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_FINAL_SPK,
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_REVISI_DEAL,
    HARGA_DEAL_DIAG_R1_CONFIG.STATUS_LOCKED
  ].includes(context.effectiveStatus)) {
    assert('FINAL_STATUS_HAS_ACTIVE_DEAL', Number(context.hargaDealAktif || 0) > 0);
  }

  if (
    context.referenceRow &&
    context.latestPaymentRow &&
    Number(context.referenceRow._rowNumber || 0) !==
      Number(context.latestPaymentRow._rowNumber || 0)
  ) {
    warnings.push({
      name: 'REFERENCE_ROW_DIFFERS_FROM_LATEST_PAYMENT',
      detail: 'Status efektif berasal dari row lama yang masih valid.'
    });
  }

  const zeroTimestampRows = context.eligibleRows.filter(function(row) {
    return Number(row._diagTimestamp || 0) <= 0;
  });

  if (zeroTimestampRows.length) {
    warnings.push({
      name: 'ZERO_TIMESTAMP_ROWS',
      detail: zeroTimestampRows.length + ' row eligible tidak mempunyai timestamp valid.'
    });
  }

  return { passed: passed, failed: failed, warnings: warnings };
}

function diagHargaDealR1PresentRow_(row) {
  return {
    rowNumber: Number(row._rowNumber || 0),
    idTransaksi: String(row.ID_TRANSAKSI || ''),
    idKavling: String(row.ID_KAVLING || ''),
    createdAt: row.CREATED_AT || '',
    tanggalBayar: row.TANGGAL_BAYAR || '',
    timestamp: Number(row._diagTimestamp || 0),
    validasiFinance: String(row.VALIDASI_FINANCE || ''),
    statusTransaksi: String(row.STATUS_TRANSAKSI || ''),
    paymentStatus: String(row.PAYMENT_STATUS || ''),
    statusHargaDealRaw: String(row.STATUS_HARGA_DEAL || ''),
    statusHargaDealNormalized: String(row._diagStatusHargaDeal || ''),
    hargaKesepakatan: Number(row.HARGA_KESEPAKATAN || 0),
    hargaDealAktif: Number(row.HARGA_DEAL_AKTIF || 0),
    financeApproved: Boolean(row._diagFinanceApproved),
    counted: Boolean(row._diagCounted),
    eligible: Boolean(row._diagEligible)
  };
}
