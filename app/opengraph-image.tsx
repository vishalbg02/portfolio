import { profile } from "@/content/profile";
import { OG_SIZE, OG_TYPE, renderOg } from "@/lib/seo/og";
import { ogPortrait } from "@/lib/seo/og-media";

export const alt = `${profile.name} — ${profile.shortRole}`;
export const size = OG_SIZE;
export const contentType = OG_TYPE;

/** The home card carries Vishal's pixel portrait (docs/PORTRAIT.md), made at build time. */
export default async function Image() {
  const portrait = await ogPortrait();
  return renderOg({
    title: profile.name,
    kicker: profile.shortRole,
    path: "~/",
    image: portrait?.src,
    imageSize: portrait ? { width: portrait.width, height: portrait.height } : undefined,
    motif: !portrait, // the portrait is made of the same squares, and is tall enough to reach them
  });
}
