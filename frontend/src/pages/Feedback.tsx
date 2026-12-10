import { useState } from "react";
import { api } from "../api";

const CATS = [["idea", "An idea"], ["problem", "Something is wrong"], ["praise", "Something I like"], ["other", "Other"]] as const;

export default function Feedback({ page }: { page: string }) {
  const [rating, setRating] = useState(0);
  const [category, setCategory] = useState<string>("idea");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { await api.sendFeedback({ rating: rating || undefined, category, message, page }); setSent(true); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }

  if (sent) return (
    <div className="dash fb">
      <div className="sheet fb-done" role="status">
        <h1>Thank you</h1>
        <p>Your feedback reached the ClerkifyDx team. We read every message.</p>
        <button className="secondary" onClick={() => { setSent(false); setMessage(""); setRating(0); }}>Send another</button>
      </div>
    </div>
  );

  return (
    <div className="dash fb">
      <div className="dash-head"><div><h1>Send feedback</h1><p className="muted">Tell us what works and what does not. It helps us improve ClerkifyDx.</p></div></div>
      <form className="sheet fb-form" onSubmit={submit}>
        <fieldset>
          <legend>How is ClerkifyDx working for you?</legend>
          <div className="fb-stars" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} out of 5`} className={n <= rating ? "on" : ""} onClick={() => setRating(n === rating ? 0 : n)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
              </button>
            ))}
            <span className="muted">{rating ? ["", "Poor", "Fair", "Good", "Very good", "Excellent"][rating] : "Optional"}</span>
          </div>
        </fieldset>
        <fieldset>
          <legend>What is it about?</legend>
          <div className="fb-cats">
            {CATS.map(([v, l]) => <button type="button" key={v} aria-pressed={category === v} className={category === v ? "on" : ""} onClick={() => setCategory(v)}>{l}</button>)}
          </div>
        </fieldset>
        <label>Your message
          <textarea required minLength={5} maxLength={1500} rows={6} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="What happened, or what would you like to see?" />
        </label>
        <p className="muted fb-note">Please do not include medical details or other people&rsquo;s personal information.</p>
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={busy || message.trim().length < 5}>{busy ? "Sending…" : "Send feedback"}</button>
      </form>
    </div>
  );
}
