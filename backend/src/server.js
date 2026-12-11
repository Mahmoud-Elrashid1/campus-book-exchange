import app from "./app.js";
import { pool } from "./config/database.js";
import { env } from "./config/env.js";

const server = app.listen(env.port, () => {
  console.log(`Campus Book Exchange API listening on port ${env.port}.`);
});

server.on("error", (error) => {
  console.error("Could not start the API server:", error.message);
  process.exitCode = 1;
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; closing the API server.`);

  const forceExit = setTimeout(() => {
    console.error("API shutdown timed out; forcing exit.");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  server.close((serverError) => {
    pool
      .end()
      .then(() => {
        clearTimeout(forceExit);
        if (serverError) {
          console.error("API server shutdown failed:", serverError.message);
          process.exitCode = 1;
        } else {
          console.log("API server and PostgreSQL pool closed.");
        }
      })
      .catch((error) => {
        clearTimeout(forceExit);
        console.error("Could not close the PostgreSQL pool:", error.message);
        process.exitCode = 1;
      });
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
