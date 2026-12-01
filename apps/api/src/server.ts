import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const { app } = await buildApp(config, { server: { logger: { level: "warn" } } });
await app.listen({ port: config.port, host: config.host });
console.log(`Solstice API on http://${config.host}:${config.port}`);
console.log(`  scenes  ${config.scenesDir}`);
console.log(`  index   ${config.databasePath}`);
