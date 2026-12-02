import app from "./app.js";
import { initDB, pool } from "./config/db.js";
import config from "./config/env.js";

async function startServer(): Promise<void> {
  await initDB();

  const server = app.listen(config.port, () => {
    console.log(`EventHive API listening on port ${config.port}`);
  });

  const shutdown = (): void => {
    server.close((error) => {
      if (error) {
        console.error("HTTP server shutdown failed", error);
        process.exitCode = 1;
      }
      void pool.end();
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

startServer().catch((error: unknown) => {
  console.error("Failed to start EventHive API", error);
  process.exitCode = 1;
});