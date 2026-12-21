import { OG_SIZE, OG_TYPE, renderOg } from "@/lib/seo/og";

export const alt = "Mission Control — Vishal B G";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return renderOg({ title: "What is running right now", kicker: "Mission Control", path: "/mission" });
}
