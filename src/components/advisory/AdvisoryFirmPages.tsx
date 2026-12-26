import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Lock,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import {
  CONTACT_FAQS,
  OFFICES,
  OPEN_ROLES,
  PARTNERS,
  type AdvisoryRoute,
} from './advisoryData';
import { ResilientPhoto } from './AdvisoryShared';

/* ============================================================================
   1. ABOUT & LEADERSHIP VIEW
   ============================================================================ */

export function AdvisoryAboutView({
  onNavigate,
}: {
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  return (
    <>
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-sm font-medium text-[#1E3A5F]">About Alder &amp; Finch</p>
            <h1 className="font-display text-[clamp(2rem,3.5vw,3.1rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 [text-wrap:balance]">
              An independent advisory firm led by former warehouse and freight operators.
            </h1>
            <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed">
              Founded in Chicago in 2018, Alder &amp; Finch works exclusively with mid-market
              distributors, cold-chain operators, and regional manufacturers. We stay small by
              design so every facility audit is led on site by a partner—never handed off to junior
              generalists after a pitch meeting.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'contact' })}
                className="px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Speak With a Partner</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'careers' })}
                className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
              >
                Open Roles
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-2.5">
            <ResilientPhoto
              photoKey="heroStudio"
              alt="Alder and Finch advisory partners reviewing regional facility plans in Chicago"
              aspectClass="aspect-[16/9]"
              fallbackTitle="West Monroe Office"
              fallbackSubtitle="Chicago Headquarters"
            />
            <p className="text-xs text-slate-500">
              Alder &amp; Finch headquarters at 410 West Monroe Street, Chicago.
            </p>
          </div>
        </div>
      </section>

      {/* Track Record Strip */}
      <section className="py-12 border-b border-slate-200 bg-[#F7F8FA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-1">
            <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">42</p>
            <p className="text-xs sm:text-sm text-slate-600">Facilities audited since 2018</p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">$38M+</p>
            <p className="text-xs sm:text-sm text-slate-600">
              Documented freight &amp; labor savings
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">14</p>
            <p className="text-xs sm:text-sm text-slate-600">Midwest &amp; North American states</p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">0%</p>
            <p className="text-xs sm:text-sm text-slate-600">
              Vendor or carrier referral commissions
            </p>
          </div>
        </div>
      </section>

      {/* Operating Principles */}
      <section className="py-16 sm:py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-sm font-medium text-[#1E3A5F]">Operating Principles</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-[-0.02em]">
              Three standards that govern every engagement.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="pt-5 border-t border-slate-300 space-y-2.5">
              <p className="text-xs font-mono text-slate-500">01</p>
              <h3 className="font-display text-lg font-bold text-slate-900">Floor Before Slides</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                We measure real dock dwell, walk pick aisles alongside second-shift leads, and audit
                raw shipment invoices before proposing a single operational change.
              </p>
            </div>
            <div className="pt-5 border-t border-slate-300 space-y-2.5">
              <p className="text-xs font-mono text-slate-500">02</p>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Strict Vendor Independence
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                We take zero compensation from WMS software publishers, automation vendors, or
                freight brokers. When your current system can do the job, we tell you to keep it.
              </p>
            </div>
            <div className="pt-5 border-t border-slate-300 space-y-2.5">
              <p className="text-xs font-mono text-slate-500">03</p>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Built for Handover
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every scorecard, rate table, and laminated SOP is designed so your own supervisors
                and traffic managers sustain the gains long after week twelve.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Partners Directory */}
      <section className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-sm font-medium text-[#1E3A5F]">Leadership</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-[-0.02em]">
              Partners &amp; Principals
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {PARTNERS.map((partner) => (
              <article
                key={partner.id}
                className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-4"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-lg bg-[#1E3A5F] text-white font-display font-bold text-base flex items-center justify-center shrink-0">
                    {partner.initials}
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      {partner.name}
                    </h3>
                    <p className="text-sm font-medium text-[#1E3A5F]">{partner.role}</p>
                    <p className="text-xs text-slate-500">
                      {partner.office} &middot; {partner.tenure}
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">{partner.bio}</p>

                <div className="pt-3 border-t border-slate-100 space-y-1 text-xs">
                  <p className="text-slate-700">
                    <span className="font-semibold text-slate-900">Practice Focus:</span>{' '}
                    {partner.focus}
                  </p>
                  <p className="text-slate-500">{partner.credentials}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================================================================
   2. CAREERS VIEW
   ============================================================================ */

export function AdvisoryCareersView({
  onNavigate,
}: {
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const [expandedRoleId, setExpandedRoleId] = useState<string>(OPEN_ROLES[0].id);
  const [selectedRoleTitle, setSelectedRoleTitle] = useState<string>(OPEN_ROLES[0].title);
  const [applicantName, setApplicantName] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  const [applicantLinkedin, setApplicantLinkedin] = useState('');
  const [applicantNote, setApplicantNote] = useState('');
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySubmitted, setApplySubmitted] = useState(false);

  const formRef = useRef<HTMLDivElement>(null);

  const handleStartApplication = (roleTitle: string) => {
    setSelectedRoleTitle(roleTitle);
    setApplySubmitted(false);
    setApplyError(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitApplication = (e: React.FormEvent) => {
    e.preventDefault();
    setApplyError(null);
    if (applicantName.trim().length < 2) {
      setApplyError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail.trim())) {
      setApplyError('Please enter a valid email address.');
      return;
    }
    if (applicantNote.trim().length < 15) {
      setApplyError('Please share a short summary of your operations or analytics background.');
      return;
    }
    setApplySubmitted(true);
  };

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
          <p className="text-sm font-medium text-[#1E3A5F]">Careers at Alder &amp; Finch</p>
          <h1 className="font-display text-[clamp(2rem,3.5vw,3.1rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Work directly on real distribution floors, not in slide factories.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            We hire industrial engineers, transportation analysts, and former DC supervisors who
            prefer measurable field results over corporate theater. Regional travel stays within the
            Midwest—home every Thursday evening.
          </p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Current Openings ({OPEN_ROLES.length})
            </h2>

            {OPEN_ROLES.map((role) => {
              const isOpen = expandedRoleId === role.id;
              return (
                <article
                  key={role.id}
                  className="rounded-xl bg-white border border-slate-200 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedRoleId(isOpen ? '' : role.id)}
                    className="w-full p-6 text-left flex items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-500">
                        {role.department} &middot; {role.location} &middot; {role.workModel}
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900">{role.title}</h3>
                      <p className="text-xs font-mono text-[#1E3A5F] tabular-nums">
                        {role.compensation}
                      </p>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-500 shrink-0 mt-1 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-6 pt-2 border-t border-slate-100 space-y-5 text-sm text-slate-600">
                      <p className="leading-relaxed">{role.summary}</p>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-900">Key Responsibilities</p>
                        <ul className="space-y-1.5">
                          {role.responsibilities.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <span className="text-[#1E3A5F] font-mono text-xs mt-1">&mdash;</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-900">Qualifications</p>
                        <ul className="space-y-1.5">
                          {role.qualifications.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <CheckCircle2
                                className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => handleStartApplication(role.title)}
                          className="px-4 py-2 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Apply for This Role
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <div ref={formRef} className="lg:col-span-5 scroll-mt-24">
            <div className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Submit Candidate Introduction
                </h2>
                <p className="text-xs text-slate-500">
                  Reviewed directly by Arthur Brennan and Claire Takahashi.
                </p>
              </div>

              {applySubmitted ? (
                <div className="py-4 space-y-4">
                  <CheckCircle2 className="w-8 h-8 text-emerald-700" aria-hidden="true" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Application received
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Thank you, {applicantName.trim()}. We have recorded your interest in{' '}
                      <span className="font-medium text-slate-900">{selectedRoleTitle}</span> and
                      will follow up at{' '}
                      <span className="font-medium text-slate-900">{applicantEmail.trim()}</span> if
                      there is a fit for an introductory partner call.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setApplicantName('');
                      setApplicantEmail('');
                      setApplicantLinkedin('');
                      setApplicantNote('');
                      setApplySubmitted(false);
                    }}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Submit Another Application
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitApplication} noValidate className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="car-role" className="block text-xs font-semibold text-slate-700">
                      Position
                    </label>
                    <select
                      id="car-role"
                      value={selectedRoleTitle}
                      onChange={(e) => setSelectedRoleTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
                    >
                      {OPEN_ROLES.map((r) => (
                        <option key={r.id} value={r.title}>
                          {r.title}
                        </option>
                      ))}
                      <option value="General Advisory Inquiry">General Advisory Inquiry</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="car-name" className="block text-xs font-semibold text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="car-name"
                      type="text"
                      value={applicantName}
                      onChange={(e) => setApplicantName(e.target.value)}
                      placeholder="Morgan Reyes"
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="car-email"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Email Address
                    </label>
                    <input
                      id="car-email"
                      type="email"
                      value={applicantEmail}
                      onChange={(e) => setApplicantEmail(e.target.value)}
                      placeholder="morgan.reyes@example.com"
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="car-linkedin"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      LinkedIn or Portfolio URL (optional)
                    </label>
                    <input
                      id="car-linkedin"
                      type="url"
                      value={applicantLinkedin}
                      onChange={(e) => setApplicantLinkedin(e.target.value)}
                      placeholder="https://linkedin.com/in/..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="car-note" className="block text-xs font-semibold text-slate-700">
                      Background Summary
                    </label>
                    <textarea
                      id="car-note"
                      rows={4}
                      value={applicantNote}
                      onChange={(e) => setApplicantNote(e.target.value)}
                      placeholder="Briefly describe your warehouse, freight, or supply chain experience."
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F] resize-y"
                    />
                  </div>

                  {applyError && (
                    <p role="alert" className="text-xs font-medium text-red-700">
                      {applyError}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Send Introduction
                  </button>
                </form>
              )}

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                Looking for client advisory instead?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'contact' })}
                  className="font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
                >
                  Contact our advisory desk
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================================================================
   3. CONTACT & FACILITY ASSESSMENT VIEW
   ============================================================================ */

export function AdvisoryContactView({
  prefillScope,
  prefillSummary,
}: {
  prefillScope?: string;
  prefillSummary?: string;
}) {
  const [fullName, setFullName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [company, setCompany] = useState('');
  const [scope, setScope] = useState(prefillScope || 'Warehouse Operations');
  const [message, setMessage] = useState(prefillSummary || '');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (prefillScope) setScope(prefillScope);
    if (prefillSummary) setMessage(prefillSummary);
  }, [prefillScope, prefillSummary]);

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(workEmail.trim())) {
      setFormError('Please enter a valid work email address.');
      return;
    }
    if (message.trim().length < 10) {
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
    window.setTimeout(() => nameInputRef.current?.focus(), 50);
  };

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
          <p className="text-sm font-medium text-[#1E3A5F]">Contact &amp; Scoping</p>
          <h1 className="font-display text-[clamp(2rem,3.5vw,3.1rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Request an initial facility assessment.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            Share basic details about your distribution footprint or freight spend. A managing
            partner will reply within one business day to schedule a 30-minute scoping call.
          </p>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Inquiry Form */}
          <div className="lg:col-span-7">
            <div className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8">
              {formSubmitted ? (
                <div className="py-6 space-y-4">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      Assessment inquiry received
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed max-w-md">
                      Thank you, {fullName.trim()}. We have logged your request regarding{' '}
                      <span className="font-medium text-slate-800">{scope}</span> and will reply to{' '}
                      <span className="font-medium text-slate-800">{workEmail.trim()}</span> within
                      one business day.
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
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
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
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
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
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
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
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#1E3A5F]"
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
                      rows={5}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your facility count, current throughput challenges, or target timeframe."
                      required
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F] resize-y"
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

          {/* Office Cards */}
          <div className="lg:col-span-5 space-y-5">
            {OFFICES.map((office) => (
              <div
                key={office.city}
                className="rounded-xl bg-white border border-slate-200 p-6 space-y-3"
              >
                <p className="text-xs font-medium text-[#1E3A5F]">{office.label}</p>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {office.city} Office
                </h2>
                <div className="space-y-2 text-sm text-slate-600">
                  <p className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#1E3A5F] mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                      {office.street}, {office.suite}
                      <br />
                      {office.cityStateZip}
                    </span>
                  </p>
                  <p className="flex items-center gap-2.5 font-mono text-xs tabular-nums">
                    <Phone className="w-4 h-4 text-[#1E3A5F] shrink-0" aria-hidden="true" />
                    <span>{office.phone}</span>
                  </p>
                  <p className="flex items-center gap-2.5 text-xs">
                    <Mail className="w-4 h-4 text-[#1E3A5F] shrink-0" aria-hidden="true" />
                    <span>{office.email}</span>
                  </p>
                </div>
                <p className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                  {office.hours} &middot; {office.notes}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Engagement FAQ */}
      <section className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-8">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#1E3A5F]">Common Questions</p>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              How engagements work in practice.
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {CONTACT_FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                    className="w-full py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-900">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-slate-600 leading-relaxed max-w-3xl">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

/* ============================================================================
   4. CLIENT ENGAGEMENT PORTAL VIEW (REALISTIC CORPORATE SIGN-IN)
   ============================================================================ */

export function AdvisoryPortalView({
  onNavigate,
}: {
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const [clientEmail, setClientEmail] = useState('');
  const [engagementCode, setEngagementCode] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())) {
      setStatusMessage('Please enter your assigned corporate email address.');
      return;
    }
    if (engagementCode.trim().length < 6) {
      setStatusMessage('Please enter the engagement workspace code issued by your partner.');
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      setStatusMessage(
        'Engagement code or corporate email was not recognized for an active data room. Contact your managing partner or inquiries@alderfinchadvisory.com for credential assistance.'
      );
    }, 350);
  };

  return (
    <section className="py-16 sm:py-24">
      <div className="max-w-lg mx-auto px-5 sm:px-8">
        <div className="rounded-xl bg-white border border-slate-200 p-7 sm:p-9 space-y-6">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-[#F1F5F9] border border-slate-200 flex items-center justify-center">
              <Lock className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Client Engagement Portal
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in to access active freight audit workbooks, weekly slotting trackers, and
              signed NDA project files.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="portal-email" className="block text-xs font-semibold text-slate-700">
                Corporate Email
              </label>
              <input
                id="portal-email"
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="name@company.com"
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="portal-code" className="block text-xs font-semibold text-slate-700">
                Engagement Code
              </label>
              <input
                id="portal-code"
                type="text"
                value={engagementCode}
                onChange={(e) => setEngagementCode(e.target.value.toUpperCase())}
                placeholder="AF-2026-XXXX"
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            {statusMessage && (
              <p
                role="alert"
                className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 leading-relaxed"
              >
                {statusMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Verifying Workspace...' : 'Continue to Data Room'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4 text-xs text-slate-500">
            <span>Protected under client mutual NDA</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Request Access
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================================================================
   5. LEGAL PAGES (PRIVACY POLICY & TERMS OF ENGAGEMENT)
   ============================================================================ */

export function AdvisoryLegalView({
  kind,
  onNavigate,
}: {
  kind: 'privacy' | 'terms';
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const isPrivacy = kind === 'privacy';

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-12 sm:py-16">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 space-y-3">
          <p className="text-xs font-medium text-slate-500">
            Alder &amp; Finch Advisory LLC &middot; Updated January 2026
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-[-0.02em]">
            {isPrivacy ? 'Privacy Policy' : 'Terms of Engagement'}
          </h1>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="max-w-3xl mx-auto px-5 sm:px-8 space-y-8 text-[15px] text-slate-700 leading-[1.75]">
          {isPrivacy ? (
            <>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  1. Information We Collect
                </h2>
                <p>
                  Alder &amp; Finch Advisory LLC collects contact details voluntarily submitted
                  through our facility assessment form, candidate inquiry form, and quarterly
                  benchmarking briefing signup—including your name, corporate email address,
                  organization name, and operational inquiry summary.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  2. How We Use Prospect &amp; Client Information
                </h2>
                <p>
                  Submitted details are used solely to respond to consulting inquiries, execute
                  mutual non-disclosure agreements, evaluate candidate applications, and distribute
                  requested quarterly field notes. We do not sell, broker, or share contact lists
                  with third-party advertisers, software publishers, or freight brokers.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  3. Operational Data Confidentiality
                </h2>
                <p>
                  All carrier invoices, SKU velocity exports, and facility floor plans shared during
                  active engagements are stored in access-controlled project rooms governed by a
                  signed mutual NDA and destroyed or returned upon client request following handover.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  4. Privacy Inquiries
                </h2>
                <p>
                  To request removal of contact records or ask questions regarding data handling,
                  write to inquiries@alderfinchadvisory.com or Alder &amp; Finch Advisory LLC, 410
                  West Monroe Street, Suite 600, Chicago, IL 60606.
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  1. Informational Materials
                </h2>
                <p>
                  Case studies, benchmark tables, scope estimator outputs, and field notes published
                  on this website are provided for general informational purposes only and do not
                  constitute a binding consulting proposal, financial guarantee, or engineering
                  certification.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  2. Written Statements of Work
                </h2>
                <p>
                  All warehouse diagnostics, freight RFP management, inventory audits, and SOP
                  documentation engagements are governed exclusively by a mutually executed Master
                  Services Agreement, Statement of Work, and Mutual Non-Disclosure Agreement.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  3. Vendor Independence
                </h2>
                <p>
                  Alder &amp; Finch Advisory LLC operates as an independent advisory practice and
                  accepts no commissions, referral fees, or rebates from logistics carriers,
                  warehouse management software providers, or material-handling equipment vendors.
                </p>
              </div>
            </>
          )}

          <div className="pt-6 border-t border-slate-200 flex items-center gap-4 text-sm">
            <button
              type="button"
              onClick={() => onNavigate({ page: isPrivacy ? 'terms' : 'privacy' })}
              className="font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
            >
              Read {isPrivacy ? 'Terms of Engagement' : 'Privacy Policy'}
            </button>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              Contact Advisory Desk
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
