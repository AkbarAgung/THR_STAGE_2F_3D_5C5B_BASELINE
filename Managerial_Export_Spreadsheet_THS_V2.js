/**
 * =========================================================
 * MANAGERIAL SPREADSHEET EXPORT THS V2 - STAGE 2D.2
 * =========================================================
 *
 * Modul backend khusus Google Spreadsheet Export.
 *
 * SUMBER DATA:
 * - getManagerialExportPayloadTHS(filterPayload)
 * - MANAGERIAL_REPORT_V2_CONFIG
 *
 * PRINSIP:
 * 1. Tidak menghitung ulang angka managerial.
 * 2. Tidak menulis ke database transaksi/master/log.
 * 3. Tidak mengubah Shared Managerial Engine, Dashboard, atau PDF.
 * 4. Membuat satu Google Spreadsheet dengan 9 tab baku.
 * 5. Menjaga tipe data untuk Excel, Power Query, dan audit.
 *
 * DEPENDENSI:
 * - 06_Report_Managerial_THS_V2.gs aktif dan sudah Stage 2C.
 * =========================================================
 */

const MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG = {
  CONTRACT_VERSION: '2D.1-contract-v1',
  EXPORT_VERSION: '2D.2-spreadsheet-v1',
  EXPORT_FORMAT: 'GOOGLE_SPREADSHEET',
  FOLDER_NAME: 'SPREADSHEET MANAGERIAL THS V2',
  FILE_PREFIX: 'Managerial_Data_THS_V2',
  LOCALE: 'id_ID',

  SHEETS: {
    METADATA: '00_METADATA',
    EXECUTIVE_SUMMARY: '01_EXECUTIVE_SUMMARY',
    FINAL_ESTIMATE: '02_FINAL_ESTIMATE',
    UNIT_STATUS: '03_UNIT_STATUS',
    DAILY_CASH: '04_DAILY_CASH',
    AGENCY: '05_AGENCY',
    REKENING: '06_REKENING',
    TRANSACTIONS: '07_TRANSACTIONS',
    DATA_QUALITY: '08_DATA_QUALITY'
  },

  COLORS: {
    HEADER: '#0F5132',
    HEADER_TEXT: '#FFFFFF',
    SUBHEADER: '#E8F5EE',
    SUBHEADER_TEXT: '#0F5132',
    WARNING: '#FFF4CE',
    ERROR: '#FDE7E7',
    INFO: '#EAF2FF',
    BORDER: '#D8E2DC',
    TEXT: '#17211B',
    MUTED: '#5F6F65'
  },

  MONEY_FORMAT: '"Rp" #,##0;[Red]-"Rp" #,##0',
  INTEGER_FORMAT: '#,##0',
  DECIMAL_FORMAT: '#,##0.00',
  PERCENT_FORMAT: '0.00%',
  DATE_FORMAT: 'yyyy-mm-dd',
  DATETIME_FORMAT: 'yyyy-mm-dd hh:mm:ss'
};

/**
 * =========================================================
 * PUBLIC API
 * =========================================================
 */
function exportManagerialSpreadsheetTHSV2(filterPayload) {
  const filters = filterPayload && typeof filterPayload === 'object'
    ? filterPayload
    : { filter: 'all' };

  let createdSpreadsheetId = '';

  try {
    const data = getManagerialExportPayloadTHS(filters);
    const now = new Date();
    const exportedAt = Utilities.formatDate(
      now,
      MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
      'yyyy-MM-dd HH:mm:ss'
    );
    const dateCode = Utilities.formatDate(
      now,
      MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
      'yyyyMMdd-HHmmss'
    );

    const fileName =
      MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.FILE_PREFIX +
      '_' + dateCode;

    const completeness = buildManagerialSpreadsheetCompletenessV2_(data);
    const exportModel = buildManagerialSpreadsheetExportModelV2_(
      data,
      exportedAt,
      completeness
    );

    const spreadsheet = SpreadsheetApp.create(fileName);
    createdSpreadsheetId = spreadsheet.getId();

    try {
      spreadsheet.setSpreadsheetTimeZone(
        MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE
      );
      spreadsheet.setSpreadsheetLocale(
        MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.LOCALE
      );
    } catch (localeError) {
      // Locale/timezone tidak boleh menggagalkan export utama.
    }

    const folder = getOrCreateManagerialSpreadsheetFolderTHSV2_();
    const file = DriveApp.getFileById(createdSpreadsheetId);
    file.moveTo(folder);

    createManagerialSpreadsheetWorkbookV2_(spreadsheet, exportModel);
    SpreadsheetApp.flush();

    const sheetNames = spreadsheet.getSheets().map(function(sheet) {
      return sheet.getName();
    });

    return {
      success: true,
      message: 'Google Spreadsheet Managerial THS V2 berhasil dibuat.',
      exportVersion: MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.EXPORT_VERSION,
      contractVersion: MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.CONTRACT_VERSION,
      engineVersion: data.metadata.version,
      exportFormat: MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.EXPORT_FORMAT,

      fileId: createdSpreadsheetId,
      fileName: fileName,
      url: spreadsheet.getUrl(),
      folderId: folder.getId(),
      folderUrl: folder.getUrl(),

      periodLabel: data.period.label,
      generatedAt: data.metadata.generatedAt,
      exportedAt: exportedAt,
      sheetCount: sheetNames.length,
      sheetNames: sheetNames,

      rowCounts: exportModel.rowCounts,
      hasTruncationWarning: completeness.hasTruncationWarning,
      warnings: completeness.warnings,

      summary: {
        soldUnit: Number(data.summary.current.soldUnit || 0),
        currentAppliedBalance: Number(
          data.summary.current.currentAppliedBalance || 0
        ),
        totalEstimatedBilling: Number(
          data.summary.current.totalEstimatedBilling || 0
        ),
        totalFinalOfficial: Number(
          data.summary.current.totalFinalOfficial || 0
        ),
        grossCashIn: Number(data.summary.period.grossCashIn || 0),
        refundOut: Number(data.summary.period.refundOut || 0),
        netCash: Number(data.summary.period.netCash || 0),
        pendingAmount: Number(data.summary.period.pendingAmount || 0),
        mismatchCount: Number(
          data.summary.current.operationalFinancialMismatchCount || 0
        )
      }
    };

  } catch (error) {
    if (createdSpreadsheetId) {
      try {
        DriveApp.getFileById(createdSpreadsheetId).setTrashed(true);
      } catch (cleanupError) {
        // Cleanup best effort.
      }
    }

    const message = error && error.message
      ? error.message
      : String(error || 'Unknown error');

    throw new Error(
      'Gagal export Google Spreadsheet Managerial THS V2: ' + message
    );
  }
}

/**
 * Test export nyata ke Google Drive menggunakan Semua Data.
 */
function testExportManagerialSpreadsheetTHSV2() {
  const result = exportManagerialSpreadsheetTHSV2({
    filter: 'all'
  });

  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

/**
 * Preview mapping tanpa membuat file Drive.
 * Berguna untuk audit jumlah row dan truncation warning.
 */
function previewManagerialSpreadsheetExportTHSV2(filterPayload) {
  const filters = filterPayload && typeof filterPayload === 'object'
    ? filterPayload
    : { filter: 'all' };

  const data = getManagerialExportPayloadTHS(filters);
  const exportedAt = Utilities.formatDate(
    new Date(),
    MANAGERIAL_REPORT_V2_CONFIG.TIMEZONE,
    'yyyy-MM-dd HH:mm:ss'
  );
  const completeness = buildManagerialSpreadsheetCompletenessV2_(data);
  const exportModel = buildManagerialSpreadsheetExportModelV2_(
    data,
    exportedAt,
    completeness
  );

  return {
    success: true,
    engineVersion: data.metadata.version,
    contractVersion: MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.CONTRACT_VERSION,
    periodLabel: data.period.label,
    rowCounts: exportModel.rowCounts,
    hasTruncationWarning: completeness.hasTruncationWarning,
    warnings: completeness.warnings
  };
}

/**
 * =========================================================
 * WORKBOOK BUILDER
 * =========================================================
 */
function createManagerialSpreadsheetWorkbookV2_(spreadsheet, model) {
  const names = MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.SHEETS;
  const defaultSheet = spreadsheet.getSheets()[0];
  defaultSheet.setName(names.METADATA);

  writeManagerialExportSheetV2_(
    defaultSheet,
    model.metadata.headers,
    model.metadata.rows,
    model.metadata.options
  );

  const definitions = [
    ['EXECUTIVE_SUMMARY', names.EXECUTIVE_SUMMARY, model.executiveSummary],
    ['FINAL_ESTIMATE', names.FINAL_ESTIMATE, model.finalEstimate],
    ['UNIT_STATUS', names.UNIT_STATUS, model.unitStatus],
    ['DAILY_CASH', names.DAILY_CASH, model.dailyCash],
    ['AGENCY', names.AGENCY, model.agency],
    ['REKENING', names.REKENING, model.rekening],
    ['TRANSACTIONS', names.TRANSACTIONS, model.transactions],
    ['DATA_QUALITY', names.DATA_QUALITY, model.dataQuality]
  ];

  definitions.forEach(function(definition) {
    const sheetName = definition[1];
    const table = definition[2];
    const sheet = spreadsheet.insertSheet(sheetName);

    writeManagerialExportSheetV2_(
      sheet,
      table.headers,
      table.rows,
      table.options
    );
  });

  spreadsheet.setActiveSheet(defaultSheet);
}

function writeManagerialExportSheetV2_(sheet, headers, rows, options) {
  const config = options || {};
  const sourceRows = rows || [];
  const columnCount = headers.length;
  const rowCount = sourceRows.length;

  sheet.clear();
  sheet.setFrozenRows(1);

  const safeHeaders = headers.map(function(header) {
    return sanitizeManagerialSpreadsheetTextV2_(header);
  });

  sheet.getRange(1, 1, 1, columnCount).setValues([safeHeaders]);

  if (rowCount > 0) {
    const textColumnsMap = {};
    (config.textColumns || []).forEach(function(index) {
      textColumnsMap[index] = true;
    });

    const safeRows = sourceRows.map(function(row) {
      return row.map(function(value, index) {
        return normalizeManagerialSpreadsheetCellV2_(
          value,
          !!textColumnsMap[index + 1]
        );
      });
    });

    sheet.getRange(2, 1, rowCount, columnCount).setValues(safeRows);
  }

  styleManagerialExportSheetV2_(
    sheet,
    columnCount,
    rowCount,
    config
  );
}

function styleManagerialExportSheetV2_(sheet, columnCount, rowCount, options) {
  const config = options || {};
  const colors = MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.COLORS;
  const lastRow = Math.max(rowCount + 1, 1);

  const header = sheet.getRange(1, 1, 1, columnCount);
  header
    .setBackground(colors.HEADER)
    .setFontColor(colors.HEADER_TEXT)
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setWrap(true);
  sheet.setRowHeight(1, 34);

  if (rowCount > 0) {
    const dataRange = sheet.getRange(2, 1, rowCount, columnCount);
    dataRange
      .setFontColor(colors.TEXT)
      .setVerticalAlignment('top')
      .setWrap(!!config.wrapAll);

    if (config.filter !== false) {
      sheet.getRange(1, 1, lastRow, columnCount).createFilter();
    }

    if (config.bandRows !== false) {
      dataRange.applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY);
    }
  }

  applyManagerialColumnFormatV2_(
    sheet,
    rowCount,
    config.textColumns,
    '@'
  );
  applyManagerialColumnFormatV2_(
    sheet,
    rowCount,
    config.moneyColumns,
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.MONEY_FORMAT
  );
  applyManagerialColumnFormatV2_(
    sheet,
    rowCount,
    config.integerColumns,
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.INTEGER_FORMAT
  );
  applyManagerialColumnFormatV2_(
    sheet,
    rowCount,
    config.decimalColumns,
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.DECIMAL_FORMAT
  );
  applyManagerialColumnFormatV2_(
    sheet,
    rowCount,
    config.percentColumns,
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.PERCENT_FORMAT
  );
  applyManagerialColumnFormatV2_(
    sheet,
    rowCount,
    config.dateColumns,
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.DATE_FORMAT
  );
  applyManagerialColumnFormatV2_(
    sheet,
    rowCount,
    config.datetimeColumns,
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.DATETIME_FORMAT
  );

  (config.centerColumns || []).forEach(function(column) {
    if (rowCount > 0) {
      sheet.getRange(2, column, rowCount, 1).setHorizontalAlignment('center');
    }
  });

  (config.rightColumns || []).forEach(function(column) {
    if (rowCount > 0) {
      sheet.getRange(2, column, rowCount, 1).setHorizontalAlignment('right');
    }
  });

  (config.wrapColumns || []).forEach(function(column) {
    if (rowCount > 0) {
      sheet.getRange(2, column, rowCount, 1).setWrap(true);
    }
  });

  const widths = config.widths || [];
  for (let i = 0; i < columnCount; i += 1) {
    const width = Number(widths[i] || 0);
    if (width > 0) {
      sheet.setColumnWidth(i + 1, width);
    } else {
      sheet.setColumnWidth(i + 1, 130);
    }
  }

  (config.rowFormats || []).forEach(function(rule) {
    const rowNumber = Number(rule.row || 0);
    const columnNumber = Number(rule.column || 0);
    const format = String(rule.format || '');

    if (
      rowNumber >= 2 &&
      rowNumber <= lastRow &&
      columnNumber >= 1 &&
      columnNumber <= columnCount &&
      format
    ) {
      sheet.getRange(rowNumber, columnNumber).setNumberFormat(format);
    }
  });

  if (config.severityColumn && rowCount > 0) {
    applyManagerialSeverityColorsV2_(
      sheet,
      rowCount,
      config.severityColumn
    );
  }

  if (config.warningRows && config.warningRows.length) {
    config.warningRows.forEach(function(rowNumber) {
      if (rowNumber >= 2 && rowNumber <= lastRow) {
        sheet
          .getRange(rowNumber, 1, 1, columnCount)
          .setBackground(colors.WARNING);
      }
    });
  }

  sheet.getRange(1, 1, lastRow, columnCount)
    .setBorder(
      true,
      true,
      true,
      true,
      true,
      true,
      colors.BORDER,
      SpreadsheetApp.BorderStyle.SOLID
    );
}

function applyManagerialColumnFormatV2_(sheet, rowCount, columns, format) {
  if (!rowCount || !columns || !columns.length) return;

  columns.forEach(function(column) {
    sheet.getRange(2, column, rowCount, 1).setNumberFormat(format);
  });
}

function applyManagerialSeverityColorsV2_(sheet, rowCount, severityColumn) {
  const colors = MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.COLORS;
  const values = sheet
    .getRange(2, severityColumn, rowCount, 1)
    .getDisplayValues();

  values.forEach(function(row, index) {
    const severity = String(row[0] || '').toUpperCase();
    let background = '';

    if (severity === 'ERROR') background = colors.ERROR;
    if (severity === 'WARNING') background = colors.WARNING;
    if (severity === 'INFO') background = colors.INFO;

    if (background) {
      sheet.getRange(index + 2, 1, 1, sheet.getLastColumn())
        .setBackground(background);
    }
  });
}

/**
 * =========================================================
 * EXPORT MODEL
 * =========================================================
 */
function buildManagerialSpreadsheetExportModelV2_(data, exportedAt, completeness) {
  const metadata = buildManagerialMetadataExportV2_(
    data,
    exportedAt,
    completeness
  );
  const executiveSummary = buildManagerialExecutiveSummaryExportV2_(data);
  const finalEstimate = buildManagerialFinalEstimateExportV2_(data);
  const unitStatus = buildManagerialUnitStatusExportV2_(data);
  const dailyCash = buildManagerialDailyCashExportV2_(data);
  const agency = buildManagerialAgencyExportV2_(data);
  const rekening = buildManagerialRekeningExportV2_(data);
  const transactions = buildManagerialTransactionsExportV2_(data);
  const dataQuality = buildManagerialDataQualityExportV2_(data);

  return {
    metadata: metadata,
    executiveSummary: executiveSummary,
    finalEstimate: finalEstimate,
    unitStatus: unitStatus,
    dailyCash: dailyCash,
    agency: agency,
    rekening: rekening,
    transactions: transactions,
    dataQuality: dataQuality,

    rowCounts: {
      metadata: metadata.rows.length,
      executiveSummary: executiveSummary.rows.length,
      finalEstimate: finalEstimate.rows.length,
      unitStatus: unitStatus.rows.length,
      dailyCash: dailyCash.rows.length,
      agency: agency.rows.length,
      rekening: rekening.rows.length,
      transactions: transactions.rows.length,
      dataQuality: dataQuality.rows.length
    }
  };
}

function buildManagerialMetadataExportV2_(data, exportedAt, completeness) {
  const metadata = data.metadata || {};
  const period = data.period || {};
  const filters = metadata.filter || {};
  const rows = [];
  const rowFormats = [];

  function add(section, key, label, value, type, description) {
    let outputValue = value;

    if (type === 'DATE') {
      outputValue = parseManagerialSpreadsheetDateV2_(value);
    }

    if (type === 'DATETIME') {
      outputValue = parseManagerialSpreadsheetDateTimeV2_(value);
    }

    rows.push([
      section,
      key,
      label,
      outputValue,
      type,
      description || ''
    ]);

    const sheetRow = rows.length + 1;
    if (type === 'DATE') {
      rowFormats.push({
        row: sheetRow,
        column: 4,
        format: MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.DATE_FORMAT
      });
    }
    if (type === 'DATETIME') {
      rowFormats.push({
        row: sheetRow,
        column: 4,
        format: MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.DATETIME_FORMAT
      });
    }
    if (type === 'INTEGER') {
      rowFormats.push({
        row: sheetRow,
        column: 4,
        format: MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.INTEGER_FORMAT
      });
    }
  }

  add('CONTRACT', 'CONTRACT_VERSION', 'Contract Version',
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.CONTRACT_VERSION,
    'TEXT', 'Versi kontrak kolom export Stage 2D.1.');
  add('CONTRACT', 'EXPORT_VERSION', 'Export Version',
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.EXPORT_VERSION,
    'TEXT', 'Versi implementasi Google Spreadsheet Export.');
  add('CONTRACT', 'EXPORT_FORMAT', 'Export Format',
    MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.EXPORT_FORMAT,
    'TEXT', 'Format file yang dibuat.');

  add('ENGINE', 'ENGINE_NAME', 'Engine Name', metadata.engine || '', 'TEXT');
  add('ENGINE', 'ENGINE_VERSION', 'Engine Version', metadata.version || '', 'TEXT');
  add('ENGINE', 'PROJECT_NAME', 'Project Name', metadata.projectName || '', 'TEXT');
  add('ENGINE', 'REPORT_TITLE', 'Report Title', metadata.reportTitle || '', 'TEXT');
  add('ENGINE', 'SOURCE', 'Source', metadata.source || '', 'TEXT');
  add('ENGINE', 'READ_ONLY', 'Read Only', !!metadata.readOnly, 'BOOLEAN');
  add('ENGINE', 'GENERATED_AT', 'Generated At', metadata.generatedAt || '', 'DATETIME');
  add('ENGINE', 'GENERATED_BY', 'Generated By', metadata.generatedBy || '', 'TEXT');
  add('ENGINE', 'EXPORTED_AT', 'Exported At', exportedAt, 'DATETIME');

  add('PERIOD', 'PERIOD_FILTER', 'Period Filter', period.filter || 'all', 'TEXT');
  add('PERIOD', 'PERIOD_LABEL', 'Period Label', period.label || '', 'TEXT');
  add('PERIOD', 'START_DATE', 'Start Date', period.startDate || '', 'DATE');
  add('PERIOD', 'END_DATE', 'End Date', period.endDate || '', 'DATE');
  add('PERIOD', 'SCOPE_RULE', 'Scope Rule', period.scopeRule || '', 'TEXT');

  add('FILTER', 'FILTER_AGENCY', 'Agency Filter', filters.agency || '', 'TEXT');
  add('FILTER', 'FILTER_MARKETING', 'Marketing Filter', filters.marketing || '', 'TEXT');
  add('FILTER', 'FILTER_TYPE', 'Type Filter', filters.type || '', 'TEXT');
  add('FILTER', 'FILTER_PAYMENT_STATUS', 'Payment Status Filter', filters.paymentStatus || '', 'TEXT');
  add('FILTER', 'FILTER_FINANCE_STATUS', 'Finance Status Filter', filters.financeStatus || '', 'TEXT');
  add('FILTER', 'FILTER_SEARCH', 'Search Filter', filters.search || '', 'TEXT');

  add('LIMIT', 'TRANSACTION_ROW_LIMIT', 'Transaction Row Limit',
    Number(MANAGERIAL_REPORT_V2_CONFIG.MAX_TRANSACTION_ROWS || 0),
    'INTEGER');
  add('LIMIT', 'AGENCY_ROW_LIMIT', 'Agency Row Limit',
    Number(MANAGERIAL_REPORT_V2_CONFIG.MAX_AGENCY_ROWS || 0),
    'INTEGER');
  add('LIMIT', 'REKENING_ROW_LIMIT', 'Rekening Row Limit',
    Number(MANAGERIAL_REPORT_V2_CONFIG.MAX_REKENING_ROWS || 0),
    'INTEGER');
  add('LIMIT', 'TRANSACTION_EXPORT_COMPLETE', 'Transaction Export Complete',
    completeness.transactionExportComplete,
    'BOOLEAN');
  add('LIMIT', 'HAS_TRUNCATION_WARNING', 'Has Truncation Warning',
    completeness.hasTruncationWarning,
    'BOOLEAN');

  completeness.warnings.forEach(function(warning, index) {
    add(
      'EXPORT_WARNING',
      'WARNING_' + (index + 1),
      'Export Warning ' + (index + 1),
      warning,
      'TEXT',
      'Periksa batas row sebelum memakai file sebagai sumber data lengkap.'
    );
  });

  (data.notes && data.notes.definitions || []).forEach(function(definition) {
    add(
      'DEFINITION',
      definition.key || '',
      definition.label || '',
      definition.definition || '',
      'TEXT',
      'Definisi resmi Shared Managerial Engine.'
    );
  });

  (data.notes && data.notes.executiveNotes || []).forEach(function(note, index) {
    add(
      'EXECUTIVE_NOTE',
      'NOTE_' + (index + 1),
      'Executive Note ' + (index + 1),
      note,
      'TEXT',
      'Catatan otomatis dari Shared Managerial Engine.'
    );
  });

  const warningRows = [];
  rows.forEach(function(row, index) {
    if (row[0] === 'EXPORT_WARNING') {
      warningRows.push(index + 2);
    }
  });

  return {
    headers: ['SECTION', 'KEY', 'LABEL', 'VALUE', 'DATA_TYPE', 'DESCRIPTION'],
    rows: rows,
    options: {
      filter: true,
      bandRows: true,
      wrapAll: true,
      textColumns: [1, 2, 3, 5, 6],
      wrapColumns: [3, 4, 6],
      widths: [150, 230, 220, 520, 110, 520],
      warningRows: warningRows,
      rowFormats: rowFormats
    }
  };
}

function buildManagerialExecutiveSummaryExportV2_(data) {
  const current = data.summary && data.summary.current || {};
  const period = data.summary && data.summary.period || {};
  const rows = [];

  const currentDefinitions = [
    ['totalUnit', 'Total Unit', 'unit', 'Jumlah master unit aktif.'],
    ['soldUnit', 'Unit Terjual Aktif', 'unit', 'Unit dengan saldo Approved aktif.'],
    ['availableUnit', 'Unit Available Finance', 'unit', 'Unit Available menurut status Finance.'],
    ['holdUnit', 'Unit Hold', 'unit', 'Unit berstatus Hold.'],
    ['totalLuas', 'Total Luas', 'm2', 'Total luas master unit aktif.'],
    ['soldLuas', 'Luas Terjual Aktif', 'm2', 'Total luas portfolio aktif.'],
    ['soldPercent', 'Persentase Unit Terjual', 'percent', 'Unit terjual dibanding total unit.'],
    ['soldLuasPercent', 'Persentase Luas Terjual', 'percent', 'Luas terjual dibanding total luas.'],
    ['currentAppliedBalance', 'Saldo Unit Saat Ini', 'money', 'Saldo Approved yang masih melekat pada unit aktif.'],
    ['transferredBalance', 'Saldo Mutasi Aktif', 'money', 'Saldo portfolio yang berasal dari mutasi nonkas.'],
    ['currentCashLedgerBalance', 'Saldo Ledger Kas Aktif', 'money', 'Saldo portfolio selain mutasi nonkas.'],
    ['totalEstimatedBilling', 'Estimasi Tagihan', 'money', 'Final resmi ditambah estimasi unit belum final.'],
    ['totalFinalOfficial', 'Tagihan Final Resmi', 'money', 'Total harga deal final resmi.'],
    ['totalOutstandingEstimate', 'Sisa Estimasi', 'money', 'Sisa tagihan berdasarkan estimasi.'],
    ['totalOutstandingFinal', 'Sisa Final Resmi', 'money', 'Sisa tagihan untuk unit yang sudah final.'],
    ['finalDealCount', 'Jumlah Deal Final', 'unit', 'Unit dengan harga deal final.'],
    ['belumFinalCount', 'Jumlah Belum Final', 'unit', 'Unit dengan harga masih estimasi.'],
    ['operationalFinancialMismatchCount', 'Mismatch Operational vs Finance', 'unit', 'Jumlah unit dengan status belum sinkron.']
  ];

  const periodDefinitions = [
    ['eventCount', 'Jumlah Event Periode', 'event', 'Semua event ledger dalam periode.'],
    ['grossCashIn', 'Gross Cash-In', 'money', 'Kas masuk Approved bruto dalam periode.'],
    ['refundOut', 'Refund Keluar', 'money', 'Refund keluar dalam periode.'],
    ['netCash', 'Net Cash', 'money', 'Gross cash-in dikurangi refund.'],
    ['cashInCount', 'Jumlah Cash-In', 'event', 'Jumlah event uang masuk.'],
    ['refundCount', 'Jumlah Refund', 'event', 'Jumlah event refund.'],
    ['pendingAmount', 'Pending Finance', 'money', 'Nominal yang masih Pending.'],
    ['pendingCount', 'Jumlah Pending', 'event', 'Jumlah transaksi Pending.'],
    ['rejectedAmount', 'Rejected Amount', 'money', 'Nominal transaksi Rejected.'],
    ['rejectedCount', 'Jumlah Rejected', 'event', 'Jumlah transaksi Rejected.'],
    ['voidAmount', 'Void Audit Amount', 'money', 'Nominal row void untuk audit.'],
    ['voidCount', 'Jumlah Void', 'event', 'Jumlah event void.'],
    ['mutationAuditAmount', 'Mutation Audit Amount', 'money', 'Nominal mutasi untuk audit nonkas.'],
    ['mutationEventCount', 'Jumlah Event Mutasi', 'event', 'Jumlah event mutasi unik.'],
    ['uniqueUnitCount', 'Unit Unik Periode', 'unit', 'Jumlah unit unik pada event periode.'],
    ['uniqueBuyerCount', 'Buyer Unik Periode', 'buyer', 'Jumlah buyer unik pada event periode.'],
    ['uniqueAgencyCount', 'Agency Unik Periode', 'agency', 'Jumlah agency unik pada event periode.']
  ];

  currentDefinitions.forEach(function(definition) {
    rows.push([
      'CURRENT_PORTFOLIO',
      definition[0],
      definition[1],
      Number(current[definition[0]] || 0),
      definition[2],
      definition[3]
    ]);
  });

  periodDefinitions.forEach(function(definition) {
    rows.push([
      'PERIOD_CASH',
      definition[0],
      definition[1],
      Number(period[definition[0]] || 0),
      definition[2],
      definition[3]
    ]);
  });

  const rowFormats = [];
  rows.forEach(function(row, index) {
    const sheetRow = index + 2;
    let format = MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.INTEGER_FORMAT;

    if (row[4] === 'money') {
      format = MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.MONEY_FORMAT;
    }
    if (row[4] === 'percent') {
      format = MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.PERCENT_FORMAT;
    }
    if (row[4] === 'm2') {
      format = MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.DECIMAL_FORMAT;
    }

    rowFormats.push({ row: sheetRow, column: 4, format: format });
  });

  return {
    headers: ['SCOPE', 'METRIC_KEY', 'METRIC_LABEL', 'VALUE', 'UNIT', 'DESCRIPTION'],
    rows: rows,
    options: {
      filter: true,
      bandRows: true,
      textColumns: [1, 2, 3, 5, 6],
      wrapColumns: [3, 6],
      widths: [175, 245, 250, 165, 100, 520],
      rowFormats: rowFormats
    }
  };
}

function buildManagerialFinalEstimateExportV2_(data) {
  const source = data.finalEstimate || {};
  const definitions = [
    ['totalEstimatedBilling', 'Total Estimated Billing', 'money', 'Total estimasi tagihan portfolio aktif.'],
    ['totalFinalOfficial', 'Total Final Official', 'money', 'Total harga final resmi.'],
    ['totalAppliedBalance', 'Total Applied Balance', 'money', 'Saldo Approved aktif.'],
    ['totalOutstandingEstimate', 'Total Outstanding Estimate', 'money', 'Sisa estimasi tagihan.'],
    ['totalOutstandingFinal', 'Total Outstanding Final', 'money', 'Sisa tagihan unit final.'],
    ['finalDealCount', 'Final Deal Count', 'unit', 'Jumlah unit final.'],
    ['belumFinalCount', 'Belum Final Count', 'unit', 'Jumlah unit belum final.'],
    ['finalDealValue', 'Final Deal Value', 'money', 'Nilai unit yang sudah final.'],
    ['estimatedDealValue', 'Estimated Deal Value', 'money', 'Nilai estimasi unit belum final.'],
    ['bfEstimateCount', 'BF Estimate Count', 'unit', 'BF yang masih memakai estimasi.'],
    ['dpFinalCount', 'DP Final Count', 'unit', 'DP dengan harga final.'],
    ['lunasFinalCount', 'Lunas Final Count', 'unit', 'Lunas dengan harga final.']
  ];

  const rows = definitions.map(function(definition) {
    return [
      definition[0],
      definition[1],
      Number(source[definition[0]] || 0),
      definition[2],
      definition[3]
    ];
  });

  const rowFormats = rows.map(function(row, index) {
    return {
      row: index + 2,
      column: 3,
      format: row[3] === 'money'
        ? MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.MONEY_FORMAT
        : MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.INTEGER_FORMAT
    };
  });

  return {
    headers: ['METRIC_KEY', 'METRIC_LABEL', 'VALUE', 'UNIT', 'DESCRIPTION'],
    rows: rows,
    options: {
      filter: true,
      bandRows: true,
      textColumns: [1, 2, 4, 5],
      wrapColumns: [2, 5],
      widths: [245, 260, 180, 100, 520],
      rowFormats: rowFormats
    }
  };
}

function buildManagerialUnitStatusExportV2_(data) {
  const source = data.unitStatus || {};
  const operational = source.operational || {};
  const financial = source.financial || {};
  const statusKeys = ['available', 'bf', 'dp', 'lunas', 'hold', 'other'];
  const rows = [];

  statusKeys.forEach(function(key) {
    const op = operational[key] || {};
    const fin = financial[key] || {};

    rows.push([
      'STATUS_SUMMARY',
      key,
      fin.label || op.label || key,
      Number(op.count || 0),
      Number(fin.count || 0),
      Number(fin.count || 0) - Number(op.count || 0),
      Number(op.luas || 0),
      Number(fin.luas || 0),
      Number(fin.luas || 0) - Number(op.luas || 0),
      Number(op.nilaiDasar || 0),
      Number(fin.nilaiDasar || 0),
      Number(fin.nilaiDasar || 0) - Number(op.nilaiDasar || 0),
      '', '', '', '', ''
    ]);
  });

  (source.mismatches || []).forEach(function(row) {
    rows.push([
      'STATUS_MISMATCH',
      '', '', '', '', '', '', '', '', '', '', '',
      String(row.idKavling || ''),
      String(row.blokNoKavling || ''),
      String(row.operationalStatus || ''),
      String(row.financialStatus || ''),
      String(row.reason || '')
    ]);
  });

  return {
    headers: [
      'ROW_TYPE', 'STATUS_KEY', 'STATUS_LABEL',
      'OPERATIONAL_COUNT', 'FINANCIAL_COUNT', 'DELTA_COUNT',
      'OPERATIONAL_LUAS', 'FINANCIAL_LUAS', 'DELTA_LUAS',
      'OPERATIONAL_NILAI_DASAR', 'FINANCIAL_NILAI_DASAR', 'DELTA_NILAI_DASAR',
      'ID_KAVLING', 'BLOK_NO_KAVLING',
      'OPERATIONAL_STATUS', 'FINANCIAL_STATUS', 'REASON'
    ],
    rows: rows,
    options: {
      filter: true,
      bandRows: true,
      textColumns: [1, 2, 3, 13, 14, 15, 16, 17],
      integerColumns: [4, 5, 6],
      decimalColumns: [7, 8, 9],
      moneyColumns: [10, 11, 12],
      centerColumns: [1, 4, 5, 6, 15, 16],
      wrapColumns: [17],
      widths: [155, 120, 145, 145, 135, 115, 145, 135, 115, 185, 175, 165, 150, 150, 155, 145, 520]
    }
  };
}

function buildManagerialDailyCashExportV2_(data) {
  const rows = (data.dailyPayments || []).map(function(row) {
    return [
      parseManagerialSpreadsheetDateV2_(row.tanggal),
      Number(row.grossCashIn || 0),
      Number(row.refundOut || 0),
      Number(row.netCash || 0),
      Number(row.cashInCount || 0),
      Number(row.refundCount || 0)
    ];
  });

  return {
    headers: [
      'TANGGAL', 'GROSS_CASH_IN', 'REFUND_OUT', 'NET_CASH',
      'CASH_IN_COUNT', 'REFUND_COUNT'
    ],
    rows: rows,
    options: {
      filter: true,
      bandRows: true,
      dateColumns: [1],
      moneyColumns: [2, 3, 4],
      integerColumns: [5, 6],
      centerColumns: [1, 5, 6],
      widths: [125, 180, 170, 180, 140, 130]
    }
  };
}

function buildManagerialAgencyExportV2_(data) {
  const rows = (data.agencyRows || []).map(function(row, index) {
    return [
      index + 1,
      String(row.namaAgency || '-'),
      Number(row.currentUnitCount || 0),
      Number(row.currentBuyerCount || 0),
      Number(row.totalLuas || 0),
      Number(row.totalEstimatedBilling || 0),
      Number(row.totalFinalOfficial || 0),
      Number(row.totalAppliedBalance || 0),
      Number(row.totalOutstandingEstimate || 0),
      Number(row.totalOutstandingFinal || 0),
      Number(row.finalDealCount || 0),
      Number(row.belumFinalCount || 0),
      Number(row.periodGrossCashIn || 0),
      Number(row.periodRefundOut || 0),
      Number(row.periodNetCash || 0),
      Number(row.periodCashInCount || 0),
      Number(row.periodRefundCount || 0),
      Number(row.pendingAmount || 0),
      Number(row.pendingCount || 0)
    ];
  });

  return {
    headers: [
      'RANK', 'NAMA_AGENCY', 'CURRENT_UNIT_COUNT', 'CURRENT_BUYER_COUNT',
      'TOTAL_LUAS', 'TOTAL_ESTIMATED_BILLING', 'TOTAL_FINAL_OFFICIAL',
      'TOTAL_APPLIED_BALANCE', 'TOTAL_OUTSTANDING_ESTIMATE',
      'TOTAL_OUTSTANDING_FINAL', 'FINAL_DEAL_COUNT', 'BELUM_FINAL_COUNT',
      'PERIOD_GROSS_CASH_IN', 'PERIOD_REFUND_OUT', 'PERIOD_NET_CASH',
      'PERIOD_CASH_IN_COUNT', 'PERIOD_REFUND_COUNT',
      'PENDING_AMOUNT', 'PENDING_COUNT'
    ],
    rows: rows,
    options: {
      filter: true,
      bandRows: true,
      textColumns: [2],
      integerColumns: [1, 3, 4, 11, 12, 16, 17, 19],
      decimalColumns: [5],
      moneyColumns: [6, 7, 8, 9, 10, 13, 14, 15, 18],
      centerColumns: [1, 3, 4, 11, 12, 16, 17, 19],
      widths: [75, 220, 150, 150, 120, 195, 185, 190, 210, 190, 140, 150, 190, 175, 180, 160, 155, 175, 125]
    }
  };
}

function buildManagerialRekeningExportV2_(data) {
  const rows = (data.rekeningRows || []).map(function(row) {
    return [
      String(row.idRekening || ''),
      String(row.namaRekening || '-'),
      String(row.namaBank || ''),
      String(row.metodeBayar || '-'),
      Number(row.cashInCount || 0),
      Number(row.refundCount || 0),
      Number(row.grossCashIn || 0),
      Number(row.refundOut || 0),
      Number(row.netCash || 0)
    ];
  });

  return {
    headers: [
      'ID_REKENING', 'NAMA_REKENING', 'NAMA_BANK', 'METODE_BAYAR',
      'CASH_IN_COUNT', 'REFUND_COUNT',
      'GROSS_CASH_IN', 'REFUND_OUT', 'NET_CASH'
    ],
    rows: rows,
    options: {
      filter: true,
      bandRows: true,
      textColumns: [1, 2, 3, 4],
      integerColumns: [5, 6],
      moneyColumns: [7, 8, 9],
      centerColumns: [5, 6],
      widths: [160, 240, 170, 165, 145, 135, 185, 170, 180]
    }
  };
}

function buildManagerialTransactionsExportV2_(data) {
  const rows = (data.transactionRows || []).map(function(row) {
    return [
      String(row.source || ''),
      String(row.sourceId || ''),
      String(row.idTransaksi || ''),
      parseManagerialSpreadsheetDateTimeV2_(row.eventDate),
      String(row.financialClass || ''),
      String(row.recordState || ''),
      String(row.idBuyer || ''),
      String(row.nikBuyer || ''),
      String(row.namaBuyer || ''),
      String(row.noHpBuyer || ''),
      String(row.idKavling || ''),
      String(row.blokNoKavling || ''),
      String(row.type || ''),
      Number(row.luas || 0),
      String(row.namaAgency || ''),
      String(row.namaMarketing || ''),
      String(row.paymentStatus || ''),
      String(row.statusTransaksi || ''),
      String(row.validasiFinance || ''),
      String(row.metodeBayar || ''),
      String(row.namaRekening || ''),
      String(row.namaBank || ''),
      String(row.noRekening || ''),
      Number(row.nominalLedger || 0),
      Number(row.signedPeriodCash || 0),
      Number(row.currentAppliedAmount || 0),
      !!row.countsAsRealCash,
      !!row.countsAsCurrentAppliedBalance,
      String(row.mutationDirection || ''),
      !!row.mutationFallback,
      String(row.fallbackReason || ''),
      String(row.statusHargaDeal || ''),
      Number(row.hargaKesepakatan || 0),
      Number(row.hargaPricelistAdjusted || 0),
      Number(row.hargaDealAktif || 0),
      String(row.catatan || ''),
      String(row.validasiBy || ''),
      parseManagerialSpreadsheetDateTimeV2_(row.validasiAt),
      String(row.createdBy || ''),
      parseManagerialSpreadsheetDateTimeV2_(row.createdAt)
    ];
  });

  return {
    headers: [
      'SOURCE', 'SOURCE_ID', 'ID_TRANSAKSI', 'EVENT_DATE',
      'FINANCIAL_CLASS', 'RECORD_STATE',
      'ID_BUYER', 'NIK_BUYER', 'NAMA_BUYER', 'NO_HP_BUYER',
      'ID_KAVLING', 'BLOK_NO_KAVLING', 'TYPE', 'LUAS',
      'NAMA_AGENCY', 'NAMA_MARKETING',
      'PAYMENT_STATUS', 'STATUS_TRANSAKSI', 'VALIDASI_FINANCE',
      'METODE_BAYAR', 'NAMA_REKENING', 'NAMA_BANK', 'NO_REKENING',
      'NOMINAL_LEDGER', 'SIGNED_PERIOD_CASH', 'CURRENT_APPLIED_AMOUNT',
      'COUNTS_AS_REAL_CASH', 'COUNTS_AS_CURRENT_APPLIED_BALANCE',
      'MUTATION_DIRECTION', 'MUTATION_FALLBACK', 'FALLBACK_REASON',
      'STATUS_HARGA_DEAL', 'HARGA_KESEPAKATAN',
      'HARGA_PRICELIST_ADJUSTED', 'HARGA_DEAL_AKTIF',
      'CATATAN', 'VALIDASI_BY', 'VALIDASI_AT', 'CREATED_BY', 'CREATED_AT'
    ],
    rows: rows,
    options: {
      filter: true,
      bandRows: true,
      textColumns: [
        1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13,
        15, 16, 17, 18, 19, 20, 21, 22, 23,
        29, 31, 32, 36, 37, 39
      ],
      datetimeColumns: [4, 38, 40],
      decimalColumns: [14],
      moneyColumns: [24, 25, 26, 33, 34, 35],
      centerColumns: [1, 5, 6, 17, 18, 19, 27, 28, 29, 30, 32],
      wrapColumns: [9, 15, 16, 18, 21, 31, 36],
      widths: [
        110, 180, 190, 165, 170, 165, 160, 175, 220, 155,
        165, 150, 110, 90, 210, 190, 135, 175, 140, 150,
        210, 150, 170, 175, 185, 195, 145, 210, 150, 145,
        420, 170, 190, 210, 180, 520, 190, 165, 180, 165
      ]
    }
  };
}

function buildManagerialDataQualityExportV2_(data) {
  const quality = data.notes && data.notes.dataQuality || {};
  const rows = [];

  function addSummary(issueType, label, count, severity, message) {
    rows.push([
      'SUMMARY', issueType, issueType, '', Number(count || 0), severity,
      '', '', '', '', message || label
    ]);
  }

  function addReferences(issueType, values, severity, message) {
    (values || []).forEach(function(reference) {
      rows.push([
        'ISSUE_REFERENCE', issueType, issueType,
        String(reference || ''), 1, severity,
        '', '', '', '', message
      ]);
    });
  }

  addSummary('MASTER_UNIT_COUNT', 'Master Unit Count',
    quality.masterUnitCount, 'INFO', 'Jumlah master unit aktif.');
  addSummary('TRANSACTION_ROW_COUNT', 'Transaction Row Count',
    quality.transactionRowCount, 'INFO', 'Jumlah row transaksi hasil klasifikasi engine.');
  addSummary('CURRENT_PORTFOLIO_UNIT_COUNT', 'Current Portfolio Unit Count',
    quality.currentPortfolioUnitCount, 'INFO', 'Jumlah unit portfolio aktif.');
  addSummary('MUTATION_LOG_FALLBACK_COUNT', 'Mutation Log Fallback Count',
    quality.mutationLogFallbackCount,
    Number(quality.mutationLogFallbackCount || 0) > 0 ? 'WARNING' : 'INFO',
    'Jumlah saldo mutasi yang dipulihkan dari log.');
  addSummary('OPERATIONAL_FINANCIAL_MISMATCH_COUNT',
    'Operational Financial Mismatch Count',
    quality.operationalFinancialMismatchCount,
    Number(quality.operationalFinancialMismatchCount || 0) > 0 ? 'WARNING' : 'INFO',
    'Jumlah status Master dan Finance yang belum sinkron.');

  addReferences('DUPLICATE_TRANSACTION_ID',
    quality.duplicateTransactionIds, 'ERROR',
    'ID transaksi muncul lebih dari satu kali.');
  addReferences('MISSING_PRICE_UNIT',
    quality.missingPriceUnits, 'ERROR',
    'Unit portfolio tidak memiliki harga estimasi/final.');
  addReferences('NEGATIVE_BALANCE_UNIT',
    quality.negativeBalanceUnits, 'ERROR',
    'Unit memiliki saldo aktif negatif.');
  addReferences('PENDING_UPGRADE_TRANSACTION',
    quality.pendingUpgradeTransactionIds, 'INFO',
    'Transaksi masih berada pada status Pending Upgrade.');
  addReferences('MUTATION_TRANSACTION',
    quality.mutationTransactionIds, 'INFO',
    'Referensi transaksi mutasi nonkas.');
  addReferences('MUTATION_FALLBACK_LOG',
    quality.mutationFallbackLogIds, 'WARNING',
    'Saldo mutasi dipulihkan menggunakan log history.');
  addReferences('MISSING_MUTATION_TRANSACTION',
    quality.missingMutationTransactionIds, 'WARNING',
    'Row transaksi mutasi masuk tidak ditemukan.');
  addReferences('REFUND_TRANSACTION',
    quality.refundTransactionIds, 'INFO',
    'Referensi transaksi refund.');
  addReferences('REFUND_LOG',
    quality.refundLogIds, 'INFO',
    'Referensi refund total dari log history.');

  (quality.operationalFinancialMismatches || []).forEach(function(row) {
    rows.push([
      'STATUS_MISMATCH',
      'OPERATIONAL_FINANCIAL_MISMATCH',
      'OPERATIONAL_FINANCIAL_MISMATCH',
      String(row.idKavling || ''),
      1,
      'WARNING',
      String(row.idKavling || ''),
      String(row.blokNoKavling || ''),
      String(row.operationalStatus || ''),
      String(row.financialStatus || ''),
      String(row.reason || '')
    ]);
  });

  return {
    headers: [
      'ROW_TYPE', 'ISSUE_TYPE', 'ISSUE_KEY', 'REFERENCE_ID',
      'COUNT', 'SEVERITY', 'ID_KAVLING', 'BLOK_NO_KAVLING',
      'OPERATIONAL_STATUS', 'FINANCIAL_STATUS', 'MESSAGE'
    ],
    rows: rows,
    options: {
      filter: true,
      bandRows: false,
      textColumns: [1, 2, 3, 4, 6, 7, 8, 9, 10, 11],
      integerColumns: [5],
      centerColumns: [1, 5, 6, 9, 10],
      wrapColumns: [11],
      severityColumn: 6,
      widths: [160, 240, 240, 210, 100, 110, 160, 155, 165, 155, 520]
    }
  };
}

/**
 * =========================================================
 * COMPLETENESS / WARNING
 * =========================================================
 */
function buildManagerialSpreadsheetCompletenessV2_(data) {
  const summaryPeriod = data.summary && data.summary.period || {};
  const transactionRows = data.transactionRows || [];
  const agencyRows = data.agencyRows || [];
  const rekeningRows = data.rekeningRows || [];
  const warnings = [];

  const eventCount = Number(summaryPeriod.eventCount || 0);
  const transactionExportComplete = transactionRows.length >= eventCount;
  const agencyAtLimit = agencyRows.length >= Number(
    MANAGERIAL_REPORT_V2_CONFIG.MAX_AGENCY_ROWS || 0
  );
  const rekeningAtLimit = rekeningRows.length >= Number(
    MANAGERIAL_REPORT_V2_CONFIG.MAX_REKENING_ROWS || 0
  );

  if (!transactionExportComplete) {
    warnings.push(
      'TRANSACTIONS tidak lengkap: payload berisi ' + transactionRows.length +
      ' row dari ' + eventCount + ' event periode karena display row limit.'
    );
  }

  if (agencyAtLimit) {
    warnings.push(
      'AGENCY mencapai batas ' +
      MANAGERIAL_REPORT_V2_CONFIG.MAX_AGENCY_ROWS +
      ' row. Ada kemungkinan agency lain tidak masuk export.'
    );
  }

  if (rekeningAtLimit) {
    warnings.push(
      'REKENING mencapai batas ' +
      MANAGERIAL_REPORT_V2_CONFIG.MAX_REKENING_ROWS +
      ' row. Ada kemungkinan rekening lain tidak masuk export.'
    );
  }

  return {
    transactionExportComplete: transactionExportComplete,
    agencyAtLimit: agencyAtLimit,
    rekeningAtLimit: rekeningAtLimit,
    hasTruncationWarning: warnings.length > 0,
    warnings: warnings
  };
}

/**
 * =========================================================
 * DRIVE / VALUE HELPERS
 * =========================================================
 */
function getOrCreateManagerialSpreadsheetFolderTHSV2_() {
  const folderName = MANAGERIAL_SPREADSHEET_EXPORT_V2_CONFIG.FOLDER_NAME;
  const folders = DriveApp.getFoldersByName(folderName);

  if (folders.hasNext()) {
    return folders.next();
  }

  return DriveApp.createFolder(folderName);
}

function normalizeManagerialSpreadsheetCellV2_(value, forceText) {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value;

  if (!forceText && (typeof value === 'number' || typeof value === 'boolean')) {
    return value;
  }

  return sanitizeManagerialSpreadsheetTextV2_(String(value));
}

function sanitizeManagerialSpreadsheetTextV2_(value) {
  const text = String(value === null || value === undefined ? '' : value);

  if (/^[=+\-@]/.test(text)) {
    return "'" + text;
  }

  return text;
}

function parseManagerialSpreadsheetDateV2_(value) {
  if (!value) return '';
  if (value instanceof Date) return value;

  const parsed = parseTransactionDate_(value);
  if (!parsed) return sanitizeManagerialSpreadsheetTextV2_(value);

  return new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
}

function parseManagerialSpreadsheetDateTimeV2_(value) {
  if (!value) return '';
  if (value instanceof Date) return value;

  const parsed = parseTransactionDate_(value);
  return parsed || sanitizeManagerialSpreadsheetTextV2_(value);
}
