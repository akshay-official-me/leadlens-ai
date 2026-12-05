"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useDb } from "@/lib/use-db";
import { ROLE_LABEL, allowed, me, nowMs, type Member, type State } from "@/lib/db";
import { defaultFilters, filterLeads, span } from "@/lib/queue";
import { cn } from "@/lib/cn";
import { Icon, Mark } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { Dialog, Skeleton } from "@/components/kit/ui";
import { ToastProvider, useToast } from "@/components/kit/toast";
import { WorkspaceCtx } from "./workspace";
import { ResetDialog } from "./parts";

const NAV: { href: string; label: string; icon: string; short?: string }[] = [
  { href: "/app/", label: "Lead queue", icon: "inbox" },
  { href: "/app/history/", label: "History", icon: "clock" },
  { href: "/app/analytics/", label: "Analytics", icon: "chart" },
  { href: "/app/scoring/", label: "Scoring rules", short: "Rules", icon: "filter" },
  { href: "/app/activity/", label: "Activity", icon: "shield" },
];
const NAV2 = [
  { href: "/app/team/", label: "Team", icon: "users" },
  { href: "/app/integrations/", label: "Integrations & API", icon: "plug" },
  { href: "/app/billing/", label: "Usage & billing", icon: "card" },
  { href: "/app/settings/", label: "Settings", icon: "gear" },
];

export function AppShell({ children }: { children: ReactNode }) {
  return <ToastProvider><Inner>{children}</Inner></ToastProvider>;
}

const typing = (t: EventTarget | null) => /INPUT|TEXTAREA|SELECT/.test((t as HTMLElement | null)?.tagName ?? "");

function Inner({ children }: { children: ReactNode }) {
  const [s, update] = useDb();
  const router = useRouter();
  const path = usePathname();
  const [navAt, setNavAt] = useState<string | null>(null);
  const [bellAt, setBellAt] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [tick, setTick] = useState(0);
  // Menus remember the page they were opened on, so any navigation closes them.
  const navOpen = navAt === path, bell = bellAt === path;
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 30_000); return () => clearInterval(t); }, []);
  useEffect(() => { if (s && !s.me) router.replace("/signin/"); }, [s, router]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
      else if (e.key === "?" && !typing(e.target)) setHelp(true);
      else if (e.key === "Escape") { setNavAt(null); setBellAt(null); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const now = useMemo(() => (s ? nowMs(s) : 0), [s, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const user = s ? me(s) : null;
  if (!s || !user) {
    return (
      <div className="min-h-screen" aria-busy="true">
        <p className="sr-only" role="status">Loading workspace</p>
        <div className="rail h-16 bg-sidebar" />
        <div className="grid gap-4 p-4 lg:grid-cols-[28rem_1fr]"><div className="space-y-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div><Skeleton className="h-96" /></div>
      </div>
    );
  }
  const unread = s.notices.filter((n) => !n.read).length;
  const openCount = filterLeads(s, defaultFilters()).length;
  const isQueue = path === "/app/" || path === "/app/queue/";
  const active = (h: string) => (h === "/app/" ? isQueue || path.startsWith("/app/lead") : path.startsWith(h));
  const inMore = NAV2.slice(0, 3).some((n) => active(n.href));
  const navLink = (n: (typeof NAV)[number]) => (
    <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} onClick={() => setNavAt(null)}
      className={cn("flex min-h-11 items-center gap-3 rounded-md px-3 text-sm", active(n.href) ? "bg-muted font-semibold shadow-[inset_3px_0_0_var(--primary)]" : "hover:bg-muted")}>
      <Icon name={n.icon} /><span className="flex-1">{n.label}</span>
    </Link>
  );
  const tab = (n: (typeof NAV)[number]) => (
    <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
      className={cn("flex h-16 items-center gap-2 border-b-[3px] px-3 text-sm", active(n.href) ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground")}>
      {n.short ?? n.label}
      {n.href === "/app/" && openCount > 0 && <span className="num rounded-sm bg-primary px-1.5 text-xs text-primary-foreground">{openCount}<span className="sr-only"> open</span></span>}
    </Link>
  );
  const iconBtn = "flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-card hover:bg-muted";

  return (
    <WorkspaceCtx.Provider value={{ s, update, now }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-md focus:bg-card focus:px-4 focus:py-2">Skip to content</a>
      <header className="rail sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-sidebar px-3 sm:px-5">
        <Link href="/app/" aria-label="LeadLens home" className="mr-2 flex min-h-11 items-center gap-2.5"><Mark /><span className="font-display text-2xl max-[420px]:hidden">LeadLens</span></Link>
        <nav aria-label="Main" className="hidden items-center lg:flex">
          {NAV.map(tab)}
          <Menu label="Workspace" active={inMore}>{NAV2.slice(0, 3).map(navLink)}<button className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm hover:bg-muted" onClick={() => setHelp(true)}><Icon name="search" />Keyboard shortcuts</button></Menu>
        </nav>
        <span className="num ml-auto hidden truncate text-xs text-muted-foreground 2xl:block">{s.settings.workspace} · sample data</span>
        <div className="ml-auto flex items-center gap-1.5 2xl:ml-3">
          <button onClick={() => setPalette(true)} className={cn(iconBtn, "gap-2 px-3 text-sm text-muted-foreground")} aria-label="Open command palette">
            <Icon name="search" size={16} /><kbd className="num hidden text-xs xl:inline">⌘K</kbd>
          </button>
          <div className="relative">
            <button onClick={() => setBellAt(bell ? null : path)} className={cn(iconBtn, "relative")} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-expanded={bell}>
              <Icon name="bell" />{unread > 0 && <span className="num absolute -right-1 -top-1 min-w-5 rounded-sm bg-primary px-1 text-center text-[11px] text-primary-foreground">{unread}</span>}
            </button>
            {bell && <NoticePanel s={s} update={update} now={now} close={() => setBellAt(null)} />}
          </div>
          <Link href="/app/settings/" aria-label="Settings" title="Settings" aria-current={active("/app/settings/") ? "page" : undefined} className={cn(iconBtn, "max-lg:hidden", active("/app/settings/") && "!border-primary")}><Icon name="gear" /></Link>
          <ThemeToggle />
          <UserMenu user={user} update={update} />
        </div>
      </header>
      <NavDrawer open={navOpen} onClose={() => setNavAt(null)}>
        <nav aria-label="All pages" className="flex h-full flex-col gap-0.5 overflow-y-auto p-3">
          {NAV.map(navLink)}<hr className="my-2 border-border" />{NAV2.map(navLink)}
          <p className="mt-auto break-words p-3 text-xs text-muted-foreground">{s.settings.workspace} · sample data, fictional agency</p>
        </nav>
      </NavDrawer>
      <main id="main" tabIndex={-1} className={cn("w-full flex-1 pb-20 lg:pb-0", !isQueue && "mx-auto max-w-6xl px-3 py-6 sm:px-6 lg:pb-8")}>{children}</main>
      <nav aria-label="Quick" className="tabbar rail fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-sidebar lg:hidden">
        {NAV.slice(0, 3).map((n) => (
          <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 border-t-[3px] text-[11px]", active(n.href) ? "border-primary font-semibold" : "border-transparent text-muted-foreground")}>
            <Icon name={n.icon} />{n.href === "/app/" ? `Queue ${openCount}` : n.label}
          </Link>
        ))}
        <button className="flex min-h-14 flex-col items-center justify-center gap-0.5 border-t-[3px] border-transparent text-[11px] text-muted-foreground" aria-label="Open navigation" onClick={() => setNavAt(path)}><Icon name="menu" />More</button>
      </nav>
      <Palette open={palette} onClose={() => setPalette(false)} s={s} onReset={() => setResetting(true)} />
      <ResetDialog open={resetting} onClose={() => setResetting(false)} />
      <Dialog open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {[["⌘K / Ctrl K", "Command palette: jump anywhere, find a lead"], ["?", "This list"], ["j / k", "Next / previous lead in the queue"], ["Enter", "Open the focused lead"], ["/", "Focus the queue search"], ["Esc", "Close dialogs and menus"]].map(([k, v]) => (
            <div key={k} className="contents"><dt><kbd className="num rounded border border-border bg-muted px-1.5 py-0.5 text-xs">{k}</kbd></dt><dd className="text-muted-foreground">{v}</dd></div>
          ))}
        </dl>
      </Dialog>
    </WorkspaceCtx.Provider>
  );
}

function Menu({ label, active, children }: { label: string; active: boolean; children: ReactNode }) {
  const path = usePathname();
  const [at, setAt] = useState<string | null>(null);
  const open = at === path;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAt(null); };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setAt(null);
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button aria-expanded={open} onClick={() => setAt(open ? null : path)} className={cn("flex h-16 items-center gap-1 border-b-[3px] px-3 text-sm", active ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground")}>{label}<Icon name="chevron" size={12} className="rotate-90" /></button>
      {open && <div className="rise absolute left-0 top-[3.75rem] z-40 w-60 rounded-xl border border-border bg-card p-1.5 shadow-xl">{children}</div>}
    </div>
  );
}

/** A native modal dialog: focus moves in, stays in, and returns to the menu button on close. */
function NavDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); d.querySelector("a")?.focus(); }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const h = () => { if (wide.matches) ref.current?.close(); };
    wide.addEventListener("change", h);
    return () => wide.removeEventListener("change", h);
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label="Navigation"
      className="m-0 h-dvh max-h-none rail w-72 max-w-[85%] bg-sidebar p-0 text-foreground shadow-xl backdrop:bg-black/50 lg:hidden">
      {open && <div className="slidein flex h-full flex-col">
        <button className="min-h-11 min-w-11 self-end px-3 text-xl" aria-label="Close navigation" onClick={onClose}>×</button>
        <div className="min-h-0 flex-1">{children}</div>
      </div>}
    </dialog>
  );
}

function UserMenu({ user, update }: { user: Member; update: (f: (s: State) => State) => void }) {
  const path = usePathname();
  const [at, setAt] = useState<string | null>(null);
  const open = at === path;
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAt(null); };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setAt(null);
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open]);
  const initials = user.name.split(" ").map((w) => w[0]).join("").slice(0, 2);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setAt(open ? null : path)} aria-expanded={open} aria-label={`Account menu for ${user.name}`} className="num flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-primary text-sm text-primary-foreground">{initials}</button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-64 max-w-[calc(100vw-24px)] rounded-xl border border-border bg-card p-2 shadow-xl">
          <div className="px-3 py-2"><p className="text-sm font-semibold">{user.name}</p><p className="break-words text-xs text-muted-foreground">{user.email}</p><p className="mt-1 text-xs">Role: {ROLE_LABEL[user.role]}</p></div>
          <Link href="/app/settings/" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-muted"><Icon name="gear" size={16} />Settings</Link>
          {/* Clears the session directly: the shell then redirects to sign-in, with no query flag left behind to sign the next user out. */}
          <button className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-sm hover:bg-muted" onClick={() => { update((x) => ({ ...x, me: null })); router.replace("/signin/"); }}><Icon name="logout" size={16} />Sign out</button>
        </div>
      )}
    </div>
  );
}

function NoticePanel({ s, update, now, close }: { s: State; update: (f: (s: State) => State) => void; now: number; close: () => void }) {
  const router = useRouter();
  return (
    <div className="fixed inset-x-3 top-14 z-40 rounded-xl border border-border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80" role="region" aria-label="Notification list">
      <div className="flex items-center justify-between border-b border-border px-4 py-2"><p className="text-sm font-semibold">Notifications</p>
        <button className="min-h-9 text-xs underline" onClick={() => update((x) => ({ ...x, notices: x.notices.map((n) => ({ ...n, read: true })) }))}>Mark all read</button></div>
      <ul className="max-h-80 overflow-y-auto">
        {s.notices.length === 0 && <li className="p-4 text-sm text-muted-foreground">No notifications.</li>}
        {s.notices.map((n) => (
          <li key={n.id} className="border-b border-border last:border-0">
            <button className="block min-h-11 w-full px-4 py-2.5 text-left hover:bg-muted" onClick={() => { update((x) => ({ ...x, notices: x.notices.map((m) => (m.id === n.id ? { ...m, read: true } : m)) })); close(); if (n.href?.startsWith("/app/")) router.push(n.href); }}>
              <span className="flex items-center gap-2 text-sm font-medium">{!n.read && <><span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-primary" /><span className="sr-only">Unread:</span></>}{n.title}</span>
              <span className="mt-0.5 block break-words text-xs text-muted-foreground">{n.body} · {span(now - Date.parse(n.at))} ago</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Cmd = { id: string; label: string; hint: string; run: () => void };
type PaletteProps = { onClose: () => void; s: State; onReset: () => void };
function Palette({ open, ...p }: PaletteProps & { open: boolean }) {
  return <Dialog open={open} onClose={p.onClose} title="Command palette"><PaletteBody {...p} /></Dialog>;
}
/** Mounted only while the dialog is open, so the query resets each time. */
function PaletteBody({ onClose, s, onReset }: PaletteProps) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => inputRef.current?.focus(), 30); return () => clearTimeout(t); }, []);
  const go = (href: string) => () => router.push(href);
  const cmds: Cmd[] = [
    ...[...NAV, ...NAV2].map((n) => ({ id: n.href, label: `Go to ${n.label}`, hint: "Page", run: go(n.href) })),
    ...(allowed(s, "edit") ? [{ id: "new", label: "Add a lead", hint: "Action", run: go("/app/queue/?new=1") }] : []),
    { id: "theme", label: "Toggle light / dark", hint: "Action", run: () => { const d = !document.documentElement.classList.contains("dark"); document.documentElement.classList.toggle("dark", d); try { localStorage.setItem("theme", d ? "dark" : "light"); } catch { /* private mode */ } } },
    { id: "reset", label: "Reset demo data", hint: "Action", run: () => { if (allowed(s, "reset")) onReset(); else toast("Only an admin can reset the workspace.", { tone: "bad" }); } },
    ...s.order.map((id) => s.leads[id]).map((l) => ({ id: l.id, label: `${l.id} · ${l.name} · ${l.subject}`, hint: `${l.run.score.tier} ${l.run.score.total}`, run: go(`/app/lead/?id=${encodeURIComponent(l.id)}`) })),
  ];
  const t = q.trim().toLowerCase();
  const shown = (t ? cmds.filter((c) => `${c.label} ${c.hint}`.toLowerCase().includes(t)) : cmds).slice(0, 12);
  const run = (c?: Cmd) => { if (!c) return; onClose(); c.run(); };
  return (
    <>
      <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} role="combobox" aria-expanded="true" aria-controls="pal-list" aria-label="Search pages, leads and actions" aria-activedescendant={shown[i] ? `pal-${i}` : undefined}
        placeholder="Search pages, leads, actions" className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm"
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(shown.length - 1, x + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } else if (e.key === "Enter") { e.preventDefault(); run(shown[i]); } }} />
      <ul id="pal-list" role="listbox" aria-label="Results" className="mt-2 max-h-72 overflow-y-auto">
        {shown.map((c, n) => (
          <li key={c.id} id={`pal-${n}`} role="option" aria-selected={n === i} onMouseMove={() => setI(n)} onClick={() => run(c)}
            className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-sm", n === i && "bg-muted")}>
            <span className="min-w-0 truncate">{c.label}</span><span className="num shrink-0 text-xs text-muted-foreground">{c.hint}</span>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p role="status" className="p-3 text-sm text-muted-foreground">No match. Try a lead name, a company or “settings”.</p>}
    </>
  );
}
