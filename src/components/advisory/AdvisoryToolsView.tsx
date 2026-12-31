import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { AdvisoryRoute } from './advisoryData';

type ActiveTool = 'mortgage' | 'yield';

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function AdvisoryToolsView({
  initialTool = 'mortgage',
  onNavigate,
}: {
  initialTool?: ActiveTool;
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const [activeTool, setActiveTool] = useState<ActiveTool>(initialTool);

  // Calculator 01: Mortgage Payment & Affordability
  const [homePrice, setHomePrice] = useState(525_000);
  const [downPct, setDownPct] = useState(10);
  const [interestRate, setInterestRate] = useState(6.375);
  const [termYears, setTermYears] = useState<15 | 30>(30);
  const [taxRatePct, setTaxRatePct] = useState(2.05);

  // Calculator 02: Rental Yield & Cash Flow
  const [purchasePrice, setPurchasePrice] = useState(385_000);
  const [monthlyRent, setMonthlyRent] = useState(2_850);
  const [investDownPct, setInvestDownPct] = useState(25);
  const [investRate, setInvestRate] = useState(6.75);
  const [vacancyPct, setVacancyPct] = useState(5);
  const [expensePct, setExpensePct] = useState(38);

  const mortgageModel = useMemo(() => {
    const loanAmount = homePrice * (1 - downPct / 100);
    const monthlyRate = interestRate / 100 / 12;
    const payments = termYears * 12;
    const principalInterest =
      monthlyRate > 0
        ? (loanAmount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -payments))
        : loanAmount / payments;

    const monthlyTax = (homePrice * (taxRatePct / 100)) / 12;
    const monthlyInsurance = (homePrice * 0.0045) / 12;
    const monthlyPmi = downPct < 20 ? (loanAmount * 0.006) / 12 : 0;

    const totalMonthly = principalInterest + monthlyTax + monthlyInsurance + monthlyPmi;
    const totalInterest = principalInterest * payments - loanAmount;
    const cashToClose = homePrice * (downPct / 100) + homePrice * 0.02;

    return {
      loanAmount,
      principalInterest,
      monthlyTax,
      monthlyInsurance,
      monthlyPmi,
      totalMonthly,
      totalInterest,
      cashToClose,
    };
  }, [downPct, homePrice, interestRate, taxRatePct, termYears]);

  const yieldModel = useMemo(() => {
    const loanAmount = purchasePrice * (1 - investDownPct / 100);
    const monthlyRate = investRate / 100 / 12;
    const payments = 360;
    const monthlyDebt =
      monthlyRate > 0
        ? (loanAmount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -payments))
        : loanAmount / payments;

    const grossAnnual = monthlyRent * 12;
    const runCase = (vac: number, exp: number) => {
      const vacancyLoss = grossAnnual * (vac / 100);
      const operatingExpenses = grossAnnual * (exp / 100);
      const noi = grossAnnual - vacancyLoss - operatingExpenses;
      const annualDebt = monthlyDebt * 12;
      const cashFlow = noi - annualDebt;
      return { vacancyLoss, operatingExpenses, noi, annualDebt, cashFlow };
    };

    const target = runCase(vacancyPct, expensePct);
    const conservative = runCase(Math.min(15, vacancyPct + 2), Math.min(60, expensePct + 5));

    const cashInvested = purchasePrice * (investDownPct / 100) + purchasePrice * 0.02;
    const capRate = (target.noi / purchasePrice) * 100;
    const cashOnCash = cashInvested > 0 ? (target.cashFlow / cashInvested) * 100 : 0;
    const grossRentMultiplier = grossAnnual > 0 ? purchasePrice / grossAnnual : 0;

    return {
      loanAmount,
      grossAnnual,
      target,
      conservative,
      cashInvested,
      capRate,
      cashOnCash,
      grossRentMultiplier,
      monthlyCashFlow: target.cashFlow / 12,
    };
  }, [expensePct, investDownPct, investRate, monthlyRent, purchasePrice, vacancyPct]);

  const handleResetCurrent = () => {
    if (activeTool === 'mortgage') {
      setHomePrice(525_000);
      setDownPct(10);
      setInterestRate(6.375);
      setTermYears(30);
      setTaxRatePct(2.05);
    } else {
      setPurchasePrice(385_000);
      setMonthlyRent(2_850);
      setInvestDownPct(25);
      setInvestRate(6.75);
      setVacancyPct(5);
      setExpensePct(38);
    }
  };

  return (
    <>
      {/* Header Band */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-sm font-medium text-[#1E3A5F]">
              Calculators &amp; Planning Tools
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.025em] text-slate-900 leading-[1.08] [text-wrap:balance]">
              Mortgage &amp; Rental Yield Calculators
            </h1>
            <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed">
              Estimate your monthly mortgage payment and rental returns using current Chicago-area
              tax rates and lending benchmarks. Every figure updates live in your browser and is
              never transmitted unless you request a consultation.
            </p>
          </div>

          {/* Tool Selector Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div
              role="tablist"
              aria-label="Real estate planning tools"
              className="inline-flex flex-wrap items-center gap-1.5 bg-[#F1F5F9] p-1 rounded-lg border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTool === 'mortgage'}
                onClick={() => setActiveTool('mortgage')}
                className={`min-h-[40px] px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTool === 'mortgage'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                01. Mortgage Payment &amp; Affordability
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTool === 'yield'}
                onClick={() => setActiveTool('yield')}
                className={`min-h-[40px] px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTool === 'yield'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                02. Rental Yield &amp; Cash Flow
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetCurrent}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to Chicago Baseline</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Calculator Workspace */}
      <section className="py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          {activeTool === 'mortgage' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Inputs Column */}
              <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
                <div className="space-y-1 border-b border-slate-200 pb-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                    Purchase Profile
                  </p>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Mortgage Parameters
                  </h2>
                </div>

                {/* Home Price */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="home-price" className="text-sm font-medium text-slate-700">
                      Home Purchase Price
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(homePrice)}
                    </span>
                  </div>
                  <input
                    id="home-price"
                    type="range"
                    min={150_000}
                    max={2_500_000}
                    step={5_000}
                    value={homePrice}
                    onChange={(e) => setHomePrice(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
                    <span>$150K</span>
                    <span>$1.3M</span>
                    <span>$2.5M</span>
                  </div>
                </div>

                {/* Down Payment */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="down-pct" className="text-sm font-medium text-slate-700">
                      Down Payment
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {downPct.toFixed(1)}% &middot; {formatCurrency(homePrice * (downPct / 100))}
                    </span>
                  </div>
                  <input
                    id="down-pct"
                    type="range"
                    min={3}
                    max={40}
                    step={0.5}
                    value={downPct}
                    onChange={(e) => setDownPct(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                  <p className="text-xs text-slate-500">
                    Under 20% down adds estimated private mortgage insurance (PMI) until you reach
                    20% equity.
                  </p>
                </div>

                {/* Interest Rate */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="interest-rate" className="text-sm font-medium text-slate-700">
                      Interest Rate (30-yr fixed)
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {interestRate.toFixed(3)}%
                    </span>
                  </div>
                  <input
                    id="interest-rate"
                    type="range"
                    min={4.5}
                    max={9}
                    step={0.125}
                    value={interestRate}
                    onChange={(e) => setInterestRate(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Loan Term */}
                <div className="space-y-2">
                  <span className="block text-sm font-medium text-slate-700">Loan Term</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 30, label: '30-Year Fixed' },
                        { id: 15, label: '15-Year Fixed' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTermYears(opt.id)}
                        className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          termYears === opt.id
                            ? 'bg-[#1E3A5F] border-[#1E3A5F] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Property Tax Rate */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="tax-rate" className="text-sm font-medium text-slate-700">
                      Effective Property Tax Rate
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {taxRatePct.toFixed(2)}%
                    </span>
                  </div>
                  <input
                    id="tax-rate"
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={taxRatePct}
                    onChange={(e) => setTaxRatePct(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                  <p className="text-xs text-slate-500">
                    Chicago’s effective residential rate typically ranges from 1.8% to 2.3%.
                  </p>
                </div>
              </div>

              {/* Results Column */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                        Estimated Monthly Payment
                      </p>
                      <p className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums tracking-[-0.02em]">
                        {formatCurrency(mortgageModel.totalMonthly)}
                        <span className="text-base font-semibold text-slate-500"> / month</span>
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Principal &amp; interest {formatCurrency(mortgageModel.principalInterest)}
                        &nbsp;&middot; Taxes {formatCurrency(mortgageModel.monthlyTax)} &middot;
                        Insurance {formatCurrency(mortgageModel.monthlyInsurance)}
                      </p>
                    </div>
                  </div>

                  {/* Secondary Figures */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-b border-slate-200 pb-6">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Loan Amount</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(mortgageModel.loanAmount)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Est. Cash to Close</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(mortgageModel.cashToClose)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Total Interest Over Term</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(mortgageModel.totalInterest)}
                      </p>
                    </div>
                  </div>

                  {/* Payment Breakdown Table */}
                  <div className="space-y-3">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Monthly Payment Breakdown
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-4 font-semibold">Cost Component</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Monthly</th>
                            <th className="py-2.5 pl-4 font-semibold text-right">Share</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Principal &amp; Interest</p>
                              <p className="text-xs text-slate-500">
                                {termYears}-year fixed amortization at {interestRate.toFixed(3)}%
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(mortgageModel.principalInterest)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {((mortgageModel.principalInterest / mortgageModel.totalMonthly) * 100).toFixed(1)}%
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Property Taxes (est.)</p>
                              <p className="text-xs text-slate-500">
                                {taxRatePct.toFixed(2)}% effective annual rate, escrowed monthly
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(mortgageModel.monthlyTax)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {((mortgageModel.monthlyTax / mortgageModel.totalMonthly) * 100).toFixed(1)}%
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Homeowner’s Insurance (est.)</p>
                              <p className="text-xs text-slate-500">
                                0.45% of purchase price annually, escrowed monthly
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(mortgageModel.monthlyInsurance)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {((mortgageModel.monthlyInsurance / mortgageModel.totalMonthly) * 100).toFixed(1)}%
                            </td>
                          </tr>
                          {mortgageModel.monthlyPmi > 0 && (
                            <tr>
                              <td className="py-3 pr-4">
                                <p className="font-medium text-slate-900">PMI (est.)</p>
                                <p className="text-xs text-slate-500">
                                  Applied while down payment is below 20%
                                </p>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                {formatCurrency(mortgageModel.monthlyPmi)}
                              </td>
                              <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                {((mortgageModel.monthlyPmi / mortgageModel.totalMonthly) * 100).toFixed(1)}%
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                    <p className="text-xs text-slate-500 max-w-md">
                      Send these assumptions to a buyer specialist for a lender introduction and
                      pre-approval review.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          page: 'contact',
                          prefillScope: 'Buyer Advisory',
                          prefillSummary: `Mortgage estimate: ${formatCurrency(homePrice)} purchase with ${downPct.toFixed(1)}% down (${formatCurrency(homePrice * (downPct / 100))}), ${interestRate.toFixed(3)}% ${termYears}-yr fixed. Estimated monthly payment ${formatCurrency(mortgageModel.totalMonthly)}/mo on a ${formatCurrency(mortgageModel.loanAmount)} loan.`,
                        })
                      }
                      className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Request Pre-Approval Help</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Inputs Column */}
              <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
                <div className="space-y-1 border-b border-slate-200 pb-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                    Investment Profile
                  </p>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Rental Property Parameters
                  </h2>
                </div>

                {/* Purchase Price */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="purchase-price" className="text-sm font-medium text-slate-700">
                      Purchase Price
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(purchasePrice)}
                    </span>
                  </div>
                  <input
                    id="purchase-price"
                    type="range"
                    min={150_000}
                    max={1_500_000}
                    step={5_000}
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Monthly Rent */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="monthly-rent" className="text-sm font-medium text-slate-700">
                      Expected Monthly Rent
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(monthlyRent)}/mo
                    </span>
                  </div>
                  <input
                    id="monthly-rent"
                    type="range"
                    min={900}
                    max={9_000}
                    step={50}
                    value={monthlyRent}
                    onChange={(e) => setMonthlyRent(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Down Payment */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="invest-down" className="text-sm font-medium text-slate-700">
                      Down Payment
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {investDownPct}% &middot; {formatCurrency(purchasePrice * (investDownPct / 100))}
                    </span>
                  </div>
                  <input
                    id="invest-down"
                    type="range"
                    min={15}
                    max={50}
                    step={1}
                    value={investDownPct}
                    onChange={(e) => setInvestDownPct(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Interest Rate */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="invest-rate" className="text-sm font-medium text-slate-700">
                      Investment Loan Rate (30-yr)
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {investRate.toFixed(3)}%
                    </span>
                  </div>
                  <input
                    id="invest-rate"
                    type="range"
                    min={4.5}
                    max={9}
                    step={0.125}
                    value={investRate}
                    onChange={(e) => setInvestRate(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Vacancy */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="vacancy-pct" className="text-sm font-medium text-slate-700">
                      Vacancy &amp; Credit Loss Reserve
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {vacancyPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    id="vacancy-pct"
                    type="range"
                    min={3}
                    max={12}
                    step={0.5}
                    value={vacancyPct}
                    onChange={(e) => setVacancyPct(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Operating Expenses */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="expense-pct" className="text-sm font-medium text-slate-700">
                      Operating Expenses (% of gross rent)
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {expensePct}%
                    </span>
                  </div>
                  <input
                    id="expense-pct"
                    type="range"
                    min={25}
                    max={55}
                    step={1}
                    value={expensePct}
                    onChange={(e) => setExpensePct(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                  <p className="text-xs text-slate-500">
                    Includes taxes, insurance, management, maintenance, and capital reserves.
                  </p>
                </div>
              </div>

              {/* Results Column */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                        Projected Annual Pre-Tax Cash Flow
                      </p>
                      <p className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums tracking-[-0.02em]">
                        {formatCurrency(yieldModel.target.cashFlow)}
                        <span className="text-base font-semibold text-slate-500"> / yr</span>
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {yieldModel.capRate.toFixed(1)}% cap rate &middot;{' '}
                        {yieldModel.cashOnCash.toFixed(1)}% cash-on-cash &middot;{' '}
                        {formatCurrency(yieldModel.monthlyCashFlow)}/mo after debt service
                      </p>
                    </div>
                  </div>

                  {/* Secondary Figures */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-b border-slate-200 pb-6">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Net Operating Income</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(yieldModel.target.noi)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Total Cash Invested</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(yieldModel.cashInvested)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Gross Rent Multiplier</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {yieldModel.grossRentMultiplier.toFixed(1)}x
                      </p>
                    </div>
                  </div>

                  {/* Underwriting Table */}
                  <div className="space-y-3">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Conservative vs. Target Underwriting
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-4 font-semibold">Line Item</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Conservative</th>
                            <th className="py-2.5 pl-4 font-semibold text-right">Target Case</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Gross Scheduled Rent</p>
                              <p className="text-xs text-slate-500">
                                {formatCurrency(monthlyRent)}/mo &times; 12
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(yieldModel.grossAnnual)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(yieldModel.grossAnnual)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Vacancy &amp; Credit Loss</p>
                              <p className="text-xs text-slate-500">
                                Conservative case adds 2 points of vacancy
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              &minus;{formatCurrency(yieldModel.conservative.vacancyLoss)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              &minus;{formatCurrency(yieldModel.target.vacancyLoss)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Operating Expenses</p>
                              <p className="text-xs text-slate-500">
                                Taxes, insurance, management, maintenance, reserves
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              &minus;{formatCurrency(yieldModel.conservative.operatingExpenses)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              &minus;{formatCurrency(yieldModel.target.operatingExpenses)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Net Operating Income</p>
                              <p className="text-xs text-slate-500">
                                Before mortgage debt service
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(yieldModel.conservative.noi)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(yieldModel.target.noi)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Annual Debt Service</p>
                              <p className="text-xs text-slate-500">
                                {formatCurrency(yieldModel.loanAmount)} loan at {investRate.toFixed(3)}%
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              &minus;{formatCurrency(yieldModel.conservative.annualDebt)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              &minus;{formatCurrency(yieldModel.target.annualDebt)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Pre-Tax Cash Flow</p>
                              <p className="text-xs text-slate-500">
                                Cash return on invested equity
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                              {formatCurrency(yieldModel.conservative.cashFlow)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-[#1E3A5F] tabular-nums">
                              {formatCurrency(yieldModel.target.cashFlow)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                    <p className="text-xs text-slate-500 max-w-md">
                      Share these assumptions with our investment team for a rent-roll review and
                      financing options.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          page: 'contact',
                          prefillScope: 'Investment Advisory',
                          prefillSummary: `Rental yield model: ${formatCurrency(purchasePrice)} purchase, ${formatCurrency(monthlyRent)}/mo rent, ${investDownPct}% down at ${investRate.toFixed(3)}%, ${vacancyPct.toFixed(1)}% vacancy, ${expensePct}% operating expenses. Target cash flow ${formatCurrency(yieldModel.target.cashFlow)}/yr (${yieldModel.capRate.toFixed(1)}% cap rate, ${yieldModel.cashOnCash.toFixed(1)}% cash-on-cash).`,
                        })
                      }
                      className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Request Investment Review</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Methodology & Related Resources */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                01. Local Assumptions
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Property tax defaults reflect the Chicago-area effective residential rate, and
                lending figures assume standard fixed-rate amortization.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                02. Estimates, Not Guarantees
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Outputs are planning estimates only—not a loan commitment or investment guarantee.
                Confirm rates, taxes, and returns with your lender and CPA.
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                03. Verify Against Real Closings
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Compare modeled output against published client results and verified closing data.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'case-studies' })}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
              >
                <span>Inspect Recent Closings</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
