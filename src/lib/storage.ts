// Uploaded files live in ./storage, outside the web root. Only /files/[id] serves them.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { Refused } from "./listings";

const ROOT = process.env.STORAGE_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "storage");
// Phone photos are often over 5 MB; they are shrunk after upload.
export const MAX_BYTES = 10 * 1024 * 1024;

/**
 * Re-saves a photo. This drops its metadata (phones record GPS position, which would
 * give away the exact address) and shrinks it for slow connections.
 */
export function cleanPhoto(input: Buffer) {
  return sharp(input).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
}

export async function saveUpload(file: unknown, kind: "PHOTO" | "ID_DOCUMENT" | "OWNERSHIP") {
  if (!(file instanceof File) || file.size === 0) throw new Refused("Choose a file first.");
  if (file.size > MAX_BYTES) throw new Refused("The file must be smaller than 10 MB.");
  let data: Buffer = Buffer.from(await file.arrayBuffer());
  const isPdf = data.subarray(0, 5).toString() === "%PDF-";
  let mimeType = "application/pdf";
  if (!isPdf || kind === "PHOTO") {
    // Decoding proves it really is an image, whatever the file name says.
    try {
      data = await cleanPhoto(data);
    } catch {
      throw new Refused(kind === "PHOTO" ? "Upload a JPG, PNG or WebP photo." : "Upload a photo or a PDF.");
    }
    mimeType = "image/webp";
  }
  const name = `${randomUUID()}.${mimeType === "image/webp" ? "webp" : "pdf"}`;
  await mkdir(ROOT, { recursive: true });
  await writeFile(path.join(/*turbopackIgnore: true*/ ROOT, name), data);
  return { path: name, mimeType };
}

export function readUpload(name: string) {
  return readFile(path.join(/*turbopackIgnore: true*/ ROOT, path.basename(name)));
}

export async function removeUpload(name: string) {
  await unlink(path.join(/*turbopackIgnore: true*/ ROOT, path.basename(name))).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
}
