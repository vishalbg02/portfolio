import { OG_SIZE, OG_TYPE, renderOg } from "@/lib/seo/og";

export const alt = "Daily route — Vishal B G";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return renderOg({ title: "A new Packet Router puzzle every day", kicker: "Daily route", path: "/daily" });
}
