import { buildApp } from "./app";
import { loadConfig } from "./config";

const config = loadConfig();
const { app } = await buildApp(config);

try {
  await app.listen({ port: config.port, host: "0.0.0.0" });
  app.log.info(`OwnStream server on :${config.port} (payments: ${config.provider})`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => void app.close().then(() => process.exit(0)));
}
