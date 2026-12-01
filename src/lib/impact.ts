// Response-time / revenue-impact EXAMPLE. Every figure is an editable assumption, not a measurement or a research result.
export type Impact = { leads: number; realPct: number; winPct: number; liftPct: number; deal: number; manualMin: number; assistedMin: number };
export const DEFAULT_IMPACT: Impact = { leads: 150, realPct: 70, winPct: 8, liftPct: 10, deal: 6000, manualMin: 6, assistedMin: 2 };
export function estimateImpact(i: Impact) {
  const real = (i.leads * i.realPct) / 100;
  const extraDeals = (real * (i.winPct / 100) * i.liftPct) / 100;
  return { real: Math.round(real), extraDeals, revenue: extraDeals * i.deal, hoursSaved: (i.leads * (i.manualMin - i.assistedMin)) / 60 };
}
export function parseNum(s: string, min: number, max: number): number | null {
  if (s.trim() === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}
