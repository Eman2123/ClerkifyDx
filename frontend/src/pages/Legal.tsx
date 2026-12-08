import { useState } from "react";
import { api, type User } from "../api";

const CONTACT = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim();

function Contact() {
  return CONTACT ? <p>Questions or requests about your data: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p> : null;
}

export function Privacy({ user, onDeleted }: { user: User | null; onDeleted: () => void }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function remove() {
    setBusy(true); setErr("");
    try { await api.deleteAccount(pw); onDeleted(); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <article className="legal">
      <h1>Privacy policy</h1>
      <p className="muted">Last updated 8 December 2026. Please read this before you use ClerkifyDx.</p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Account details:</b> your name, email address, role (student, intern, patient or doctor) and a hashed password. We never store your password in readable form.</li>
        <li><b>Symptom intake:</b> the messages you type in the patient intake and the structured summary built from them, if you start an intake.</li>
        <li><b>Consultations:</b> your request to a doctor and the messages exchanged once the doctor accepts.</li>
        <li><b>Learning activity:</b> the cases you practise, your questions, tests you request and the feedback you receive.</li>
        <li><b>Security records:</b> sign-in events with IP address and browser details, used to detect abuse.</li>
      </ul>

      <h2>Why we use it</h2>
      <p>To run the service you asked for: simulated practice for learners, and symptom intake and doctor consultations for patients. We do not sell your data and we do not use it for advertising.</p>

      <h2>Who else handles it</h2>
      <ul>
        <li><b>An AI service provider</b> receives the text of your simulation and intake messages so it can generate replies. Do not type your name, phone number or address into the intake.</li>
        <li><b>A verified doctor</b> sees your symptom summary only after they accept your consultation request.</li>
        <li><b>Infrastructure providers</b> host the app, store the database and send emails (confirmation and password reset).</li>
      </ul>

      <h2>Emergencies and medical advice</h2>
      <p>ClerkifyDx is not a medical device and does not diagnose or treat. The AI collects symptoms and passes them to a doctor. If you think you are having an emergency, go to the nearest hospital or call your local emergency number now.</p>

      <h2>Cookies and local storage</h2>
      <p>ClerkifyDx sets one essential cookie that keeps you signed in. It is secure, cannot be read by scripts on the page, and is removed when you log out or it expires. Your browser also stores your light or dark theme choice and whether you have seen the cookie notice. We use no advertising, tracking or analytics cookies.</p>

      <h2>Keeping it safe</h2>
      <p>Passwords are hashed, sessions use secure cookies, sign-in attempts are rate limited and connections are encrypted. No system is perfectly secure, so please use a strong password that you do not use elsewhere.</p>

      <h2>Your choices</h2>
      <p>You can ask us to correct your details, and you can delete your account at any time. Deleting your account removes your profile, learning history, intake sessions and consultation messages. Security records are kept in a form that is not linked to your name. We aim to follow the Nigeria Data Protection Act 2023.</p>
      <Contact />

      <h2>Children</h2>
      <p>ClerkifyDx is for adults. If you are under 18, use it only with a parent or guardian.</p>

      <h2>Changes</h2>
      <p>If we change this policy we will update the date above.</p>

      {user && user.role !== "admin" && (
        <section className="legal-del">
          <h2>Delete my account</h2>
          <p>This cannot be undone. Enter your password to confirm.</p>
          <div className="row">
            <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Your password" aria-label="Your password" />
            <button className="danger" disabled={busy || !pw} onClick={remove}>Delete account</button>
          </div>
          {err && <p className="error" role="alert">{err}</p>}
        </section>
      )}
    </article>
  );
}

export function CookieNotice({ onMore }: { onMore: () => void }) {
  const [show, setShow] = useState(() => { try { return !localStorage.getItem("cookie-notice"); } catch { return false; } });
  if (!show) return null;
  const close = () => { try { localStorage.setItem("cookie-notice", "1"); } catch { /* ignore */ } setShow(false); };
  return (
    <div className="cookie" role="region" aria-label="Cookie notice">
      <p>ClerkifyDx uses one essential cookie to keep you signed in, and stores your theme choice in your browser. No advertising or tracking cookies.</p>
      <div>
        <button className="secondary" onClick={onMore}>Read more</button>
        <button onClick={close}>Got it</button>
      </div>
    </div>
  );
}

export function Terms() {
  return (
    <article className="legal">
      <h1>Terms of use</h1>
      <p className="muted">Last updated 8 December 2026.</p>

      <h2>What ClerkifyDx is</h2>
      <p>ClerkifyDx is educational software. It lets medical students practise taking a history from a simulated patient, and lets patients organise their symptoms for a doctor to read. It is not a medical device and does not replace a doctor.</p>

      <h2>Not medical advice</h2>
      <p>Nothing on ClerkifyDx is a diagnosis, treatment or medical advice. Simulated patients, test results and AI feedback are for learning only and may contain errors. In an emergency, go to the nearest hospital.</p>

      <h2>Your account</h2>
      <ul>
        <li>Give accurate details and keep your password private. You are responsible for activity on your account.</li>
        <li>Doctor accounts are checked by an administrator before they can see patient summaries.</li>
        <li>Do not share another person’s health information without their permission.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>Do not try to break, overload or gain unauthorised access to the service, do not use it to harass others, and do not try to make the simulated patient or the intake AI ignore its rules.</p>

      <h2>Availability</h2>
      <p>We may change, pause or stop the service at any time. We do not promise it will always be available or error free.</p>

      <h2>Liability</h2>
      <p>To the extent the law allows, ClerkifyDx and its team are not liable for loss or harm that comes from using the service, including from relying on simulated or AI-generated content.</p>

      <h2>Ending your use</h2>
      <p>You can delete your account at any time from the privacy page. We may suspend accounts that break these terms.</p>
      <Contact />
    </article>
  );
}
