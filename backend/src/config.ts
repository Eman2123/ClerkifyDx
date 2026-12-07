import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  corsOrigins: (process.env.CORS_ORIGIN ?? "http://localhost:5173").split(",").map((o) => o.trim().replace(/\/$/, "")),
  // Neon (Postgres) connection string, e.g. postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "dev-only-secret-change-me",
  // Public demo: seeds shared demo accounts at startup and shows "Try demo" buttons. Never enable with real users.
  demoSeed: process.env.ALLOW_DEMO_SEED === "true",
  // Public URL of the web app, used for links in emails (e.g. https://clerkifydx.vercel.app). No trailing slash.
  appUrl: (process.env.APP_URL ?? "http://localhost:5173").replace(/\/$/, ""),
  email: {
    // Transactional email through Resend (https://resend.com). Without an API key, email verification and password reset are disabled.
    apiKey: process.env.RESEND_API_KEY ?? "",
    from: process.env.EMAIL_FROM ?? "ClerkifyDx <onboarding@resend.dev>",
    apiUrl: process.env.RESEND_API_URL ?? "https://api.resend.com/emails",
  },
  // Session cookie. Use COOKIE_SAMESITE=none only if the API is on a different site than the web app.
  cookieSameSite: ((process.env.COOKIE_SAMESITE ?? "lax").toLowerCase() as "lax" | "strict" | "none"),
  adminEmail: (process.env.ADMIN_EMAIL ?? "").toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
  isProd: process.env.NODE_ENV === "production",
  // OpenAI-compatible chat completions endpoint. Set MODEL_API_BASE_URL / MODEL_NAME / MODEL_API_KEY in the environment.
  ai: {
    baseUrl: (process.env.MODEL_API_BASE_URL?.trim() || "https://api.meta.ai/v1").replace(/\/$/, ""),
    apiKey: process.env.MODEL_API_KEY ?? "",
    // Choose a mode/model that does not train on prompts: patient data may pass through here.
    model: process.env.MODEL_NAME?.trim() || "muse-spark-1.3",
    // Optional: minimal | low | medium | high | xhigh | max. Unset = model default.
    reasoningEffort: process.env.MODEL_REASONING_EFFORT?.trim() ?? "",
    mock: process.env.MOCK_LLM === "true" || !process.env.MODEL_API_KEY,
  },
};

if (config.isProd && config.jwtSecret === "dev-only-secret-change-me") {
  throw new Error("Set JWT_SECRET in production");
}

export const emailEnabled = !!config.email.apiKey;
