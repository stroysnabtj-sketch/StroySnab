import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

process.env.NEXT_TELEMETRY_DISABLED = "1";
process.env.SKIP_ENV_VALIDATION = "1";

const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");

const result = spawnSync(process.execPath, [next, "build"], {
  stdio: "inherit",
});

if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;

