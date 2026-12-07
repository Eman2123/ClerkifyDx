import { config, emailEnabled } from "./config.js";

interface Mail { to: string; subject: string; text: string; html: string }

/** Sends one transactional email through Resend. Throws if the provider rejects it. */
export async function sendEmail(m: Mail): Promise<void> {
  if (!emailEnabled) throw new Error("Email is not configured");
  const res = await fetch(config.email.apiUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.email.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: config.email.from, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
  });
  if (!res.ok) throw new Error(`Email provider error ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string, button?: { label: string; url: string }): string {
  return `<!doctype html><html><body style="margin:0;background:#F1F5FD;font-family:Arial,Helvetica,sans-serif;color:#0C1F3F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:#1E56C4;padding:18px 24px;color:#ffffff;font-size:20px;font-weight:bold">Clerkify<span style="color:#01F4FC">Dx</span></td></tr>
<tr><td style="padding:24px"><h2 style="margin:0 0 12px;font-size:20px">${esc(title)}</h2>
<p style="margin:0 0 20px;line-height:1.5;color:#51638A">${body}</p>
${button ? `<p style="margin:0 0 20px"><a href="${esc(button.url)}" style="background:#2262E0;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">${esc(button.label)}</a></p>
<p style="margin:0;font-size:12px;color:#51638A;word-break:break-all">If the button does not work, copy this link:<br>${esc(button.url)}</p>` : ""}
</td></tr></table>
<p style="font-size:12px;color:#51638A;max-width:480px">ClerkifyDx is not a medical device. If you did not request this email, you can ignore it.</p>
</td></tr></table></body></html>`;
}

export const mails = {
  verify(to: string, name: string, url: string): Mail {
    return {
      to, subject: "Confirm your ClerkifyDx email",
      text: `Hi ${name},\n\nConfirm your email to activate your ClerkifyDx account (link valid for 24 hours):\n${url}\n\nIf you did not sign up, ignore this email.`,
      html: layout("Confirm your email", `Hi ${esc(name)}, confirm your email to activate your account. The link works for 24 hours.`, { label: "Confirm email", url }),
    };
  },
  reset(to: string, name: string, url: string): Mail {
    return {
      to, subject: "Reset your ClerkifyDx password",
      text: `Hi ${name},\n\nUse this link to choose a new password (valid for 1 hour):\n${url}\n\nIf you did not ask for this, ignore this email. Your password stays the same.`,
      html: layout("Reset your password", `Hi ${esc(name)}, use the button below to choose a new password. The link works for 1 hour. If you did not ask for this, ignore this email.`, { label: "Choose a new password", url }),
    };
  },
  alreadyRegistered(to: string, name: string, url: string): Mail {
    return {
      to, subject: "You already have a ClerkifyDx account",
      text: `Hi ${name},\n\nSomeone tried to sign up with this email, but you already have an account. You can reset your password here if needed:\n${url}\n\nIf this was not you, ignore this email.`,
      html: layout("You already have an account", `Hi ${esc(name)}, someone tried to sign up with this email address, but an account already exists. If you forgot your password you can reset it. If this was not you, ignore this email.`, { label: "Reset password", url }),
    };
  },
};
