import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Search,
} from 'lucide-react';
import {
  ADVISORY_SERVICES,
  CASE_STUDIES,
  ENGAGEMENT_PHASES,
  INSIGHT_ARTICLES,
  type AdvisoryRoute,
  type InsightTopic,
  type SectorFilter,
} from './advisoryData';
import { ResilientPhoto } from './AdvisoryShared';

/* ============================================================================
   1. HOME VIEW
   ============================================================================ */

export function AdvisoryHomeView({
  onNavigate,
}: {
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const [activeSector, setActiveSector] = useState<SectorFilter>('all');

  const featuredStudies = useMemo(() => {
    if (activeSector === 'all') return CASE_STUDIES.slice(0, 3);
    return CASE_STUDIES.filter((s) => s.sector === activeSector).slice(0, 3);
  }, [activeSector]);

  const recentInsights = INSIGHT_ARTICLES.slice(0, 3);

  return (
    <>
      {/* Hero — Proposition */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <p className="text-sm font-medium text-[#1E3A5F]">
                Chicago &middot; Operations &amp; Supply Chain Advisory
              </p>

              <h1 className="font-display text-[clamp(2.25rem,3.7vw,3.35rem)] font-bold leading-[1.08] tracking-[-0.025em] text-slate-900 [text-wrap:balance]">
                Practical operations consulting for regional supply chains.
              </h1>

              <p className="text-[15px] sm:text-base text-slate-600 leading-[1.68] max-w-xl">
                Alder &amp; Finch audits warehouse workflows, carrier rate tables, and inventory turns
                for mid-market distributors and light manufacturers across North America.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'contact' })}
                  className="px-5 py-3 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Schedule Discovery Call</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'case-studies' })}
                  className="px-2 py-2 text-sm font-semibold text-slate-700 hover:text-[#1E3A5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Review Case Studies
                </button>
              </div>

              <div className="pt-5 border-t border-slate-200 text-xs sm:text-[13px] text-slate-500">
                ISO 9001 Advisory &middot; 42 Audited Facilities &middot; Established 2018
              </div>
            </div>

            <div className="lg:col-span-7 space-y-2.5">
              <ResilientPhoto
                photoKey="heroStudio"
                alt="Alder and Finch advisory partners reviewing regional logistics reports around an oak conference table in Chicago"
                aspectClass="aspect-[16/9]"
                fallbackTitle="Alder & Finch Advisory Studio"
                fallbackSubtitle="West Monroe Street, Chicago"
              />
              <p className="text-xs text-slate-500">
                Quarterly freight benchmark review at our West Monroe office in Chicago.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Bento */}
      <section className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-medium text-[#1E3A5F]">Capabilities</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                Targeted floor and freight improvements without multi-year software overhauls.
              </h2>
              <p className="text-[15px] text-slate-600 leading-relaxed">
                Every engagement starts with physical floor observation and verifiable invoice data,
                focused on operating cost reductions you can audit inside one fiscal quarter.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'services' })}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A5F] hover:text-[#162C49] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            >
              <span>Explore All Services</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Lead Card (7 cols) with Photo */}
            <article className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              <div className="sm:col-span-6 space-y-3">
                <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                  01. Warehouse Workflow &amp; Slotting
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  We map pick paths, staging zones, and receiving appointment schedules to cut
                  forklift travel distance and shift bottlenecks.
                </p>
                <p className="text-xs text-slate-500 pt-1">
                  Pick-path compression &middot; Receiving cadence &middot; Pack-station layout
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'services', focusSlug: 'warehouse-workflow' })}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
                  >
                    <span>View practice details</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'tools', activeTool: 'warehouse' })}
                    className="text-xs font-semibold text-slate-600 hover:text-[#1E3A5F] hover:underline cursor-pointer"
                  >
                    Estimate ROI &rarr;
                  </button>
                </div>
              </div>
              <div className="sm:col-span-6">
                <ResilientPhoto
                  photoKey="warehouseOps"
                  alt="Clean regional logistics warehouse with organized high-bay pallet racking and clear floor lanes"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="Regional Distribution Facility"
                  fallbackSubtitle="Warehouse workflow & pallet slotting"
                />
              </div>
            </article>

            {/* Capability 02 */}
            <article className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                  02. Freight &amp; Carrier Benchmarking
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Line-by-line review of LTL, full-truckload, and parcel rate tariffs against current
                  regional benchmarks, paired with carrier RFP bid tables.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'tools', activeTool: 'freight' })}
                  className="text-xs font-semibold text-slate-600 hover:text-[#1E3A5F] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Freight ROI Calculator &rarr;
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'services', focusSlug: 'freight-benchmarking' })}
                  className="text-xs font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Details &rarr;
                </button>
              </div>
            </article>

            {/* Capability 03 */}
            <article className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                  03. Inventory Working-Capital Audits
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Recalibrating safety stock, reorder thresholds, and supplier lead-time buffers to
                  release tied-up working capital without increasing stockouts.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  ABC velocity tiering &middot; Cycle-count design
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ page: 'services', focusSlug: 'inventory-working-capital' })
                  }
                  className="text-xs font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Details &rarr;
                </button>
              </div>
            </article>

            {/* Capability 04 */}
            <article className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-3 max-w-2xl">
                <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                  04. Floor Compliance &amp; SOP Documentation
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Clear, laminated standard operating procedures for cold-chain chain-of-custody,
                  OSHA floor readiness, and supervisor shift handovers built for real warehouse
                  teams rather than shelf binders.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  Cold-chain audit trails &middot; Shift handover checklists &middot; Safety reviews
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'services', focusSlug: 'compliance-sops' })}
                  className="text-xs font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Details &rarr;
                </button>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Selected Engagements */}
      <section className="bg-white border-y border-slate-200 py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-medium text-[#1E3A5F]">Selected Engagements</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                Verified results across Midwest and Great Lakes facilities.
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Filter case studies by sector"
              className="flex flex-wrap items-center gap-1.5 bg-[#F1F5F9] p-1 rounded-lg border border-slate-200 self-start md:self-auto"
            >
              {(
                [
                  { id: 'all', label: 'All Sectors' },
                  { id: 'cold-chain', label: 'Cold Chain' },
                  { id: 'manufacturing', label: 'Manufacturing' },
                  { id: 'distribution', label: 'Distribution' },
                ] as const
              ).map((tab) => {
                const active = activeSector === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveSector(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {featuredStudies.map((study, idx) => {
              const isLead = idx === 0 && activeSector === 'all';
              return (
                <article
                  key={study.slug}
                  className={`rounded-xl bg-[#F7F8FA] border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6 ${
                    isLead
                      ? 'lg:col-span-12 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8'
                      : 'lg:col-span-6'
                  }`}
                >
                  <div className={isLead ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
                    <p className="text-xs font-medium text-slate-500">
                      {study.sectorLabel} &middot; {study.location} &middot; {study.timeframe}
                    </p>

                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <span className="font-mono text-3xl sm:text-4xl font-semibold text-[#1E3A5F] tabular-nums tracking-tight">
                        {study.metric}
                      </span>
                      <span className="text-sm font-medium text-slate-700">
                        {study.metricLabel}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {study.client}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{study.summary}</p>
                    </div>

                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs font-medium text-slate-700">
                        Outcome: {study.outcome}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'case-study-detail', slug: study.slug })}
                        className="text-xs font-semibold text-[#1E3A5F] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Read full report</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {isLead && (
                    <div className="lg:col-span-5">
                      <ResilientPhoto
                        photoKey={study.photoKey}
                        alt={study.photoAlt}
                        aspectClass="aspect-[4/3]"
                        fallbackTitle={study.client}
                        fallbackSubtitle={study.location}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pt-6 border-t border-slate-200">
            <div className="max-w-2xl space-y-2">
              <blockquote className="text-base text-slate-800 leading-relaxed font-medium">
                &ldquo;{CASE_STUDIES[0].quote.text}&rdquo;
              </blockquote>
              <p className="text-sm text-slate-500">
                {CASE_STUDIES[0].quote.author} &middot; {CASE_STUDIES[0].quote.role},{' '}
                {CASE_STUDIES[0].quote.organization}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'case-studies' })}
              className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
            >
              All 5 Case Studies
            </button>
          </div>
        </div>
      </section>

      {/* Field Notes Preview */}
      <section className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <p className="text-sm font-medium text-[#1E3A5F]">Field Notes</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                Recent operational research from our partners.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'insights' })}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E3A5F] hover:text-[#162C49] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>All Field Notes</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {recentInsights.map((article) => (
              <article
                key={article.slug}
                className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    {article.topicLabel} &middot; {article.publishedDate} &middot; {article.readTime}
                  </p>
                  <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'insight-detail', slug: article.slug })}
                      className="text-left hover:text-[#1E3A5F] transition-colors cursor-pointer"
                    >
                      {article.title}
                    </button>
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{article.subtitle}</p>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">{article.authorName}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'insight-detail', slug: article.slug })}
                    className="font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Read briefing &rarr;
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Conversion Strip */}
      <section className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-sm font-medium text-[#1E3A5F]">Initial Scoping Call</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
              Ready to audit a facility or benchmark your freight lanes?
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Speak directly with a managing partner in Chicago or Columbus. We review your footprint
              under mutual NDA and provide a fixed-fee scoping outline within five business days.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="px-5 py-3 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Request Assessment</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'about' })}
              className="px-4 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Meet the Partners
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================================================================
   2. SERVICES & SCOPE ESTIMATOR VIEW
   ============================================================================ */

export function AdvisoryServicesView({
  focusSlug,
  onNavigate,
}: {
  focusSlug?: string;
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const initialIndex = Math.max(
    0,
    ADVISORY_SERVICES.findIndex((s) => s.slug === focusSlug)
  );
  const [selectedSlug, setSelectedSlug] = useState(
    ADVISORY_SERVICES[initialIndex]?.slug || ADVISORY_SERVICES[0].slug
  );

  // Interactive Scope & Payback Estimator state
  const [facilityCount, setFacilityCount] = useState(2);
  const [freightSpendM, setFreightSpendM] = useState(10);
  const [skuTier, setSkuTier] = useState<'small' | 'mid' | 'large'>('mid');

  const activeService =
    ADVISORY_SERVICES.find((s) => s.slug === selectedSlug) || ADVISORY_SERVICES[0];

  const estimate = useMemo(() => {
    const skuWeeks = skuTier === 'small' ? 0 : skuTier === 'mid' ? 2 : 4;
    const minWeeks = Math.min(16, 6 + facilityCount * 2 + Math.floor(skuWeeks / 2));
    const maxWeeks = minWeeks + 3;
    const freightLow = freightSpendM * 0.065;
    const freightHigh = freightSpendM * 0.115;
    const floorLow = facilityCount * 0.18;
    const floorHigh = facilityCount * 0.34;
    const totalLow = freightLow + floorLow;
    const totalHigh = freightHigh + floorHigh;
    return {
      weeks: `${minWeeks}–${maxWeeks} weeks`,
      savingsRange: `$${totalLow.toFixed(1)}M – $${totalHigh.toFixed(1)}M`,
      payback: totalLow >= 1.2 ? '4–6 months' : '5–8 months',
    };
  }, [facilityCount, freightSpendM, skuTier]);

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
          <p className="text-sm font-medium text-[#1E3A5F]">Advisory Services</p>
          <h1 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Four focused practices built around measurable floor and freight returns.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            We do not sell enterprise software licenses or open-ended transformation retainers.
            Every engagement runs on a fixed-fee milestone schedule led directly by our partners.
          </p>
        </div>
      </section>

      {/* Practice Area Deep Dive */}
      <section className="py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div
            role="tablist"
            aria-label="Advisory practices"
            className="flex flex-wrap items-center gap-1.5 bg-[#E2E8F0]/60 p-1.5 rounded-xl border border-slate-200 w-fit"
          >
            {ADVISORY_SERVICES.map((service) => {
              const active = service.slug === activeService.slug;
              return (
                <button
                  key={service.slug}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedSlug(service.slug)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {service.number}. {service.shortTitle}
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-6 sm:p-10 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-5">
                <p className="text-xs font-medium text-slate-500">
                  Practice {activeService.number} &middot; Typical duration:{' '}
                  {activeService.typicalTimeline} &middot; {activeService.idealFor}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-[-0.02em]">
                  {activeService.title}
                </h2>
                <p className="text-base font-medium text-slate-800 leading-relaxed">
                  {activeService.lead}
                </p>
                <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                  {activeService.description}
                </p>

                <div className="pt-2 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">Concrete Deliverables</h3>
                  <ul className="space-y-2.5 text-sm text-slate-700">
                    {activeService.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2
                          className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                {activeService.photoKey && (
                  <div className="space-y-2">
                    <ResilientPhoto
                      photoKey={activeService.photoKey}
                      alt={activeService.photoAlt || activeService.title}
                      aspectClass="aspect-[4/3]"
                      fallbackTitle={activeService.title}
                      fallbackSubtitle={activeService.typicalTimeline}
                    />
                    {activeService.photoCaption && (
                      <p className="text-xs text-slate-500">{activeService.photoCaption}</p>
                    )}
                  </div>
                )}

                <div className="rounded-lg bg-[#F7F8FA] border border-slate-200 p-5 space-y-3">
                  <p className="text-xs font-semibold text-slate-900">
                    Typical Audited Impact Ranges
                  </p>
                  <div className="divide-y divide-slate-200">
                    {activeService.targetMetrics.map((m) => (
                      <div
                        key={m.label}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs sm:text-sm"
                      >
                        <span className="text-slate-600">{m.label}</span>
                        <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums whitespace-nowrap shrink-0">
                          {m.range}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      page: 'contact',
                      prefillScope: activeService.shortTitle,
                    })
                  }
                  className="w-full px-5 py-3 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Scope a {activeService.shortTitle} Review</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Scope & Payback Estimator */}
      <section className="bg-white border-y border-slate-200 py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-sm font-medium text-[#1E3A5F]">Scoping Tool</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
              Estimate audit duration and conservative first-year impact.
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Based on median historical outcomes across 42 audited Midwest facilities. Adjust your
              footprint below for an indicative planning range before our scoping call.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 rounded-xl bg-[#F7F8FA] border border-slate-200 p-6 sm:p-8 space-y-6">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="est-facilities" className="font-semibold text-slate-800">
                    Distribution Facilities / Plants
                  </label>
                  <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                    {facilityCount} {facilityCount === 1 ? 'site' : 'sites'}
                  </span>
                </div>
                <input
                  id="est-facilities"
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={facilityCount}
                  onChange={(e) => setFacilityCount(Number(e.target.value))}
                  className="w-full accent-[#1E3A5F] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                  <span>1 site</span>
                  <span>3 sites</span>
                  <span>6 sites</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="est-freight" className="font-semibold text-slate-800">
                    Annual Freight Spend (LTL, TL &amp; Parcel)
                  </label>
                  <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                    ${freightSpendM}M / yr
                  </span>
                </div>
                <input
                  id="est-freight"
                  type="range"
                  min={2}
                  max={35}
                  step={1}
                  value={freightSpendM}
                  onChange={(e) => setFreightSpendM(Number(e.target.value))}
                  className="w-full accent-[#1E3A5F] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                  <span>$2M</span>
                  <span>$15M</span>
                  <span>$35M</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-slate-800">Active SKU Catalog Complexity</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'small', label: 'Under 2,500 SKUs' },
                      { id: 'mid', label: '2,500 – 15,000 SKUs' },
                      { id: 'large', label: '15,000+ SKUs' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSkuTier(opt.id)}
                      className={`px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        skuTier === opt.id
                          ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500">Indicative Planning Range</p>
                <p className="font-mono text-3xl sm:text-4xl font-semibold text-[#1E3A5F] tabular-nums">
                  {estimate.savingsRange}
                </p>
                <p className="text-xs text-slate-600">
                  Conservative annualized freight &amp; floor labor savings
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-y border-slate-200 text-sm">
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Typical engagement length</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {estimate.weeks}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Estimated fee payback</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {estimate.payback}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Commercial structure</span>
                  <span className="font-medium text-slate-900">Fixed-fee milestone</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onNavigate({
                    page: 'contact',
                    prefillScope: 'Freight Benchmarking',
                    prefillSummary: `Planning review for ${facilityCount} ${
                      facilityCount === 1 ? 'facility' : 'facilities'
                    } with ~$${freightSpendM}M annual freight spend.`,
                  })
                }
                className="w-full px-5 py-3 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Request Custom Scoping Call</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Engagement Cadence */}
      <section className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-sm font-medium text-[#1E3A5F]">How We Work</p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
              A twelve-week cadence built for active warehouse teams.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2">
            {ENGAGEMENT_PHASES.map((phase) => (
              <div key={phase.step} className="pt-6 border-t border-slate-300 space-y-3">
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  {phase.step} &middot; {phase.duration}
                </p>
                <h3 className="font-display text-lg font-bold text-slate-900">{phase.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{phase.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================================================================
   3. CASE STUDIES INDEX & DETAIL VIEW
   ============================================================================ */

export function AdvisoryCaseStudiesView({
  onNavigate,
}: {
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const [activeSector, setActiveSector] = useState<SectorFilter>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CASE_STUDIES.filter((study) => {
      if (activeSector !== 'all' && study.sector !== activeSector) return false;
      if (!q) return true;
      return (
        study.client.toLowerCase().includes(q) ||
        study.location.toLowerCase().includes(q) ||
        study.summary.toLowerCase().includes(q) ||
        study.sectorLabel.toLowerCase().includes(q)
      );
    });
  }, [activeSector, query]);

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
          <p className="text-sm font-medium text-[#1E3A5F]">Client Engagements</p>
          <h1 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Documented outcomes across regional distribution, cold chain, and light manufacturing.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            Every figure below reflects audited pre- and post-engagement operational data measured
            directly with client finance and facility leadership.
          </p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Filter case studies by sector"
              className="flex flex-wrap items-center gap-1.5 bg-[#E2E8F0]/60 p-1 rounded-lg border border-slate-200 w-fit"
            >
              {(
                [
                  { id: 'all', label: 'All Sectors' },
                  { id: 'cold-chain', label: 'Cold Chain' },
                  { id: 'manufacturing', label: 'Manufacturing' },
                  { id: 'distribution', label: 'Distribution' },
                ] as const
              ).map((tab) => {
                const active = activeSector === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveSector(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by client, city, or topic..."
                aria-label="Search case studies"
                className="w-full pl-10 pr-3.5 py-2 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl bg-white border border-slate-200 p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                No case studies match your current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveSector('all');
                  setQuery('');
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {filtered.map((study) => (
                <article
                  key={study.slug}
                  className="rounded-xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between"
                >
                  <div className="p-6 sm:p-8 space-y-5">
                    <ResilientPhoto
                      photoKey={study.photoKey}
                      alt={study.photoAlt}
                      aspectClass="aspect-[16/9]"
                      fallbackTitle={study.client}
                      fallbackSubtitle={study.location}
                    />

                    <p className="text-xs font-medium text-slate-500">
                      {study.sectorLabel} &middot; {study.location} &middot; {study.timeframe}
                    </p>

                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">
                        {study.metric}
                      </span>
                      <span className="text-sm font-medium text-slate-700">
                        {study.metricLabel}
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h2 className="font-display text-xl font-bold text-slate-900">
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'case-study-detail', slug: study.slug })}
                          className="text-left hover:text-[#1E3A5F] transition-colors cursor-pointer"
                        >
                          {study.client}
                        </button>
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">{study.summary}</p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-8 py-4 bg-[#F7F8FA] border-t border-slate-200 flex items-center justify-between gap-4">
                    <span className="text-xs text-slate-600 truncate">{study.facilityFootprint}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'case-study-detail', slug: study.slug })}
                      className="text-xs font-semibold text-[#1E3A5F] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Read Report</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export function AdvisoryCaseStudyDetailView({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const study = CASE_STUDIES.find((c) => c.slug === slug) || CASE_STUDIES[0];
  const related = CASE_STUDIES.filter((c) => c.slug !== study.slug).slice(0, 2);

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-12 sm:py-16">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 space-y-6">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'case-studies' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1E3A5F] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Case Studies</span>
          </button>

          <p className="text-xs sm:text-sm font-medium text-slate-500">
            {study.sectorLabel} &middot; {study.location} &middot; {study.timeframe} &middot;{' '}
            {study.publishedYear}
          </p>

          <h1 className="font-display text-[clamp(2rem,3.4vw,3rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 [text-wrap:balance]">
            {study.client}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-3xl">
            {study.summary}
          </p>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-200">
            <div className="space-y-1">
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#1E3A5F] tabular-nums">
                {study.metric}
              </p>
              <p className="text-xs text-slate-600">{study.metricLabel}</p>
            </div>
            {study.secondaryMetrics.map((m) => (
              <div key={m.label} className="space-y-1">
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                  {m.value}
                </p>
                <p className="text-xs text-slate-600">{m.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 space-y-12">
          <div className="space-y-2.5">
            <ResilientPhoto
              photoKey={study.photoKey}
              alt={study.photoAlt}
              aspectClass="aspect-[16/9]"
              fallbackTitle={study.client}
              fallbackSubtitle={study.location}
            />
            <p className="text-xs text-slate-500">
              {study.photoCaption} ({study.facilityFootprint})
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 space-y-10">
              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  01. Operational Context
                </h2>
                {study.situation.map((p) => (
                  <p key={p} className="text-[15px] text-slate-600 leading-[1.72]">
                    {p}
                  </p>
                ))}
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  02. Floor &amp; Invoice Diagnostic Findings
                </h2>
                <ul className="space-y-3 text-[15px] text-slate-600 leading-relaxed">
                  {study.diagnosticFindings.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="text-[#1E3A5F] font-mono text-xs mt-1.5 shrink-0">&mdash;</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  03. Interventions Implemented
                </h2>
                <ul className="space-y-3 text-[15px] text-slate-600 leading-relaxed">
                  {study.interventions.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-4 h-4 text-[#1E3A5F] mt-1 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  04. Audited Before &amp; After Performance
                </h2>
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F7F8FA] text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Operational Metric</th>
                        <th className="py-3 px-4">Baseline</th>
                        <th className="py-3 px-4">Post-Engagement</th>
                        <th className="py-3 px-4 text-right">Audited Change</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {study.auditTable.map((row) => (
                        <tr key={row.metric}>
                          <td className="py-3 px-4 font-medium text-slate-900">{row.metric}</td>
                          <td className="py-3 px-4 font-mono text-slate-600 tabular-nums">
                            {row.baseline}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-900 tabular-nums">
                            {row.postEngagement}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-[#1E3A5F] text-right tabular-nums">
                            {row.change}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <aside className="lg:col-span-4 space-y-6">
              <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
                <p className="text-xs font-semibold text-slate-900">Client Perspective</p>
                <blockquote className="text-sm text-slate-700 leading-relaxed">
                  &ldquo;{study.quote.text}&rdquo;
                </blockquote>
                <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
                  <p className="font-semibold text-slate-900">{study.quote.author}</p>
                  <p>
                    {study.quote.role}, {study.quote.organization}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#F1F5F9] border border-slate-200 p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Facing a similar operational challenge?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Request a confidential 30-minute scoping review with the partner who led this
                  practice area.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      page: 'contact',
                      prefillSummary: `Interested in a facility review similar to the ${study.client} engagement.`,
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Request Scoping Call
                </button>
              </div>
            </aside>
          </div>

          <div className="pt-10 border-t border-slate-200 space-y-6">
            <h2 className="font-display text-xl font-bold text-slate-900">Related Engagements</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {related.map((item) => (
                <article
                  key={item.slug}
                  className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500">
                      {item.sectorLabel} &middot; {item.location}
                    </p>
                    <h3 className="font-display text-lg font-bold text-slate-900">{item.client}</h3>
                    <p className="text-sm text-slate-600">{item.outcome}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'case-study-detail', slug: item.slug })}
                    className="text-xs font-semibold text-[#1E3A5F] hover:underline inline-flex items-center gap-1 self-start cursor-pointer"
                  >
                    <span>Read case study</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================================================================
   4. INSIGHTS / FIELD NOTES INDEX & READER VIEW
   ============================================================================ */

export function AdvisoryInsightsView({
  onNavigate,
}: {
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const [topic, setTopic] = useState<InsightTopic>('all');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterState, setNewsletterState] = useState<'idle' | 'error' | 'done'>('idle');

  const filtered =
    topic === 'all'
      ? INSIGHT_ARTICLES
      : INSIGHT_ARTICLES.filter((a) => a.topic === topic);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newsletterEmail.trim())) {
      setNewsletterState('error');
      return;
    }
    setNewsletterState('done');
  };

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
          <p className="text-sm font-medium text-[#1E3A5F]">Insights &amp; Field Notes</p>
          <h1 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Practical research drawn from active warehouse floors and freight audits.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            Short, quantitative briefings written by Alder &amp; Finch partners on carrier tariff
            structures, SKU velocity slotting, cold-chain scheduling, and working-capital control.
          </p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div
            role="tablist"
            aria-label="Filter insights by topic"
            className="flex flex-wrap items-center gap-1.5 bg-[#E2E8F0]/60 p-1 rounded-lg border border-slate-200 w-fit"
          >
            {(
              [
                { id: 'all', label: 'All Topics' },
                { id: 'freight', label: 'Freight & Tariffs' },
                { id: 'warehouse', label: 'Warehouse Floor' },
                { id: 'cold-chain', label: 'Cold Chain' },
                { id: 'inventory', label: 'Inventory' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={topic === tab.id}
                onClick={() => setTopic(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  topic === tab.id
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {filtered.map((article) => (
              <article
                key={article.slug}
                className="rounded-xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between"
              >
                <div className="p-6 sm:p-8 space-y-4">
                  <ResilientPhoto
                    photoKey={article.photoKey}
                    alt={article.photoAlt}
                    aspectClass="aspect-[16/9]"
                    fallbackTitle={article.topicLabel}
                    fallbackSubtitle={article.publishedDate}
                  />
                  <p className="text-xs text-slate-500">
                    {article.topicLabel} &middot; {article.publishedDate} &middot; {article.readTime}
                  </p>
                  <h2 className="font-display text-xl font-bold text-slate-900 leading-snug">
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'insight-detail', slug: article.slug })}
                      className="text-left hover:text-[#1E3A5F] transition-colors cursor-pointer"
                    >
                      {article.title}
                    </button>
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{article.subtitle}</p>
                </div>

                <div className="px-6 sm:px-8 py-4 bg-[#F7F8FA] border-t border-slate-200 flex items-center justify-between gap-4 text-xs">
                  <span className="text-slate-600">
                    {article.authorName} &middot; {article.authorRole}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'insight-detail', slug: article.slug })}
                    className="font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Read Note &rarr;
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Quarterly Dispatch Subscription */}
          <div className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl space-y-1.5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Quarterly Freight &amp; Floor Benchmark Dispatch
              </h2>
              <p className="text-sm text-slate-600">
                Receive our anonymized Midwest LTL rate index and warehouse labor benchmarks four
                times a year. No marketing sequences.
              </p>
            </div>

            {newsletterState === 'done' ? (
              <p className="text-sm font-medium text-emerald-700 inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Subscribed {newsletterEmail.trim()} to quarterly briefings.</span>
              </p>
            ) : (
              <form
                onSubmit={handleSubscribe}
                noValidate
                className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto"
              >
                <div className="space-y-1">
                  <input
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => {
                      setNewsletterEmail(e.target.value);
                      if (newsletterState === 'error') setNewsletterState('idle');
                    }}
                    placeholder="name@company.com"
                    aria-label="Work email for quarterly briefings"
                    className="w-full sm:w-64 px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
                  />
                  {newsletterState === 'error' && (
                    <p role="alert" className="text-xs text-red-700">
                      Please enter a valid work email address.
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

export function AdvisoryInsightDetailView({
  slug,
  onNavigate,
}: {
  slug: string;
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const index = INSIGHT_ARTICLES.findIndex((a) => a.slug === slug);
  const article = index >= 0 ? INSIGHT_ARTICLES[index] : INSIGHT_ARTICLES[0];
  const nextArticle = INSIGHT_ARTICLES[(Math.max(0, index) + 1) % INSIGHT_ARTICLES.length];

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-12 sm:py-16">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 space-y-5">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'insights' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1E3A5F] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Field Notes</span>
          </button>

          <p className="text-xs sm:text-sm text-slate-500">
            {article.topicLabel} &middot; {article.publishedDate} &middot; {article.readTime}
          </p>

          <h1 className="font-display text-[clamp(1.9rem,3.3vw,2.75rem)] font-bold leading-[1.12] tracking-[-0.025em] text-slate-900 [text-wrap:balance]">
            {article.title}
          </h1>

          <p className="text-base text-slate-600 leading-relaxed">{article.subtitle}</p>

          <div className="pt-4 border-t border-slate-200 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">{article.authorName}</span> &middot;{' '}
            <span>{article.authorRole}</span>
          </div>
        </div>
      </section>

      <article className="py-12 sm:py-16">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 space-y-10">
          <div className="space-y-2">
            <ResilientPhoto
              photoKey={article.photoKey}
              alt={article.photoAlt}
              aspectClass="aspect-[16/9]"
              fallbackTitle={article.topicLabel}
              fallbackSubtitle={article.publishedDate}
            />
            <p className="text-xs text-slate-500">{article.photoCaption}</p>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-3">
            <p className="text-xs font-semibold text-slate-900">Key Takeaways</p>
            <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
              {article.keyTakeaways.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {article.sections.map((section) => (
            <section key={section.heading} className="space-y-4">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-[-0.015em]">
                {section.heading}
              </h2>
              {section.paragraphs.map((p) => (
                <p key={p} className="text-[15px] sm:text-base text-slate-700 leading-[1.75]">
                  {p}
                </p>
              ))}
              {section.table && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F7F8FA] text-xs font-semibold text-slate-600">
                        {section.table.headers.map((header) => (
                          <th key={header} className="py-3 px-4">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {section.table.rows.map((row) => (
                        <tr key={row[0]}>
                          {row.map((cell, cellIdx) => (
                            <td
                              key={cell}
                              className={`py-3 px-4 ${
                                cellIdx === 0
                                  ? 'font-medium text-slate-900'
                                  : 'font-mono text-slate-700 tabular-nums'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {section.checklist && (
                <ul className="space-y-2.5 text-[15px] text-slate-700 leading-relaxed pt-1">
                  {section.checklist.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="text-[#1E3A5F] font-mono text-xs mt-1.5 shrink-0">&mdash;</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-slate-500">Next Field Note</p>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'insight-detail', slug: nextArticle.slug })}
                className="font-display text-base font-bold text-slate-900 hover:text-[#1E3A5F] text-left transition-colors cursor-pointer"
              >
                {nextArticle.title} &rarr;
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="px-4 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
            >
              Discuss With Author
            </button>
          </div>
        </div>
      </article>
    </>
  );
}
