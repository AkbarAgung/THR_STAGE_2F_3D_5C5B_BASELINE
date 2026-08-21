/**
 * 99_Test_Managerial_THS_V2.gs
 * Test lokal untuk classifier Managerial V2.
 * Tidak membaca dan tidak menulis Google Sheet.
 *
 * Dependensi:
 * - MANAGERIAL_LEDGER_CLASS_V2
 * - classifyManagerialLedgerRowTHS_()
 */

/**
 * =========================================================
 * TEST KLASIFIKASI LEDGER V2
 * =========================================================
 * Test ini tidak membaca/menulis database. Seluruh data adalah simulasi lokal.
 * Jalankan manual dari Apps Script:
 *   testManagerialClassifierTHSV2()
 */
function testManagerialClassifierTHSV2() {
  const cases = [
    {
      name: 'Cash in aktif approved',
      input: {
        idTransaksi: 'TEST-CASH-IN',
        statusTransaksi: 'Aktif',
        validasiFinance: 'Approved',
        nominalBayar: 10000000,
        metodeBayar: 'Transfer'
      },
      expectedClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_IN,
      expectedPeriodCash: 10000000,
      expectedCurrentAmount: 10000000
    },
    {
      name: 'Refund sebagian',
      input: {
        idTransaksi: 'TEST-REFUND-PARTIAL',
        statusTransaksi: 'Aktif',
        validasiFinance: 'Approved',
        nominalBayar: -1000000,
        metodeBayar: 'Refund Sebagian'
      },
      expectedClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_REFUND,
      expectedPeriodCash: -1000000,
      expectedCurrentAmount: -1000000
    },
    {
      name: 'Mutasi masuk non-cash',
      input: {
        idTransaksi: 'TEST-MUTATION-IN',
        statusTransaksi: 'Aktif',
        validasiFinance: 'Approved',
        nominalBayar: 5000000,
        metodeBayar: 'Mutasi Unit',
        namaRekening: 'MUTASI UNIT'
      },
      expectedClass: MANAGERIAL_LEDGER_CLASS_V2.NON_CASH_MUTATION,
      expectedPeriodCash: 0,
      expectedCurrentAmount: 5000000
    },
    {
      name: 'Pending upgrade',
      input: {
        idTransaksi: 'TEST-PENDING-UPGRADE',
        statusTransaksi: 'Pending Upgrade',
        validasiFinance: 'Pending',
        nominalBayar: 2000000,
        metodeBayar: 'Transfer'
      },
      expectedClass: MANAGERIAL_LEDGER_CLASS_V2.PENDING_PAYMENT,
      expectedPeriodCash: 0,
      expectedCurrentAmount: 0
    },
    {
      name: 'Rejected finance',
      input: {
        idTransaksi: 'TEST-REJECTED',
        statusTransaksi: 'Aktif',
        validasiFinance: 'Rejected',
        nominalBayar: 3000000,
        metodeBayar: 'Transfer'
      },
      expectedClass: MANAGERIAL_LEDGER_CLASS_V2.REJECTED_PAYMENT,
      expectedPeriodCash: 0,
      expectedCurrentAmount: 0
    },
    {
      name: 'Void payment',
      input: {
        idTransaksi: 'TEST-VOID',
        statusTransaksi: 'Void - Salah Input',
        validasiFinance: 'Approved',
        nominalBayar: 2500000,
        metodeBayar: 'Transfer'
      },
      expectedClass: MANAGERIAL_LEDGER_CLASS_V2.VOIDED_PAYMENT,
      expectedPeriodCash: 0,
      expectedCurrentAmount: 0
    },
    {
      name: 'Cash historis yang ditutup karena mutasi',
      input: {
        idTransaksi: 'TEST-CLOSED-MUTATION',
        statusTransaksi: 'Closed - Mutasi',
        validasiFinance: 'Approved',
        nominalBayar: 4000000,
        metodeBayar: 'Transfer'
      },
      expectedClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_IN,
      expectedPeriodCash: 4000000,
      expectedCurrentAmount: 0
    },
    {
      name: 'Cash historis yang ditutup karena refund total',
      input: {
        idTransaksi: 'TEST-CLOSED-REFUND',
        statusTransaksi: 'Closed - Refund Total',
        validasiFinance: 'Approved',
        nominalBayar: 3500000,
        metodeBayar: 'Transfer'
      },
      expectedClass: MANAGERIAL_LEDGER_CLASS_V2.CASH_IN,
      expectedPeriodCash: 3500000,
      expectedCurrentAmount: 0
    }
  ];

  const results = cases.map(function(testCase) {
    const actual = classifyManagerialLedgerRowTHS_(testCase.input);

    assertManagerialClassifierTHSV2_(
      actual.financialClass === testCase.expectedClass,
      testCase.name + ': financialClass seharusnya ' +
        testCase.expectedClass + ', aktual ' + actual.financialClass
    );

    assertManagerialClassifierTHSV2_(
      Number(actual.signedPeriodCash || 0) === Number(testCase.expectedPeriodCash || 0),
      testCase.name + ': signedPeriodCash seharusnya ' +
        testCase.expectedPeriodCash + ', aktual ' + actual.signedPeriodCash
    );

    assertManagerialClassifierTHSV2_(
      Number(actual.currentAppliedAmount || 0) === Number(testCase.expectedCurrentAmount || 0),
      testCase.name + ': currentAppliedAmount seharusnya ' +
        testCase.expectedCurrentAmount + ', aktual ' + actual.currentAppliedAmount
    );

    return {
      test: testCase.name,
      status: 'PASS',
      financialClass: actual.financialClass,
      signedPeriodCash: actual.signedPeriodCash,
      currentAppliedAmount: actual.currentAppliedAmount,
      recordState: actual.recordState
    };
  });

  Logger.log(JSON.stringify({
    success: true,
    totalTest: results.length,
    passed: results.length,
    results: results
  }, null, 2));

  return {
    success: true,
    totalTest: results.length,
    passed: results.length,
    results: results
  };
}

function assertManagerialClassifierTHSV2_(condition, message) {
  if (!condition) {
    throw new Error('TEST CLASSIFIER V2 GAGAL: ' + message);
  }
}
