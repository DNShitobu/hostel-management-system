import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";

// Stands in for SMS and email while the app runs locally: messages go to the server log.
export function sendText(to: string, message: string) {
  if (process.env.SMS_PROVIDER) throw new Error("No SMS provider is wired up yet.");
  console.log(`[message to ${to}] ${message}`);
  // The browser tests read codes from this file.
  const log = process.env.MESSAGE_LOG;
  if (log) {
    mkdirSync(path.dirname(log), { recursive: true });
    appendFileSync(log, `[message to ${to}] ${message}\n`);
  }
}
