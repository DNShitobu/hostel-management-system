// Sample data for local testing. Every name, address and number here is made up.
// Test sign-ins (local only): admin@example.test, landlord@example.test
// Password for both: the value of TEST_PASSWORD below.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const TEST_PASSWORD = "local-test-only";
const db = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production" || !process.env.DATABASE_URL?.includes("@127.0.0.1:")) {
    throw new Error("The sample data is for a local database only.");
  }
  if (await db.user.count()) return console.log("The database already has users; nothing added.");

  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 12);
  await db.user.create({ data: { name: "Site Admin", email: "admin@example.test", role: "ADMIN", passwordHash } });
  const landlord = await db.user.create({
    data: { name: "Sample Landlord", email: "landlord@example.test", role: "LANDLORD", passwordHash, verifiedAt: new Date() },
  });
  const units = (n: number) => ({ create: Array.from({ length: n }, (_, i) => ({ label: `Bed ${i + 1}` })) });
  const property = (name: string, lat: number, lng: number) => ({
    landlordId: landlord.id,
    name,
    area: "North Gate",
    nearSchool: "Sample University",
    address: "14 Sample Road",
    description: "Water tank, study desk and a wardrobe for each person.",
    rules: "Gate locked at 11 pm.",
    latitude: lat,
    longitude: lng,
    status: "PUBLISHED" as const,
  });
  await db.property.create({
    data: {
      ...property("Palm Court Hostel", 5.6512, -0.1874),
      rooms: { create: { name: "Room 7", capacity: 2, genderRule: "FEMALE", lettingMode: "BED", pricePesewas: 300000, units: units(2) } },
    },
  });
  await db.property.create({
    data: {
      ...property("Adom Lodge", 5.6581, -0.1902),
      rooms: { create: { name: "Room 2", capacity: 1, lettingMode: "WHOLE", pricePesewas: 550000, units: { create: { label: "Whole room" } } } },
    },
  });
  console.log("Sample data added.");
}

main().finally(() => db.$disconnect());
