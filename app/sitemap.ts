import type { MetadataRoute } from "next";
import { profile } from "@/content/profile";
import { resumeConfig } from "@/content/resume";
import { getAllPosts } from "@/lib/content/log";
import { LABS } from "@/lib/labs";
import { shipped, site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = shipped.log ? await getAllPosts() : [];
  const built = process.env.NEXT_PUBLIC_BUILD_TIME
    ? new Date(process.env.NEXT_PUBLIC_BUILD_TIME)
    : new Date();
  const resumeUpdated = new Date(`${resumeConfig.updatedAt}T00:00:00Z`);
  return [
    { url: `${site.url}/`, lastModified: built, changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/work`, lastModified: built, changeFrequency: "monthly", priority: 0.9 },
    ...profile.projects.map((p) => ({
      url: `${site.url}/work/${p.slug}`,
      lastModified: built,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${site.url}/resume`, lastModified: resumeUpdated, changeFrequency: "monthly", priority: 0.8 },
    { url: `${site.url}/recruiter`, lastModified: built, changeFrequency: "monthly", priority: 0.7 },
    { url: `${site.url}/now`, lastModified: built, changeFrequency: "monthly", priority: 0.5 },
    { url: `${site.url}/arcade`, lastModified: built, changeFrequency: "monthly", priority: 0.3 },
    { url: `${site.url}/daily`, lastModified: built, changeFrequency: "daily", priority: 0.3 },
    { url: `${site.url}/labs`, lastModified: built, changeFrequency: "monthly", priority: 0.3 },
    ...LABS.map((l) => ({
      url: `${site.url}/labs/${l.id}`,
      lastModified: built,
      changeFrequency: "monthly" as const,
      priority: 0.2,
    })),
    { url: `${site.url}/mission`, lastModified: built, changeFrequency: "daily", priority: 0.3 },
    { url: `${site.url}/changelog`, lastModified: built, changeFrequency: "weekly", priority: 0.3 },
    { url: `${site.url}/wall`, lastModified: built, changeFrequency: "daily", priority: 0.2 },
    { url: `${site.url}/contact`, lastModified: built, changeFrequency: "monthly", priority: 0.8 },
    { url: `${site.url}/privacy`, lastModified: built, changeFrequency: "yearly", priority: 0.3 },
    ...(shipped.log
      ? [
          { url: `${site.url}/log`, lastModified: built, changeFrequency: "weekly" as const, priority: 0.7 },
          ...posts.map((p) => ({
            url: `${site.url}/log/${p.frontmatter.slug}`,
            lastModified: new Date(`${p.frontmatter.updated ?? p.frontmatter.date}T00:00:00Z`),
            changeFrequency: "monthly" as const,
            priority: 0.6,
          })),
        ]
      : []),
    // The PDF itself: recruiters often search for "<name> resume pdf".
    { url: `${site.url}/resume.pdf`, lastModified: resumeUpdated, changeFrequency: "monthly", priority: 0.6 },
  ];
}
