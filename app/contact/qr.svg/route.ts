import { qrMatrix, qrPath, qrSize } from "@/lib/contact/qr";
import { CONTACT_PATH } from "@/lib/contact/panel";
import { site } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  const matrix = qrMatrix(`${site.url}${CONTACT_PATH}`);
  const size = qrSize(matrix);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#e6edf3"/><path d="${qrPath(matrix)}" fill="#0d1117"/></svg>`;
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
  });
}
