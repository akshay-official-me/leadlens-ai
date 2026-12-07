// One date style everywhere, always in UTC and the same on server and browser.
const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parse = (v: string) => new Date(v.length === 10 ? `${v}T00:00:00Z` : v.length === 16 ? `${v.replace(" ", "T")}:00Z` : v);
/** "Dec 1" */
export const fmtDay = (v: string) => { const d = parse(v); return Number.isNaN(d.getTime()) ? v : `${M[d.getUTCMonth()]} ${d.getUTCDate()}`; };
/** "Dec 1, 08:12". Callers add "UTC" where the heading does not already say it. */
export const fmtWhen = (v: string) => { const d = parse(v); return Number.isNaN(d.getTime()) ? v : `${fmtDay(v)}, ${d.toISOString().slice(11, 16)}`; };
