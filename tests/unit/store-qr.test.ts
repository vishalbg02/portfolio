import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { profile } from "@/content/profile";
import { qrMatrix, qrSize } from "@/lib/contact/qr";

/** The QR drawn as StoreQR draws it (dark modules on a light tile, 4-module quiet zone), at 6 px a module. */
function pixels(m: boolean[][], scale = 6) {
  const side = qrSize(m) * scale;
  const px = new Uint8ClampedArray(side * side * 4).fill(255);
  m.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (!dark) return;
      for (let y = 0; y < scale; y++)
        for (let x = 0; x < scale; x++) {
          const i = (((r + 4) * scale + y) * side + (c + 4) * scale + x) * 4;
          px[i] = px[i + 1] = px[i + 2] = 13;
        }
    }),
  );
  return { px, side };
}

describe("Talnio's install QR", () => {
  it("decodes to exactly the Google Play address in content/profile.ts", () => {
    const url = profile.projects.find((p) => p.slug === "talnio")?.store;
    expect(url).toMatch(/^https:\/\/play\.google\.com\/store\/apps\/details\?id=/);
    const { px, side } = pixels(qrMatrix(url!));
    expect(jsQR(px, side, side)?.data).toBe(url);
  });
});
