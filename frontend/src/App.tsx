import { useEffect, useRef, useState } from "react";
import { api, type Language, type User } from "./api";
import Student from "./pages/Student";
import Patient from "./pages/Patient";
import History from "./pages/History";
import Auth, { type AuthMode } from "./pages/Auth";
import Overview from "./pages/Overview";
import Users from "./pages/Users";
import Team from "./pages/Team";
import Announce from "./pages/Announce";
import Feedback from "./pages/Feedback";
import AdminFeedback from "./pages/AdminFeedback";
import Tour, { hasTour, tourKey } from "./Tour";
import Audit from "./pages/Audit";
import Admin from "./pages/Admin";
import Doctor from "./pages/Doctor";
import { MyConsultations } from "./pages/Consult";
import { tr } from "./i18n";
import Landing from "./pages/Landing";
import { Privacy, Terms, CookieNotice } from "./pages/Legal";
import { ErrorBoundary, Logo, ThemeToggle, UserMenu, Wordmark, initials, useTheme } from "./ui";
import { Icon } from "./icons";
import { PatientHome, StudentHome } from "./pages/Home";

type Tab = "landing" | "team" | "announce" | "feedback" | "fbadmin" | "users" | "audit" | "overview" | "home" | "student" | "history" | "patient" | "consults" | "doctor" | "admin" | "auth" | "privacy" | "terms";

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
  const [tour, setTour] = useState(false);
  const [counts, setCounts] = useState<{ feedbackNew: number | null; doctorsPending: number | null }>({ feedbackNew: null, doctorsPending: null });
  const [notice, setNotice] = useState("");
  // Sidebar badges for staff, refreshed whenever they move between pages.
  useEffect(() => { if (user?.role === "admin") api.adminCounts().then(setCounts).catch(() => undefined); }, [user?.id, tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (user) api.announcement().then((r) => setNotice(r.message)).catch(() => undefined); }, [user?.id, tab === "announce"]); // eslint-disable-line react-hooks/exhaustive-deps
  const fromTab = useRef<string>("home"); // the page the user was on before opening feedback
  useEffect(() => { if (tab !== "feedback") fromTab.current = tab; }, [tab]);
  // First visit: show the welcome tour once per account on this device. It can be replayed from the menu.
  useEffect(() => {
    if (!user || !hasTour(user.role)) return;
    try { if (!localStorage.getItem(tourKey(user.id))) setTour(true); } catch { /* storage blocked: skip the auto tour */ }
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const closeTour = () => {
    setTour(false);
    try { if (user) localStorage.setItem(tourKey(user.id), "1"); } catch { /* ignore */ }
  };

  function enter(u: User) {
    setUser(u);
    setTab(u.role === "doctor" ? "doctor" : u.role === "admin" ? adminHome(u) : u.role === "viewer" ? "overview" : "home");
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
  const home = () => setTab(!user ? "landing" : user.role === "doctor" ? "doctor" : user.role === "admin" ? adminHome(user) : user.role === "viewer" ? "overview" : "home");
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

  const APP_TABS: Tab[] = ["team", "announce", "feedback", "fbadmin", "users", "audit", "overview", "home", "student", "history", "patient", "consults", "doctor", "admin", "privacy", "terms"];
  if (user && APP_TABS.includes(tab)) {
    const items: { t: Tab; label: string; icon: string }[] = isLearner
      ? [{ t: "home", label: "Dashboard", icon: "home" }, { t: "student", label: tr(language, "nav_sim"), icon: "ward" }, { t: "history", label: tr(language, "nav_learn"), icon: "book" }, { t: "patient", label: tr(language, "nav_intake"), icon: "chat" }]
      : user.role === "patient"
        ? [{ t: "home", label: "Dashboard", icon: "home" }, { t: "patient", label: tr(language, "nav_intake"), icon: "chat" }, { t: "consults", label: tr(language, "nav_consults"), icon: "calendar" }]
        : user.role === "doctor"
          ? [{ t: "doctor", label: "Consultation requests", icon: "steth" }]
          : user.role === "viewer"
            ? [{ t: "overview", label: "Platform overview", icon: "home" }]
            : adminItems(user, counts);
    const dept = isLearner ? "Teaching ward" : user.role === "patient" ? "Outpatient reception" : user.role === "doctor" ? "Consulting room" : user.role === "viewer" ? "Reporting" : "Medical directorate";
    const roleLine = user.role === "student" ? "Medical student" : user.role === "intern" ? "Intern doctor" : user.role === "doctor" ? "Doctor" : user.role === "admin" ? "Administrator" : user.role === "viewer" ? "Viewer (read-only)" : "Patient";
    const pageTitle = tab === "feedback" ? "Send feedback" : tab === "privacy" ? "Privacy and account" : tab === "terms" ? "Terms of use" : items.find((i) => i.t === tab)?.label ?? "Dashboard";
    const item = (i: { t: Tab; label: string; icon: string; badge?: number | null }, cls: string) => (
      <button key={i.t} className={`${cls} ${tab === i.t ? "on" : ""}`} aria-current={tab === i.t ? "page" : undefined} onClick={() => { setTab(i.t); window.scrollTo(0, 0); }}>
        <Icon name={i.icon} size={19} /><span>{i.label}</span>{!!i.badge && <b className="nav-badge" aria-label={`${i.badge} new`}>{i.badge}</b>}
      </button>
    );
    return (
      <div className="shell">
        <a className="skip" href="#main">Skip to content</a>
        <aside className="side">
          <button className="side-logo" onClick={home} aria-label="ClerkifyDx home"><Logo /><Wordmark /></button>
          <p className="side-dept"><i aria-hidden="true" />{dept}</p>
          <nav aria-label="Main">{items.map((i) => item(i, "side-link"))}</nav>
          <div className="side-foot">
            {user.role !== "admin" && user.role !== "viewer" && <button className="side-link" onClick={() => setTour(true)}><Icon name="book" size={18} /><span>Quick tour</span></button>}
            {user.role !== "admin" && user.role !== "viewer" && <button className="side-link" onClick={() => { setTab("feedback"); window.scrollTo(0, 0); }}><Icon name="chat" size={18} /><span>Send feedback</span></button>}
            <button className="side-link" onClick={() => { setTab("privacy"); window.scrollTo(0, 0); }}><Icon name="lock" size={18} /><span>Privacy and account</span></button>
            <button className="side-link" onClick={logout}><Icon name="out" size={18} /><span>Log out</span></button>
          </div>
        </aside>
        <div className="shell-main">
          <div className="topbar">
            <button className="top-logo" onClick={home} aria-label="ClerkifyDx home"><Logo /><Wordmark /></button>
            <div className="top-crumb">
              <span>{dept}</span>
              <h2>{pageTitle}</h2>
            </div>
            <div className="lang" role="group" aria-label="Language">
              <button aria-pressed={language === "en"} onClick={() => setLanguage("en")}>English</button>
              <button aria-pressed={language === "pcm"} onClick={() => setLanguage("pcm")}>Pidgin</button>
            </div>
            <ThemeToggle theme={theme} onChange={setTheme} />
            <span className="top-sep" aria-hidden="true" />
            <div className="top-user"><UserMenu user={user} onLogout={logout} onPrivacy={() => setTab("privacy")} roleLine={roleLine} onTour={hasTour(user.role) ? () => setTour(true) : undefined} onFeedback={hasTour(user.role) ? () => setTab("feedback") : undefined} /></div>
          </div>
          {tour && <Tour role={user.role} onClose={closeTour} />}
          {notice && <div className="banner notice" role="status">{notice}</div>}
          {mock && <div className="banner">Demo mode: AI service key not set, AI replies are placeholders.</div>}
          {user.role === "doctor" && !user.verified && <div className="banner">Your doctor account is pending verification. Professional features are not enabled yet.</div>}
          <main id="main" tabIndex={-1} className="shell-content">
            <ErrorBoundary resetKey={tab}>
              {tab === "home" && isLearner && <StudentHome user={user} go={(t) => setTab(t)} />}
              {tab === "home" && user.role === "patient" && <PatientHome user={user} go={(t) => setTab(t)} />}
              {tab === "student" && isLearner && <Student language={language} />}
              {tab === "history" && isLearner && <History />}
              {tab === "patient" && <Patient language={language} user={user} />}
              {tab === "consults" && user.role === "patient" && <MyConsultations />}
              {tab === "doctor" && user.role === "doctor" && <Doctor user={user} />}
              {tab === "overview" && (can(user, "overview") || user.role === "viewer") && <Overview viewerOnly={user.role === "viewer"} />}
              {tab === "admin" && can(user, "doctors") && <Admin />}
              {tab === "users" && can(user, "users") && <Users owner={!!user.owner} />}
              {tab === "team" && user.role === "admin" && user.owner && <Team meId={user.id} />}
              {tab === "announce" && can(user, "announce") && <Announce />}
              {tab === "fbadmin" && can(user, "feedback") && <AdminFeedback />}
              {tab === "feedback" && hasTour(user.role) && <Feedback page={fromTab.current} />}
              {tab === "audit" && can(user, "audit") && <Audit />}
              {tab === "privacy" && <Privacy user={user} onDeleted={() => { setUser(null); setTab("landing"); }} />}
              {tab === "terms" && <Terms />}
            </ErrorBoundary>
          </main>
        </div>
        <nav className="tabbar" aria-label="Main">{items.map((i) => item(i, "tab-link"))}</nav>
        <CookieNotice onMore={() => { setTab("privacy"); window.scrollTo(0, 0); }} />
      </div>
    );
  }

  return (
    <div className="app">
      <a className="skip" href="#main">Skip to content</a>
      <header className="header">
        <button className="logo" onClick={home} aria-label="ClerkifyDx home"><Logo /><Wordmark /></button>
        <nav aria-label="Main">
          {!user && nav("landing", "Home")}
          {isLearner && <>{nav("home", "Dashboard")}{nav("student", tr(language, "nav_sim"))}{nav("history", tr(language, "nav_learn"))}</>}
          {user?.role === "patient" && nav("home", "Dashboard")}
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
      <main id="main" tabIndex={-1} className={tab === "landing" ? "wide" : ""}>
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

/** An admin page is allowed when the user is the owner or was given that permission. */
function can(user: User, scope: string) {
  return user.role === "admin" && (!!user.owner || !!user.scopes?.includes(scope));
}

function adminItems(user: User, c: { feedbackNew: number | null; doctorsPending: number | null }) {
  const all: { t: Tab; label: string; icon: string; scope?: string; badge?: number | null }[] = [
    { t: "overview", label: "Platform overview", icon: "home", scope: "overview" },
    { t: "admin", label: "Doctor verification", icon: "shield", scope: "doctors", badge: c.doctorsPending },
    { t: "users", label: "Users", icon: "users", scope: "users" },
    { t: "fbadmin", label: "Feedback", icon: "chat", scope: "feedback", badge: c.feedbackNew },
    { t: "announce", label: "Announcements", icon: "bell", scope: "announce" },
    { t: "audit", label: "Activity log", icon: "book", scope: "audit" },
    { t: "team", label: "Team and access", icon: "lock" },
  ];
  return all.filter((i) => (i.scope ? can(user, i.scope) : !!user.owner));
}

/** Where an admin lands after login: the first page they are allowed to open. */
function adminHome(user: User): Tab {
  return adminItems(user, { feedbackNew: null, doctorsPending: null })[0]?.t ?? "privacy";
}
