import app from "./app.js";
import { initializeDatabase, pool } from "./config/db.js";
import { env } from "./config/env.js";

async function startServer(): Promise<void> {
  await initializeDatabase();

  const server = app.listen(env.PORT, () => {
    console.log(`EventHive API listening on port ${env.PORT}`);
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