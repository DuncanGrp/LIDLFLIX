export type AdvisoryRoute =
  | { page: 'home' }
  | { page: 'services'; focusSlug?: string }
  | { page: 'tools'; activeTool?: 'freight' | 'warehouse' }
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
  | 'heroStudio'
  | 'warehouseOps'
  | 'supplyChainReview'
  | 'coldChainDepot'
  | 'freightCorridor';

export type SectorFilter = 'all' | 'cold-chain' | 'manufacturing' | 'distribution';
export type InsightTopic = 'all' | 'freight' | 'warehouse' | 'inventory' | 'cold-chain';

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
    title: 'On-Site Floor Diagnostic',
    detail:
      'Our partners walk your receiving docks, pick aisles, and dispatch desks alongside shift leads to measure actual cycle times, labor utilization, and freight leakage.',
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

export const ADVISORY_SERVICES: AdvisoryService[] = [
  {
    slug: 'warehouse-workflow',
    number: '01',
    title: 'Warehouse Workflow & Slotting',
    shortTitle: 'Warehouse Operations',
    lead: 'Compress pick paths, balance dock scheduling, and remove evening-shift bottlenecks without replacing your existing WMS.',
    description:
      'Most regional distribution centers lose 18% to 30% of paid floor hours to poor SKU placement, unpaced receiving appointments, and congested pack stations. We spend the first ten days on your floor timing real movements, then re-slot inventory and rebalance shift handoffs using the racking and systems you already own.',
    typicalTimeline: '8–12 weeks',
    idealFor: 'Distribution centers from 40,000 to 450,000 sq ft',
    photoKey: 'warehouseOps',
    photoCaption: 'High-bay velocity re-slotting and clear staging lanes across regional Midwest depots.',
    photoAlt: 'Clean regional logistics warehouse with organized high-bay pallet racking and clear floor lanes',
    highlights: ['Pick-path compression', 'Receiving cadence', 'Pack-station layout'],
    deliverables: [
      'SKU velocity heat map and golden-zone re-slotting plan',
      'Inbound dock appointment matrix by carrier type and pallet count',
      'Pack-bench ergonomics, scan-verification flow, and staging lane markings',
      'Supervisor shift-start huddle board and weekly labor-to-line scorecard',
    ],
    targetMetrics: [
      { label: 'Forklift & picker travel reduction', range: '18% – 28%' },
      { label: 'Dock-to-stock cycle improvement', range: '20% – 35%' },
      { label: 'Order pick accuracy post-rollout', range: '99.2% – 99.6%' },
    ],
  },
  {
    slug: 'freight-benchmarking',
    number: '02',
    title: 'Freight & Carrier Benchmarking',
    shortTitle: 'Freight Benchmarking',
    lead: 'Audit LTL, truckload, and parcel tariffs line-by-line against verified Midwest and national lane rates.',
    description:
      'Carrier agreements drift quietly over multi-year renewals through compounded general rate increases, unmonitored accessorial fees, and outdated fuel tables. We rebuild your last 12 months of freight invoices at the shipment level, run structured carrier RFPs, and negotiate clean, auditable rate sheets.',
    typicalTimeline: '6–10 weeks',
    idealFor: 'Shippers spending $3M to $45M annually on freight',
    photoKey: 'freightCorridor',
    photoCaption: 'Regional carrier consolidation and lane-level tariff audits across Great Lakes corridors.',
    photoAlt: 'Organized Midwest regional freight distribution terminal with white semi-trailers docked cleanly at concrete bays',
    highlights: ['Accessorial fee recovery', 'Lane consolidation', 'Fuel table audits'],
    deliverables: [
      '12-month invoice-level freight spend cube and accessorial leakage audit',
      'Normalized carrier RFP bid package with blind benchmark comparison',
      'Detention, liftgate, and re-weigh dispute recovery playbook',
      'Monthly freight-per-hundredweight dashboard for finance and dispatch',
    ],
    targetMetrics: [
      { label: 'Annualized LTL & TL rate reduction', range: '7% – 13%' },
      { label: 'Unbilled detention & accessorial cut', range: '35% – 55%' },
      { label: 'Typical fee payback window', range: '4 – 7 months' },
    ],
  },
  {
    slug: 'inventory-working-capital',
    number: '03',
    title: 'Inventory Working-Capital Audits',
    shortTitle: 'Inventory Audit',
    lead: 'Release cash trapped in slow-moving stock while improving fill rates on high-velocity core SKUs.',
    description:
      'Static min/max reorder settings leave distributors simultaneously overstocked on slow-moving parts and expediting A-items every Friday afternoon. We segment every SKU by demand variability and supplier lead-time drift, recalibrating safety stock and cycle-count discipline.',
    typicalTimeline: '8–10 weeks',
    idealFor: 'Multi-SKU distributors carrying 3,000 to 60,000 active items',
    photoKey: 'supplyChainReview',
    photoCaption: 'SKU velocity stratification and reorder buffer modeling prepared for quarterly leadership reviews.',
    photoAlt: 'Operations desk with printed logistics routing diagrams and carrier cost charts',
    highlights: ['ABC velocity tiering', 'Slow-mover liquidation', 'Cycle-count design'],
    deliverables: [
      'ABC/XYZ SKU segmentation separating predictable runners from erratic tail items',
      'Updated reorder points and safety-stock buffers calibrated to real supplier lead times',
      'Dead-stock and excess-inventory disposition schedule by warehouse location',
      'Daily ABC cycle-count calendar replacing disruptive annual wall-to-wall counts',
    ],
    targetMetrics: [
      { label: 'Working capital released in 6 months', range: '10% – 18%' },
      { label: 'Emergency expedite freight reduction', range: '40% – 65%' },
      { label: 'A-item order fill rate', range: '98.5%+' },
    ],
  },
  {
    slug: 'compliance-sops',
    number: '04',
    title: 'Floor Compliance & SOP Documentation',
    shortTitle: 'Compliance & SOPs',
    lead: 'Practical, visual operating standards for cold-chain integrity, safety readiness, and shift handovers.',
    description:
      'Three-ring binders sitting in a branch manager’s office do not prevent temperature excursions or OSHA citations. We write concise, station-level standard operating procedures built with your floor leads—short enough to train a new hire in one shift and specific enough to satisfy customer audits.',
    typicalTimeline: '4–8 weeks',
    idealFor: 'Cold-chain facilities, foodservice depots, and multi-shift plants',
    photoKey: 'coldChainDepot',
    photoCaption: 'Temperature-controlled dock staging and verified chain-of-custody handover protocols.',
    photoAlt: 'Modern regional cold-chain logistics loading bay with neatly staged wrapped pallets and stainless steel dock doors',
    highlights: ['Cold-chain audit trails', 'Shift handover checklists', 'Safety reviews'],
    deliverables: [
      'Laminated station SOPs for receiving, putaway, picking, and outbound staging',
      'Cold-chain pulp-temperature and door-open excursion escalation protocols',
      'Supervisor shift-change handover ledger and daily forklift readiness checks',
      'Mock customer-audit and OSHA walkthrough readiness scorecard',
    ],
    targetMetrics: [
      { label: 'New-hire floor onboarding time', range: '-30% – -45%' },
      { label: 'Temperature & claims discrepancy rate', range: '-50%+' },
      { label: 'Customer audit readiness score', range: '96% – 100%' },
    ],
  },
];

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: 'midwest-cold-storage',
    sector: 'cold-chain',
    sectorLabel: 'Cold Chain',
    client: 'Midwest Cold Storage Group',
    location: 'Milwaukee & Joliet',
    metric: '-22%',
    metricLabel: 'Dock-to-stock turnaround time',
    timeframe: '14-week engagement',
    publishedYear: '2025',
    facilityFootprint: '3 temperature-controlled depots · 310,000 sq ft combined',
    summary:
      'Rebalanced inbound appointment windows and separated high-velocity pallet staging from long-term blast-freeze storage across three temperature-controlled depots.',
    outcome: 'Eliminated 340 monthly detention hours ahead of peak autumn shipping.',
    photoKey: 'coldChainDepot',
    photoAlt: 'Temperature-controlled regional cold-chain loading bay with neatly staged wrapped pallets',
    photoCaption: 'Joliet cold-dock staging lanes redesigned to separate cross-dock freight from reserve freezer putaway.',
    featured: true,
    secondaryMetrics: [
      { value: '340 hrs', label: 'Monthly carrier detention eliminated' },
      { value: '-31%', label: 'Peak-season evening shift overtime' },
      { value: '$0', label: 'New WMS license spend required' },
    ],
    situation: [
      'Midwest Cold Storage Group operates three refrigerated and blast-freeze facilities serving regional protein, dairy, and produce shippers along the I-94 corridor. Following two years of volume growth, morning receiving congestion regularly backed trailers onto access roads by 9:30 a.m.',
      'Carrier detention bills had climbed past $48,000 per month, while freezer reach-truck operators spent nearly a third of each shift moving reserve pallets out of the way to reach fast-turning cross-dock loads.',
    ],
    diagnosticFindings: [
      '64% of weekly inbound volume was scheduled inside a four-hour window between 6:00 a.m. and 10:00 a.m. with no distinction between single-SKU full truckloads and 24-pallet mixed loads.',
      'Fast-moving seasonal SKUs were slotted across four separate freezer bays rather than near dock doors 18 through 25, adding 1.9 minutes of cold-aisle travel per pallet.',
      'Shift handoffs between first and second shift lacked a standard staging tally, leaving afternoon crews spending 35 minutes auditing partially checked inbound loads.',
    ],
    interventions: [
      'Introduced a tiered dock-appointment schedule splitting live-unload mixed pallets from drop-trailer full loads and shifting 28% of bulk reserve arrivals to afternoon windows.',
      'Dedicated six high-bay cold staging lanes near docks 20–25 exclusively for 48-hour cross-dock velocity SKUs, backed by simple floor-painted buffer zones.',
      'Implemented a one-page laminated shift-handover ledger and 15-minute dock-door variance check owned by lead receivers.',
    ],
    auditTable: [
      { metric: 'Average dock-to-stock turnaround', baseline: '4.6 hours', postEngagement: '3.6 hours', change: '-21.7%' },
      { metric: 'Monthly carrier detention hours', baseline: '485 hours', postEngagement: '145 hours', change: '-70.1%' },
      { metric: 'Evening shift overtime (peak Q3)', baseline: '1,120 hrs/mo', postEngagement: '772 hrs/mo', change: '-31.1%' },
      { metric: 'Inbound pulp-temp audit compliance', baseline: '91.4%', postEngagement: '99.2%', change: '+7.8 pts' },
    ],
    quote: {
      text: 'Alder & Finch mapped every receiving bottleneck across our Joliet and Milwaukee docks in two weeks. We cut overtime hours by nearly a third before peak season without replacing our existing WMS.',
      author: 'Margaret Holloway',
      role: 'VP of Operations',
      organization: 'Midwest Cold Storage Group',
    },
  },
  {
    slug: 'kestrel-packaging',
    sector: 'manufacturing',
    sectorLabel: 'Light Manufacturing',
    client: 'Kestrel Corrugated & Packaging',
    location: 'Grand Rapids, MI',
    metric: '$1.8M',
    metricLabel: 'Annualized freight savings',
    timeframe: '12-month contract cycle',
    publishedYear: '2025',
    facilityFootprint: '2 converting plants · $15.8M annual outbound freight',
    summary:
      'Audited 19 regional LTL and dedicated carrier agreements, consolidated overlapping Midwest lanes, and standardized fuel-surcharge schedules.',
    outcome: 'Reduced average cost per hundredweight by 11.4% without changing transit SLAs.',
    photoKey: 'freightCorridor',
    photoAlt: 'Regional freight distribution terminal with white semi-trailers docked at loading bays',
    photoCaption: 'Consolidated Midwest truckload and LTL carrier pool serving Grand Rapids and northern Indiana.',
    secondaryMetrics: [
      { value: '-11.4%', label: 'Average cost per hundredweight' },
      { value: '19 → 7', label: 'Core regional carriers consolidated' },
      { value: '98.7%', label: 'On-time delivery held post-transition' },
    ],
    situation: [
      'Kestrel Corrugated & Packaging ships custom corrugated cartons and retail displays from two West Michigan plants to food and industrial buyers across nine states. Over five years of plant-level carrier additions, Kestrel had accumulated 19 separate freight contracts with inconsistent fuel tables and heavy spot-market spillover.',
      'Finance saw outbound freight climb from 6.1% to 8.4% of net sales, yet plant dispatchers lacked lane-level benchmarks to challenge annual rate increases.',
    ],
    diagnosticFindings: [
      'Twelve overlapping Michigan-to-Illinois and Michigan-to-Ohio lanes were split among six LTL carriers, forfeiting volume tier discounts and causing partial-cube dedicated runs.',
      'Legacy fuel surcharge tables indexed 4.2 percentage points above current DOE Midwest diesel benchmarks on four key carriers.',
      'Re-weigh and liftgate accessorial charges accounted for $214,000 annually, 41% of which lacked signed delivery-receipt verification.',
    ],
    interventions: [
      'Normalized 14,600 historical bills of lading into a clean lane-and-weight cube and executed a disciplined two-round regional RFP across 11 pre-vetted asset carriers.',
      'Converted three fragmented multi-stop LTL corridors into scheduled twice-weekly milk-run truckloads serving Chicago and Indianapolis buyers.',
      'Standardized a single DOE-indexed fuel schedule across all seven awarded contracts and instituted weekly pre-payment invoice audits for accessorial charges.',
    ],
    auditTable: [
      { metric: 'Annualized outbound freight spend', baseline: '$15.84M', postEngagement: '$14.03M', change: '-$1.81M' },
      { metric: 'Average LTL cost per CWT', baseline: '$24.85', postEngagement: '$22.02', change: '-11.4%' },
      { metric: 'Unverified accessorial charges / yr', baseline: '$214,000', postEngagement: '$68,000', change: '-68.2%' },
      { metric: 'On-time customer delivery rate', baseline: '98.4%', postEngagement: '98.7%', change: '+0.3 pts' },
    ],
    quote: {
      text: 'Instead of handing us a slide deck of theory, Alder & Finch sat with our traffic manager through every carrier negotiation. The savings hit our P&L in the very first month of the new rate sheets.',
      author: 'Thomas Lindholm',
      role: 'Chief Financial Officer',
      organization: 'Kestrel Corrugated & Packaging',
    },
  },
  {
    slug: 'harborline-hardware',
    sector: 'distribution',
    sectorLabel: 'Regional Distribution',
    client: 'Harborline Industrial Supply',
    location: 'Columbus, OH',
    metric: '99.4%',
    metricLabel: 'Verified order pick accuracy',
    timeframe: '90-day floor rollout',
    publishedYear: '2025',
    facilityFootprint: '1 master DC · 18,400 active SKUs · 145,000 sq ft',
    summary:
      'Re-slotted 18,400 active SKUs by order velocity, introduced barcode verification at pack benches, and established daily ABC cycle counts.',
    outcome: 'Cut mis-shipped returns by 61% and trimmed evening shift overtime by 28%.',
    photoKey: 'warehouseOps',
    photoAlt: 'Clean regional logistics warehouse with organized high-bay pallet racking',
    photoCaption: 'Fast-moving fastener and MRO pick modules relocated within 60 feet of outbound pack benches.',
    secondaryMetrics: [
      { value: '-61%', label: 'Mis-shipped customer return claims' },
      { value: '-28%', label: 'Evening shift overtime hours' },
      { value: '18,400', label: 'Active SKUs velocity-tiered' },
    ],
    situation: [
      'Harborline Industrial Supply fulfills next-day MRO, fastener, and safety equipment orders for contractors and manufacturing plants across Ohio, Kentucky, and western Pennsylvania. Rapid catalog expansion had left SKUs stored wherever an empty bin existed.',
      'Order pickers averaged 7.4 miles of walking per shift, while mis-picks on visually similar fittings were costing Harborline more than $310,000 a year in return freight and replacement rush shipments.',
    ],
    diagnosticFindings: [
      'The top 9% of SKUs generated 68% of daily order lines, yet only a third of those items were stored in waist-high forward pick locations.',
      'Packers relied on visual part-number checks without barcode scan confirmation, allowing substitute bin picks to reach outbound parcel carriers.',
      'Annual wall-to-wall physical inventory shut shipping down for two full days while still leaving mid-year bin accuracy below 92%.',
    ],
    interventions: [
      'Consolidated top 1,650 A-velocity SKUs into two dedicated forward pick corridors immediately adjacent to packing stations, cutting average pick travel by 34%.',
      'Added low-cost USB barcode scan verification at all 12 pack benches tied directly to Harborline’s existing ERP packing screen.',
      'Replaced annual shutdown counts with a 25-minute daily ABC cycle-count routine targeting A-items monthly and reconciling root causes weekly.',
    ],
    auditTable: [
      { metric: 'Verified order pick accuracy', baseline: '97.9%', postEngagement: '99.4%', change: '+1.5 pts' },
      { metric: 'Mis-shipped return volume / quarter', baseline: '412 orders', postEngagement: '161 orders', change: '-60.9%' },
      { metric: 'Lines picked per labor hour', baseline: '34.2 lines', postEngagement: '44.8 lines', change: '+31.0%' },
      { metric: 'Bin-level inventory accuracy', baseline: '91.8%', postEngagement: '98.9%', change: '+7.1 pts' },
    ],
    quote: {
      text: 'Our floor leads actually helped design the new pick lanes alongside Alder & Finch. Morale went up as soon as the walking distance dropped, and our error rate fell faster than anyone expected.',
      author: 'Denise Kowalczyk',
      role: 'Director of Distribution',
      organization: 'Harborline Industrial Supply',
    },
  },
  {
    slug: 'prairie-valley-foodservice',
    sector: 'cold-chain',
    sectorLabel: 'Cold Chain',
    client: 'Prairie Valley Foodservice',
    location: 'Des Moines, IA',
    metric: '$2.3M',
    metricLabel: 'Working capital released',
    timeframe: '16-week inventory reset',
    publishedYear: '2024',
    facilityFootprint: '2 regional foodservice branches · 6,800 dry & chilled SKUs',
    summary:
      'Recalibrated chilled and dry reorder buffers by seasonal demand variability, reducing spoilage write-offs and freeing $2.3M in excess safety stock.',
    outcome: 'Cut short-dated product spoilage by 44% while raising A-item fill rates to 98.9%.',
    photoKey: 'supplyChainReview',
    photoAlt: 'Operations review desk with printed inventory models and routing sheets',
    photoCaption: 'Weekly replenishment buffer review comparing supplier lead-time drift across 6,800 SKUs.',
    secondaryMetrics: [
      { value: '-44%', label: 'Short-dated chilled spoilage write-offs' },
      { value: '98.9%', label: 'Core menu A-item fill rate' },
      { value: '11 days', label: 'Reduction in average days-on-hand' },
    ],
    situation: [
      'Prairie Valley Foodservice supplies independent restaurants, healthcare kitchens, and school districts across Iowa and eastern Nebraska. After post-pandemic supply disruptions, buyers had manually padded safety stock across nearly all categories, inflating warehouse utilization past 94% and driving up short-dated write-offs.',
    ],
    diagnosticFindings: [
      'Uniform 21-day safety stock rules were applied equally to stable dry staples and volatile seasonal chilled SKUs, creating chronic overstock on slow movers.',
      'Buyers lacked visibility into actual versus quoted vendor lead times, triggering unnecessary early purchase orders on reliable regional suppliers.',
    ],
    interventions: [
      'Segmented all 6,800 SKUs into nine ABC/XYZ replenishment tiers with tailored shelf-life ceilings for chilled items.',
      'Built an automated weekly exception queue highlighting only SKUs approaching stockout or exceeding shelf-life thresholds.',
      'Instituted vendor lead-time scorecards reviewed during quarterly buyer-supplier check-ins.',
    ],
    auditTable: [
      { metric: 'Average inventory carrying value', baseline: '$16.4M', postEngagement: '$14.1M', change: '-$2.3M' },
      { metric: 'Quarterly chilled spoilage write-offs', baseline: '$142,000', postEngagement: '$79,500', change: '-44.0%' },
      { metric: 'Core A-item customer fill rate', baseline: '96.4%', postEngagement: '98.9%', change: '+2.5 pts' },
      { metric: 'Average inventory days-on-hand', baseline: '42 days', postEngagement: '31 days', change: '-11 days' },
    ],
    quote: {
      text: 'We freed up over two million dollars in cash and gained back two aisles of cooler space before summer volume arrived—without hurting fill rates for our hospital accounts.',
      author: 'Raymond Delgado',
      role: 'VP of Supply Chain',
      organization: 'Prairie Valley Foodservice',
    },
  },
  {
    slug: 'northstar-precision',
    sector: 'manufacturing',
    sectorLabel: 'Light Manufacturing',
    client: 'Northstar Precision Components',
    location: 'Appleton, WI',
    metric: '-38%',
    metricLabel: 'Expedited inbound freight cost',
    timeframe: '10-week plant & receiving engagement',
    publishedYear: '2024',
    facilityFootprint: '1 machining & assembly plant · 115,000 sq ft',
    summary:
      'Aligned raw-material receiving cadence with CNC cell schedules and redesigned line-side kitting supermarkets to eliminate surprise part shortages.',
    outcome: 'Cut hot-shot expedited freight by 38% and improved assembly line uptime by 9.2 points.',
    photoKey: 'heroStudio',
    photoAlt: 'Advisory partners reviewing manufacturing floor cadence and kitting schedules around an oak conference table',
    photoCaption: 'Cross-functional scheduling alignment between purchasing, receiving, and CNC production supervisors.',
    secondaryMetrics: [
      { value: '+9.2 pts', label: 'Assembly cell schedule adherence' },
      { value: '-52%', label: 'Line-side material search time' },
      { value: '10 weeks', label: 'Diagnostic to full floor handover' },
    ],
    situation: [
      'Northstar Precision Components produces hydraulic manifolds and custom assemblies for agricultural and construction OEMs. Frequent unrecorded transfers between receiving and machining cells forced schedulers to pay for emergency air and hot-shot trucking whenever stock counts diverged from ERP records.',
    ],
    diagnosticFindings: [
      'Material handlers pulled raw castings directly from receiving staging before goods-receipt entries were posted, creating phantom inventory discrepancies.',
      'Kitting carts were assembled ad hoc during active shifts rather than staged 24 hours ahead of scheduled cell runs.',
    ],
    interventions: [
      'Created a clean physical demarcation between receiving inspection, kanban raw-material supermarkets, and 24-hour pre-staged assembly kits.',
      'Paired purchasing buyers with receiving leads in a 10-minute morning shortage stand-up to resolve vendor delays five days before line impact.',
    ],
    auditTable: [
      { metric: 'Quarterly expedited inbound freight', baseline: '$268,000', postEngagement: '$166,000', change: '-38.1%' },
      { metric: 'Assembly schedule adherence', baseline: '83.1%', postEngagement: '92.3%', change: '+9.2 pts' },
      { metric: 'Receiving-to-ERP posting lag', baseline: '19.5 hours', postEngagement: '2.1 hours', change: '-89.2%' },
      { metric: 'Unplanned line stops due to parts', baseline: '14 / month', postEngagement: '4 / month', change: '-71.4%' },
    ],
    quote: {
      text: 'The morning shortage stand-up and 24-hour kitting rule sounded simple on paper, but having Alder & Finch coach our floor leads through every shift made it stick permanently.',
      author: 'Kenneth Okafor',
      role: 'Plant General Manager',
      organization: 'Northstar Precision Components',
    },
  },
];

export const INSIGHT_ARTICLES: InsightArticle[] = [
  {
    slug: 'ltl-accessorial-fee-leakage',
    topic: 'freight',
    topicLabel: 'Freight & Tariffs',
    title: 'Why LTL Accessorial Fees Quietly Eat 6% to 9% of Regional Freight Budgets',
    subtitle:
      'Most mid-market shippers negotiate base tariff discounts hard—then lose half the savings on unverified liftgate, re-weigh, and limited-access surcharges.',
    publishedDate: 'November 18, 2025',
    readTime: '6 min read',
    authorName: 'Arthur Brennan',
    authorRole: 'Managing Partner · Chicago',
    photoKey: 'freightCorridor',
    photoAlt: 'Regional freight terminal with semi-trailers lined up at loading docks',
    photoCaption: 'Invoice audits across 24 Midwest shippers show accessorial charges growing twice as fast as base rates.',
    keyTakeaways: [
      'Across our last 24 carrier audits, accessorial fees averaged 7.8% of total LTL spend—nearly double what leadership estimated.',
      'Re-weigh and re-classification adjustments are frequently triggered by outdated item master weights rather than carrier errors.',
      'A three-point pre-payment audit rule catches over 65% of invalid surcharges without slowing accounts payable.',
    ],
    sections: [
      {
        heading: 'Where the quiet margin drift actually happens',
        paragraphs: [
          'When regional manufacturers renew less-than-truckload agreements, 90% of the conversation centers on the headline discount off base tariff and the annual general rate increase cap. Yet when we reconstruct twelve months of paid freight invoices line by line, the steepest year-over-year inflation almost always sits below the base linehaul charge.',
          'Liftgate delivery, residential or limited-access delivery, inside delivery, detention past thirty minutes, and automatic weight-and-inspection re-bills now compound quietly across hundreds of weekly shipments. Because each line item looks modest—often $45 to $135—accounts payable approves invoices automatically unless a clear tolerance rule flags them.',
        ],
      },
      {
        heading: 'Benchmark breakdown from 24 Midwest audits',
        paragraphs: [
          'The table below summarizes median accessorial exposure observed across mid-market distributors spending between $4M and $20M annually on regional freight before tariff normalization:',
        ],
        table: {
          headers: ['Accessorial Category', 'Share of Total Accessorials', 'Typical Preventable Share'],
          rows: [
            ['Re-weigh & density re-class', '31%', '55% – 70%'],
            ['Liftgate & limited-access fees', '24%', '30% – 45%'],
            ['Detention & layover billing', '22%', '60% – 75%'],
            ['Redelivery & appointment fees', '14%', '40% – 55%'],
            ['Miscellaneous & notification', '9%', '50% – 65%'],
          ],
        },
      },
      {
        heading: 'Four practical controls to deploy in thirty days',
        paragraphs: [
          'You do not need an enterprise transportation management suite to stop accessorial leakage. Start by pairing clean item-master weights with a straightforward weekly carrier exception check:',
        ],
        checklist: [
          'Re-weigh your top 200 shipped SKUs on a calibrated pallet scale and update master cube/weight fields in your ERP.',
          'Require signed proof-of-delivery timestamps before approving any carrier detention charge exceeding 45 minutes.',
          'Negotiate flat-cap accessorial tables during every RFP rather than accepting standard rules-tariff rates.',
          'Review a single weekly exception report of every shipment whose final billed amount exceeded quoted linehaul by more than 12%.',
        ],
      },
    ],
  },
  {
    slug: 'reslotting-without-new-wms',
    topic: 'warehouse',
    topicLabel: 'Warehouse Floor',
    title: 'Re-Slotting Without Replacing Your WMS: A 30-Day Floor Playbook',
    subtitle:
      'Before signing a $400,000 software contract, fix the physical travel distance hiding inside your existing racking layout.',
    publishedDate: 'October 29, 2025',
    readTime: '5 min read',
    authorName: 'Claire Takahashi',
    authorRole: 'Partner, Warehouse Operations · Chicago',
    photoKey: 'warehouseOps',
    photoAlt: 'Organized regional distribution warehouse with high-bay pallet racking and clear aisles',
    photoCaption: 'Velocity-based forward pick corridors regularly cut picker walking distance by 25% or more.',
    keyTakeaways: [
      'Walking and forklift travel typically consume 50% to 60% of a picker’s paid shift in mid-market distribution centers.',
      'Moving just the top 10% of SKUs by order-line frequency into waist-high golden zones delivers most of the throughput lift.',
      'Weekend wave moves executed aisle by aisle avoid disrupting weekday shipping cutoffs.',
    ],
    sections: [
      {
        heading: 'Why software cannot outrun a bad floor map',
        paragraphs: [
          'Every quarter we walk into distribution centers considering a costly WMS replacement because evening crews are missing 5:00 p.m. parcel cutoffs. Almost every time, a simple 90-day order-line export shows that the bottleneck is physical rather than digital: the fastest-moving 500 SKUs are scattered across twenty aisles simply because they were placed wherever space opened up three years ago.',
          'A new software platform will happily route your pickers down the exact same long aisles. Re-slotting the physical floor first often releases enough labor capacity to defer capital upgrades for years—and makes any future system transition far cleaner.',
        ],
      },
      {
        heading: 'The four-week execution sequence',
        paragraphs: [
          'Effective re-slotting does not mean emptying the building. Focus exclusively on line-hit frequency—how many times a picker visits a bin—rather than total unit volume or dollar value:',
        ],
        checklist: [
          'Week 1: Pull 90 days of order lines, rank SKUs by pick hits, and flag heavy/awkward items that belong at floor level near outbound docks.',
          'Week 2: Map golden-zone bays (knee-to-chest height) closest to packing stations and pair frequently co-ordered SKUs in adjacent bins.',
          'Week 3: Execute physical moves across two structured weekend shifts with clean bin-to-bin transfer scans so inventory records stay intact.',
          'Week 4: Measure lines picked per labor hour and adjust overflow replenishment triggers for the highest-velocity runners.',
        ],
      },
    ],
  },
  {
    slug: 'cold-storage-detention-windows',
    topic: 'cold-chain',
    topicLabel: 'Cold Chain',
    title: 'Detention Hours in Cold Storage: Fixing Receiving Windows Before Peak Season',
    subtitle:
      'How temperature-controlled depots can break morning dock gridlock without adding doors or overnight headcount.',
    publishedDate: 'September 14, 2025',
    readTime: '5 min read',
    authorName: 'David Kowalski',
    authorRole: 'Principal, Cold Chain & Compliance · Milwaukee',
    photoKey: 'coldChainDepot',
    photoAlt: 'Modern cold-chain loading bay with staged pallets and stainless steel dock doors',
    photoCaption: 'Pacing mixed-pallet live unloads separately from full-truckload reserve freight prevents morning yard queues.',
    keyTakeaways: [
      'Unpacking a 24-pallet mixed refrigerated load takes 3x longer than a single-SKU truckload, yet most dock calendars treat both as identical 60-minute slots.',
      'Staging fast cross-dock pallets near dedicated cold doors reduces door-open thermal loss and reach-truck congestion.',
      'Publishing strict late-arrival rescheduling rules cuts carrier arrival variance within three weeks.',
    ],
    sections: [
      {
        heading: 'The hidden cost of identical appointment slots',
        paragraphs: [
          'Cold-chain receiving teams face a double penalty whenever dock queues back up: carrier detention fees rise immediately, and prolonged staging near warm dock seals risks pulp-temperature drift on sensitive protein and dairy loads.',
          'In nearly every cold-storage audit we conduct, the root cause is an undifferentiated appointment book. Scheduling four complex multi-SKU live unloads back-to-back at 7:00 a.m. guarantees a three-hour backlog by mid-morning, even when total daily pallet volume sits well within building capacity.',
        ],
      },
      {
        heading: 'Separating slot types by work content',
        paragraphs: [
          'Replace flat one-hour appointment blocks with pallet-weighted slot points. A single-SKU drop trailer requires minimal dock checking and can slot beside a complex mixed load, smoothing forklift demand across the entire first shift.',
        ],
        checklist: [
          'Cap mixed-SKU live unloads at two concurrent dock doors during peak morning outbound loading.',
          'Reserve dedicated drop-trailer check-in hours between 1:00 p.m. and 4:00 p.m. for regional repeat vendors.',
          'Measure actual arrival-to-door and door-to-release minutes weekly and share variance scores with repeat carriers.',
        ],
      },
    ],
  },
  {
    slug: 'working-capital-trapped-in-tail-skus',
    topic: 'inventory',
    topicLabel: 'Inventory',
    title: 'Working Capital Trapped in B- and C-Velocity SKUs',
    subtitle:
      'Why blanket safety-stock rules lock millions in slow-moving inventory while leaving core customer items vulnerable to stockouts.',
    publishedDate: 'August 4, 2025',
    readTime: '4 min read',
    authorName: 'Priya Nair',
    authorRole: 'Partner, Inventory & Planning · Columbus',
    photoKey: 'supplyChainReview',
    photoAlt: 'Operations desk with printed inventory spreadsheets and regional distribution planning sheets',
    photoCaption: 'Separating demand predictability from raw sales volume reveals where safety stock actually pays off.',
    keyTakeaways: [
      'Blanket days-of-supply targets over-invest in slow, predictable tail SKUs while under-protecting volatile top runners.',
      'Tracking actual vendor lead-time variance—not quoted catalog lead times—prevents panic expediting.',
      'A disciplined quarterly disposition review recovers both warehouse rack positions and working capital.',
    ],
    sections: [
      {
        heading: 'The flaw in one-size-fits-all days of supply',
        paragraphs: [
          'Many regional distributors manage replenishment using a single company-wide rule of thumb—for instance, holding 30 days of supply across the entire catalog. In practice, that rule creates two opposing failures at once: it starves high-velocity items whenever a supplier slips by five days, while keeping months of capital locked in B- and C-tier items that could easily be ordered to tighter minimums or consolidated.',
          'By combining volume tiering (ABC) with demand volatility (XYZ), purchasing teams can direct safety stock strictly where variability creates real service risk.',
        ],
      },
      {
        heading: 'Recommended service-level targets by tier',
        paragraphs: [
          'Use differentiated target fill rates rather than flat buffer days when recalibrating ERP reorder parameters:',
        ],
        table: {
          headers: ['SKU Segment', 'Demand Profile', 'Target Service Level', 'Replenishment Cadence'],
          rows: [
            ['A / X (Core runners)', 'High volume, steady', '99.0% – 99.5%', 'Automated weekly review'],
            ['A / Y-Z (Seasonal runners)', 'High volume, variable', '97.5% – 98.5%', 'Weekly buyer exception check'],
            ['B / X-Y (Mid-tier)', 'Moderate volume', '95.0% – 96.5%', 'Bi-weekly min/max order'],
            ['C / Z (Long tail)', 'Low, sporadic demand', 'Order-to-demand', 'Monthly review / vendor direct'],
          ],
        },
      },
    ],
  },
];

export const PARTNERS: PartnerProfile[] = [
  {
    id: 'arthur-brennan',
    initials: 'AB',
    name: 'Arthur Brennan',
    role: 'Managing Partner',
    office: 'Chicago, IL',
    tenure: 'Co-Founder · 19 years in regional logistics',
    focus: 'Freight benchmarking, carrier RFP architecture, multi-site network design',
    bio: 'Before co-founding Alder & Finch in 2018, Arthur led transportation procurement and regional distribution strategy for a $650M Midwest industrial distributor. He personally oversees all carrier RFP engagements and executive scoping reviews.',
    credentials: 'B.S. Industrial Engineering, Purdue University · APICS CSCP',
  },
  {
    id: 'claire-takahashi',
    initials: 'CT',
    name: 'Claire Takahashi',
    role: 'Partner, Warehouse Operations',
    office: 'Chicago, IL',
    tenure: 'Co-Founder · 16 years in floor engineering',
    focus: 'Warehouse slotting, labor modeling, pack-station throughput, WMS optimization',
    bio: 'Claire has led floor redesigns across 28 distribution centers ranging from 50,000 to 420,000 square feet. Her work emphasizes practical layout compression and supervisor coaching that holds without heavy software migrations.',
    credentials: 'M.S. Supply Chain Management, Michigan State University · Six Sigma Black Belt',
  },
  {
    id: 'priya-nair',
    initials: 'PN',
    name: 'Priya Nair',
    role: 'Partner, Inventory & Planning',
    office: 'Columbus, OH',
    tenure: '14 years in working-capital & demand planning',
    focus: 'ABC/XYZ inventory segmentation, supplier lead-time recovery, cycle-count governance',
    bio: 'Priya heads our Ohio Valley practice from Columbus, helping multi-SKU distributors and foodservice operators release trapped inventory capital while strengthening fill rates for core accounts.',
    credentials: 'MBA, University of Chicago Booth · B.S. Operations Research, Ohio State',
  },
  {
    id: 'david-kowalski',
    initials: 'DK',
    name: 'David Kowalski',
    role: 'Principal, Cold Chain & Compliance',
    office: 'Milwaukee, WI',
    tenure: '15 years in refrigerated distribution & OSHA readiness',
    focus: 'Cold-storage dock scheduling, chain-of-custody SOPs, shift handover design',
    bio: 'A former multi-branch operations director for a Great Lakes refrigerated logistics group, David specializes in temperature-controlled dock throughput, detention elimination, and practical floor compliance documentation.',
    credentials: 'B.S. Supply Chain & Operations, University of Wisconsin–Madison · PCQI Certified',
  },
];

export const OPEN_ROLES: OpenRole[] = [
  {
    id: 'senior-supply-chain-associate',
    title: 'Senior Supply Chain Associate',
    department: 'Freight & Network Advisory',
    location: 'Chicago, IL',
    workModel: 'Hybrid · 35% Midwest client travel',
    compensation: '$118,000 – $138,000 + performance bonus',
    summary:
      'Lead shipment-level freight data modeling, carrier RFP analysis, and executive client presentations alongside our managing partners.',
    responsibilities: [
      'Clean and normalize 12-month LTL, truckload, and parcel invoice datasets using SQL and Excel.',
      'Build lane-level carrier benchmark comparisons and prepare blind RFP bid packages.',
      'Join partners on site during client discovery weeks and carrier finalist reviews.',
      'Co-author quarterly field notes and client KPI handover dashboards.',
    ],
    qualifications: [
      '3–6 years in transportation analytics, 3PL pricing, or operations consulting.',
      'Strong command of Excel modeling and SQL; comfort working with messy ERP/WMS exports.',
      'Clear, jargon-free written and verbal communication with plant and finance leaders.',
    ],
  },
  {
    id: 'warehouse-industrial-engineer',
    title: 'Warehouse Industrial Engineer',
    department: 'Warehouse Operations',
    location: 'Chicago, IL or Milwaukee, WI',
    workModel: 'Field-based · 50% regional travel (Mon–Thu)',
    compensation: '$105,000 – $126,000 + performance bonus',
    summary:
      'Conduct time-and-motion studies, SKU velocity slotting analysis, and floor layout redesigns inside active Midwest distribution centers.',
    responsibilities: [
      'Run floor diagnostics measuring receiving dwell, pick travel paths, and pack-station utilization.',
      'Design CAD/AutoCAD or Visio staging layouts and velocity-based forward pick zones.',
      'Coach warehouse supervisors and lead pickers through weekend re-slotting rollouts.',
      'Author laminated station SOPs and weekly shift KPI scorecards.',
    ],
    qualifications: [
      'B.S. in Industrial Engineering, Supply Chain, or equivalent hands-on DC leadership experience.',
      '3+ years working inside active distribution, cold-chain, or manufacturing warehouses.',
      'Practical credibility on the warehouse floor—comfortable in steel-toe boots as well as boardrooms.',
    ],
  },
  {
    id: 'inventory-planning-consultant',
    title: 'Inventory & Working-Capital Consultant',
    department: 'Inventory & Planning',
    location: 'Columbus, OH',
    workModel: 'Hybrid · 30% regional travel',
    compensation: '$112,000 – $132,000 + performance bonus',
    summary:
      'Partner with purchasing and finance teams at mid-market distributors to recalibrate reorder parameters, safety stock, and cycle-count discipline.',
    responsibilities: [
      'Build ABC/XYZ demand variability models across 5,000–50,000 SKU catalogs.',
      'Quantify working-capital release opportunities and slow-mover disposition plans.',
      'Train buyers on weekly exception-based replenishment workflows inside existing ERPs.',
    ],
    qualifications: [
      '4+ years in inventory planning, distribution purchasing, or supply chain consulting.',
      'Direct experience with mid-market ERP systems (NetSuite, Eclipse, Prophet 21, Infor, or SAP B1).',
      'Track record of translating analytical models into durable day-to-day buyer habits.',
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
    email: 'inquiries@alderfinchadvisory.com',
    hours: 'Monday – Friday · 8:00 a.m. – 6:00 p.m. CT',
    notes: 'Two blocks east of Union Station; partner meetings by appointment.',
  },
  {
    city: 'Columbus',
    label: 'Ohio Valley Field Office',
    street: '175 South Third Street',
    suite: 'Suite 920',
    cityStateZip: 'Columbus, OH 43215',
    phone: '(614) 555-0148',
    email: 'ohio-valley@alderfinchadvisory.com',
    hours: 'Monday – Friday · 8:30 a.m. – 5:30 p.m. ET',
    notes: 'Supporting distribution and manufacturing clients across OH, KY, IN, and PA.',
  },
];

export const CONTACT_FAQS = [
  {
    question: 'Do you take commissions or referral fees from WMS vendors or freight brokers?',
    answer:
      'No. Alder & Finch is 100% client-funded and vendor-independent. We never accept software referral fees, carrier rebates, or brokerage commissions, which keeps every recommendation aligned strictly with your operating P&L.',
  },
  {
    question: 'How are engagements typically structured and priced?',
    answer:
      'Most initial engagements run 8 to 12 weeks on a fixed-fee schedule tied to clearly defined floor and invoice deliverables. We never bill open-ended hourly retainers without written milestone sign-off.',
  },
  {
    question: 'Will our warehouse team need to shut down operations during an audit?',
    answer:
      'Never. Diagnostics happen alongside normal shifts, and any physical re-slotting or lane re-striping is sequenced in manageable aisle waves or scheduled weekend blocks so customer shipping cutoffs stay untouched.',
  },
  {
    question: 'What regions do you serve?',
    answer:
      'Most of our active work spans Illinois, Wisconsin, Michigan, Indiana, Ohio, Iowa, Minnesota, Kentucky, and Pennsylvania, though we regularly support multi-site client footprints across North America.',
  },
  {
    question: 'Do you sign a mutual NDA before reviewing freight invoices or SKU data?',
    answer:
      'Yes. We execute a standard mutual non-disclosure agreement before receiving any shipment records, carrier contracts, or facility floor plans.',
  },
];

export function getAdvisoryDocumentTitle(route: AdvisoryRoute): string {
  switch (route.page) {
    case 'home':
      return 'Alder & Finch Advisory — Operations & Supply Chain Consulting';
    case 'services':
      return 'Services — Alder & Finch Advisory';
    case 'tools':
      return 'Freight & Warehouse ROI Calculators — Alder & Finch Advisory';
    case 'case-studies':
      return 'Case Studies — Alder & Finch Advisory';
    case 'case-study-detail': {
      const match = CASE_STUDIES.find((c) => c.slug === route.slug);
      return match
        ? `${match.client} Case Study — Alder & Finch Advisory`
        : 'Case Study — Alder & Finch Advisory';
    }
    case 'insights':
      return 'Insights & Field Notes — Alder & Finch Advisory';
    case 'insight-detail': {
      const match = INSIGHT_ARTICLES.find((a) => a.slug === route.slug);
      return match
        ? `${match.title} — Alder & Finch Advisory`
        : 'Field Note — Alder & Finch Advisory';
    }
    case 'about':
      return 'About & Leadership — Alder & Finch Advisory';
    case 'careers':
      return 'Careers — Alder & Finch Advisory';
    case 'contact':
      return 'Contact & Facility Assessment — Alder & Finch Advisory';
    case 'portal':
      return 'Client Portal — Alder & Finch Advisory';
    case 'privacy':
      return 'Privacy Policy — Alder & Finch Advisory';
    case 'terms':
      return 'Terms of Engagement — Alder & Finch Advisory';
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
    const activeTool = rawModel === 'warehouse' ? 'warehouse' : rawModel === 'freight' ? 'freight' : undefined;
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
