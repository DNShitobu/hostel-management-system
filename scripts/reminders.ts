// Sends viewing reminders for the next 24 hours. Schedule it hourly once the site is online.
import { db } from "../src/lib/db";
import { sendReminders } from "../src/lib/viewings";

sendReminders()
  .then((count) => console.log(`Reminders sent for ${count} viewing(s).`))
  .finally(() => db.$disconnect());
