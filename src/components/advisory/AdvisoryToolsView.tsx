import { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { AdvisoryRoute } from './advisoryData';

type ActiveTool = 'freight' | 'warehouse';
type LaneProfile = 'regional' | 'multi-region' | 'cold-chain';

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
  initialTool = 'freight',
  onNavigate,
}: {
  initialTool?: ActiveTool;
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const [activeTool, setActiveTool] = useState<ActiveTool>(initialTool);

  // Calculator 01: Freight Rate & Accessorial Leakage
  const [annualFreightSpend, setAnnualFreightSpend] = useState(4_200_000);
  const [annualShipments, setAnnualShipments] = useState(8_400);
  const [accessorialPct, setAccessorialPct] = useState(11.5);
  const [yearsSinceRfp, setYearsSinceRfp] = useState(3);
  const [laneProfile, setLaneProfile] = useState<LaneProfile>('regional');

  // Calculator 02: Warehouse Slotting & Pick-Path ROI
  const [facilitySqFt, setFacilitySqFt] = useState(115_000);
  const [activePickers, setActivePickers] = useState(32);
  const [hourlyRate, setHourlyRate] = useState(29);
  const [dailyOrderLines, setDailyOrderLines] = useState(2_800);
  const [travelSharePct, setTravelSharePct] = useState(48);

  const freightModel = useMemo(() => {
    const profileMultiplier =
      laneProfile === 'cold-chain' ? 1.16 : laneProfile === 'multi-region' ? 1.08 : 1.0;

    // Rate drift from unbid tariff cycles (1.8% to 6.2%)
    const baseRateOpportunityPct = Math.min(0.062, 0.018 + (yearsSinceRfp - 1) * 0.011);
    const tariffSavings = annualFreightSpend * baseRateOpportunityPct * profileMultiplier;

    // Accessorial & billing-error recovery (typically 28%–42% of excess accessorial spend above 4.5% floor)
    const accessorialDollars = annualFreightSpend * (accessorialPct / 100);
    const recoverableAccessorialShare = Math.max(0.18, Math.min(0.42, (accessorialPct - 3.5) * 0.032));
    const accessorialRecovery = accessorialDollars * recoverableAccessorialShare;

    // Fuel surcharge schedule normalization & regional lane consolidation (1.1%–2.2%)
    const consolidationSavings =
      annualFreightSpend * (laneProfile === 'multi-region' ? 0.019 : 0.014);

    const targetAnnualSavings = tariffSavings + accessorialRecovery + consolidationSavings;
    const conservativeAnnualSavings = targetAnnualSavings * 0.72;
    const monthlySavings = targetAnnualSavings / 12;
    const perShipmentSavings = annualShipments > 0 ? targetAnnualSavings / annualShipments : 0;
    const effectiveSavingsPct =
      annualFreightSpend > 0 ? (targetAnnualSavings / annualFreightSpend) * 100 : 0;
    const rfpWeeks = annualFreightSpend >= 10_000_000 ? '8–10 weeks' : '6–8 weeks';

    return {
      tariffSavings,
      accessorialRecovery,
      consolidationSavings,
      targetAnnualSavings,
      conservativeAnnualSavings,
      monthlySavings,
      perShipmentSavings,
      effectiveSavingsPct,
      rfpWeeks,
    };
  }, [accessorialPct, annualFreightSpend, annualShipments, laneProfile, yearsSinceRfp]);

  const warehouseModel = useMemo(() => {
    const annualHoursPerPicker = 2_000;
    const totalAnnualLaborHours = activePickers * annualHoursPerPicker;
    const totalAnnualLaborCost = totalAnnualLaborHours * hourlyRate;

    // Travel reduction potential rises with current travel share and facility footprint
    const footprintFactor = facilitySqFt >= 180_000 ? 1.12 : facilitySqFt >= 90_000 ? 1.04 : 0.96;
    const excessTravelShare = Math.max(0.1, (travelSharePct - 24) / 100);
    const reslottingTravelCutPct = Math.min(0.32, excessTravelShare * 0.56 * footprintFactor);

    const hoursReturnedFromSlotting =
      totalAnnualLaborHours * (travelSharePct / 100) * reslottingTravelCutPct;
    const slottingLaborSavings = hoursReturnedFromSlotting * hourlyRate;

    // Forward-pick replenishment balance & wave pack-station compression
    const replenishmentSavings = totalAnnualLaborCost * 0.032;
    const packCompressionSavings = totalAnnualLaborCost * 0.024;

    const targetAnnualSavings =
      slottingLaborSavings + replenishmentSavings + packCompressionSavings;
    const conservativeAnnualSavings = targetAnnualSavings * 0.74;
    const totalHoursReturned =
      hoursReturnedFromSlotting +
      (replenishmentSavings + packCompressionSavings) / Math.max(1, hourlyRate);

    const baselineLinesPerHour =
      activePickers > 0 ? dailyOrderLines / (activePickers * 7.5) : 0;
    const productivityLiftPct =
      totalAnnualLaborCost > 0 ? (targetAnnualSavings / totalAnnualLaborCost) * 100 : 0;
    const projectedLinesPerHour = baselineLinesPerHour * (1 + productivityLiftPct / 100);

    // Typical fixed-fee 8-week floor diagnostic payback in weeks
    const estimatedFee = facilitySqFt >= 160_000 ? 58_000 : 42_000;
    const weeklySavings = targetAnnualSavings / 52;
    const paybackWeeks = weeklySavings > 0 ? Math.max(4, Math.round(estimatedFee / weeklySavings)) : 12;

    return {
      slottingLaborSavings,
      replenishmentSavings,
      packCompressionSavings,
      targetAnnualSavings,
      conservativeAnnualSavings,
      totalHoursReturned,
      baselineLinesPerHour,
      projectedLinesPerHour,
      productivityLiftPct,
      paybackWeeks,
    };
  }, [activePickers, dailyOrderLines, facilitySqFt, hourlyRate, travelSharePct]);

  const handleResetCurrent = () => {
    if (activeTool === 'freight') {
      setAnnualFreightSpend(4_200_000);
      setAnnualShipments(8_400);
      setAccessorialPct(11.5);
      setYearsSinceRfp(3);
      setLaneProfile('regional');
    } else {
      setFacilitySqFt(115_000);
      setActivePickers(32);
      setHourlyRate(29);
      setDailyOrderLines(2_800);
      setTravelSharePct(48);
    }
  };

  return (
    <>
      {/* Header Band */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-sm font-medium text-[#1E3A5F]">
              Benchmarking &amp; Diagnostic Models
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.025em] text-slate-900 leading-[1.08] [text-wrap:balance]">
              Freight &amp; Warehouse ROI Calculators
            </h1>
            <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed">
              Estimate recoverable carrier spend and warehouse labor capacity using median ranges
              from our 42 Midwest and Great Lakes facility audits. Every figure updates live in your
              browser and is never transmitted unless you request an assessment.
            </p>
          </div>

          {/* Tool Selector Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div
              role="tablist"
              aria-label="ROI modeling tools"
              className="inline-flex flex-wrap items-center gap-1.5 bg-[#F1F5F9] p-1 rounded-lg border border-slate-200"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTool === 'freight'}
                onClick={() => setActiveTool('freight')}
                className={`min-h-[40px] px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTool === 'freight'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                01. Freight Rate &amp; Accessorial Leakage
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTool === 'warehouse'}
                onClick={() => setActiveTool('warehouse')}
                className={`min-h-[40px] px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  activeTool === 'warehouse'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                02. Warehouse Slotting &amp; Pick-Path ROI
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetCurrent}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to Midwest Median Baseline</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Calculator Workspace */}
      <section className="py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          {activeTool === 'freight' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Inputs Column */}
              <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
                <div className="space-y-1 border-b border-slate-200 pb-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                    Operating Profile
                  </p>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Freight Spend Parameters
                  </h2>
                </div>

                {/* Annual Spend */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="freight-spend" className="text-sm font-medium text-slate-700">
                      Annual LTL &amp; Regional TL Spend
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatCurrency(annualFreightSpend)}
                    </span>
                  </div>
                  <input
                    id="freight-spend"
                    type="range"
                    min={500_000}
                    max={25_000_000}
                    step={100_000}
                    value={annualFreightSpend}
                    onChange={(e) => setAnnualFreightSpend(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
                    <span>$500K</span>
                    <span>$12M</span>
                    <span>$25M</span>
                  </div>
                </div>

                {/* Shipment Count */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="shipment-count" className="text-sm font-medium text-slate-700">
                      Annual Shipment Volume
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatNumber(annualShipments)} loads
                    </span>
                  </div>
                  <input
                    id="shipment-count"
                    type="range"
                    min={1_000}
                    max={45_000}
                    step={200}
                    value={annualShipments}
                    onChange={(e) => setAnnualShipments(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
                    <span>1,000</span>
                    <span>22,500</span>
                    <span>45,000</span>
                  </div>
                </div>

                {/* Accessorial Share */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="accessorial-pct" className="text-sm font-medium text-slate-700">
                      Accessorial Share of Freight Bills
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {accessorialPct.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    id="accessorial-pct"
                    type="range"
                    min={4}
                    max={22}
                    step={0.5}
                    value={accessorialPct}
                    onChange={(e) => setAccessorialPct(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                  <p className="text-xs text-slate-500">
                    Includes liftgate, re-weigh, re-class, detention, and residential delivery surcharges.
                  </p>
                </div>

                {/* Years Since RFP */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="rfp-years" className="text-sm font-medium text-slate-700">
                      Years Since Last Competitive Bid
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {yearsSinceRfp} {yearsSinceRfp === 1 ? 'year' : 'years'}
                    </span>
                  </div>
                  <input
                    id="rfp-years"
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={yearsSinceRfp}
                    onChange={(e) => setYearsSinceRfp(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Corridor Profile */}
                <div className="space-y-2 pt-1">
                  <span className="block text-sm font-medium text-slate-700">
                    Primary Freight Corridor
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'regional', label: 'Regional LTL' },
                        { id: 'multi-region', label: 'Multi-Region' },
                        { id: 'cold-chain', label: 'Cold Chain' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLaneProfile(opt.id)}
                        className={`min-h-[40px] px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          laneProfile === opt.id
                            ? 'bg-[#1E3A5F] border-[#1E3A5F] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Results Column */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                        Estimated Annual Recoverable Spend
                      </p>
                      <p className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums tracking-[-0.02em]">
                        {formatCurrency(freightModel.conservativeAnnualSavings)} &ndash;{' '}
                        {formatCurrency(freightModel.targetAnnualSavings)}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Target recovery of {freightModel.effectiveSavingsPct.toFixed(1)}% of annual
                        spend &middot; Typical RFP turnaround: {freightModel.rfpWeeks}
                      </p>
                    </div>
                  </div>

                  {/* Secondary Figures */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-b border-slate-200 pb-6">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Monthly Cash-Flow Lift</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(freightModel.monthlySavings)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Recovery Per Shipment</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        ${freightModel.perShipmentSavings.toFixed(2)}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Accessorial Exposure</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {formatCurrency(annualFreightSpend * (accessorialPct / 100))}
                      </p>
                    </div>
                  </div>

                  {/* Audit Breakdown Table */}
                  <div className="space-y-3">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Modeled Recovery Breakdown
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-4 font-semibold">Cost Lever</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Conservative</th>
                            <th className="py-2.5 pl-4 font-semibold text-right">Target Annual</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">Tariff &amp; Lane Re-Bid</p>
                              <p className="text-xs text-slate-500">
                                Benchmark GRI rollback and regional carrier tiering
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(freightModel.tariffSavings * 0.72)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(freightModel.tariffSavings)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">
                                Accessorial &amp; Re-Weigh Recovery
                              </p>
                              <p className="text-xs text-slate-500">
                                Invoice audit, NMFC density validation, and detention caps
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(freightModel.accessorialRecovery * 0.72)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(freightModel.accessorialRecovery)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">
                                Fuel Schedule &amp; Pool Consolidation
                              </p>
                              <p className="text-xs text-slate-500">
                                Indexed FSC alignment and multi-stop regional routing
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(freightModel.consolidationSavings * 0.72)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(freightModel.consolidationSavings)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                    <p className="text-xs text-slate-500 max-w-md">
                      Send these modeled assumptions directly into a confidential scope request for
                      a line-by-line invoice review.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          page: 'contact',
                          prefillScope: 'Freight & Carrier Benchmarking',
                          prefillSummary: `Freight ROI Model: ${formatCurrency(annualFreightSpend)} annual spend across ${formatNumber(annualShipments)} loads (${accessorialPct.toFixed(1)}% accessorial share, ${yearsSinceRfp} yr since RFP). Estimated recoverable spend: ${formatCurrency(freightModel.conservativeAnnualSavings)}–${formatCurrency(freightModel.targetAnnualSavings)}/yr.`,
                        })
                      }
                      className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Request Freight Audit</span>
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
                    Facility Profile
                  </p>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Warehouse Floor Parameters
                  </h2>
                </div>

                {/* Facility Footprint */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="facility-sqft" className="text-sm font-medium text-slate-700">
                      Active Distribution Footprint
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatNumber(facilitySqFt)} sq ft
                    </span>
                  </div>
                  <input
                    id="facility-sqft"
                    type="range"
                    min={25_000}
                    max={400_000}
                    step={5_000}
                    value={facilitySqFt}
                    onChange={(e) => setFacilitySqFt(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Active Pickers */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="active-pickers" className="text-sm font-medium text-slate-700">
                      Pick &amp; Replenishment Headcount
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {activePickers} FTE
                    </span>
                  </div>
                  <input
                    id="active-pickers"
                    type="range"
                    min={8}
                    max={120}
                    step={2}
                    value={activePickers}
                    onChange={(e) => setActivePickers(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Loaded Hourly Labor Rate */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="hourly-rate" className="text-sm font-medium text-slate-700">
                      Fully Loaded Hourly Labor Rate
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      ${hourlyRate}/hr
                    </span>
                  </div>
                  <input
                    id="hourly-rate"
                    type="range"
                    min={22}
                    max={44}
                    step={1}
                    value={hourlyRate}
                    onChange={(e) => setHourlyRate(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Daily Order Lines */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="daily-lines" className="text-sm font-medium text-slate-700">
                      Daily Order Lines Shipped
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {formatNumber(dailyOrderLines)} lines/day
                    </span>
                  </div>
                  <input
                    id="daily-lines"
                    type="range"
                    min={400}
                    max={12_000}
                    step={100}
                    value={dailyOrderLines}
                    onChange={(e) => setDailyOrderLines(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                </div>

                {/* Pick Travel Share */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="travel-share" className="text-sm font-medium text-slate-700">
                      Estimated Shift Time Spent Traveling
                    </label>
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {travelSharePct}%
                    </span>
                  </div>
                  <input
                    id="travel-share"
                    type="range"
                    min={30}
                    max={62}
                    step={1}
                    value={travelSharePct}
                    onChange={(e) => setTravelSharePct(Number(e.target.value))}
                    className="w-full accent-[#1E3A5F] cursor-pointer"
                  />
                  <p className="text-xs text-slate-500">
                    Unoptimized regional warehouses average 46%–55% travel time per pick shift.
                  </p>
                </div>
              </div>

              {/* Results Column */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                        Projected Annual Labor Capacity Recovery
                      </p>
                      <p className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums tracking-[-0.02em]">
                        {formatCurrency(warehouseModel.conservativeAnnualSavings)} &ndash;{' '}
                        {formatCurrency(warehouseModel.targetAnnualSavings)}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {warehouseModel.productivityLiftPct.toFixed(1)}% labor efficiency lift
                        &middot; Estimated payback: ~{warehouseModel.paybackWeeks} weeks
                      </p>
                    </div>
                  </div>

                  {/* Secondary Figures */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-b border-slate-200 pb-6">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Annual Hours Reclaimed</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {formatNumber(warehouseModel.totalHoursReturned)} hrs
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Projected Pick Throughput</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {warehouseModel.baselineLinesPerHour.toFixed(1)} &rarr;{' '}
                        {warehouseModel.projectedLinesPerHour.toFixed(1)} lph
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-slate-500">Payback Horizon</p>
                      <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                        {warehouseModel.paybackWeeks} weeks
                      </p>
                    </div>
                  </div>

                  {/* Breakdown Table */}
                  <div className="space-y-3">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Floor Engineering Impact Breakdown
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 pr-4 font-semibold">Intervention</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Conservative</th>
                            <th className="py-2.5 pl-4 font-semibold text-right">Target Annual</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">ABC Velocity Reslotting</p>
                              <p className="text-xs text-slate-500">
                                Golden-zone SKU placement by 90-day pick frequency and cube
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(warehouseModel.slottingLaborSavings * 0.74)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(warehouseModel.slottingLaborSavings)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">
                                Forward-Pick &amp; Replenishment Balance
                              </p>
                              <p className="text-xs text-slate-500">
                                Eliminating mid-shift stockouts and forklift aisle congestion
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(warehouseModel.replenishmentSavings * 0.74)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(warehouseModel.replenishmentSavings)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 pr-4">
                              <p className="font-medium text-slate-900">
                                Wave &amp; Pack-Station Compression
                              </p>
                              <p className="text-xs text-slate-500">
                                Reducing end-of-wave staging bottlenecks before carrier cutoff
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {formatCurrency(warehouseModel.packCompressionSavings * 0.74)}
                            </td>
                            <td className="py-3 pl-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatCurrency(warehouseModel.packCompressionSavings)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                    <p className="text-xs text-slate-500 max-w-md">
                      Carry these facility inputs into a discovery request for a 2-week on-site
                      floor walk and slotting audit.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          page: 'contact',
                          prefillScope: 'Warehouse Workflow & Slotting',
                          prefillSummary: `Warehouse ROI Model: ${formatNumber(facilitySqFt)} sq ft facility, ${activePickers} FTE at $${hourlyRate}/hr, ${formatNumber(dailyOrderLines)} daily order lines, ${travelSharePct}% travel share. Projected capacity recovery: ${formatCurrency(warehouseModel.conservativeAnnualSavings)}–${formatCurrency(warehouseModel.targetAnnualSavings)}/yr (~${formatNumber(warehouseModel.totalHoursReturned)} hrs).`,
                        })
                      }
                      className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Scope Floor Diagnostic</span>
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
                01. Benchmark Basis
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Ranges reflect observed first-year realized savings across regional Midwest and
                Great Lakes client facilities audited between 2021 and 2025.
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                02. Zero-CapEx Bias
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Calculations assume existing WMS and racking infrastructure—no conveyor retrofits,
                autonomous robotics, or ERP replacements required.
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#1E3A5F]">
                03. Verify Against Actual Audits
              </p>
              <p className="text-sm text-slate-600 leading-relaxed">
                Compare modeled output against published client results and line-item KPI tables.
              </p>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'case-studies' })}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
              >
                <span>Inspect Case Studies</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
