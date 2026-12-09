import { config } from "./config.js";
import { seedAdmin, seedViewer } from "./auth.js";
import { DEMO_PASSWORD, seedDemo } from "./demo.js";
import { initDb, pool } from "./db.js";

if (config.isProd && !config.demoSeed) throw new Error("Refusing to seed demo accounts in production");

await initDb();
await seedAdmin();
await seedViewer();
if (!config.adminEmail) {
  console.log("Tip: set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env to also create an admin.");
}
await seedDemo(console.log);
console.log(`\nDemo password for all demo accounts: ${DEMO_PASSWORD}`);
await pool.end();
