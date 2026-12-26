import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Building2, CheckCircle2, Mail, MapPin, Menu, X } from 'lucide-react';
import heroAdvisoryImg from '../assets/images/hero_advisory_studio_1798252487383.jpg';
import warehouseOpsImg from '../assets/images/warehouse_logistics_ops_1798252487610.jpg';
import supplyChainReviewImg from '../assets/images/supply_chain_review_1798252487493.jpg';

interface LandingPageProps {
  onEnterSite: () => void;
}

type SectorFilter = 'all' | 'cold-chain' | 'manufacturing' | 'distribution';

interface CaseStudy {
  id: string;
  sector: Exclude<SectorFilter, 'all'>;
  sectorLabel: string;
  client: string;
  location: string;
  metric: string;
  metricLabel: string;
  timeframe: string;
  summary: string;
  outcome: string;
  featured?: boolean;
}

const CASE_STUDIES: CaseStudy[] = [
  {
    id: 'midwest-cold-storage',
    sector: 'cold-chain',
    sectorLabel: 'Cold Chain',
    client: 'Midwest Cold Storage Group',
    location: 'Milwaukee & Joliet',
    metric: '-22%',
    metricLabel: 'Dock-to-stock turnaround time',
    timeframe: '14-week engagement',
    summary:
      'Rebalanced inbound appointment windows and separated high-velocity pallet staging from long-term blast-freeze storage across three temperature-controlled depots.',
    outcome: 'Eliminated 340 monthly detention hours ahead of peak autumn shipping.',
    featured: true,
  },
  {
    id: 'kestrel-packaging',
    sector: 'manufacturing',
    sectorLabel: 'Light Manufacturing',
    client: 'Kestrel Corrugated & Packaging',
    location: 'Grand Rapids, MI',
    metric: '$1.8M',
    metricLabel: 'Annualized freight savings',
    timeframe: '12-month contract cycle',
    summary:
      'Audited 19 regional LTL and dedicated carrier agreements, consolidated overlapping Midwest lanes, and standardized fuel-surcharge schedules.',
    outcome: 'Reduced average cost per hundredweight by 11.4% without changing transit SLAs.',
  },
  {
    id: 'harborline-hardware',
    sector: 'distribution',
    sectorLabel: 'Regional Distribution',
    client: 'Harborline Industrial Supply',
    location: 'Columbus, OH',
    metric: '99.4%',
    metricLabel: 'Verified order pick accuracy',
    timeframe: '90-day floor rollout',
    summary:
      'Re-slotted 18,400 active SKUs by order velocity, introduced barcode verification at pack benches, and established daily ABC cycle counts.',
    outcome: 'Cut mis-shipped returns by 61% and trimmed evening shift overtime by 28%.',
  },
];

const ENGAGEMENT_PHASES = [
  {
    step: '01',
    duration: 'Weeks 1–2',
    title: 'On-Site Floor Diagnostic',
    detail:
      'Our partners walk your receiving docks, pick aisles, and dispatch desks alongside shift leads to measure actual cycle times and freight leakage.',
  },
  {
    step: '02',
    duration: 'Weeks 3–6',
    title: 'Rate & Workflow Modeling',
    detail:
      'We deliver a prioritized operating plan backed by lane-level carrier benchmarks, slotting maps, and staffing curves—with zero unnecessary software spend.',
  },
  {
    step: '03',
    duration: 'Weeks 7–12',
    title: 'Floor Rollout & Handover',
    detail:
      'We stay on site through carrier transitions and layout changes, training supervisors on weekly KPI scorecards so improvements hold after we leave.',
  },
];

function ResilientPhoto({
  src,
  alt,
  aspectClass,
  fallbackTitle,
  fallbackSubtitle,
}: {
  src: string;
  alt: string;
  aspectClass: string;
  fallbackTitle: string;
  fallbackSubtitle: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden rounded-xl border border-slate-200 bg-slate-100`}
    >
      {failed ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200/70">
          <Building2 className="w-8 h-8 text-slate-400 mb-3" aria-hidden="true" />
          <p className="font-display text-sm font-semibold text-slate-700">{fallbackTitle}</p>
          <p className="text-xs text-slate-500 mt-1">{fallbackSubtitle}</p>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      )}
    </div>
  );
}

export function LandingPage({ onEnterSite }: LandingPageProps) {
  const [activeSector, setActiveSector] = useState<SectorFilter>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalDialog, setLegalDialog] = useState<'privacy' | 'terms' | null>(null);

  // Contact form state
  const [fullName, setFullName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [company, setCompany] = useState('');
  const [scope, setScope] = useState('Warehouse Operations');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSubmitted, setFormSubmitted] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const logoTapRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });

  // Discreet keyboard shortcut (Shift + L) when not typing inside an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && legalDialog) {
        setLegalDialog(null);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (!isEditing && e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        onEnterSite();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalDialog, onEnterSite]);

  const scrollToSection = (sectionId: string, focusForm = false) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (focusForm) {
      window.setTimeout(() => {
        nameInputRef.current?.focus();
      }, 420);
    }
  };

  // Single click scrolls to top; 3 quick clicks on the wordmark discreetly open the hidden site
  const handleBrandClick = () => {
    const now = Date.now();
    if (now - logoTapRef.current.lastTap < 1100) {
      logoTapRef.current.count += 1;
    } else {
      logoTapRef.current.count = 1;
    }
    logoTapRef.current.lastTap = now;

    if (logoTapRef.current.count >= 3) {
      logoTapRef.current.count = 0;
      onEnterSite();
      return;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = workEmail.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid work email address.');
      return;
    }
    if (trimmedMessage.length < 10) {
      setFormError('Please include a brief summary of your facility or operational goals.');
      return;
    }

    setFormSubmitted(true);
  };

  const resetForm = () => {
    setFullName('');
    setWorkEmail('');
    setCompany('');
    setScope('Warehouse Operations');
    setMessage('');
    setFormError(null);
    setFormSubmitted(false);
  };

  const filteredStudies =
    activeSector === 'all'
      ? CASE_STUDIES
      : CASE_STUDIES.filter((study) => study.sector === activeSector);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A] antialiased selection:bg-[#1E3A5F] selection:text-white">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-[68px] flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={handleBrandClick}
            className="font-display text-lg font-bold tracking-[-0.02em] text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A5F] rounded"
          >
            Alder &amp; Finch
          </button>

          {/* Zone 2: 4 Clean Single-Line Navigation Links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => scrollToSection('services')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('case-studies')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
            >
              Case Studies
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('approach')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
            >
              Approach
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1"
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('contact', true)}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Request Assessment
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-2">
            {(
              [
                { id: 'services', label: 'Services' },
                { id: 'case-studies', label: 'Case Studies' },
                { id: 'approach', label: 'Approach' },
                { id: 'contact', label: 'Contact' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="block w-full text-left py-2 text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => scrollToSection('contact', true)}
              className="mt-2 w-full px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium cursor-pointer"
            >
              Request Assessment
            </button>
          </div>
        )}
      </header>

      <main>
        {/* 1. Hero Section — Proposition */}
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
                  Alder &amp; Finch audits warehouse workflows, carrier rate tables, and inventory
                  turns for mid-market distributors and light manufacturers across North America.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToSection('contact', true)}
                    className="px-5 py-3 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Schedule Discovery Call</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection('case-studies')}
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
                  src={heroAdvisoryImg}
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

        {/* 2. Capabilities Section — Asymmetric Bento Grid */}
        <section id="services" className="scroll-mt-20 py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Lead Asymmetric Card (7 cols) with Photo */}
              <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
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
                </div>
                <div className="sm:col-span-6">
                  <ResilientPhoto
                    src={warehouseOpsImg}
                    alt="Clean regional logistics warehouse with organized high-bay pallet racking and clear floor lanes"
                    aspectClass="aspect-[4/3]"
                    fallbackTitle="Regional Distribution Facility"
                    fallbackSubtitle="Warehouse workflow & pallet slotting"
                  />
                </div>
              </div>

              {/* Capability 02 (5 cols) */}
              <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                    02. Freight &amp; Carrier Benchmarking
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Line-by-line review of LTL, full-truckload, and parcel rate tariffs against
                    current regional benchmarks, paired with carrier RFP bid tables.
                  </p>
                </div>
                <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
                  Accessorial fee recovery &middot; Lane consolidation &middot; Fuel table audits
                </p>
              </div>

              {/* Capability 03 (5 cols) */}
              <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <h3 className="font-display text-xl font-bold text-slate-900 tracking-[-0.015em]">
                    03. Inventory Working-Capital Audits
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Recalibrating safety stock, reorder thresholds, and supplier lead-time buffers
                    to release tied-up working capital without increasing stockouts.
                  </p>
                </div>
                <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
                  ABC velocity tiering &middot; Slow-mover liquidation &middot; Cycle-count design
                </p>
              </div>

              {/* Capability 04 (7 cols) */}
              <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col justify-between space-y-5">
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
                <p className="text-xs text-slate-500 pt-3 border-t border-slate-100">
                  Cold-chain audit trails &middot; Shift handover checklists &middot; Safety reviews
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Proof of Impact / Case Studies */}
        <section
          id="case-studies"
          className="scroll-mt-20 bg-white border-y border-slate-200 py-16 sm:py-24"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <p className="text-sm font-medium text-[#1E3A5F]">Selected Engagements</p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                  Verified results across Midwest and Great Lakes facilities.
                </h2>
              </div>

              {/* Interactive Sector Filter */}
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
              {filteredStudies.map((study) => {
                const isLead = study.featured && activeSector === 'all';
                return (
                  <article
                    key={study.id}
                    className={`rounded-xl bg-[#F7F8FA] border border-slate-200 p-6 sm:p-8 flex flex-col justify-between gap-6 ${
                      isLead ? 'lg:col-span-12 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8' : 'lg:col-span-6'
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

                      <p className="text-xs font-medium text-slate-700 pt-3 border-t border-slate-200">
                        Outcome: {study.outcome}
                      </p>
                    </div>

                    {isLead && (
                      <div className="lg:col-span-5">
                        <ResilientPhoto
                          src={supplyChainReviewImg}
                          alt="Operations desk with printed logistics routing diagrams and carrier cost charts"
                          aspectClass="aspect-[4/3]"
                          fallbackTitle="Lane Routing & Audit Documentation"
                          fallbackSubtitle="Midwest Cold Storage Group review"
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Attributable Client Quote */}
            <div className="pt-8 border-t border-slate-200 max-w-3xl space-y-3">
              <blockquote className="text-base sm:text-lg text-slate-800 leading-relaxed font-medium">
                &ldquo;Alder &amp; Finch mapped every receiving bottleneck across our Joliet and
                Milwaukee docks in two weeks. We cut overtime hours by nearly a third before peak
                season without replacing our existing WMS.&rdquo;
              </blockquote>
              <p className="text-sm text-slate-500">
                Margaret Holloway &middot; VP of Operations, Midwest Cold Storage Group
              </p>
            </div>
          </div>
        </section>

        {/* 4. Approach / Engagement Rhythm */}
        <section id="approach" className="scroll-mt-20 py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-sm font-medium text-[#1E3A5F]">How We Work</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                A twelve-week cadence built for active warehouse teams.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-2">
              {ENGAGEMENT_PHASES.map((phase) => (
                <div
                  key={phase.step}
                  className="pt-6 border-t border-slate-300 space-y-3"
                >
                  <p className="text-xs font-mono text-slate-500 tabular-nums">
                    {phase.step} &middot; {phase.duration}
                  </p>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {phase.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{phase.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Contact / Assessment Request */}
        <section
          id="contact"
          className="scroll-mt-20 bg-white border-t border-slate-200 py-16 sm:py-24"
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
              <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                  <p className="text-sm font-medium text-[#1E3A5F]">Start a Conversation</p>
                  <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-slate-900 [text-wrap:balance]">
                    Request an initial facility assessment.
                  </h2>
                  <p className="text-[15px] text-slate-600 leading-relaxed">
                    Share basic details about your distribution footprint or freight spend. A
                    managing partner will respond within one business day to schedule a 30-minute
                    scoping call.
                  </p>
                </div>

                <div className="space-y-4 pt-4 border-t border-slate-200 text-sm text-slate-600">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-slate-900">Chicago Office</p>
                      <p>410 West Monroe Street, Suite 600, Chicago, IL 60606</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-slate-900">Advisory Desk</p>
                      <p>inquiries@alderfinchadvisory.com</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-xl bg-[#F7F8FA] border border-slate-200 p-6 sm:p-8">
                  {formSubmitted ? (
                    <div className="py-6 space-y-4">
                      <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                      </div>
                      <div className="space-y-1.5">
                        <h3 className="font-display text-xl font-bold text-slate-900">
                          Assessment inquiry received
                        </h3>
                        <p className="text-sm text-slate-600 leading-relaxed max-w-md">
                          Thank you, {fullName.trim()}. We have logged your request regarding{' '}
                          <span className="font-medium text-slate-800">{scope}</span> and will reply
                          to <span className="font-medium text-slate-800">{workEmail.trim()}</span>{' '}
                          within one business day.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={resetForm}
                        className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                      >
                        Send Another Inquiry
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleInquirySubmit} noValidate className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="af-full-name"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Full Name
                          </label>
                          <input
                            ref={nameInputRef}
                            id="af-full-name"
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Jordan Ellis"
                            required
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="af-work-email"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Work Email
                          </label>
                          <input
                            id="af-work-email"
                            type="email"
                            value={workEmail}
                            onChange={(e) => setWorkEmail(e.target.value)}
                            placeholder="j.ellis@company.com"
                            required
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="af-company"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Organization
                          </label>
                          <input
                            id="af-company"
                            type="text"
                            value={company}
                            onChange={(e) => setCompany(e.target.value)}
                            placeholder="Company name (optional)"
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="af-scope"
                            className="block text-xs font-semibold text-slate-700"
                          >
                            Primary Focus
                          </label>
                          <select
                            id="af-scope"
                            value={scope}
                            onChange={(e) => setScope(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15"
                          >
                            <option value="Warehouse Operations">Warehouse Operations</option>
                            <option value="Freight Benchmarking">Freight Benchmarking</option>
                            <option value="Inventory Audit">Inventory Working Capital</option>
                            <option value="Compliance & SOPs">Compliance &amp; SOPs</option>
                          </select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="af-message"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Operational Summary
                        </label>
                        <textarea
                          id="af-message"
                          rows={4}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Tell us about your facility count, current throughput challenges, or target timeframe."
                          required
                          className="w-full px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15 resize-y"
                        />
                      </div>

                      {formError && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {formError}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                        <p className="text-xs text-slate-500">
                          Confidential under our standard mutual NDA.
                        </p>
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Submit Inquiry
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 6. Quiet Footer */}
      <footer className="bg-[#F7F8FA] border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="font-display text-sm font-bold text-slate-900">
              Alder &amp; Finch Advisory LLC
            </p>
            <p className="text-xs text-slate-500">
              &copy; {new Date().getFullYear()} Alder &amp; Finch Advisory. All rights reserved.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('services')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Services
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('case-studies')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Case Studies
            </button>
            <button
              type="button"
              onClick={() => setLegalDialog('privacy')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setLegalDialog('terms')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={onEnterSite}
              className="text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              Client Portal
            </button>
          </div>
        </div>
      </footer>

      {/* Lightweight Legal Notice Modal (Privacy / Terms) */}
      {legalDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={legalDialog === 'privacy' ? 'Privacy Policy' : 'Terms of Engagement'}
          onClick={() => setLegalDialog(null)}
          className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-white border border-slate-200 p-6 sm:p-7 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {legalDialog === 'privacy' ? 'Privacy Policy' : 'Terms of Engagement'}
              </h2>
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                aria-label="Close notice"
                className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {legalDialog === 'privacy' ? (
              <p className="text-sm text-slate-600 leading-relaxed">
                Alder &amp; Finch Advisory LLC collects contact details submitted through our
                assessment form solely to respond to consulting inquiries. We do not sell, broker,
                or share prospect contact information with third-party advertisers.
              </p>
            ) : (
              <p className="text-sm text-slate-600 leading-relaxed">
                Material published on this site is provided for general informational purposes and
                does not constitute a binding advisory agreement. All facility audits and freight
                benchmarking engagements are governed by a signed Statement of Work and mutual NDA.
              </p>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                className="px-4 py-2 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
