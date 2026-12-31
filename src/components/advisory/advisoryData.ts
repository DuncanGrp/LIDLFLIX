export type AdvisoryRoute =
  | { page: 'home' }
  | { page: 'services'; focusSlug?: string }
  | { page: 'tools'; activeTool?: 'mortgage' | 'yield' }
  | { page: 'case-studies' }
  | { page: 'case-study-detail'; slug: string }
  | { page: 'insights' }
  | { page: 'insight-detail'; slug: string }
  | { page: 'about' }
  | { page: 'careers' }
  | { page: 'contact'; prefillScope?: string; prefillSummary?: string }
  | { page: 'portal' }
  | { page: 'privacy' }
  | { page: 'terms' };

export type AdvisoryPhotoKey =
  | 'heroOffice'
  | 'rowhouse'
  | 'livingRoom'
  | 'kitchen'
  | 'commercialCorner'
  | 'apartmentBuilding';

export type SectorFilter = 'all' | 'residential' | 'investment' | 'commercial';
export type InsightTopic = 'all' | 'mortgage' | 'selling' | 'investment' | 'market';

export interface AdvisoryService {
  slug: string;
  number: string;
  title: string;
  shortTitle: string;
  lead: string;
  description: string;
  typicalTimeline: string;
  idealFor: string;
  photoKey?: AdvisoryPhotoKey;
  photoCaption?: string;
  photoAlt?: string;
  highlights: string[];
  deliverables: string[];
  targetMetrics: Array<{ label: string; range: string }>;
}

export interface CaseStudyMetricRow {
  metric: string;
  baseline: string;
  postEngagement: string;
  change: string;
}

export interface CaseStudy {
  slug: string;
  sector: Exclude<SectorFilter, 'all'>;
  sectorLabel: string;
  client: string;
  location: string;
  metric: string;
  metricLabel: string;
  timeframe: string;
  publishedYear: string;
  facilityFootprint: string;
  summary: string;
  outcome: string;
  photoKey: AdvisoryPhotoKey;
  photoAlt: string;
  photoCaption: string;
  featured?: boolean;
  secondaryMetrics: Array<{ value: string; label: string }>;
  situation: string[];
  diagnosticFindings: string[];
  interventions: string[];
  auditTable: CaseStudyMetricRow[];
  quote: {
    text: string;
    author: string;
    role: string;
    organization: string;
  };
}

export interface InsightSection {
  heading: string;
  paragraphs: string[];
  checklist?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface InsightArticle {
  slug: string;
  topic: Exclude<InsightTopic, 'all'>;
  topicLabel: string;
  title: string;
  subtitle: string;
  publishedDate: string;
  readTime: string;
  authorName: string;
  authorRole: string;
  photoKey: AdvisoryPhotoKey;
  photoAlt: string;
  photoCaption: string;
  keyTakeaways: string[];
  sections: InsightSection[];
}

export interface PartnerProfile {
  id: string;
  initials: string;
  name: string;
  role: string;
  office: string;
  tenure: string;
  focus: string;
  bio: string;
  credentials: string;
}

export interface OpenRole {
  id: string;
  title: string;
  department: string;
  location: string;
  workModel: string;
  compensation: string;
  summary: string;
  responsibilities: string[];
  qualifications: string[];
}

export interface OfficeLocation {
  city: string;
  label: string;
  street: string;
  suite: string;
  cityStateZip: string;
  phone: string;
  email: string;
  hours: string;
  notes: string;
}

export const ENGAGEMENT_PHASES = [
  {
    step: '01',
    duration: 'Weeks 1–2',
    title: 'Consultation & Property Walkthrough',
    detail:
      'We walk your home or target neighborhood with you, review condition and comparable sales, and map a realistic price, budget, and timeline before any paperwork is signed.',
  },
  {
    step: '02',
    duration: 'Weeks 3–6',
    title: 'Strategy, Staging & Market Launch',
    detail:
      'Sellers receive a room-by-room prep plan, professional photography, and a pricing model built from live comps. Buyers get vetted matches, private tours, and pre-approved lending guidance.',
  },
  {
    step: '03',
    duration: 'Weeks 7–12',
    title: 'Negotiation, Inspection & Closing',
    detail:
      'We negotiate offers, coordinate attorneys, inspection replies, and appraisals, and track every deadline on a shared closing checklist so keys change hands on time.',
  },
];

export const ADVISORY_SERVICES: AdvisoryService[] = [
  {
    slug: 'buyer-representation',
    number: '01',
    title: 'Buyer Representation & Home Search',
    shortTitle: 'Buyer Advisory',
    lead: 'Find the right home without overpaying—guided from first tour through final walkthrough.',
    description:
      'Chicago’s market rewards buyers who are prepared before the first showing. We start with a clear budget and neighborhood fit review, tour only homes that match your criteria, and write offers backed by real comparable-sales data—not guesswork. From inspection negotiation to lender coordination, your agent is at every step with you.',
    typicalTimeline: '3–6 months typical search',
    idealFor: 'First-time buyers, move-up families, and relocating professionals',
    photoKey: 'livingRoom',
    photoCaption: 'Staged living rooms and pre-inspection walkthroughs help buyers see past cosmetic updates.',
    photoAlt: 'Bright staged living room with tall windows in a Chicago condo',
    highlights: ['Budget & pre-approval guidance', 'Curated private tours', 'Offer strategy'],
    deliverables: [
      'Neighborhood and school-fit shortlist matched to your budget and commute',
      'Daily MLS alerts filtered by our team so you see vetted homes first',
      'Comparable-sales offer analysis with escalation and contingency strategy',
      'Inspection walkthrough attendance, contractor referrals, and closing checklist',
    ],
    targetMetrics: [
      { label: 'Average purchase price vs. list', range: '2% – 5% under' },
      { label: 'Seller credits or closing costs negotiated', range: '$6K – $22K' },
      { label: 'Median search length', range: '45 – 90 days' },
    ],
  },
  {
    slug: 'seller-strategy',
    number: '02',
    title: 'Seller Strategy & Listing Representation',
    shortTitle: 'Seller Advisory',
    lead: 'Price it right, present it beautifully, and negotiate the strongest possible terms.',
    description:
      'Most sellers leave money on the table before the first showing—through pricing that follows Zestimates instead of real comps, rushed photography, or a launch timed to the wrong week. We build a pricing model from closed sales within a half-mile, prepare a prioritized prep list, and stage a coordinated launch that creates competition in the first ten days.',
    typicalTimeline: '30–45 days to close after offer',
    idealFor: 'Homeowners, estates, and sellers upgrading or relocating',
    photoKey: 'rowhouse',
    photoCaption: 'Exterior prep and twilight photography create a strong first impression on listing day.',
    photoAlt: 'Elegant Chicago greystone rowhouse on a tree-lined street at golden hour',
    highlights: ['Comp-backed pricing', 'Staging & photography', 'Launch-week negotiation'],
    deliverables: [
      'Half-mile closed-sales pricing model with three scenario strategies',
      'Room-by-room prep and staging plan with trusted painter, handyman, and staging referrals',
      'Professional photography, floor plans, and listing copy written in-house',
      'Offer matrix comparing price, financing, contingencies, and closing timelines',
    ],
    targetMetrics: [
      { label: 'Sale-to-list price ratio', range: '100% – 104%' },
      { label: 'Median days on market', range: '12 – 24 days' },
      { label: 'Net proceeds lift vs. off-market estimate', range: '3% – 6%' },
    ],
  },
  {
    slug: 'investment-property',
    number: '03',
    title: 'Investment Property & 1031 Exchange Advisory',
    shortTitle: 'Investment Advisory',
    lead: 'Underwrite multifamily, mixed-use, and rental purchases with real numbers, not listing hype.',
    description:
      'An investment purchase is only as good as its underwriting. We re-build rent rolls from actual leases, separate market rent from pro-forma optimism, stress-test expenses and vacancy, and model your return under realistic financing. For sellers of appreciated property, we coordinate 1031 exchange timelines with your CPA and qualified intermediary from day one.',
    typicalTimeline: '45–90 days including due diligence',
    idealFor: 'Individual investors, house hackers, and small multifamily buyers',
    photoKey: 'apartmentBuilding',
    photoCaption: 'Two- to six-unit Chicago buildings anchor most of our investment client portfolios.',
    photoAlt: 'Classic Chicago brick apartment building on a tree-lined street in Lakeview',
    highlights: ['Rent-roll audits', 'Cap-rate underwriting', '1031 exchange timelines'],
    deliverables: [
      'Deal memo with in-place vs. market rents, true operating expenses, and stabilized cap rate',
      'Financing scenarios comparing conventional, portfolio, and DSCR loan options',
      'Property condition and city compliance review with rough repair budgets',
      '1031 identification calendar and qualified intermediary coordination checklist',
    ],
    targetMetrics: [
      { label: 'Target stabilized cap rate', range: '5.5% – 7.5%' },
      { label: 'Cash-on-cash return after financing', range: '6% – 9%' },
      { label: 'Due diligence review window', range: '10 – 21 days' },
    ],
  },
  {
    slug: 'property-management',
    number: '04',
    title: 'Property Management & Leasing',
    shortTitle: 'Management & Leasing',
    lead: 'Keep units occupied, renters screened, and maintenance handled without the midnight phone calls.',
    description:
      'Vacancy and surprise repair bills erode returns faster than almost anything else. We handle marketing, showings, tenant screening, lease renewals, and vetted maintenance vendors on a simple monthly management fee. Owners receive a plain-English statement every month and a full year-end package for tax time.',
    typicalTimeline: 'Ongoing monthly management',
    idealFor: 'Small landlords, out-of-state owners, and investor clients',
    photoKey: 'kitchen',
    photoCaption: 'Renovated kitchens and fresh paint consistently shorten vacancy days between tenants.',
    photoAlt: 'Renovated modern kitchen with quartz island and navy cabinets in a Chicago condo',
    highlights: ['Tenant screening', '24/7 maintenance line', 'Transparent monthly statements'],
    deliverables: [
      'Professional listing syndication, showings, and same-day inquiry response',
      'Credit, income, and eviction-history screening with written approval criteria',
      'Vetted painter, plumber, and turnover vendor pricing with owner approval thresholds',
      'Monthly owner statement, reserve tracking, and year-end tax summary',
    ],
    targetMetrics: [
      { label: 'Average vacancy between tenants', range: '10 – 18 days' },
      { label: 'Tenant renewal rate', range: '78% – 88%' },
      { label: 'Maintenance response time', range: '24 – 48 hours' },
    ],
  },
];

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: 'lincoln-park-greystone',
    sector: 'residential',
    sectorLabel: 'Residential Sales',
    client: 'The Halsted Greystone',
    location: 'Lincoln Park, Chicago',
    metric: '+4.6%',
    metricLabel: 'Sale price above list',
    timeframe: '18-day listing campaign',
    publishedYear: '2025',
    facilityFootprint: '4-bed / 3.5-bath greystone · 3,200 sq ft',
    summary:
      'A tired but well-built greystone listed in a quiet October window. We staged the main living spaces, re-shot the exterior at dusk, and generated seven offers in the first weekend.',
    outcome: 'Closed at $1.12M—$49,000 over list—with a 30-day rent-back for the sellers.',
    photoKey: 'rowhouse',
    photoAlt: 'Elegant Chicago greystone rowhouse on a tree-lined street at golden hour',
    photoCaption: 'Exterior prep, fresh planters, and twilight photography keyed the launch weekend.',
    featured: true,
    secondaryMetrics: [
      { value: '7 offers', label: 'Written offers in first weekend' },
      { value: '6 days', label: 'Days on market to accepted offer' },
      { value: '$49K', label: 'Sale premium above list price' },
    ],
    situation: [
      'The owners had lived in the home for 14 years and were preparing to relocate. A previous agent had suggested listing as-is just after Thanksgiving with cell-phone photos and a price anchored to an online estimate that ignored the street’s recent renovation premiums.',
      'Cosmetic deferred maintenance—worn paint, dated light fixtures, and an overgrown front garden—made the home read poorly against nearby comparables on first glance.',
    ],
    diagnosticFindings: [
      'Three closed sales within two blocks in the prior 90 days set the pricing ceiling 4% above the automated estimate the previous agent used.',
      'The home’s two best features—original leaded-glass windows and a rare private side yard—were invisible in listing photos taken without staging or dusk lighting.',
      'Buyers consistently commented on the dated kitchen lighting and scuffed entry paint within the first thirty seconds of tours.',
    ],
    interventions: [
      'Completed a targeted $9,400 prep plan: fresh entry and kitchen paint, new fixtures, deep cleaning, and a landscaper refresh of the front yard.',
      'Staged the living and dining rooms with tailored neutral rental furniture and re-shot the exterior at golden hour.',
      'Launched Thursday morning with an offer review deadline set for Sunday evening to concentrate buyer attention.',
    ],
    auditTable: [
      { metric: 'Sale price vs. list price', baseline: '$1,049,000 list', postEngagement: '$1,120,000 sold', change: '+$71,000' },
      { metric: 'Days on market', baseline: '38 days (previous attempt)', postEngagement: '6 days', change: '-84%' },
      { metric: 'Written offers received', baseline: '0 offers', postEngagement: '7 offers', change: '7 written' },
      { metric: 'Pre-listing prep investment', baseline: '$0', postEngagement: '$9,400', change: '7.6x return' },
    ],
    quote: {
      text: 'Alder & Finch told us exactly what to fix and what to leave alone. The paint and staging cost less than ten thousand dollars and paid back almost eight times over at closing.',
      author: 'Margaret Holloway',
      role: 'Seller',
      organization: 'The Halsted Greystone',
    },
  },
  {
    slug: 'avondale-first-home',
    sector: 'residential',
    sectorLabel: 'Residential Sales',
    client: 'The Ramos Family',
    location: 'Avondale, Chicago',
    metric: '$22,400',
    metricLabel: 'Seller credits & closing costs covered',
    timeframe: '11-week buyer search',
    publishedYear: '2025',
    facilityFootprint: '3-bed bungalow · $465,000 purchase price',
    summary:
      'First-time buyers competing in a crowded price band. We negotiated a pre-inspection walkthrough, identified $19K of needed roof work, and structured credits to cover closing costs and repairs.',
    outcome: 'Closed under budget with 2.75% seller credits and a repaired roof before move-in.',
    photoKey: 'livingRoom',
    photoAlt: 'Bright staged living room with bay windows in a Chicago bungalow',
    photoCaption: 'A move-in ready bungalow with original woodwork won after a same-day pre-inspection strategy.',
    secondaryMetrics: [
      { value: '9 homes', label: 'Toured after screening 41 listings' },
      { value: '2.75%', label: 'Seller credits toward buyer costs' },
      { value: '$465K', label: 'Final contract price—$10K under budget' },
    ],
    situation: [
      'The Ramos family was relocating from a rental in Logan Square with a six-month window, a modest down payment, and a strict monthly payment ceiling. Every home they liked in their price band drew multiple offers within 48 hours.',
      'Their first solo offer attempt had been outbid by $35,000, leaving them discouraged and unsure whether more aggressive terms were the answer.',
    ],
    diagnosticFindings: [
      'Two matched lenders offered FHA and conventional options that let them restructure cash needs, covering closing costs through seller credits instead of draining savings.',
      'A pre-inspection on their favorite bungalow revealed a roof with five years remaining—a $19,000 future cost most competing buyers never discovered.',
      'Offer terms mattered more than raw price: a flexible closing date and strong lender letter solved the seller’s own timing problem.',
    ],
    interventions: [
      'Prepared a same-day offer using a pre-inspection contingency instead of a full inspection period, making it materially stronger.',
      'Negotiated 2.75% seller credits toward closing costs and an escrow holdback for the roof replacement.',
      'Coordinated lender, attorney, and inspector on a single timeline to close in 32 days.',
    ],
    auditTable: [
      { metric: 'Contract price vs. search budget', baseline: '$475,000 budget', postEngagement: '$465,000 contract', change: '-$10,000' },
      { metric: 'Seller credits toward buyer costs', baseline: '$0', postEngagement: '$12,788', change: '+2.75%' },
      { metric: 'Estimated roof replacement deferred', baseline: '$19,000 exposure', postEngagement: 'Escrow funded', change: 'Resolved' },
      { metric: 'Out-of-pocket cash at closing', baseline: '$41,000 estimate', postEngagement: '$18,600', change: '-55%' },
    ],
    quote: {
      text: 'We had been outbid once and almost gave up on buying this year. Our agent found the roof issue, turned it into a negotiating tool, and got the sellers to pay for it.',
      author: 'Elena Ramos',
      role: 'Buyer',
      organization: 'The Ramos Family',
    },
  },
  {
    slug: 'lakeview-six-flat',
    sector: 'investment',
    sectorLabel: 'Multifamily Investment',
    client: 'Northside Capital Partners',
    location: 'Lakeview, Chicago',
    metric: '7.1%',
    metricLabel: 'Stabilized cap rate',
    timeframe: '45-day due diligence & close',
    publishedYear: '2025',
    facilityFootprint: '6-unit walk-up · $1.85M acquisition',
    summary:
      'A 1920s six-flat with below-market rents and a tired common hallway. We rebuilt the rent roll from leases, validated market rents within three blocks, and closed while capturing a $340 rent increase per unit.',
    outcome: 'Stabilized 7.1% cap rate with all six units leased within 60 days post-close.',
    photoKey: 'apartmentBuilding',
    photoAlt: 'Classic Chicago brick apartment building with bay windows on a tree-lined street',
    photoCaption: 'Buyer’s rent roll reconstruction showed $2,100 in monthly upside hidden by stale leases.',
    secondaryMetrics: [
      { value: '7.1%', label: 'Stabilized cap rate' },
      { value: '6/6', label: 'Units leased within 60 days' },
      { value: '$340', label: 'Monthly rent increase per unit' },
    ],
    situation: [
      'The buyer group targeted stable two- to six-unit buildings in Lakeview and Lincoln Square. A six-flat near Belmont came to market with a broker pro-forma claiming market rents, a 6.4% cap rate, and “minimal deferred maintenance.”',
      'The listed rent roll hadn’t been updated in three years. Two long-term tenants were paying $650 below comparable units, and the hallway and boiler needed immediate attention.',
    ],
    diagnosticFindings: [
      'In-place rents averaged $1,410 against $1,750 market comps within a three-block radius, creating $24,480 of annual rent upside.',
      'The boiler was 22 years old with a $14,000 replacement estimate; the common hallway carpet and lighting needed $6,500.',
      'Two of six leases were month-to-month, allowing quiet relocations to start the first turnover wave immediately.',
    ],
    interventions: [
      'Submitted a data-backed offer at $1.85M—$75,000 below list—with a 21-day due diligence window and a repair credit for the hallway.',
      'Completed a full property inspection and boiler certification, negotiating a $9,000 seller credit toward the hallway refresh.',
      'Coordinated a light renovation of the hallways and phased renewal strategy to lift rents to $1,750 without a full vacancy.',
    ],
    auditTable: [
      { metric: 'Purchase price', baseline: '$1,925,000 list', postEngagement: '$1,850,000 closed', change: '-$75,000' },
      { metric: 'In-place rent per unit', baseline: '$1,410/mo', postEngagement: '$1,750/mo', change: '+24.1%' },
      { metric: 'Stabilized cap rate', baseline: '5.9% pro-forma', postEngagement: '7.1% actual', change: '+120 bps' },
      { metric: 'Hallway & boiler capital plan', baseline: '$20,500 estimate', postEngagement: '$11,500 spent', change: '-$9,000' },
    ],
    quote: {
      text: 'The broker’s pro-forma was optimistic, but Alder & Finch rebuilt every lease and showed us the real upside to the dollar. The rent increases landed exactly as modeled.',
      author: 'Raymond Delgado',
      role: 'Managing Partner',
      organization: 'Northside Capital Partners',
    },
  },
  {
    slug: 'wicker-park-corner',
    sector: 'commercial',
    sectorLabel: 'Commercial Mixed-Use',
    client: 'Wicker Park Retail Group',
    location: 'Wicker Park, Chicago',
    metric: '$1.4M',
    metricLabel: 'Value created through repositioning',
    timeframe: '90-day lease-up & repositioning',
    publishedYear: '2024',
    facilityFootprint: '4,800 sq ft retail + 6 apartments · Milwaukee Ave corner',
    summary:
      'A struggling corner mixed-use building with a dark storefront and scattered leases. We repositioned the retail space, standardized apartment leases, and refilled the corner at market rent.',
    outcome: 'Net operating income rose 38% within 12 months, appraised $1.4M above purchase.',
    photoKey: 'commercialCorner',
    photoAlt: 'Chicago brick mixed-use corner building with café storefront and apartments above',
    photoCaption: 'Storefront façade refresh and a coffee operator restored foot traffic to the Milwaukee Ave corner.',
    secondaryMetrics: [
      { value: '+38%', label: 'Net operating income growth' },
      { value: '$1.4M', label: 'Appraised value created' },
      { value: '100%', label: 'Retail occupied at market rent' },
    ],
    situation: [
      'The buyers acquired a 1970s mixed-use corner building with a vacant 1,600 sq ft storefront, a series of short-term tenants, and a patchwork of expiring apartment leases. The corner had lost its anchor café the year before.',
      'The previous owners had kept the storefront dark and advertised the apartments with generic yard signs, leaving the community facing façade at half its potential income.',
    ],
    diagnosticFindings: [
      'The corner storefront offered 1,600 sq ft with quick-service zoning and a patio opportunity—a fit for coffee, bakery, or casual dining operators.',
      'Residential rents trailed nearby renovations by 18% while apartment turnover averaged 14 months.',
      'The façade needed $28,000 in paint, lighting, and signage to reposition the building from “tired” to “local landmark.”',
    ],
    interventions: [
      'Prepared a lease-up package with architectural renderings, traffic counts, and demographic data to attract a boutique coffee operator.',
      'Refreshed the storefront façade and exterior lighting and repaired the entryway to reset the building’s curb appeal.',
      'Standardized residential leases to 12-month terms and coordinated a phased renewal program with modest unit refreshes.',
    ],
    auditTable: [
      { metric: 'Net operating income (annual)', baseline: '$162,000', postEngagement: '$224,000', change: '+38.3%' },
      { metric: 'Retail occupancy', baseline: '0% leased', postEngagement: '100% leased', change: 'Full' },
      { metric: 'Average residential rent', baseline: '$1,240/mo', postEngagement: '$1,510/mo', change: '+21.8%' },
      { metric: 'Appraised value (Year 1)', baseline: '$3.4M acquired', postEngagement: '$4.8M appraised', change: '+$1.4M' },
    ],
    quote: {
      text: 'Bringing a real operator into the corner transformed the whole block. Alder & Finch had the vision, the numbers, and the patience to get the deal done properly.',
      author: 'Denise Kowalczyk',
      role: 'Principal',
      organization: 'Wicker Park Retail Group',
    },
  },
  {
    slug: 'oak-park-portfolio',
    sector: 'residential',
    sectorLabel: 'Property Management',
    client: 'Maple & Euclid Portfolio',
    location: 'Oak Park, IL',
    metric: '96.4%',
    metricLabel: 'Average occupancy across 24 units',
    timeframe: '12-month management agreement',
    publishedYear: '2024',
    facilityFootprint: '24 residential units across 4 buildings',
    summary:
      'An out-of-state owner inherited four small buildings with scattered leases, two vacancies, and no maintenance records. We took over leasing, screening, and repairs on a single monthly fee.',
    outcome: 'Occupancy reached 96.4% in 90 days, with a 12-month renewal rate of 83%.',
    photoKey: 'kitchen',
    photoAlt: 'Renovated modern kitchen with quartz waterfall island and navy cabinets',
    photoCaption: 'A $4,200 kitchen refresh helped raise the average signed rent by $115 per unit.',
    secondaryMetrics: [
      { value: '96.4%', label: 'Portfolio occupancy at year one' },
      { value: '83%', label: 'Tenant renewal rate' },
      { value: '-22 days', label: 'Average vacancy vs. prior year' },
    ],
    situation: [
      'The inheriting family lived out of state and had inherited four buildings with no consistent leases, a mix of verbal rent agreements, and two vacant units. Maintenance requests were routed to a former owner who had passed away.',
      'They needed predictable statements and a tenant-facing system they themselves could answer to—without becoming landlords by accident.',
    ],
    diagnosticFindings: [
      'Two units sat vacant with listing photos from 2019 and outdated kitchen appliances that amplified affordability objections.',
      'Rent collection was ad hoc across four buildings with no consistent late-fee or lease-renewal policy.',
      'Maintenance spending had no vendor accountability and no reserve tracking, making annual budgeting impossible.',
    ],
    interventions: [
      'Listed both vacant units with new photography, fresh kitchen refreshes, and synchronized Saturday open houses across the portfolio.',
      'Implemented a standard lease, online rent payment, and a written screening standard applied consistently to all applicants.',
      'Built a vetted vendor roster with fixed-price repair tiers and funded a $2,000-per-building maintenance reserve.',
    ],
    auditTable: [
      { metric: 'Portfolio occupancy', baseline: '91.7% (two vacancies)', postEngagement: '96.4%', change: '+4.7 pts' },
      { metric: 'Average signed rent per unit', baseline: '$1,395/mo', postEngagement: '$1,510/mo', change: '+8.2%' },
      { metric: 'Average days vacant between tenants', baseline: '34 days', postEngagement: '12 days', change: '-65%' },
      { metric: 'Tenant renewal rate (12 mo.)', baseline: '57%', postEngagement: '83%', change: '+26 pts' },
    ],
    quote: {
      text: 'As an out-of-state owner, I needed an operator I could trust. The monthly statements are clear, repairs are handled, and occupancy is the strongest it has been in years.',
      author: 'Kenneth Okafor',
      role: 'Owner Representative',
      organization: 'Maple & Euclid Portfolio',
    },
  },
];

export const INSIGHT_ARTICLES: InsightArticle[] = [
  {
    slug: 'rate-buydowns-vs-price-cuts',
    topic: 'mortgage',
    topicLabel: 'Mortgage & Financing',
    title: 'Rate Buydowns vs. Price Cuts: What Actually Moves Buyers in 2026',
    subtitle:
      'A 1% rate reduction can offset a surprisingly small price cut. Here is the math sellers and buyers should run before negotiating.',
    publishedDate: 'November 18, 2025',
    readTime: '6 min read',
    authorName: 'Arthur Brennan',
    authorRole: 'Managing Broker · Chicago',
    photoKey: 'heroOffice',
    photoAlt: 'Real estate agents reviewing floor plans and financing terms around an oak conference table',
    photoCaption: 'Payment-first negotiations dominate buyer conversations in today’s higher-rate market.',
    keyTakeaways: [
      'On a $500,000 loan at 6.75%, a $10,000 price cut lowers the monthly payment by only about $62, while a 2-1 buydown can reduce it by $400 or more in year one.',
      'Sellers should compare the net cost of a rate buydown against a price reduction before choosing a counteroffer strategy.',
      'Buyers today are payment-conscious—listings with clear, transparent HOA and tax figures receive measurably more showings.',
    ],
    sections: [
      {
        heading: 'Buyers are shopping payments, not prices',
        paragraphs: [
          'With mortgage rates hovering in the mid-6% range, buyer behavior has shifted. In our showing data across Chicago neighborhoods, the first question is almost never “what did the sellers pay?”—it is “what is the monthly payment?” A house priced at $495,000 with a 6.5% rate can feel significantly more expensive than a similar $505,000 house where the seller offers credits or a temporary rate buydown.',
          'Understanding that psychology helps both sides negotiate smarter. Sellers with room to negotiate should model the cash cost of rate concessions versus a straight price cut—and buyers should bring a lender who can quote buydown options in writing.',
        ],
      },
      {
        heading: 'Payment impact of a price cut vs. a buydown',
        paragraphs: [
          'The table below compares strategies on a $500,000 purchase with a 10% down payment. Figures are illustrative and assume a 30-year fixed loan.',
        ],
        table: {
          headers: ['Lever', 'Cash Cost to Seller', 'Buyer Monthly Savings', 'Duration'],
          rows: [
            ['$10,000 price reduction', '$10,000', '~$62 / month', 'Full loan term'],
            ['2-1 rate buydown (year one)', '~$9,000', '~$415 / month', 'First 12 months'],
            ['1% permanent buydown (2/1/0 points)', '~$8,500', '~$310 / month', 'Full loan term'],
            ['Seller-paid closing costs', '~$9,000', '~$9,000 cash freed', 'One-time'],
          ],
        },
      },
      {
        heading: 'Four questions to ask before you counter',
        paragraphs: [
          'Before choosing between a price concession and a financing concession, run through this short list with your agent and lender:',
        ],
        checklist: [
          'How long will the buyer keep this loan? Buyers refinancing within 18 months gain less from a permanent buydown.',
          'Does the seller’s net after a buydown beat their net after a price reduction? Compare both on the closing statement.',
          'Will the home still appraise at the contract price? A buydown leaves the price intact, which can help appraisal comparables.',
          'Is the buy-side lender licensed in Illinois and able to issue a written closing disclosure accurately reflecting credits?',
        ],
      },
    ],
  },
  {
    slug: 'pre-listing-prep-roi',
    topic: 'selling',
    topicLabel: 'Selling Strategy',
    title: 'Pre-Listing Prep ROI: Which Projects Pay Back at the Closing Table',
    subtitle:
      'Not every renovation belongs before a sale. Here is where our sellers consistently earned the highest return per dollar spent.',
    publishedDate: 'October 29, 2025',
    readTime: '5 min read',
    authorName: 'Claire Takahashi',
    authorRole: 'Partner, Residential Sales · Chicago',
    photoKey: 'livingRoom',
    photoAlt: 'Bright staged living room with neutral furniture and hardwood floors',
    photoCaption: 'Paint, lighting, and staging typically deliver the strongest return per dollar before listing.',
    keyTakeaways: [
      'Painting, lighting updates, deep cleaning, and landscaping deliver the highest return per dollar for most Chicago sellers.',
      'Full kitchen and bath remodels rarely return their cost at closing and add months of delay.',
      'A room-by-room prep plan focused on the first thirty seconds of a tour outperforms scatter-shot upgrades.',
    ],
    sections: [
      {
        heading: 'The 80/20 of getting a home show-ready',
        paragraphs: [
          'Time and again, sellers ask whether to replace the kitchen before listing. Our answer is usually no—unless the kitchen is functionally broken. Buyers discount condition and reward care. A scuffed entry, dated brass fixtures, and overgrown front beds signal neglect far more loudly than a mid-grade countertop signals value.',
          'Instead, we focus sellers on the five projects that consistently produce the strongest return per dollar in Chicago’s row-house and condo stock: paint, lighting, hardware, cleaning, and staging.',
        ],
      },
      {
        heading: 'Observed returns from recent listings',
        paragraphs: [
          'Median prep spend and price effect observed across our last 40 residential listings:',
        ],
        table: {
          headers: ['Project', 'Typical Cost', 'Observed Impact', 'Recommendation'],
          rows: [
            ['Interior paint (neutral palette)', '$3,500 – $6,500', 'High—buyer first impression', 'Almost always'],
            ['Light fixture & hardware updates', '$900 – $2,200', 'High—modernizes dated rooms', 'Almost always'],
            ['Landscaping & front entry refresh', '$600 – $1,800', 'High—curb appeal', 'Almost always'],
            ['Professional staging (occupied)', '$1,500 – $3,500', 'Medium to high', 'When vacant or sparse'],
            ['Full kitchen remodel', '$28,000+', 'Low—rarely returns cost', 'Only if non-functional'],
          ],
        },
      },
      {
        heading: 'A two-week prep timeline that works',
        paragraphs: [
          'Most sellers can complete the highest-return prep in under three weeks without delaying their ideal launch window:',
        ],
        checklist: [
          'Week 1: declutter 30% of belongings, complete paint touch-ups, and replace dated light fixtures.',
          'Week 1: deep clean windows, grout, and appliances; schedule HVAC filter changes and bulb replacements.',
          'Week 2: refresh landscaping and entry, install staging furniture if needed, and photograph on a sunny morning.',
          'Week 2: final walkthrough with your agent to confirm every room reads bright, spacious, and cared-for.',
        ],
      },
    ],
  },
  {
    slug: 'chicago-cap-rate-bands',
    topic: 'investment',
    topicLabel: 'Investment',
    title: 'Reading Chicago Cap Rates: Yield Bands by Neighborhood',
    subtitle:
      'Cap rates vary by nearly two percentage points across the city. Here is how we underwrite yield band by band in 2026.',
    publishedDate: 'September 14, 2025',
    readTime: '5 min read',
    authorName: 'Priya Nair',
    authorRole: 'Partner, Investment & Commercial · Chicago',
    photoKey: 'apartmentBuilding',
    photoAlt: 'Classic Chicago brick apartment building with bay windows and limestone entry',
    photoCaption: 'Neighborhood yield bands help investors sanity-check broker pro-formas before touring.',
    keyTakeaways: [
      'Stabilized cap rates on two- to six-unit Chicago buildings generally range from about 4.8% in prime North Side neighborhoods to 7%+ on the South and West Sides.',
      'Every pro-forma should be re-underwritten using actual leases, not claimed market rents.',
      'Insurance and property tax increases—not rent growth—are the most common source of underwriting misses.',
    ],
    sections: [
      {
        heading: 'Why a single cap-rate benchmark misleads',
        paragraphs: [
          'Investors often ask for “the Chicago cap rate” as if the city were one market. In practice, a six-flat in Lakeview and a six-flat in Berwyn can differ by 200 basis points based on rent growth expectations, tenant demand, and building age.',
          'We track closed transactions and in-place underwriting across the neighborhoods our clients buy in, then triangulate each deal into a yield band before making an offer.',
        ],
      },
      {
        heading: 'Yield bands we underwrite to in 2026',
        paragraphs: [
          'Indicative stabilized cap-rate bands for 2–6 unit buildings, based on in-place rents and normalized expenses:',
        ],
        table: {
          headers: ['Neighborhood Cluster', 'Typical Cap Rate Band', 'Rent Growth Outlook', 'Underwriting Notes'],
          rows: [
            ['Lincoln Park / Lakeview', '4.8% – 5.8%', 'Moderate', 'Strong demand, tighter supply'],
            ['Logan Square / Avondale', '5.5% – 6.5%', 'Moderate–High', 'Renovation upside common'],
            ['Oak Park / Berwyn', '6.0% – 7.0%', 'Steady', 'Larger floorplans, stable tenants'],
            ['West Side / South Side', '6.8% – 8.0%', 'Variable', 'Verify collections and taxes carefully'],
          ],
        },
      },
      {
        heading: 'Three underwriting rules we never skip',
        paragraphs: [
          'Before writing an offer on any multifamily property, our team insists on:',
        ],
        checklist: [
          'Reconstruct gross scheduled income from signed leases, not broker pro-forma estimates.',
          'Stress-test insurance and property taxes using the last two actual bills plus a reasonable annual increase.',
          'Inspect mechanicals age—boilers, roofs, and electrical panels—and price their replacement into your offer.',
        ],
      },
    ],
  },
  {
    slug: 'spring-2026-inventory-outlook',
    topic: 'market',
    topicLabel: 'Market Trends',
    title: 'Spring 2026 Inventory Outlook: Why Prepared Sellers Hold the Leverage',
    subtitle:
      'Low inventory and aging homeowner tenure continue to squeeze available homes. Sellers who prepare early will capture the strongest offers.',
    publishedDate: 'August 4, 2025',
    readTime: '4 min read',
    authorName: 'Claire Takahashi',
    authorRole: 'Partner, Residential Sales · Chicago',
    photoKey: 'rowhouse',
    photoAlt: 'Chicago greystone rowhouse on a tree-lined street at golden hour',
    photoCaption: 'Well-prepared listings in move-in condition continue to attract multiple offers in spring.',
    keyTakeaways: [
      'Many homeowners remain locked into sub-4% rates, keeping available inventory tight across Chicago’s core neighborhoods.',
      'Move-in-ready homes are still drawing multiple offers within their first week on market.',
      'Sellers who prepare in February are positioned to list during the March–May demand peak.',
    ],
    sections: [
      {
        heading: 'The lock-in effect is not going away quickly',
        paragraphs: [
          'A large share of existing mortgages remain well below today’s rates. Moving means giving up that low payment, so many would-be sellers are choosing to stay put or renovate instead. The result is a persistent shortage of move-in-ready homes in Chicago’s most sought-after neighborhoods.',
          'For sellers who must move—relocations, growing families, estate sales—that shortage is a real advantage. Well-prepared listings continue to draw multiple showings in their first weekend and, when priced correctly, competitive offers.',
        ],
      },
      {
        heading: 'What buyers are competing for in spring 2026',
        paragraphs: [
          'Our showing data shows buyer attention concentrating in three areas:',
        ],
        checklist: [
          'Homes that are truly move-in ready—fresh paint, updated lighting, and clean mechanicals.',
          'Blocks within walking distance of parks, transit, and neighborhood retail corridors.',
          'Listings with transparent taxes, HOA documents, and pre-inspection reports available up front.',
        ],
      },
    ],
  },
];

export const PARTNERS: PartnerProfile[] = [
  {
    id: 'arthur-brennan',
    initials: 'AB',
    name: 'Arthur Brennan',
    role: 'Managing Broker & Co-Founder',
    office: 'Chicago, IL',
    tenure: 'Co-Founder · 19 years in Chicago real estate',
    focus: 'Listing strategy, luxury resale, managing broker compliance',
    bio: 'Before co-founding Alder & Finch in 2012, Arthur led a top-producing North Side sales team and built a reputation for disciplined, data-first pricing. As managing broker, he oversees every listing launch and personally handles complex resale and estate sales.',
    credentials: 'Illinois Managing Broker License · CRS, GRI · B.S. Finance, Purdue University',
  },
  {
    id: 'claire-takahashi',
    initials: 'CT',
    name: 'Claire Takahashi',
    role: 'Partner, Residential Sales & Staging',
    office: 'Chicago, IL',
    tenure: 'Co-Founder · 16 years in residential brokerage',
    focus: 'Buyer representation, staging, pricing strategy, first-time buyers',
    bio: 'Claire has guided hundreds of Chicago families through first purchases, upgrades, and relocations. She leads our staging and listing-prep program and is known for helping buyers see through cosmetic updates to the real bones of a home.',
    credentials: 'Illinois Broker License · Accredited Staging Professional · M.S. Real Estate, DePaul University',
  },
  {
    id: 'priya-nair',
    initials: 'PN',
    name: 'Priya Nair',
    role: 'Partner, Investment & Commercial',
    office: 'Chicago, IL',
    tenure: '14 years in multifamily & commercial brokerage',
    focus: 'Multifamily underwriting, 1031 exchanges, retail leasing, mixed-use repositioning',
    bio: 'Priya heads our investment practice, helping clients underwrite two- to six-unit buildings, mixed-use corners, and 1031 exchange timelines. She is known for rent-roll reconstruction that keeps pro-forma enthusiasm in check.',
    credentials: 'Illinois Broker License · CCIM · MBA, University of Chicago Booth',
  },
  {
    id: 'david-kowalski',
    initials: 'DK',
    name: 'David Kowalski',
    role: 'Principal, Property Management & Leasing',
    office: 'Oak Park, IL',
    tenure: '15 years in residential property management',
    focus: 'Portfolio management, tenant screening, maintenance vendor oversight',
    bio: 'David leads our West Suburban management practice, overseeing residential portfolios for local and out-of-state owners. His team handles leasing, screening, renewals, and maintenance with clear monthly reporting.',
    credentials: 'Illinois Leasing Agent & Broker License · CPM Candidate · B.S. Business, UW–Madison',
  },
];

export const OPEN_ROLES: OpenRole[] = [
  {
    id: 'senior-buyers-agent',
    title: "Senior Buyer's Agent",
    department: 'Residential Sales',
    location: 'Chicago, IL',
    workModel: 'Hybrid · local showings across Chicagoland',
    compensation: '$95,000 – $120,000 + commission split',
    summary:
      'Guide first-time and move-up buyers from pre-approval through closing, backed by our marketing team, lender partners, and listing pipeline.',
    responsibilities: [
      'Lead buyer consultations and neighborhood/budget planning sessions.',
      'Tour homes with clients and prepare comp-backed offer strategies.',
      'Coordinate inspections, attorneys, and lenders through closing.',
      'Maintain detailed CRM notes and post-closing follow-up touchpoints.',
    ],
    qualifications: [
      'Active Illinois real estate license with 3+ years of residential buyer experience.',
      'Strong local knowledge of Chicago neighborhoods and Chicagoland suburbs.',
      'Excellent communication—clear, patient, and fluent in the numbers.',
    ],
  },
  {
    id: 'investment-analyst',
    title: 'Investment Analyst',
    department: 'Investment & Commercial',
    location: 'Chicago, IL',
    workModel: 'Hybrid · 25% local property tours',
    compensation: '$105,000 – $128,000 + performance bonus',
    summary:
      'Build rent rolls, underwriting models, and deal memos for multifamily and mixed-use acquisitions alongside our investment partner.',
    responsibilities: [
      'Reconstruct rent rolls and operating statements from leases and tax bills.',
      'Build acquisition models covering cap rate, cash-on-cash, and DSCR scenarios.',
      'Produce investor-facing deal memos and property condition summaries.',
      'Track comparable sales and neighborhood yield bands across Chicago.',
    ],
    qualifications: [
      '2–5 years in real estate underwriting, commercial banking, or brokerage analytics.',
      'Advanced Excel modeling skills; comfort with messy leases and tax bills.',
      'Clear, jargon-free writing and presentation habits.',
    ],
  },
  {
    id: 'leasing-property-manager',
    title: 'Leasing & Property Manager',
    department: 'Property Management',
    location: 'Oak Park, IL',
    workModel: 'On-site · West Suburban portfolio travel',
    compensation: '$82,000 – $98,000 + performance bonus',
    summary:
      'Own the leasing and day-to-day management of a 60-unit residential portfolio across Oak Park and neighboring suburbs.',
    responsibilities: [
      'Market vacancies, coordinate showings, and screen applicants consistently.',
      'Manage lease renewals, rent collection follow-up, and owner reporting.',
      'Dispatch and verify maintenance vendors against fixed-price repair tiers.',
      'Conduct move-in and move-out inspections and manage security deposits.',
    ],
    qualifications: [
      '2+ years of residential property management or leasing experience.',
      'Illinois leasing license preferred (we will support licensing if needed).',
      'Calm, practical judgment with tenants, vendors, and owners.',
    ],
  },
];

export const OFFICES: OfficeLocation[] = [
  {
    city: 'Chicago',
    label: 'Headquarters',
    street: '410 West Monroe Street',
    suite: 'Suite 600',
    cityStateZip: 'Chicago, IL 60606',
    phone: '(312) 555-0194',
    email: 'inquiries@alderfinchrealty.com',
    hours: 'Monday – Friday · 8:30 a.m. – 6:00 p.m. CT',
    notes: 'Two blocks east of Union Station; consultations and listing meetings by appointment.',
  },
  {
    city: 'Oak Park',
    label: 'West Suburban Office',
    street: '114 North Oak Park Avenue',
    suite: 'Suite 210',
    cityStateZip: 'Oak Park, IL 60301',
    phone: '(708) 555-0162',
    email: 'west-suburban@alderfinchrealty.com',
    hours: 'Monday – Saturday · 9:00 a.m. – 5:00 p.m. CT',
    notes: 'Serving Oak Park, River Forest, Forest Park, Berwyn, and nearby suburbs.',
  },
];

export const CONTACT_FAQS = [
  {
    question: 'Do you practice dual agency if you represent both the buyer and the seller?',
    answer:
      'Rarely, and only with written informed consent from both sides. In most cases we refer one side to a trusted partner agent so each client gets undivided loyalty—and for listing clients we explain exactly how buyer-agent cooperation and compensation will be handled in writing.',
  },
  {
    question: 'How are commissions and fees structured?',
    answer:
      'Brokerage compensation is always negotiable and disclosed in writing before you sign anything. Listing agreements state our fee and any offer of cooperation to buyer agents up front. Management clients pay a simple monthly fee per unit with no hidden markup on maintenance.',
  },
  {
    question: 'How quickly can we list our home?',
    answer:
      'Most sellers are ready to launch 14 to 21 days after our initial walkthrough. That window covers paint and prep, photography, staging, and a pricing model built from closed sales within your immediate block.',
  },
  {
    question: 'Which areas do you serve?',
    answer:
      'Our residential and investment teams cover Chicago and the inner suburbs—Lincoln Park, Lakeview, Logan Square, Avondale, Wicker Park, and surrounding neighborhoods—along with Oak Park, River Forest, Forest Park, and Berwyn from our West Suburban office.',
  },
  {
    question: 'Can you help with a 1031 exchange or an investment purchase?',
    answer:
      'Yes. Our investment team coordinates 1031 timelines with your CPA and qualified intermediary from the first showing, re-underwrites every rent roll, and models realistic financing scenarios before you make an offer.',
  },
];

export function getAdvisoryDocumentTitle(route: AdvisoryRoute): string {
  switch (route.page) {
    case 'home':
      return 'Alder & Finch Realty — Chicago Real Estate Brokerage';
    case 'services':
      return 'Services — Alder & Finch Realty';
    case 'tools':
      return 'Mortgage & Rental Yield Calculators — Alder & Finch Realty';
    case 'case-studies':
      return 'Recent Closings & Case Studies — Alder & Finch Realty';
    case 'case-study-detail': {
      const match = CASE_STUDIES.find((c) => c.slug === route.slug);
      return match
        ? `${match.client} Case Study — Alder & Finch Realty`
        : 'Case Study — Alder & Finch Realty';
    }
    case 'insights':
      return 'Market Insights — Alder & Finch Realty';
    case 'insight-detail': {
      const match = INSIGHT_ARTICLES.find((a) => a.slug === route.slug);
      return match
        ? `${match.title} — Alder & Finch Realty`
        : 'Market Insight — Alder & Finch Realty';
    }
    case 'about':
      return 'About & Team — Alder & Finch Realty';
    case 'careers':
      return 'Careers — Alder & Finch Realty';
    case 'contact':
      return 'Book a Consultation — Alder & Finch Realty';
    case 'portal':
      return 'Client Portal — Alder & Finch Realty';
    case 'privacy':
      return 'Privacy Policy — Alder & Finch Realty';
    case 'terms':
      return 'Terms of Engagement — Alder & Finch Realty';
  }
}

export function advisoryRouteToHash(route: AdvisoryRoute): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'services':
      return route.focusSlug ? `#/services?practice=${encodeURIComponent(route.focusSlug)}` : '#/services';
    case 'tools':
      return route.activeTool ? `#/tools?model=${encodeURIComponent(route.activeTool)}` : '#/tools';
    case 'case-studies':
      return '#/case-studies';
    case 'case-study-detail':
      return `#/case-studies/${encodeURIComponent(route.slug)}`;
    case 'insights':
      return '#/insights';
    case 'insight-detail':
      return `#/insights/${encodeURIComponent(route.slug)}`;
    case 'about':
      return '#/about';
    case 'careers':
      return '#/careers';
    case 'contact':
      return '#/contact';
    case 'portal':
      return '#/portal';
    case 'privacy':
      return '#/privacy';
    case 'terms':
      return '#/terms';
  }
}

export function parsePathnameToAdvisoryRoute(
  pathname: string,
  params: URLSearchParams
): AdvisoryRoute | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';

  if (normalized === '/' || normalized === '') {
    return { page: 'home' };
  }
  if (normalized === '/services') {
    const focusSlug = params.get('practice')?.trim() || undefined;
    return { page: 'services', focusSlug };
  }
  if (normalized === '/tools') {
    const rawModel = params.get('model')?.trim();
    const activeTool = rawModel === 'yield' ? 'yield' : rawModel === 'mortgage' ? 'mortgage' : undefined;
    return { page: 'tools', activeTool };
  }
  if (normalized === '/case-studies') {
    return { page: 'case-studies' };
  }
  const caseStudyMatch = normalized.match(/^\/case-studies\/([a-z0-9-]+)$/);
  if (caseStudyMatch) {
    return { page: 'case-study-detail', slug: caseStudyMatch[1] };
  }
  if (normalized === '/insights') {
    return { page: 'insights' };
  }
  const insightMatch = normalized.match(/^\/insights\/([a-z0-9-]+)$/);
  if (insightMatch) {
    return { page: 'insight-detail', slug: insightMatch[1] };
  }
  if (normalized === '/about') {
    return { page: 'about' };
  }
  if (normalized === '/careers') {
    return { page: 'careers' };
  }
  if (normalized === '/contact') {
    return { page: 'contact' };
  }
  if (normalized === '/portal') {
    return { page: 'portal' };
  }
  if (normalized === '/privacy') {
    return { page: 'privacy' };
  }
  if (normalized === '/terms') {
    return { page: 'terms' };
  }

  return null;
}
