// All data here is fictional sample data. No real companies, people or results.
export const AGENCY = "Calloway Growth Studio";
export const SAMPLE_TODAY = "2026-12-01";
/** Placeholder address on a reserved example domain: not a real booking page. */
export const SAMPLE_LINK = "https://cal.example/calloway";

export type Rules = { industries: string[]; minEmployees: number; maxEmployees: number; regions: string[]; minBudgetUsd: number; hotAt: number; warmAt: number };
export const ALL_INDUSTRIES = ["SaaS", "E-commerce", "Fintech", "Logistics", "Healthcare", "Education"];
export const ALL_REGIONS = ["US", "UK", "EU", "CA", "AU"];
/** What the fictional agency sells to: the "ideal customer profile" used by the fit score. */
export const DEFAULT_RULES: Rules = {
  industries: ["SaaS", "E-commerce", "Fintech"],
  minEmployees: 20,
  maxEmployees: 500,
  regions: ["US", "UK", "EU", "CA", "AU"],
  minBudgetUsd: 5000,
  hotAt: 70,
  warmAt: 40,
};

export type Company = { name: string; industry: string; employees: number; region: string; stage: string };
/** SAMPLE enrichment records keyed by email domain. This is not a web lookup: nothing is fetched or scraped. */
export const ENRICH: Record<string, Company> = {
  "tidewaterpay.example": { name: "Tidewater Pay", industry: "Fintech", employees: 140, region: "UK", stage: "Series B" },
  "brindlecart.example": { name: "Brindle Cart", industry: "E-commerce", employees: 62, region: "US", stage: "Bootstrapped" },
  "quillhq.example": { name: "Quill HQ", industry: "SaaS", employees: 18, region: "CA", stage: "Seed" },
  "ostrava-logistics.example": { name: "Ostrava Logistics s.r.o.", industry: "Logistics", employees: 340, region: "EU", stage: "Private" },
  "kestrelcloud.example": { name: "Kestrel Cloud", industry: "SaaS", employees: 410, region: "US", stage: "Series C" },
  "meadowbank-dental.example": { name: "Meadowbank Dental", industry: "Healthcare", employees: 9, region: "AU", stage: "Private" },
  "northpeak.example": { name: "Northpeak Outdoors", industry: "E-commerce", employees: 95, region: "EU", stage: "Private" },
  "lanternledger.example": { name: "Lantern Ledger", industry: "Fintech", employees: 48, region: "US", stage: "Series A" },
  "fernway-learning.example": { name: "Fernway Learning", industry: "Education", employees: 75, region: "UK", stage: "Private" },
  "copperline.example": { name: "Copperline Goods", industry: "E-commerce", employees: 230, region: "CA", stage: "Private" },
  "mistral-metrics.example": { name: "Mistral Metrics", industry: "SaaS", employees: 33, region: "EU", stage: "Seed" },
  "harbourgate.example": { name: "Harbourgate Freight", industry: "Logistics", employees: 720, region: "AU", stage: "Private" },
};
export const FREE_MAIL = ["gmail.com", "outlook.com", "yahoo.com", "proton.me", "hotmail.com"];

/** Who holds each lead in today's sample inbox. The rest are unassigned. */
export const SAMPLE_OWNERS: Record<string, string> = { "L-01": "Rhea Kapoor", "L-06": "Rhea Kapoor", "L-07": "Rhea Kapoor", "L-02": "Dan Whitaker", "L-04": "Dan Whitaker" };

export type Lead = { id: string; channel: "form" | "email"; received: string; name: string; email: string; company: string; role: string; subject: string; body: string; budget?: string };
export const LEADS: Lead[] = [
  { id: "L-01", channel: "form", received: "2026-12-01 08:12", name: "Priya Anand", email: "priya.anand@tidewaterpay.example", company: "Tidewater Pay", role: "VP Growth", subject: "Paid acquisition rebuild", budget: "$12,000 per month",
    body: "We are rebuilding our paid acquisition for the UK and need a partner. Looking for a proposal and a call this week, our launch is January 12 so timing is tight." },
  { id: "L-02", channel: "email", received: "2026-12-01 09:40", name: "Marcus Webb", email: "marcus@brindlecart.example", company: "Brindle Cart", role: "Founder", subject: "Email and SEO help?",
    body: "Hi, I run Brindle Cart, a Shopify store with about 60 staff. Our organic traffic stalled. Could you send pricing for SEO and lifecycle email? Not urgent, planning for Q1." },
  { id: "L-03", channel: "form", received: "2026-12-01 10:05", name: "Sam Okafor", email: "sam.okafor@gmail.com", company: "", role: "", subject: "Question", budget: "",
    body: "Do you do social media? How much for a small page?" },
  { id: "L-04", channel: "email", received: "2026-12-01 10:31", name: "Elena Novak", email: "elena.novak@ostrava-logistics.example", company: "Ostrava Logistics s.r.o.", role: "Head of Marketing", subject: "Demo request: B2B lead generation",
    body: "We are a 340-person logistics firm in the EU. We want to generate B2B leads and would like a demo or a discovery call. Budget around $8,000 monthly. We decide by the end of next week." },
  { id: "L-05", channel: "email", received: "2026-12-01 11:02", name: "Dev Rao", email: "dev@seo-boost-now.example", company: "SEO Boost Now", role: "Sales", subject: "Partnership: we will rank you #1",
    body: "Hello dear sir, we offer guaranteed #1 ranking and backlinks at cheap price. Our link building packages start at $49. Reply to partner with us." },
  { id: "L-06", channel: "form", received: "2026-12-01 11:48", name: "Hannah Lindqvist", email: "hannah@kestrelcloud.example", company: "Kestrel Cloud", role: "Director of Demand Gen", subject: "RFP: demand generation agency", budget: "$25,000 per month",
    body: "Kestrel Cloud is running an RFP for a demand generation agency. We need a proposal by Friday. Please send case studies and your pricing, ASAP so we can shortlist." },
  { id: "L-07", channel: "email", received: "2026-12-01 12:15", name: "Tom Fielding", email: "tom@meadowbank-dental.example", company: "Meadowbank Dental", role: "Practice Manager", subject: "Website help",
    body: "We are a small dental practice in Australia. Our website is old. Do you do websites? Just looking around at the moment." },
  { id: "L-08", channel: "email", received: "2026-12-01 12:50", name: "Jordan Pike", email: "jordan.pike@outlook.com", company: "", role: "", subject: "Internship or job openings",
    body: "Hi, I am a student looking for an internship or any job openings at your studio. Attaching my CV. Thanks!" },
];
