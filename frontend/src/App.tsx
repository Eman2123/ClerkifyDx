import { useEffect, useState } from "react";
import { api, type Language, type User } from "./api";
import Student from "./pages/Student";
import Patient from "./pages/Patient";
import History from "./pages/History";
import Auth, { type AuthMode } from "./pages/Auth";
import Admin from "./pages/Admin";
import Doctor from "./pages/Doctor";
import { MyConsultations } from "./pages/Consult";
import { tr } from "./i18n";
import Landing from "./pages/Landing";
import { Privacy, Terms, CookieNotice } from "./pages/Legal";
import { ErrorBoundary, Logo, ThemeToggle, UserMenu, Wordmark, useTheme } from "./ui";

type Tab = "landing" | "student" | "history" | "patient" | "consults" | "doctor" | "admin" | "auth" | "privacy" | "terms";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("landing");
  const [language, setLanguage] = useState<Language>("en");
  const [mock, setMock] = useState<boolean | null>(null);
  const [demo, setDemo] = useState(false);
  const [theme, setTheme] = useTheme();
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authToken, setAuthToken] = useState<string | undefined>(undefined);

  const isLearner = user?.role === "student" || user?.role === "intern";

  function enter(u: User) {
    setUser(u);
    setTab(u.role === "student" || u.role === "intern" ? "student" : u.role === "doctor" ? "doctor" : u.role === "admin" ? "admin" : "patient");
  }

  useEffect(() => {
    api.health().then((h) => { setMock(h.mockLlm); setDemo(!!h.demo); }).catch(() => setMock(null));
    // Links from emails: /?verify=TOKEN, /?reset=TOKEN, /?forgot=1. Read once, then remove them from the address bar.
    const q = new URLSearchParams(window.location.search);
    const link: [string, AuthMode][] = [["verify", "verify"], ["reset", "reset"], ["forgot", "forgot"]];
    const hit = link.find(([k]) => q.has(k));
    if (hit) {
      setAuthToken(q.get(hit[0]) ?? undefined);
      setAuthMode(hit[1]);
      setTab("auth");
      window.history.replaceState(null, "", window.location.pathname);
      return setReady(true);
    }
    // The session cookie is httpOnly, so just ask the server who we are. A 401 simply means "not logged in".
    api
      .me()
      .then((r) => enter(r.user))
      .catch(() => { /* anonymous */ })
      .finally(() => setReady(true));
  }, []);

  function logout() {
    api.logout().catch(() => { /* cookie is cleared server-side; ignore network errors */ });
    setUser(null);
    setTab("landing");
  }

  if (!ready) return null;

  const goAuth = (m: "login" | "register") => { setAuthMode(m); setTab("auth"); };
  const home = () => setTab(!user ? "landing" : isLearner ? "student" : user.role === "doctor" ? "doctor" : user.role === "admin" ? "admin" : "patient");
  const nav = (t: Tab, label: string) => (
    <button className={tab === t ? "active" : ""} aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)}>{label}</button>
  );

  if (tab === "auth") {
    return (
      <ErrorBoundary resetKey={tab}>
        <Auth onAuth={enter} onSkip={() => setTab("patient")} onBack={() => setTab("landing")} onLegal={(p) => { setTab(p); window.scrollTo(0, 0); }} demo={demo} initialMode={authMode} token={authToken} key={authMode} theme={theme} onTheme={setTheme} />
        <CookieNotice onMore={() => { setTab("privacy"); window.scrollTo(0, 0); }} />
      </ErrorBoundary>
    );
  }

  return (
    <div className="app" data-surface={tab === "admin" ? "console" : undefined}>
      <a className="skip" href="#main">Skip to content</a>
      <header className="header">
        <button className="logo" onClick={home} aria-label="ClerkifyDx home"><Logo /><Wordmark /></button>
        <nav aria-label="Main">
          {!user && nav("landing", "Home")}
          {isLearner && <>{nav("student", tr(language, "nav_sim"))}{nav("history", tr(language, "nav_learn"))}</>}
          {(!user || user.role === "patient" || isLearner) && nav("patient", tr(language, "nav_intake"))}
          {user?.role === "patient" && nav("consults", tr(language, "nav_consults"))}
          {user?.role === "doctor" && nav("doctor", "Doctor dashboard")}
          {user?.role === "admin" && nav("admin", "Verify doctors")}
        </nav>
        <div className="lang" role="group" aria-label="Language">
          <button aria-pressed={language === "en"} onClick={() => setLanguage("en")}>English</button>
          <button aria-pressed={language === "pcm"} onClick={() => setLanguage("pcm")}>Pidgin</button>
        </div>
        <ThemeToggle theme={theme} onChange={setTheme} />
        {user ? (
          <UserMenu user={user} onLogout={logout} onPrivacy={() => setTab("privacy")} />
        ) : (
          <div className="row">
            <button className="secondary" onClick={() => goAuth("login")}>Log in</button>
            <button onClick={() => goAuth("register")}>Sign up</button>
          </div>
        )}
      </header>
      {mock && <div className="banner">Demo mode: AI service key not set, AI replies are placeholders.</div>}
      {user?.role === "doctor" && !user.verified && (
        <div className="banner">Your doctor account is pending verification. Professional features are not enabled yet.</div>
      )}
      <main id="main" tabIndex={-1} className={tab === "landing" || tab === "admin" ? "wide" : ""}>
        <ErrorBoundary resetKey={tab}>
          {tab === "landing" && <Landing demo={demo} onAuth={enter} onPatient={() => setTab("patient")} onSignup={() => goAuth("register")} />}
          {tab === "student" && isLearner && <Student language={language} />}
          {tab === "history" && isLearner && <History />}
          {tab === "patient" && <Patient language={language} user={user} />}
          {tab === "consults" && user?.role === "patient" && <MyConsultations />}
          {tab === "doctor" && user?.role === "doctor" && <Doctor user={user} />}
          {tab === "admin" && user?.role === "admin" && <Admin />}
          {tab === "privacy" && <Privacy user={user} onDeleted={() => { setUser(null); setTab("landing"); }} />}
          {tab === "terms" && <Terms />}
        </ErrorBoundary>
      </main>
      {(tab === "landing" || tab === "privacy" || tab === "terms") && <footer className="footer">
        {!user && (
          <div className="f-cta">
            <div><h3>Ready for your next history?</h3><p>Practise on an AI patient, or describe your symptoms for a doctor.</p></div>
            <div className="f-cta-btns">
              <button className="big lp-primary" onClick={() => goAuth("register")}>Create an account</button>
              <button className="big lp-ghost" onClick={() => setTab("patient")}>Describe my symptoms</button>
            </div>
          </div>
        )}
        <div className="footer-in">
          <div className="f-brand">
            <span className="logo-static"><Logo /><Wordmark /></span>
            <p>Clerking practice for medical students, and a clear symptom summary for the doctor who sees the patient.</p>
            <p className="f-lang">English and Nigerian Pidgin</p>
          </div>
          <div>
            <h4>Product</h4>
            <ul>
              {!user && <li><button onClick={() => { setTab("landing"); window.scrollTo(0, 0); }}>Home</button></li>}
              {isLearner && <li><button onClick={() => setTab("student")}>{tr(language, "nav_sim")}</button></li>}
              {(!user || user.role === "patient" || isLearner) && <li><button onClick={() => setTab("patient")}>{tr(language, "nav_intake")}</button></li>}
              {user?.role === "patient" && <li><button onClick={() => setTab("consults")}>{tr(language, "nav_consults")}</button></li>}
              {!user && <li><button onClick={() => goAuth("login")}>Log in</button></li>}
              {!user && <li><button onClick={() => goAuth("register")}>Sign up</button></li>}
            </ul>
          </div>
          <div>
            <h4>Built for</h4>
            <ul>
              <li>Medical schools</li><li>Teaching hospitals</li><li>Clinics and primary care</li><li>Individual learners</li>
            </ul>
          </div>
          <div>
            <h4>Safety</h4>
            <ul className="f-safe">
              <li>Emergency signs are checked before any AI reply</li>
              <li>Doctors are verified by an administrator</li>
              <li>Your summary is shared only with your consent</li>
            </ul>
          </div>
          <div>
            <h4>Legal</h4>
            <ul>
              <li><button onClick={() => { setTab("privacy"); window.scrollTo(0, 0); }}>Privacy policy</button></li>
              <li><button onClick={() => { setTab("terms"); window.scrollTo(0, 0); }}>Terms of use</button></li>
            </ul>
          </div>
        </div>
        <p className="f-note">{tr(language, "footer")}</p>
        <div className="f-bottom">
          <span>© {new Date().getFullYear()} ClerkifyDx</span>
          <span>Educational software. Not a medical device.</span>
        </div>
      </footer>}
      <CookieNotice onMore={() => { setTab("privacy"); window.scrollTo(0, 0); }} />
    </div>
  );
}
