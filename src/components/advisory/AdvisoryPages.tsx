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

function formatUsd(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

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
      <section className="advisory-hero relative bg-[#FFFDF8] border-b border-[#E0D8C8] overflow-hidden">
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-5 space-y-6">
              <p className="inline-flex items-center gap-2 rounded-full border border-[#1F4D3C]/15 bg-[#1F4D3C]/[0.06] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#1F4D3C]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C9973F]" aria-hidden="true" />
                Chicago &middot; Oak Park &middot; Real Estate Brokerage
              </p>

              <h1 className="font-display text-[clamp(2.4rem,4.1vw,3.85rem)] font-extrabold leading-[1.02] tracking-[-0.04em] text-slate-900 [text-wrap:balance]">
                A boutique Chicago brokerage built around your move.
              </h1>

              <p className="text-[15px] sm:text-base text-slate-600 leading-[1.68] max-w-xl">
                Alder &amp; Finch helps buyers, sellers, and investors navigate Chicago and the West
                Suburbs with clear pricing, honest advice, and hands-on negotiation from first tour
                to closing day.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'contact' })}
                  className="px-6 py-3.5 rounded-full bg-[#1F4D3C] hover:bg-[#163B2D] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_12px_26px_-14px_rgba(31,77,60,0.65)] transition-all hover:-translate-y-px whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Book a Consultation</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'case-studies' })}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-[#1F4D3C] underline decoration-[#C9973F]/50 decoration-2 underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  See Recent Closings
                </button>
              </div>

              <div className="pt-5 border-t border-slate-200 text-xs sm:text-[13px] text-slate-500">
                200+ Homes Closed &middot; Licensed Illinois Brokerage &middot; Established 2012
              </div>
            </div>

            <div className="lg:col-span-7 space-y-2.5">
              <ResilientPhoto
                photoKey="heroOffice"
                alt="Alder and Finch real estate agents reviewing floor plans and listing photos around an oak conference table in Chicago"
                aspectClass="aspect-[16/9]"
                fallbackTitle="Alder & Finch Realty"
                fallbackSubtitle="West Monroe Street, Chicago"
              />
              <p className="text-xs text-slate-500">
                Weekly listing strategy review at our West Monroe office in Chicago.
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
              <p className="text-sm font-medium text-[#1F4D3C]">Capabilities</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                Four practices covering every side of a Chicago-area move.
              </h2>
              <p className="text-[15px] text-slate-600 leading-relaxed">
                Every relationship starts with a walkthrough and honest numbers—whether you are
                buying a first condo, listing a greystone, or stabilizing a six-flat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'services' })}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F4D3C] hover:text-[#163B2D] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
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
                  01. Buyer Representation &amp; Home Search
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  We help you set a realistic budget, tour only vetted homes, and write offers
                  backed by real comparable-sales data.
                </p>
                <p className="text-xs text-slate-500 pt-1">
                  Budget guidance &middot; Curated tours &middot; Offer strategy
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'services', focusSlug: 'buyer-representation' })}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F4D3C] hover:underline cursor-pointer"
                  >
                    <span>View practice details</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'tools', activeTool: 'mortgage' })}
                    className="text-xs font-semibold text-slate-600 hover:text-[#1F4D3C] hover:underline cursor-pointer"
                  >
                    Mortgage calculator &rarr;
                  </button>
                </div>
              </div>
              <div className="sm:col-span-6">
                <ResilientPhoto
                  photoKey="livingRoom"
                  alt="Bright staged living room with tall windows in a Chicago condo"
                  aspectClass="aspect-[4/3]"
                  fallbackTitle="Buyer Representation"
                  fallbackSubtitle="Staged homes, vetted tours"
                />
              </div>
            </article>

            {/* Capability 02 */}
            <article className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                  02. Seller Strategy &amp; Listing Representation
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Comp-backed pricing, a prioritized prep plan, professional staging and photography,
                  and a launch engineered to create competition in week one.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                <p className="text-xs text-slate-500">Comp-backed pricing &middot; Staging &middot; Launch week</p>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'services', focusSlug: 'seller-strategy' })}
                  className="text-xs font-semibold text-[#1F4D3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Details &rarr;
                </button>
              </div>
            </article>

            {/* Capability 03 */}
            <article className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                  03. Investment Property &amp; 1031 Advisory
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Rent-roll reconstruction, cap-rate and cash-flow underwriting, and coordinated 1031
                  timelines for two- to six-unit buildings and mixed-use corners.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'tools', activeTool: 'yield' })}
                  className="text-xs font-semibold text-slate-600 hover:text-[#1F4D3C] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Rental Yield Analyzer &rarr;
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({ page: 'services', focusSlug: 'investment-property' })
                  }
                  className="text-xs font-semibold text-[#1F4D3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Details &rarr;
                </button>
              </div>
            </article>

            {/* Capability 04 */}
            <article className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-3 max-w-2xl">
                <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                  04. Property Management &amp; Leasing
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Full-service leasing, tenant screening, renewals, and vetted maintenance for small
                  landlords and out-of-state owners—with plain-English monthly statements.
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  Tenant screening &middot; 24/7 maintenance line &middot; Monthly statements
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'services', focusSlug: 'property-management' })}
                  className="text-xs font-semibold text-[#1F4D3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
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
              <p className="text-sm font-medium text-[#1F4D3C]">Recent Closings</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                Verified results across Chicago and the West Suburbs.
              </h2>
            </div>

            <div
              role="tablist"
              aria-label="Filter case studies by sector"
              className="flex flex-wrap items-center gap-1.5 bg-[#EDEFF5] p-1 rounded-lg border border-slate-200 self-start md:self-auto"
            >
              {(
                [
                  { id: 'all', label: 'All Sectors' },
                  { id: 'residential', label: 'Residential' },
                  { id: 'investment', label: 'Investment' },
                  { id: 'commercial', label: 'Commercial' },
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
                  className={`rounded-xl bg-[#F5F1E8] border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6 ${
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
                      <span className="font-mono text-3xl sm:text-4xl font-semibold text-[#1F4D3C] tabular-nums tracking-tight">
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
                        className="text-xs font-semibold text-[#1F4D3C] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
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
              <p className="text-sm font-medium text-[#1F4D3C]">Market Insights</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                Recent market research from our brokers.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'insights' })}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F4D3C] hover:text-[#163B2D] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>All Market Insights</span>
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
                      className="text-left hover:text-[#1F4D3C] transition-colors cursor-pointer"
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
                    className="font-semibold text-[#1F4D3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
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
            <p className="text-sm font-medium text-[#1F4D3C]">Let&rsquo;s Talk</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
              Ready to buy, sell, or invest in Chicago real estate?
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Speak directly with a broker in Chicago or Oak Park. We will review your timeline,
              budget, or property and outline next steps within one business day.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="px-6 py-3.5 rounded-full bg-[#1F4D3C] hover:bg-[#163B2D] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_12px_26px_-14px_rgba(31,77,60,0.65)] transition-all hover:-translate-y-px whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Book a Consultation</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'about' })}
              className="px-4 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Meet the Team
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

  // Interactive Seller Net Proceeds Estimator state
  const [salePrice, setSalePrice] = useState(525_000);
  const [mortgagePayoff, setMortgagePayoff] = useState(210_000);
  const [prepTier, setPrepTier] = useState<'as-is' | 'refresh' | 'full'>('refresh');

  const activeService =
    ADVISORY_SERVICES.find((s) => s.slug === selectedSlug) || ADVISORY_SERVICES[0];

  const estimate = useMemo(() => {
    const prepCost = prepTier === 'as-is' ? 0 : prepTier === 'refresh' ? 12_000 : 35_000;
    const closingCosts = salePrice * 0.018;
    const lowNet = salePrice * 0.985 - closingCosts - prepCost - mortgagePayoff;
    const highNet = salePrice * 1.02 - closingCosts - prepCost - mortgagePayoff;
    const timeline =
      prepTier === 'as-is'
        ? '18–24 days'
        : prepTier === 'refresh'
          ? '21–30 days'
          : '30–45 days';
    return { lowNet, highNet, closingCosts, prepCost, timeline };
  }, [prepTier, salePrice, mortgagePayoff]);

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
          <p className="text-sm font-medium text-[#1F4D3C]">Our Services</p>
          <h1 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Four focused practices built around your home and your return.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            We do not chase listings or push inventory. Every relationship runs on a clear plan,
            transparent fees disclosed in writing up front, and direct access to the broker
            leading your file.
          </p>
        </div>
      </section>

      {/* Practice Area Deep Dive */}
      <section className="py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div
            role="tablist"
            aria-label="Advisory practices"
            className="flex flex-wrap items-center gap-1.5 bg-[#E1E4ED]/60 p-1.5 rounded-xl border border-slate-200 w-fit"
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
                          className="w-4 h-4 text-[#1F4D3C] mt-0.5 shrink-0"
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

                <div className="rounded-lg bg-[#F5F1E8] border border-slate-200 p-5 space-y-3">
                  <p className="text-xs font-semibold text-slate-900">
                    Typical Client Outcome Ranges
                  </p>
                  <div className="divide-y divide-slate-200">
                    {activeService.targetMetrics.map((m) => (
                      <div
                        key={m.label}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 text-xs sm:text-sm"
                      >
                        <span className="text-slate-600">{m.label}</span>
                        <span className="font-mono font-semibold text-[#1F4D3C] tabular-nums whitespace-nowrap shrink-0">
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
                  className="w-full px-5 py-3 rounded-lg bg-[#1F4D3C] hover:bg-[#163B2D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Book a {activeService.shortTitle} Consultation</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Seller Net Proceeds Estimator */}
      <section className="bg-white border-y border-slate-200 py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-sm font-medium text-[#1F4D3C]">Seller Planning Tool</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
              Estimate your net proceeds and listing timeline.
            </h2>
            <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
              Based on median closing costs and prep spending across our recent Chicago-area
              listings. Adjust your numbers for an indicative planning range before we meet.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 rounded-xl bg-[#F5F1E8] border border-slate-200 p-6 sm:p-8 space-y-6">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="est-price" className="font-semibold text-slate-800">
                    Expected Sale Price
                  </label>
                  <span className="font-mono font-semibold text-[#1F4D3C] tabular-nums">
                    {formatUsd(salePrice)}
                  </span>
                </div>
                <input
                  id="est-price"
                  type="range"
                  min={200_000}
                  max={2_500_000}
                  step={25_000}
                  value={salePrice}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setSalePrice(next);
                    if (mortgagePayoff > next * 0.9) setMortgagePayoff(Math.round(next * 0.5));
                  }}
                  className="w-full accent-[#1F4D3C] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                  <span>$200K</span>
                  <span>$1.35M</span>
                  <span>$2.5M</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="est-payoff" className="font-semibold text-slate-800">
                    Remaining Mortgage Payoff
                  </label>
                  <span className="font-mono font-semibold text-[#1F4D3C] tabular-nums">
                    {formatUsd(mortgagePayoff)}
                  </span>
                </div>
                <input
                  id="est-payoff"
                  type="range"
                  min={0}
                  max={1_500_000}
                  step={10_000}
                  value={mortgagePayoff}
                  onChange={(e) =>
                    setMortgagePayoff(Math.min(Number(e.target.value), Math.round(salePrice * 0.9)))
                  }
                  className="w-full accent-[#1F4D3C] cursor-pointer"
                />
                <p className="text-xs text-slate-500">
                  Paying cash? Slide to zero. Includes any home equity line or second mortgage.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-slate-800">Pre-Listing Prep Plan</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'as-is', label: 'List as-is' },
                      { id: 'refresh', label: 'Paint & stage' },
                      { id: 'full', label: 'Full refresh' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPrepTier(opt.id)}
                      className={`px-3 py-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        prepTier === opt.id
                          ? 'bg-[#1F4D3C] text-white border-[#1F4D3C]'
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
                <p className="text-xs font-medium text-slate-500">Indicative Net Proceeds Range</p>
                <p className="font-mono text-3xl sm:text-4xl font-semibold text-[#1F4D3C] tabular-nums">
                  {estimate.lowNet >= 0
                    ? `${formatUsd(estimate.lowNet)} – ${formatUsd(estimate.highNet)}`
                    : `${formatUsd(estimate.highNet)} (shortfall at low end)`}
                </p>
                <p className="text-xs text-slate-600">
                  After payoff, estimated seller closing costs, and prep investment. Listing
                  commission is negotiable and excluded.
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-y border-slate-200 text-sm">
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Estimated seller closing costs</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    ~{formatUsd(estimate.closingCosts)}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Prep &amp; staging investment</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatUsd(estimate.prepCost)}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Time to ready &amp; launch</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {estimate.timeline}
                  </span>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <span className="text-slate-600">Commission structure</span>
                  <span className="font-medium text-slate-900">Negotiable, disclosed in writing</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onNavigate({
                    page: 'contact',
                    prefillScope: 'Seller Advisory',
                    prefillSummary: `Seller planning estimate: expected sale price ${formatUsd(
                      salePrice
                    )}, mortgage payoff ${formatUsd(mortgagePayoff)}, ${prepTier} prep plan. Indicative net proceeds ${formatUsd(
                      estimate.lowNet
                    )}–${formatUsd(estimate.highNet)}.`,
                  })
                }
                className="w-full px-5 py-3 rounded-lg bg-[#1F4D3C] hover:bg-[#163B2D] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Request a Listing Consultation</span>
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
            <p className="text-sm font-medium text-[#1F4D3C]">How We Work</p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
              A clear three-step cadence from first meeting to keys.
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
          <p className="text-sm font-medium text-[#1F4D3C]">Recent Closings</p>
          <h1 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Documented results across residential sales, investments, and commercial repositioning.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            Every figure below reflects actual closed transactions and verified operating data,
            measured with our clients—not marketing estimates.
          </p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Filter case studies by sector"
              className="flex flex-wrap items-center gap-1.5 bg-[#E1E4ED]/60 p-1 rounded-lg border border-slate-200 w-fit"
            >
              {(
                [
                  { id: 'all', label: 'All Sectors' },
                  { id: 'residential', label: 'Residential' },
                  { id: 'investment', label: 'Investment' },
                  { id: 'commercial', label: 'Commercial' },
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
                className="w-full pl-10 pr-3.5 py-2 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1F4D3C]"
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
                      <span className="font-mono text-3xl font-semibold text-[#1F4D3C] tabular-nums">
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
                          className="text-left hover:text-[#1F4D3C] transition-colors cursor-pointer"
                        >
                          {study.client}
                        </button>
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">{study.summary}</p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-8 py-4 bg-[#F5F1E8] border-t border-slate-200 flex items-center justify-between gap-4">
                    <span className="text-xs text-slate-600 truncate">{study.facilityFootprint}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'case-study-detail', slug: study.slug })}
                      className="text-xs font-semibold text-[#1F4D3C] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1F4D3C] transition-colors cursor-pointer"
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
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#1F4D3C] tabular-nums">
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
                  01. The Situation
                </h2>
                {study.situation.map((p) => (
                  <p key={p} className="text-[15px] text-slate-600 leading-[1.72]">
                    {p}
                  </p>
                ))}
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  02. Key Findings
                </h2>
                <ul className="space-y-3 text-[15px] text-slate-600 leading-relaxed">
                  {study.diagnosticFindings.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="text-[#1F4D3C] font-mono text-xs mt-1.5 shrink-0">&mdash;</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  03. How We Executed
                </h2>
                <ul className="space-y-3 text-[15px] text-slate-600 leading-relaxed">
                  {study.interventions.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2
                        className="w-4 h-4 text-[#1F4D3C] mt-1 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold text-slate-900">
                  04. Before &amp; After Results
                </h2>
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F5F1E8] text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4">Key Metric</th>
                        <th className="py-3 px-4">Before</th>
                        <th className="py-3 px-4">After</th>
                        <th className="py-3 px-4 text-right">Change</th>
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
                          <td className="py-3 px-4 font-mono font-semibold text-[#1F4D3C] text-right tabular-nums">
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

              <div className="rounded-xl bg-[#EDEFF5] border border-slate-200 p-6 space-y-4">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Facing a similar real estate decision?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Request a confidential 30-minute consultation with the broker who led this
                  engagement.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      page: 'contact',
                      prefillSummary: `Interested in a similar outcome to the ${study.client} closing.`,
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-lg bg-[#1F4D3C] hover:bg-[#163B2D] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Request a Consultation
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
                    className="text-xs font-semibold text-[#1F4D3C] hover:underline inline-flex items-center gap-1 self-start cursor-pointer"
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
          <p className="text-sm font-medium text-[#1F4D3C]">Market Insights</p>
          <h1 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Practical guidance drawn from active listings, showings, and closed deals.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            Short, quantitative briefings written by Alder &amp; Finch brokers on mortgage
            financing, selling strategy, investment underwriting, and Chicago market trends.
          </p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div
            role="tablist"
            aria-label="Filter insights by topic"
            className="flex flex-wrap items-center gap-1.5 bg-[#E1E4ED]/60 p-1 rounded-lg border border-slate-200 w-fit"
          >
            {(
              [
                { id: 'all', label: 'All Topics' },
                { id: 'mortgage', label: 'Mortgage & Financing' },
                { id: 'selling', label: 'Selling Strategy' },
                { id: 'investment', label: 'Investment' },
                { id: 'market', label: 'Market Trends' },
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
                      className="text-left hover:text-[#1F4D3C] transition-colors cursor-pointer"
                    >
                      {article.title}
                    </button>
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{article.subtitle}</p>
                </div>

                <div className="px-6 sm:px-8 py-4 bg-[#F5F1E8] border-t border-slate-200 flex items-center justify-between gap-4 text-xs">
                  <span className="text-slate-600">
                    {article.authorName} &middot; {article.authorRole}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'insight-detail', slug: article.slug })}
                    className="font-semibold text-[#1F4D3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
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
                Quarterly Chicago Market Dispatch
              </h2>
              <p className="text-sm text-slate-600">
                Receive our neighborhood price-per-square-foot update and mortgage rate outlook
                four times a year. No marketing sequences.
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
                    placeholder="you@email.com"
                    aria-label="Email for quarterly market briefings"
                    className="w-full sm:w-64 px-3.5 py-2.5 rounded-lg bg-[#F5F1E8] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1F4D3C]"
                  />
                  {newsletterState === 'error' && (
                    <p role="alert" className="text-xs text-red-700">
                      Please enter a valid work email address.
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg bg-[#1F4D3C] hover:bg-[#163B2D] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start"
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1F4D3C] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Market Insights</span>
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
                    className="w-4 h-4 text-[#1F4D3C] mt-0.5 shrink-0"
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
                      <tr className="border-b border-slate-200 bg-[#F5F1E8] text-xs font-semibold text-slate-600">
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
                      <span className="text-[#1F4D3C] font-mono text-xs mt-1.5 shrink-0">&mdash;</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-slate-500">Next Insight</p>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'insight-detail', slug: nextArticle.slug })}
                className="font-display text-base font-bold text-slate-900 hover:text-[#1F4D3C] text-left transition-colors cursor-pointer"
              >
                {nextArticle.title} &rarr;
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="px-4 py-2.5 rounded-lg bg-[#1F4D3C] hover:bg-[#163B2D] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
            >
              Talk to Our Team
            </button>
          </div>
        </div>
      </article>
    </>
  );
}
