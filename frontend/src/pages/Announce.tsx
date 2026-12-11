import { useEffect, useState } from "react";
import { api } from "../api";

export default function Announce() {
  const [live, setLive] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { api.announcement().then((r) => { setLive(r.message); setText(r.message); }).catch((e: Error) => setError(e.message)); }, []);

  async function save(next: string) {
    setError(""); setMsg("");
    try { await api.setAnnouncement(next); setLive(next); setText(next); setMsg(next ? "Published. Signed-in users will see it at the top of their page." : "Removed. Nobody sees it now."); }
    catch (e) { setError((e as Error).message); }
  }

  return (
    <div className="dash fb">
      <div className="dash-head"><div><h1>Announcements</h1><p className="muted">One short notice shown at the top of every signed-in page, for example planned maintenance or a new feature.</p></div></div>
      <div className="sheet fb-form">
        <label>Notice <span className="muted">({text.length}/280)</span>
          <textarea rows={3} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} placeholder="Example: ClerkifyDx will be down for maintenance on Sunday from 10:00 to 11:00." />
        </label>
        {text.trim() && <div className="banner" aria-label="Preview">{text}</div>}
        {error && <p className="error" role="alert">{error}</p>}
        {msg && <p role="status" className="muted">{msg}</p>}
        <div className="tm-row">
          <button onClick={() => save(text.trim())} disabled={text.trim() === (live ?? "")}>Publish</button>
          <button className="secondary" onClick={() => save("")} disabled={!live}>Remove notice</button>
        </div>
      </div>
    </div>
  );
}
