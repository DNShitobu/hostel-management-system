import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { cleanPhoto } from "@/lib/storage";

describe("cleanPhoto", () => {
  it("removes the metadata a phone adds, including GPS", async () => {
    const original = await sharp({ create: { width: 20, height: 20, channels: 3, background: "#888888" } })
      .withExif({ IFD0: { Copyright: "secret" }, IFD3: { GPSLatitudeRef: "N" } })
      .jpeg()
      .toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    expect((await sharp(await cleanPhoto(original)).metadata()).exif).toBeUndefined();
  });
});
