import { useEffect, useRef, useState } from "react";
import { api, ApiError, type Role, type User } from "../api";
import { Check, Logo, ThemeToggle, Wordmark, type Theme } from "../ui";

const DEMOS = [
  { label: "Try as student", email: "student@clerkifydx.demo" },
  { label: "Try as patient", email: "patient@clerkifydx.demo" },
  { label: "Try as doctor", email: "doctor@clerkifydx.demo" },
];
const ROLES: { id: Exclude<Role, "admin">; label: string }[] = [
  { id: "student", label: "Medical student" },
  { id: "intern", label: "Intern / house officer" },
  { id: "patient", label: "Patient" },
  { id: "doctor", label: "Doctor (needs verification)" },
];

export type AuthMode = "login" | "register" | "forgot" | "reset" | "verify" | "checkemail";
const PW_HELP = "At least 10 characters, with letters and numbers";

export default function Auth({ onAuth, onSkip, onBack, onLegal, demo, initialMode = "login", token, theme, onTheme }: { onLegal: (p: "privacy" | "terms") => void; theme: Theme; onTheme: (t: Theme) => void; onAuth: (u: User) => void; onSkip: () => void; onBack: () => void; demo?: boolean; initialMode?: AuthMode; token?: string }) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "student" as Exclude<Role, "admin"> });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [agree, setAgree] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [verifyState, setVerifyState] = useState<"working" | "ok" | "failed">("working");
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Opened from the confirmation email: confirm the address straight away.
  const verifyStarted = useRef(false); // links are single-use: never send the token twice (React dev mode runs effects twice)
  useEffect(() => {
    if (initialMode !== "verify" || verifyStarted.current) return;
    verifyStarted.current = true;
    if (!token) { setVerifyState("failed"); return; }
    api.verifyEmail(token).then(() => setVerifyState("ok")).catch((e: Error) => { setError(e.message); setVerifyState("failed"); });
  }, [initialMode, token]);

  const go = (m: AuthMode) => { setMode(m); setError(""); setNotice(""); setNeedsConfirm(false); };

  async function tryDemo(email: string) {
    setBusy(true); setError("");
    try { const r = await api.login(email, "Demo12345"); onAuth(r.user); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setNotice(""); setNeedsConfirm(false);
    try {
      if (mode === "login") {
        onAuth((await api.login(f.email, f.password)).user);
      } else if (mode === "register") {
        const r = await api.register({ ...f, acceptTerms: true });
        if (r.user) onAuth(r.user); else { setMode("checkemail"); setNotice(r.message ?? "Check your email to confirm your address."); }
      } else if (mode === "forgot") {
        const r = await api.forgotPassword(f.email);
        setNotice(r.message);
      } else if (mode === "reset") {
        await api.resetPassword(token ?? "", f.password);
        setF({ ...f, password: "" });
        setMode("login"); setNotice("Password changed. Log in with your new password.");
      }
    } catch (err) {
      setError((err as Error).message);
      if (err instanceof ApiError && err.code === "email_unverified") setNeedsConfirm(true);
    } finally { setBusy(false); }
  }
  async function resend() {
    setBusy(true); setError("");
    try { setNotice((await api.resendVerification(f.email)).message); setNeedsConfirm(false); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  const titles: Record<AuthMode, [string, string]> = {
    login: ["Welcome back", "Log in to continue your practice or intake."],
    register: ["Create your account", "Join as a student, patient or doctor in under a minute."],
    forgot: ["Reset your password", "Enter your email and we will send you a reset link."],
    reset: ["Choose a new password", PW_HELP + "."],
    verify: ["Confirming your email", "One moment."],
    checkemail: ["Check your email", "We sent you a confirmation link."],
  };

  return (
    <div className="auth" ref={root}>
      <div className="auth-top"><ThemeToggle theme={theme} onChange={onTheme} /></div>
      <aside className="auth-side">
        <button type="button" className="auth-brand" onClick={onBack} aria-label="ClerkifyDx home"><Logo /><Wordmark /></button>
        <h2>Practise safely. Get care organised.</h2>
        <ul className="assure">
          <li><Check /><div><b>Students</b><span>Clerk an AI patient and see what you missed.</span></div></li>
          <li><Check /><div><b>Patients</b><span>Describe symptoms once and share a clear summary with a verified doctor.</span></div></li>
          <li><Check /><div><b>Doctors</b><span>Review structured summaries after you accept a request.</span></div></li>
        </ul>
        <p className="auth-note">The AI never diagnoses. In an emergency, go to the nearest hospital.</p>
      </aside>
      <div className="auth-wrap">
      <form className="auth-form" onSubmit={submit}>
        <button type="button" className="auth-back" onClick={onBack}>&larr; Back to home</button>
        <h2>{mode === "verify" ? (verifyState === "ok" ? "Email confirmed" : verifyState === "failed" ? "Link problem" : titles.verify[0]) : titles[mode][0]}</h2>
        <p className="sub">{mode === "verify" ? (verifyState === "ok" ? "Your account is active. You can log in now." : verifyState === "failed" ? error || "This link is invalid or has expired." : titles.verify[1]) : titles[mode][1]}</p>

        {mode === "verify" && verifyState !== "working" && (
          <button type="button" className="big" onClick={() => go("login")}>{verifyState === "ok" ? "Log in" : "Back to log in"}</button>
        )}

        {mode === "checkemail" && (
          <>
            {notice && <p className="notice" role="status">{notice}</p>}
            <p className="muted">It can take a minute. Check spam too. The link works for 24 hours.</p>
            {error && <p className="error">{error}</p>}
            <div className="row">
              <button type="button" className="secondary" disabled={busy || !f.email} onClick={resend}>Send it again</button>
              <button type="button" className="big" onClick={() => go("login")}>Go to log in</button>
            </div>
          </>
        )}

        {(mode === "login" || mode === "register" || mode === "forgot" || mode === "reset") && (
          <>
            {mode === "register" && (
              <>
                <label>Full name
                  <input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" />
                </label>
                <div className="muted" style={{ fontWeight: 600, color: "var(--ink)" }}>I am a</div>
                <div className="roles" role="group" aria-label="Role">
                  {ROLES.map((r) => (
                    <button type="button" key={r.id} aria-pressed={f.role === r.id} onClick={() => setF({ ...f, role: r.id })}>{r.label}</button>
                  ))}
                </div>
              </>
            )}
            {mode !== "reset" && (
              <label>Email
                <input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
              </label>
            )}
            {mode !== "forgot" && (
              <label>{mode === "reset" ? "New password" : "Password"}{mode !== "login" ? ` (${PW_HELP.toLowerCase()})` : ""}
                <input type="password" required minLength={mode === "login" ? 1 : 10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete={mode === "login" ? "current-password" : "new-password"} />
              </label>
            )}
            {mode === "register" && (
              <label className="check agree">
                <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>I have read and accept the <button type="button" className="inline" onClick={() => onLegal("terms")}>Terms of use</button> and the <button type="button" className="inline" onClick={() => onLegal("privacy")}>Privacy policy</button>.</span>
              </label>
            )}
            {notice && <p className="notice" role="status">{notice}</p>}
            {error && <p className="error" role="alert">{error}</p>}
            {needsConfirm && <button type="button" className="secondary" disabled={busy || !f.email} onClick={resend}>Send the confirmation email again</button>}
            <button className="big" disabled={busy || (mode === "register" && !agree)}>{mode === "login" ? "Log in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Change password"}</button>
            <div style={{ marginTop: 6 }}>
              {mode === "login" && <button type="button" className="switch" onClick={() => go("forgot")}>Forgot your password?</button>}
              {mode === "login" && <button type="button" className="switch" onClick={() => go("register")}>New here? Sign up</button>}
              {mode === "register" && <button type="button" className="switch" onClick={() => go("login")}>Have an account? Log in</button>}
              {(mode === "forgot" || mode === "reset") && <button type="button" className="switch" onClick={() => go("login")}>Back to log in</button>}
            </div>
            {mode === "login" && <p className="legal-line">By logging in you agree to our <button type="button" className="inline" onClick={() => onLegal("terms")}>Terms</button> and <button type="button" className="inline" onClick={() => onLegal("privacy")}>Privacy policy</button>.</p>}
          </>
        )}

        {demo && mode === "login" && (
          <div className="demo">
            <p className="muted">Shared demo accounts. No real patient data.</p>
            <div className="row">
              {DEMOS.map((d) => <button key={d.email} type="button" className="secondary" disabled={busy} onClick={() => tryDemo(d.email)}>{d.label}</button>)}
            </div>
          </div>
        )}
        <p className="muted" style={{ marginTop: 18 }}>
          Feeling unwell now? <a href="#" onClick={(e) => { e.preventDefault(); onSkip(); }}>Use patient intake without an account</a>.
        </p>
      </form>
      </div>
    </div>
  );
}
