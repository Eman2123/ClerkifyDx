import { useCallback, useEffect, useState } from "react";
import { api, type FeedbackItem } from "../api";

const CAT: Record<string, string> = { idea: "Idea", problem: "Problem", praise: "Praise", other: "Other" };
const ROLE: Record<string, string> = { student: "Student", intern: "Intern doctor", patient: "Patient", doctor: "Doctor" };

export default function AdminFeedback() {
  const [status, setStatus] = useState<"new" | "done">("new");
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [meta, setMeta] = useState({ newCount: 0, doneCount: 0, averageRating: null as number | null });
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api.adminFeedback(status).then((r) => { setItems(r.items); setMeta({ newCount: r.newCount, doneCount: r.doneCount, averageRating: r.averageRating }); })
      .catch((e: Error) => setError(e.message));
  }, [status]);
  useEffect(() => { setItems(null); load(); }, [load]);

  async function mark(id: string, s: "new" | "done") {
    try { await api.setFeedbackStatus(id, s); load(); } catch (e) { setError((e as Error).message); }
  }

  return (
    <div className="dash">
      <div className="dash-head"><div><h1>Feedback</h1><p className="muted">What users have told us. Mark a message done once you have dealt with it.</p></div></div>
      <div className="band">
        <div><b className="num">{meta.newCount}</b><span>New</span></div>
        <div><b className="num">{meta.doneCount}</b><span>Done</span></div>
        <div><b className="num">{meta.averageRating ?? "-"}</b><span>Average rating out of 5</span></div>
      </div>
      <div className="ftabs" role="tablist" aria-label="Feedback status">
        <button role="tab" aria-selected={status === "new"} className={status === "new" ? "on" : ""} onClick={() => setStatus("new")}>New ({meta.newCount})</button>
        <button role="tab" aria-selected={status === "done"} className={status === "done" ? "on" : ""} onClick={() => setStatus("done")}>Done ({meta.doneCount})</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="sheet">
        {items === null ? <p className="pad muted">Loading feedback…</p> : items.length === 0 ? <p className="pad muted">{status === "new" ? "Nothing new. You are all caught up." : "Nothing marked done yet."}</p> : items.map((f) => (
          <div key={f.id} className="fb-item">
            <div className="fb-top">
              <span className={`fb-cat c-${f.category}`}>{CAT[f.category]}</span>
              {f.rating && <span className="fb-rate" aria-label={`${f.rating} out of 5`}>{"★".repeat(f.rating)}<i>{"★".repeat(5 - f.rating)}</i></span>}
              <small className="muted">{f.userName ?? "Deleted user"} · {ROLE[f.role] ?? f.role}{f.userEmail ? ` · ${f.userEmail}` : ""}</small>
              <small className="muted fb-date">{new Date(f.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>
            </div>
            <p>{f.message}</p>
            <div className="fb-foot">
              {f.page && <small className="muted">Sent from: {f.page}</small>}
              <button className="secondary" onClick={() => mark(f.id, f.status === "new" ? "done" : "new")}>{f.status === "new" ? "Mark done" : "Reopen"}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
