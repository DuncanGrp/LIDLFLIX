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
              An independent Chicago brokerage led by career agents and property operators.
            </h1>
            <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed">
              Founded in Chicago in 2012, Alder &amp; Finch represents buyers, sellers, investors,
              and property owners across the city and West Suburbs. We stay intentionally small so
              every client works directly with a broker—never handed to a call center after the
              first meeting.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'contact' })}
                className="px-5 py-2.5 rounded-lg bg-[#1E3A5F] hover:bg-[#162C49] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>Book a Consultation</span>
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
              photoKey="heroOffice"
              alt="Alder and Finch real estate brokers reviewing listing plans in Chicago"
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
            <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">250+</p>
            <p className="text-xs sm:text-sm text-slate-600">Homes &amp; units closed since 2012</p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">$185M+</p>
            <p className="text-xs sm:text-sm text-slate-600">
              Closed sales &amp; lease volume
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">12</p>
            <p className="text-xs sm:text-sm text-slate-600">Neighborhoods &amp; suburbs served</p>
          </div>
          <div className="space-y-1">
            <p className="font-mono text-3xl font-semibold text-[#1E3A5F] tabular-nums">98%</p>
            <p className="text-xs sm:text-sm text-slate-600">
              Clients who would refer a friend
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
              Three standards that govern every relationship.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="pt-5 border-t border-slate-300 space-y-2.5">
              <p className="text-xs font-mono text-slate-500">01</p>
              <h3 className="font-display text-lg font-bold text-slate-900">Walk the Property First</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                We tour every home with you, read every lease and tax bill, and price from closed
                sales within blocks before recommending a move.
              </p>
            </div>
            <div className="pt-5 border-t border-slate-300 space-y-2.5">
              <p className="text-xs font-mono text-slate-500">02</p>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Client-First, Always Disclosed
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Compensation is negotiable and explained in writing before you sign. We take no
                referral fees from lenders, inspectors, or contractors.
              </p>
            </div>
            <div className="pt-5 border-t border-slate-300 space-y-2.5">
              <p className="text-xs font-mono text-slate-500">03</p>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Built for Closing Day
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every checklist, offer matrix, and disclosure is built so nothing slips between
                accepted offer and keys in hand.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Partners Directory */}
      <section className="py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-10">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-sm font-medium text-[#1E3A5F]">Our Team</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-[-0.02em]">
              Brokers &amp; Principals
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
                    <span className="font-semibold text-slate-900">Focus:</span>{' '}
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
      setApplyError('Please share a short summary of your real estate or analytics background.');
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
            Join a brokerage that values local expertise over cold calls.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            We hire licensed agents, investment analysts, and property managers who know their
            neighborhoods and explain the numbers plainly. Our agents stay local—showing across
            Chicago and the West Suburbs, home for dinner.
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
                      <option value="General Brokerage Inquiry">General Brokerage Inquiry</option>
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
                      placeholder="Briefly describe your real estate, brokerage, or property management experience."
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
                Looking for help buying or selling?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'contact' })}
                  className="font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
                >
                  Contact our client team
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
   3. CONTACT & CONSULTATION VIEW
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
  const [scope, setScope] = useState(prefillScope || 'Buyer Representation');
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
      setFormError('Please include a brief summary of your property or real estate goals.');
      return;
    }

    setFormSubmitted(true);
  };

  const resetForm = () => {
    setFullName('');
    setWorkEmail('');
    setCompany('');
    setScope('Buyer Representation');
    setMessage('');
    setFormError(null);
    setFormSubmitted(false);
    window.setTimeout(() => nameInputRef.current?.focus(), 50);
  };

  return (
    <>
      <section className="bg-white border-b border-slate-200 py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-5">
          <p className="text-sm font-medium text-[#1E3A5F]">Contact &amp; Consultations</p>
          <h1 className="font-display text-[clamp(2rem,3.5vw,3.1rem)] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900 max-w-3xl [text-wrap:balance]">
            Book a buyer, seller, or investor consultation.
          </h1>
          <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-2xl">
            Share a little about your property, timeline, or budget. A broker will reply within one
            business day to schedule a 30-minute consultation—by phone, video, or at the listing.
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
                      Consultation request received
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
                        Email Address
                      </label>
                      <input
                        id="af-work-email"
                        type="email"
                        value={workEmail}
                        onChange={(e) => setWorkEmail(e.target.value)}
                        placeholder="jordan@example.com"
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
                        Current Neighborhood (optional)
                      </label>
                      <input
                        id="af-company"
                        type="text"
                        value={company}
                        onChange={(e) => setCompany(e.target.value)}
                        placeholder="e.g. Lincoln Park or Oak Park"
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
                        <option value="Buyer Representation">Buyer Representation</option>
                        <option value="Seller Strategy">Seller Strategy</option>
                        <option value="Investment Advisory">Investment Advisory</option>
                        <option value="Property Management">Property Management &amp; Leasing</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="af-message"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      How Can We Help?
                    </label>
                    <textarea
                      id="af-message"
                      rows={5}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about the property, your timeline, budget, and what you want to achieve."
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
                      No obligation. Your inquiry stays confidential.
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

      {/* Consultation FAQ */}
      <section className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 space-y-8">
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#1E3A5F]">Common Questions</p>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Answers to common questions.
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
   4. CLIENT PORTAL VIEW (PRIVATE CLIENT FILE SIGN-IN)
   ============================================================================ */

export function AdvisoryPortalView({
  onNavigate,
}: {
  onNavigate: (next: AdvisoryRoute) => void;
}) {
  const [clientEmail, setClientEmail] = useState('');
  const [fileCode, setFileCode] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())) {
      setStatusMessage('Please enter the email address on file with your broker.');
      return;
    }
    if (fileCode.trim().length < 6) {
      setStatusMessage('Please enter the client file code provided by your broker.');
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      setSubmitting(false);
      setStatusMessage(
        'File code or email was not recognized for an active client file. Contact your broker or inquiries@alderfinchrealty.com for access assistance.'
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
              Client Portal
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Sign in to view active listing documents, offer summaries, closing checklists, and
              lease files shared with you.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="portal-email" className="block text-xs font-semibold text-slate-700">
                Email Address
              </label>
              <input
                id="portal-email"
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="name@example.com"
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F7F8FA] border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="portal-code" className="block text-xs font-semibold text-slate-700">
                Client File Code
              </label>
              <input
                id="portal-code"
                type="text"
                value={fileCode}
                onChange={(e) => setFileCode(e.target.value.toUpperCase())}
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
              {submitting ? 'Verifying File...' : 'Continue to Client File'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4 text-xs text-slate-500">
            <span>Private client documents</span>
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
            Alder &amp; Finch Realty LLC &middot; Updated January 2026
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-[-0.02em]">
            {isPrivacy ? 'Privacy Policy' : 'Terms of Use'}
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
                  Alder &amp; Finch Realty LLC collects contact details voluntarily submitted
                  through our consultation form, candidate inquiry form, and quarterly market
                  dispatch signup—including your name, email address, property address or
                  neighborhood of interest, and the summary of your inquiry.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  2. How We Use Client Information
                </h2>
                <p>
                  Submitted details are used solely to respond to buyer, seller, and investor
                  inquiries, prepare listing or property review materials, evaluate candidate
                  applications, and distribute requested market updates. We do not sell or share
                  contact lists with third-party advertisers.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  3. Client File Confidentiality
                </h2>
                <p>
                  Documents shared during an active transaction—including offer terms,
                  pre-approval letters, inspection reports, and leases—are stored in
                  access-controlled client files, retained in accordance with Illinois brokerage
                  record-keeping requirements, and shared only with the parties needed to close.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  4. Privacy Inquiries
                </h2>
                <p>
                  To request removal of contact records or ask questions regarding data handling,
                  write to inquiries@alderfinchrealty.com or Alder &amp; Finch Realty LLC, 410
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
                  Recent closing summaries, market insights, mortgage and rental yield calculator
                  outputs, and seller planning estimates published on this website are provided for
                  general informational purposes only and do not constitute a loan commitment,
                  appraisal, legal or tax advice, or investment guarantee.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  2. Written Brokerage Agreements
                </h2>
                <p>
                  Buyer representation, seller listing, investment advisory, and property
                  management services are governed exclusively by a written brokerage agreement
                  and Illinois agency disclosures signed before representation begins. Commission
                  terms are negotiable and stated in writing.
                </p>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  3. Equal Housing Opportunity
                </h2>
                <p>
                  Alder &amp; Finch Realty LLC is an Equal Housing Opportunity brokerage and
                  accepts no referral fees from lenders, inspectors, or contractors. Listings are
                  subject to prior sale, change of price, or withdrawal without notice.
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
              Read {isPrivacy ? 'Terms of Use' : 'Privacy Policy'}
            </button>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              Contact Our Team
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
