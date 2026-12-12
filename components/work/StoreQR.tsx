import { ButtonLink } from "@/components/ui/Button";
import { qrMatrix, qrPath, qrSize } from "@/lib/contact/qr";

/**
 * Install an app from a desktop screen: a QR code for its Google Play page, generated at build time and drawn as one
 * SVG path (dark modules on a light tile with a quiet zone, what scanners read reliably), beside a plain link to the
 * store. The code shows from the lg breakpoint only: a phone visitor just taps the link. No store badge artwork.
 */
export function StoreQR({ url, name }: { url: string; name: string }) {
  const matrix = qrMatrix(url);
  const size = qrSize(matrix);
  return (
    <div className="flex items-center gap-4" data-store-qr="">
      <figure className="hidden items-center gap-3 lg:flex">
        <span className="brackets m-1.5 shrink-0">
          <svg
            role="img"
            aria-label={`QR code for ${name} on Google Play`}
            viewBox={`0 0 ${size} ${size}`}
            shapeRendering="crispEdges"
            className="block size-24 rounded-sm"
            data-testid="store-qr"
          >
            <rect width={size} height={size} fill="#e6edf3" />
            <path d={qrPath(matrix)} fill="#0d1117" />
          </svg>
        </span>
        <figcaption className="max-w-[12rem] text-sm">
          <span className="block font-medium text-text">Scan to install</span>
          <span className="mt-0.5 block text-muted">
            Point a phone camera at it to open {name} on Google Play.
          </span>
        </figcaption>
      </figure>
      <ButtonLink href={url} external variant="solid" size="sm">
        Open on Google Play <span aria-hidden="true">↗</span>
      </ButtonLink>
    </div>
  );
}
