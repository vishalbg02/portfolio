import { OG_SIZE, OG_TYPE, renderOg } from "@/lib/seo/og";

export const alt = "Pixel wall — Vishal B G";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return renderOg({ title: "Leave one pixel on a shared wall", kicker: "Pixel wall", path: "/wall" });
}
