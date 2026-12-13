/* =========================================================
   N잡 계산소 — 계산 코어 (calc.js)
   모든 계산은 이 파일의 순수 함수로만 수행한다.
   - 브라우저: window.NJ 로 노출
   - 검증 스크립트: module.exports 로 노출
   기준: 2026년 세법·4대보험 요율 (각 함수 주석의 출처 참고)
   ========================================================= */
(function (root) {
  'use strict';

  var RATE = {
    // 소득세법 제129조①3호 3% + 지방세법 제103조의13 0.3%
    businessWithholding: 0.03,
    localTaxOnIncomeTax: 0.1,
    // 기타소득: 필요경비 60%, 원천징수세율 20% (소득세법 §129①6호)
    otherExpenseRate: 0.6,
    otherWithholding: 0.20,
    otherMinIncome: 50000, // 기타소득금액 5만원 이하 과세최저한 (소득세법 §84)
    // 2026년 건강보험료율(직장·지역 동일) 7.19% (보건복지부 2025.8.28 결정)
    healthRate: 0.0719,
    // 2026년 노인장기요양보험료율 0.9448% (건강보험료 대비 13.14%)
    careRate: 0.009448,
    // 2026년 국민연금 보험료율 9.5% (연금개혁: 2026년 9.5% → 2033년 13%)
    pensionRate: 0.095,
    pensionMinBase: 410000,  // 2026.7.1~2027.6.30 기준소득월액 하한
    pensionMaxBase: 6590000, // 2026.7.1~2027.6.30 기준소득월액 상한
    // 2026년 지역가입자 재산보험료부과점수당 금액
    propertyPoint: 211.5,
    // 직장가입자 보수외소득 공제 기준 (국민건강보험법 시행령 §41)
    sideIncomeThreshold: 20000000,
    // 2026년 최저임금 (고용노동부고시 제2025-47호)
    minimumWage: 10320,
    minimumWageMonthlyHours: 209,
    // 연금계좌 세액공제 (소득세법 §59의3)
    pensionSavingsCap: 6000000,
    pensionAccountCap: 9000000,
    // 월세액 세액공제 (조세특례제한법 §95의2)
    rentCap: 10000000
  };

  // 종합소득 기본세율 (소득세법 §55①, 2026년 시행)
  var BRACKETS = [
    { upTo: 14000000,   rate: 0.06, progressive: 0 },
    { upTo: 50000000,   rate: 0.15, progressive: 1260000 },
    { upTo: 88000000,   rate: 0.24, progressive: 5760000 },
    { upTo: 150000000,  rate: 0.35, progressive: 15440000 },
    { upTo: 300000000,  rate: 0.38, progressive: 19940000 },
    { upTo: 500000000,  rate: 0.40, progressive: 25940000 },
    { upTo: 1000000000, rate: 0.42, progressive: 35940000 },
    { upTo: Infinity,   rate: 0.45, progressive: 65940000 }
  ];

  // 2025년 귀속 경비율 고시(국세청고시 제2026-14호) 중 인적용역(940***) 주요 업종
  var INDUSTRIES = {
    '940909': { name: '기타자영업(프로그래머·번역·디자인 등)', simple: 0.641, simpleOver: 0.497 },
    '940926': { name: '소프트웨어프리랜서', simple: 0.644, simpleOver: 0.502 },
    '940306': { name: '1인미디어콘텐츠창작자(유튜버·BJ)', simple: 0.641, simpleOver: 0.497 },
    '940100': { name: '작가(웹소설·원고·칼럼)', simple: 0.587, simpleOver: 0.422 },
    '940301': { name: '작곡가·작사가·편곡가', simple: 0.497, simpleOver: 0.296 },
    '940903': { name: '학원강사·과외교습자·재단사', simple: 0.617, simpleOver: 0.464 },
    '940600': { name: '자문·감독·지도료·고문료', simple: 0.584, simpleOver: 0.418 },
    '940200': { name: '화가 및 관련 예술가', simple: 0.680, simpleOver: 0.552 }
  };

  // 부가가치세법 시행령 §111② 간이과세자 업종별 부가가치율
  var VAT_MARGINS = {
    '15': { rate: 0.15, name: '소매업·음식점업·재생용 재료수집' },
    '20': { rate: 0.20, name: '제조업·농림어업·소화물 전문운송업' },
    '25': { rate: 0.25, name: '숙박업' },
    '30': { rate: 0.30, name: '건설업·운수창고업·정보통신업·그 밖의 서비스업' },
    '40': { rate: 0.40, name: '금융보험·전문과학기술·사업시설관리·부동산 관련' }
  };

  var CONST = {
    vatSimpleLimit: 104000000,   // 간이과세 기준 (부가가치세법 §61)
    vatReportExempt: 48000000,   // 간이과세 납부의무 면제·영수증 발급 기준
    vatPurchaseCreditRate: 0.005, // 간이과세 매입세액 공제율 (공급대가 × 0.5%)
    basicDeductionPerPerson: 1500000,
    simpleExpenseThreshold: 40000000, // 인적용역 단순경비율 기본율 적용 한도
    yellowBrackets: [
      { upTo: 40000000,  limit: 6000000 },
      { upTo: 60000000,  limit: 5000000 },
      { upTo: 100000000, limit: 4000000 },
      { upTo: Infinity,  limit: 2000000 }
    ],
    pensionRateLow: 0.165,   // 총급여 5,500만↓ / 종합소득금액 4,500만↓ (지방세 포함)
    pensionRateHigh: 0.132,
    rentRateHigh: 0.17,      // 총급여 5,500만↓ (지방세 포함 아님: 세액공제율 그대로)
    rentRateLow: 0.15
  };

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    if (!isFinite(n)) return fallback || 0;
    return n;
  }

  function clamp(n, lo, hi) {
    return Math.min(Math.max(n, lo), hi);
  }

  // 원 단위 절사 (소득금액·보험료 계산용)
  function won(n) {
    return Math.floor(num(n, 0) + 1e-7);
  }

  // 10원 미만 절사 (국세·지방세 납부 단위, 국고금 관리법 §47①)
  function won10(n) {
    return Math.floor((num(n, 0) + 1e-7) / 10) * 10;
  }

  /* ---------------------------------------------------------
     1) 3.3% / 8.8% 원천징수 실수령액
     --------------------------------------------------------- */
  function withholding(opts) {
    opts = opts || {};
    var amount = Math.max(0, num(opts.amount));
    var type = opts.type === 'other' ? 'other' : 'business';
    var incomeTax = 0, localTax = 0, taxableBase = amount, expense = 0;

    if (type === 'other') {
      expense = won(amount * RATE.otherExpenseRate);
      taxableBase = amount - expense; // 기타소득금액 (= 지급액 × 40%)
      if (taxableBase > RATE.otherMinIncome) {
        incomeTax = won10(taxableBase * RATE.otherWithholding);
        localTax = won10(incomeTax * RATE.localTaxOnIncomeTax);
      }
    } else {
      // 원천징수대상 사업소득: 소득세 3% + 개인지방소득세 0.3% (각각 10원 미만 절사)
      incomeTax = won10(amount * RATE.businessWithholding);
      localTax = won10(incomeTax * RATE.localTaxOnIncomeTax);
    }

    var totalTax = incomeTax + localTax;
    return {
      type: type,
      gross: amount,
      expense: expense,
      taxableBase: taxableBase,
      incomeTax: incomeTax,
      localTax: localTax,
      totalTax: totalTax,
      net: amount - totalTax,
      effectiveRate: amount > 0 ? totalTax / amount : 0
    };
  }

  /* ---------------------------------------------------------
     2) 2026 종합소득세 (부업·프리랜서)
     --------------------------------------------------------- */
  function expenseByIndustry(industryCode, revenue) {
    var ind = INDUSTRIES[industryCode] || INDUSTRIES['940909'];
    var threshold = CONST.simpleExpenseThreshold;
    var expense;
    if (revenue <= threshold) {
      expense = revenue * ind.simple;
    } else {
      expense = threshold * ind.simple + (revenue - threshold) * ind.simpleOver;
    }
    return { industry: ind, expense: won(expense) };
  }

  function basicTax(taxBase) {
    var base = Math.max(0, num(taxBase));
    for (var i = 0; i < BRACKETS.length; i++) {
      if (base <= BRACKETS[i].upTo) {
        var b = BRACKETS[i];
        return {
          tax: won(base * b.rate - b.progressive),
          rate: b.rate,
          progressive: b.progressive,
          bracketTop: b.upTo
        };
      }
    }
    return { tax: 0, rate: 0, progressive: 0, bracketTop: 0 };
  }

  function yellowUmbrellaLimit(income) {
    var inc = Math.max(0, num(income));
    for (var i = 0; i < CONST.yellowBrackets.length; i++) {
      if (inc <= CONST.yellowBrackets[i].upTo) return CONST.yellowBrackets[i].limit;
    }
    return 2000000;
  }

  function pensionAccountCredit(paid, income) {
    var cap = RATE.pensionAccountCap;
    var eligible = Math.min(Math.max(0, num(paid)), cap);
    var rate = num(income) <= 45000000 ? CONST.pensionRateLow : CONST.pensionRateHigh;
    return {
      eligible: eligible,
      rate: rate,
      total: won(eligible * rate),                 // 지방소득세 포함 효과
      national: won(eligible * rate / 1.1),        // 국세분
      local: won(eligible * rate) - won(eligible * rate / 1.1)
    };
  }

  function incomeTax(opts) {
    opts = opts || {};
    var revenue = Math.max(0, num(opts.revenue));
    var mode = opts.expenseMode || 'simple'; // simple | rate | amount
    var expense = 0, industryInfo = null;

    if (mode === 'simple') {
      var e = expenseByIndustry(opts.industry || '940909', revenue);
      expense = e.expense;
      industryInfo = e.industry;
    } else if (mode === 'rate') {
      expense = won(revenue * clamp(num(opts.expenseRate) / 100, 0, 1));
    } else {
      expense = won(clamp(num(opts.expenseAmount), 0, revenue));
    }
    expense = Math.min(expense, revenue);
    var income = Math.max(0, revenue - expense); // 사업소득금액

    // 소득공제
    var dependents = Math.max(1, Math.round(num(opts.dependents, 1) || 1)); // 본인 포함
    var basic = CONST.basicDeductionPerPerson * dependents;
    var yellowPaid = Math.max(0, num(opts.yellowUmbrellaPaid));
    var yellowLimit = yellowUmbrellaLimit(income);
    var yellowDed = Math.min(yellowPaid, yellowLimit, income);
    var pensionPaid = Math.max(0, num(opts.nationalPensionPaid)); // 지역가입자 연금보험료
    var otherDed = Math.max(0, num(opts.otherDeduction));

    var deductionWanted = basic + yellowDed + pensionPaid + otherDed;
    var deductionApplied = Math.min(deductionWanted, income);
    var taxBase = Math.max(0, income - deductionApplied);

    var basicResult = basicTax(taxBase);
    var computedTax = basicResult.tax;

    // 세액공제
    var pac = pensionAccountCredit(opts.pensionAccountPaid, income);
    var otherCredit = Math.max(0, num(opts.otherTaxCredit));
    var creditTotal = pac.total + otherCredit;
    var settled = Math.max(0, computedTax - creditTotal); // 결정세액(국세)
    var localIncomeTax = won(settled * RATE.localTaxOnIncomeTax);

    // 기납부세액: 3.3%로 떼인 합계를 국세(3/3.3)·지방세(0.3/3.3)로 나눔
    var prepaidTotal = Math.max(0, num(opts.prepaidTotal));
    var prepaidNational = won(prepaidTotal * (3 / 3.3));
    var prepaidLocal = won(prepaidTotal) - prepaidNational;

    var dueNational = settled - prepaidNational;
    var dueLocal = localIncomeTax - prepaidLocal;
    var finalDue = dueNational + dueLocal; // 양수면 추가납부, 음수면 환급

    return {
      revenue: revenue,
      expense: expense,
      industry: industryInfo,
      income: income,
      deductions: {
        basic: basic,
        dependents: dependents,
        yellowUmbrella: yellowDed,
        yellowLimit: yellowLimit,
        pension: pensionPaid,
        other: otherDed,
        applied: deductionApplied
      },
      taxBase: taxBase,
      rate: basicResult.rate,
      appliedRate: taxBase > 0 ? computedTax / taxBase : 0,
      computedTax: computedTax,
      credits: {
        pensionAccount: pac,
        other: otherCredit,
        total: creditTotal
      },
      settled: settled,
      localIncomeTax: localIncomeTax,
      prepaid: { total: prepaidTotal, national: prepaidNational, local: prepaidLocal },
      finalDue: finalDue,
      isRefund: finalDue < 0,
      totalBurden: settled + localIncomeTax,
      effectiveRate: revenue > 0 ? (settled + localIncomeTax) / revenue : 0
    };
  }

  /* ---------------------------------------------------------
     3) 간이과세 vs 일반과세 부가세
     --------------------------------------------------------- */
  // 간이과세와 일반과세 납부세액이 같아지는 매입 규모 (매입 공급대가)
  function breakEvenPurchases(revenue, margin) {
    var r = Math.max(0, num(revenue));
    var m = num(margin);
    // (R-P)*10/110 = R*m*0.1 - P*0.005  을 P에 대해 풀면
    var denom = (10 / 110) - CONST.vatPurchaseCreditRate;
    if (denom <= 0) return null;
    var p = (r * (10 / 110) - r * m * 0.10) / denom;
    return Math.max(0, won(p));
  }

  function vatCompare(opts) {
    opts = opts || {};
    var revenue = Math.max(0, num(opts.revenue));          // 연 공급대가
    var purchases = Math.max(0, num(opts.purchases));      // 연 매입 공급대가
    var marginKey = String(opts.margin || '30');
    var margin = (VAT_MARGINS[marginKey] || VAT_MARGINS['30']).rate;

    var simpleExempt = revenue < CONST.vatReportExempt;
    var simpleEligible = revenue < CONST.vatSimpleLimit;

    var simpleSalesTax = won(revenue * margin * 0.10);
    var simpleCredit = won(purchases * CONST.vatPurchaseCreditRate);
    var simplePayable = simpleExempt ? 0 : Math.max(0, simpleSalesTax - simpleCredit);

    var generalSalesTax = won(revenue * 0.10 / 1.10);
    var generalPurchaseTax = won(purchases * 0.10 / 1.10);
    var generalPayable = generalSalesTax - generalPurchaseTax; // 음수면 환급

    return {
      revenue: revenue,
      purchases: purchases,
      marginRate: margin,
      marginName: (VAT_MARGINS[marginKey] || VAT_MARGINS['30']).name,
      simpleEligible: simpleEligible,
      simpleExempt: simpleExempt,
      simple: {
        salesTax: simpleSalesTax,
        purchaseCredit: simpleCredit,
        payable: simplePayable,
        invoiceAvailable: revenue >= CONST.vatReportExempt
      },
      general: {
        salesTax: generalSalesTax,
        purchaseTax: generalPurchaseTax,
        payable: generalPayable,
        refund: generalPayable < 0
      },
      diff: generalPayable - simplePayable, // 양수 → 간이과세가 유리
      breakEvenPurchases: breakEvenPurchases(revenue, margin)
    };
  }

  /* ---------------------------------------------------------
     4) 4대보험료 (직장인 부업 / 지역가입자)
     --------------------------------------------------------- */
  function careOf(health) {
    // 장기요양보험료 = 건강보험료 × (0.9448% ÷ 7.19%) = 건강보험료 × 13.14%
    // (공단 안내의 반올림 계수 13.14%를 쓰고, 10원 미만은 절사)
    return Math.floor(health * 0.1314 / 10) * 10;
  }

  function sideJobHealth(opts) {
    opts = opts || {};
    var mode = opts.mode === 'regional' ? 'regional' : 'employee';

    if (mode === 'employee') {
      var other = Math.max(0, num(opts.otherIncome));
      var excess = Math.max(0, other - RATE.sideIncomeThreshold);
      var monthlyBaseRaw = excess / 12;
      var health = won(monthlyBaseRaw * RATE.healthRate);
      var care = careOf(health);
      return {
        mode: mode,
        otherIncome: other,
        threshold: RATE.sideIncomeThreshold,
        excess: excess,
        monthlyBase: won(monthlyBaseRaw),
        health: health,
        care: care,
        monthly: health + care,
        annual: (health + care) * 12,
        pension: 0,
        pensionBase: 0
      };
    }

    // 지역가입자(전업 프리랜서)
    var annualIncome = Math.max(0, num(opts.annualIncome));
    var propPoints = Math.max(0, num(opts.propertyPoints));
    var incomeMonthly = won(annualIncome / 12 / 1000) * 1000; // 기준소득월액 천원 미만 절사
    var healthIncome = won(incomeMonthly * RATE.healthRate);
    var healthProperty = won(propPoints * RATE.propertyPoint);
    var healthTotal = healthIncome + healthProperty;
    var careRegional = careOf(healthTotal);
    // 국민연금: 기준소득월액 하한 41만·상한 659만, 9.5%
    var pensionBase = clamp(incomeMonthly, RATE.pensionMinBase, RATE.pensionMaxBase);
    var pension = Math.floor(pensionBase * RATE.pensionRate / 10) * 10; // 10원 미만 절사
    return {
      mode: mode,
      annualIncome: annualIncome,
      incomeMonthly: incomeMonthly,
      propertyPoints: propPoints,
      healthIncome: healthIncome,
      healthProperty: healthProperty,
      health: healthTotal,
      care: careRegional,
      monthly: healthTotal + careRegional,
      annual: (healthTotal + careRegional) * 12,
      pensionBase: pensionBase,
      pension: pension,
      pensionAnnual: pension * 12,
      totalMonthly: healthTotal + careRegional + pension,
      totalAnnual: (healthTotal + careRegional + pension) * 12
    };
  }

  /* ---------------------------------------------------------
     5) N잡러 절세 3종 (노란우산 · 연금계좌 · 월세)
     --------------------------------------------------------- */
  function taxSaving(opts) {
    opts = opts || {};
    var profile = opts.profile === 'employee' ? 'employee' : 'business';

    // 기준소득: 사업소득자는 종합소득금액, 직장인은 총급여
    var income = Math.max(0, num(opts.income));

    // ① 노란우산공제 (사업소득금액 기준 한도)
    var yellowPaid = Math.max(0, num(opts.yellowUmbrellaPaid));
    var yellowLimit = profile === 'business' ? yellowUmbrellaLimit(income) : 0;
    var yellowDed = Math.min(yellowPaid, yellowLimit);

    // ② 연금계좌 세액공제 (연금저축 600만 + IRP 합산 900만)
    var savingsPaid = Math.max(0, num(opts.pensionSavingsPaid));
    var irpPaid = Math.max(0, num(opts.irpPaid));
    var savingsEligible = Math.min(savingsPaid, RATE.pensionSavingsCap);
    var accountEligible = Math.min(savingsEligible + irpPaid, RATE.pensionAccountCap);
    var lowBracket = profile === 'employee' ? income <= 55000000 : income <= 45000000;
    var pensionRate = lowBracket ? CONST.pensionRateLow : CONST.pensionRateHigh;
    var pensionCredit = won(accountEligible * pensionRate);

    // ③ 월세액 세액공제 (근로자만, 연 1,000만 한도)
    var monthlyRent = Math.max(0, num(opts.monthlyRent));
    var months = clamp(Math.round(num(opts.monthsRented, 12) || 12), 0, 12);
    var rentBase = Math.min(monthlyRent * months, RATE.rentCap);
    var rentRate = 0;
    if (profile === 'employee' && income <= 80000000) {
      rentRate = lowBracket ? CONST.rentRateHigh : CONST.rentRateLow;
    }
    var rentCredit = won(rentBase * rentRate);

    var totalCredit = pensionCredit + rentCredit;
    var totalDeduction = yellowDed;

    return {
      profile: profile,
      income: income,
      yellow: { paid: yellowPaid, limit: yellowLimit, deducted: yellowDed },
      pension: {
        savingsPaid: savingsPaid,
        savingsEligible: savingsEligible,
        irpPaid: irpPaid,
        eligible: accountEligible,
        rate: pensionRate,
        credit: pensionCredit
      },
      rent: {
        monthly: monthlyRent,
        months: months,
        base: rentBase,
        rate: rentRate,
        credit: rentCredit,
        eligible: profile === 'employee' && income <= 80000000
      },
      totalDeduction: totalDeduction,
      totalCredit: totalCredit,
      // 소득공제 절감(한계세율 가정) + 세액공제를 합친 어림값
      deductionTaxEffect: won(totalDeduction * (yellowDed > 0 ? marginalRate(income) : 0)),
      totalEffect: won(totalDeduction * marginalRate(income)) + totalCredit
    };
  }

  function marginalRate(income) {
    // 지방소득세 포함 한계세율
    var inc = Math.max(0, num(income));
    if (inc <= 14000000) return 0.066;
    if (inc <= 50000000) return 0.165;
    if (inc <= 88000000) return 0.264;
    if (inc <= 150000000) return 0.385;
    if (inc <= 300000000) return 0.418;
    if (inc <= 500000000) return 0.44;
    if (inc <= 1000000000) return 0.462;
    return 0.495;
  }

  /* ---------------------------------------------------------
     6) 부업 실질 시급
     --------------------------------------------------------- */
  var WITHHOLD_RATE = { none: 0, business: 0.033, other: 0.088 };

  function realHourly(opts) {
    opts = opts || {};
    var fee = Math.max(0, num(opts.fee));                 // 회차 세전 수입
    var workHours = Math.max(0, num(opts.workHours));
    var prepHours = Math.max(0, num(opts.prepHours));
    var platformPct = clamp(num(opts.platformFeePct), 0, 90) / 100;
    var cost = Math.max(0, num(opts.materialCost));
    var withhold = WITHHOLD_RATE[opts.withholding] != null ? WITHHOLD_RATE[opts.withholding] : 0.033;
    var rounds = Math.max(0, num(opts.roundsPerMonth, 1) || 1);

    var platformFee = won(fee * platformPct);
    var afterPlatform = fee - platformFee;
    var tax = won10(afterPlatform * withhold);
    var net = afterPlatform - tax - cost;
    var totalHours = workHours + prepHours;
    var hourlyGross = totalHours > 0 ? fee / totalHours : 0;
    var hourlyNet = totalHours > 0 ? net / totalHours : 0;

    // 최저임금 수준(2026년 10,320원)을 넘으려면 회차 단가가 얼마여야 하는지
    var targetNet = RATE.minimumWage * totalHours;
    var needFee = 0;
    if (totalHours > 0) {
      needFee = (targetNet + cost) / Math.max(0.0001, (1 - platformPct)) / Math.max(0.0001, (1 - withhold));
    }

    return {
      fee: fee,
      platformFee: platformFee,
      afterPlatform: afterPlatform,
      tax: tax,
      withholdingRate: withhold,
      materialCost: cost,
      net: net,
      workHours: workHours,
      prepHours: prepHours,
      totalHours: totalHours,
      hourlyGross: hourlyGross,
      hourlyNet: hourlyNet,
      monthlyNet: net * rounds,
      rounds: rounds,
      minimumWage: RATE.minimumWage,
      vsMinimum: hourlyNet / RATE.minimumWage,
      needFee: won(needFee),
      feeGap: won(needFee) - fee
    };
  }

  var NJ = {
    RATE: RATE,
    BRACKETS: BRACKETS,
    INDUSTRIES: INDUSTRIES,
    VAT_MARGINS: VAT_MARGINS,
    CONST: CONST,
    withholding: withholding,
    incomeTax: incomeTax,
    expenseByIndustry: expenseByIndustry,
    basicTax: basicTax,
    yellowUmbrellaLimit: yellowUmbrellaLimit,
    vatCompare: vatCompare,
    breakEvenPurchases: breakEvenPurchases,
    sideJobHealth: sideJobHealth,
    taxSaving: taxSaving,
    realHourly: realHourly,
    marginalRate: marginalRate,
    num: num,
    won: won,
    won10: won10
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NJ;
  } else {
    root.NJ = NJ;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
