import { Database } from "bun:sqlite";
import { parentPort, workerData } from "node:worker_threads";

// PASSIVE copies only committed pages and never waits for a reader or writer.
// Retry remaining pages on the next pass, including during an online backup.
const db = new Database(workerData, { create: false });
db.exec("PRAGMA synchronous=NORMAL");
const timer = setInterval(() => db.exec("PRAGMA wal_checkpoint(PASSIVE)"), 500);
parentPort?.once("message", () => {
  clearInterval(timer);
  db.close();
  parentPort?.close();
});
