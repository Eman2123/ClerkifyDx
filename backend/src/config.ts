import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  corsOrigins: (process.env.CORS_ORIGIN ?? "http://localhost:5173").split(",").map((o) => o.trim().replace(/\/$/, "")),
  // Neon (Postgres) connection string, e.g. postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "dev-only-secret-change-me",
  // Public hackathon demo: seeds shared demo accounts at startup and shows "Try demo" buttons. Never enable with real users.
  demoSeed: process.env.ALLOW_DEMO_SEED === "true",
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
;

if (config.isProd && config.jwtSecret === "dev-only-secret-change-me") {
  throw new Error("Set JWT_SECRET in production");
}
