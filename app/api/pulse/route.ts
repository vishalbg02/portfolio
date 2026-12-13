import { NextResponse } from "next/server";
import { releases } from "@/content/changelog";
import { getAllPosts } from "@/lib/content/log";
import { getGithubData } from "@/lib/github/data";
import type { Pulse } from "@/lib/pulse";

export const revalidate = 3600;

export async function GET() {
  const [github, posts] = await Promise.all([getGithubData(), getAllPosts()]);
  const days = github.calendar.weeks.flat().slice(-60);
  const body: Pulse = {
    contributions: days.map((d) => ({ date: d.date, count: d.count })),
    source: github.source,
    posts: posts.slice(0, 10).map((p) => ({
      slug: p.frontmatter.slug,
      title: p.frontmatter.title,
      date: p.frontmatter.date,
    })),
    releases: releases.slice(0, 10).map((r) => ({ version: r.version, date: r.date, title: r.title })),
  };
  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
