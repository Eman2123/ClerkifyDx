import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "./api";
import { gsap, prefersReduced } from "./motion";

/** ClerkifyDx brand mark: two blue strokes (doctor-patient interaction) and two cyan sails (clinical skill learning). */
const MARK = {
  c1: "M 441.9 350.3 C 459.1 364.5 468.6 379.3 474 390.4 C 509.6 462.8 454.2 544.5 450 550.7 C 417.1 596.7 384.3 642.7 351.5 688.7 C 383.7 654.2 411 622.9 433.5 596.2 C 565.7 438.9 570.8 391.9 561.4 360.5 C 558.2 349.9 553.2 340.5 547.1 332.2 Z M 441.9 350.3",
  b1: "M 547.1 332.2 C 553.2 340.5 558.2 349.9 561.4 360.5 C 570.8 391.9 565.7 438.9 433.5 596.2 C 411 622.9 383.7 654.2 351.5 688.7 C 329.8 719.2 308.1 749.6 286.4 780 C 358.4 721.3 415.7 667.8 457.9 626.1 C 484.7 599.7 506.9 576.5 525.3 556.1 C 525.3 556.1 525.3 556 525.4 556 C 525.4 556 525.4 556 525.4 556 C 532.9 546.8 541.4 536.9 551 526.4 C 551 526.3 551.1 526.2 551.2 526.1 C 608.2 456.9 611.8 426.3 607.1 403.2 C 600.4 370.2 575.8 346.5 554.2 331 C 551.8 331.4 549.5 331.8 547.1 332.2",
  c2: "M 514.4 681.8 C 517.2 704.2 527.3 723.4 539.9 739.5 C 574.4 733.6 608.8 727.6 643.2 721.8 C 626.1 707.5 616.6 692.7 611.2 681.6 C 575.6 609.2 631 527.5 635.2 521.3 C 648.3 502.9 661.4 484.6 674.5 466.2 C 522.9 598.7 510.1 646.9 514.4 681.8",
  b2: "M 627.2 445.9 C 600.5 472.3 578.4 495.4 560.1 515.7 C 560 515.8 559.9 515.9 559.9 515.9 C 555.5 521.3 550.7 526.9 545.7 532.7 C 545.5 532.9 545.3 533.1 545.1 533.3 C 540.6 538.7 535.8 544.3 530.6 550.1 L 530.6 550.1 C 476.9 616.4 473.5 646.2 478.1 668.8 C 484.7 701.8 509.4 725.5 531 741 C 533.9 740.5 536.9 740 539.9 739.5 C 527.3 723.4 517.2 704.2 514.4 681.8 C 510.1 646.9 522.9 598.7 674.5 466.2 C 715.9 408.2 757.4 350.1 798.8 292 C 726.8 350.7 669.4 404.3 627.2 445.9 M 555.4 526.4 C 553.6 528.4 551.9 530.5 550.1 532.7 C 549.9 532.9 549.7 533.1 549.5 533.3 C 546.2 537.3 542.7 541.4 539 545.6 C 542.8 541.4 546.4 537.3 549.8 533.3 C 545.3 538.7 540.5 544.3 535.3 550.1 C 536.5 548.7 537.6 547.3 538.8 545.8 C 537.6 547.2 536.3 548.6 535 550.1 C 535 550.1 535 550.1 535 550.1 C 533.3 552.1 531.6 554 529.8 556 C 537.3 546.8 545.9 536.9 555.4 526.4",
};

export function Logo() {
  return (
    <svg viewBox="270 276 546 521" role="img" aria-label="ClerkifyDx logo">
      <defs>
        <radialGradient id="cdx-b1" gradientUnits="userSpaceOnUse" cx="447" cy="555" r="195"><stop offset="0" stopColor="#2663EE" /><stop offset=".6" stopColor="#205CD1" /><stop offset="1" stopColor="#1A52B1" /></radialGradient>
        <radialGradient id="cdx-b2" gradientUnits="userSpaceOnUse" cx="638" cy="516" r="195"><stop offset="0" stopColor="#2663EE" /><stop offset=".46" stopColor="#2059CF" /><stop offset="1" stopColor="#1A52B1" /></radialGradient>
        <radialGradient id="cdx-c1" gradientUnits="userSpaceOnUse" cx="458" cy="510" r="147"><stop offset="0" stopColor="#01F4FC" /><stop offset=".5" stopColor="#01D3E7" /><stop offset="1" stopColor="#01B4D2" /></radialGradient>
        <radialGradient id="cdx-c2" gradientUnits="userSpaceOnUse" cx="594" cy="603" r="112"><stop offset="0" stopColor="#01F4FC" /><stop offset=".5" stopColor="#01D3E7" /><stop offset="1" stopColor="#01B4D2" /></radialGradient>
      </defs>
      <path d={MARK.c1} fill="url(#cdx-c1)" />
      <path d={MARK.b1} fill="url(#cdx-b1)" />
      <path d={MARK.c2} fill="url(#cdx-c2)" />
      <path d={MARK.b2} fill="url(#cdx-b2)" />
    </svg>
  );
}

/** The wordmark as one element, so flex gaps never split "Clerkify" from "Dx". */
export function Wordmark() {
  return <span className="wm">Clerkify<b>Dx</b></span>;
}

export function Check() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><path d="m7.5 12.5 3 3 6-7" />
    </svg>
  );
}
export const initials = (name: string) => name.split(" ").filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");

/** Catches a crash in one page so the header and footer stay usable instead of the whole app going blank. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error("Page crashed:", error);
  }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="panel narrow" role="alert">
        <h2>This page hit a problem</h2>
        <p className="muted">Nothing you entered was lost on the server. Reload the page, or use the menu to go somewhere else.</p>
        <div className="row">
          <button onClick={() => this.setState({ failed: false })}>Try again</button>
          <button className="secondary" onClick={() => window.location.reload()}>Reload page</button>
        </div>
      </div>
    );
  }
}

export type Theme = "light" | "dark";
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const s = localStorage.getItem("theme");
      if (s === "light" || s === "dark") return s;
    } catch { /* ignore */ }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("theme", theme); } catch { /* ignore */ }
  }, [theme]);
  return [theme, setTheme] as const;
}

export function ThemeToggle({ theme, onChange }: { theme: Theme; onChange: (t: Theme) => void }) {
  const dark = theme === "dark";
  return (
    <button type="button" className="theme-btn" aria-label={dark ? "Switch to light theme" : "Switch to dark theme"} title={dark ? "Light mode" : "Dark mode"} onClick={() => onChange(dark ? "light" : "dark")}>
      {dark ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      )}
    </button>
  );
}

export function UserMenu({ user, onLogout, onPrivacy, roleLine, onFeedback, onTour }: { user: User; onLogout: () => void; onPrivacy?: () => void; roleLine?: string; onFeedback?: () => void; onTour?: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    if (!prefersReduced() && ref.current) {
      gsap.fromTo(ref.current.querySelector(".udrop"), { y: -10, opacity: 0, scale: 0.95 }, { y: 0, opacity: 1, scale: 1, duration: 0.25, ease: "power3.out" });
    }
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const first = user.name.split(" ")[0];
  return (
    <div className="umenu" ref={ref}>
      <button type="button" className="uchip" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
        <span className="uname">{roleLine ? <><b>{user.name}</b><small>{roleLine}</small></> : first}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={open ? "flip" : ""}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="udrop" role="menu">
          <div className="uhead">
            <span className="avatar big" aria-hidden="true">{initials(user.name)}</span>
            <div>
              <b>{user.name}</b>
              <small>{user.email}</small>
              <span className={`role role-${user.role}`}>{user.role}</span>
            </div>
          </div>
          {onTour && <button type="button" role="menuitem" className="secondary" onClick={() => { setOpen(false); onTour(); }}>Quick tour</button>}
          {onFeedback && <button type="button" role="menuitem" className="secondary" onClick={() => { setOpen(false); onFeedback(); }}>Send feedback</button>}
          {onPrivacy && <button type="button" role="menuitem" className="secondary" onClick={() => { setOpen(false); onPrivacy(); }}>Privacy and account</button>}
          <button type="button" role="menuitem" className="secondary" onClick={onLogout}>Log out</button>
        </div>
      )}
    </div>
  );
}
