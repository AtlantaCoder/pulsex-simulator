import { makeApp } from "./app.js";
try {
  const port = Number(process.env.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  const app = await makeApp({ log: true });
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    await app.close();
  }
  process.once("SIGINT", () => {
    void stop();
  });
  process.once("SIGTERM", () => {
    void stop();
  });
  try {
    await app.listen({ port, host: process.env.HOST ?? "127.0.0.1" });
  } catch {
    await stop();
    throw new Error("Listen failed");
  }
} catch {
  // Configuration and driver failures may contain connection details. Never echo them.
  console.error(
    "PulseX could not start. Check PORT, APP_ORIGIN, private database connectivity and applied migrations.",
  );
  process.exitCode = 1;
}
