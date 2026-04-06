import { initDatabase } from "../db/initDatabase.js";

declare global {
  var __dbInitPromise: Promise<void> | undefined;
}

export async function ensureDbInit() {
  if (!global.__dbInitPromise) {
    global.__dbInitPromise = initDatabase()
      .then(() => undefined)
      .catch((err) => {
        global.__dbInitPromise = undefined;
        throw err;
      });
  }
  await global.__dbInitPromise;
}
