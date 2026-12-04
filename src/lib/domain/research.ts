import { z } from "zod";

export const ResearchResultSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string().url(),
  source: z.string(),
  domain: z.string(),
  snippet: z.string(),
  type: z.enum(["article", "guide", "forum", "video", "official", "blog", "review"]),
  publishedAt: z.string().optional(), // ISO datetime
  retrievedAt: z.string(), // ISO datetime
  imageUrl: z.string().url().optional(),
  author: z.string().optional(),
  readingTime: z.number().optional(), // minutes
  isVerified: z.boolean().default(false),
  confidence: z.number().min(0).max(1).default(0.5),
});

export const ResearchSearchParamsSchema = z.object({
  query: z.string().min(2),
  destination: z.string().optional(),
  type: z.enum(["article", "guide", "forum", "video", "official", "blog", "review", "all"]).default("all"),
  limit: z.number().int().min(1).max(50).default(10),
  recencyDays: z.number().int().min(1).max(365).optional(),
});

export const ResearchSearchResultSchema = z.object({
  results: z.array(ResearchResultSchema),
  searchId: z.string(),
  searchedAt: z.string(),
  params: ResearchSearchParamsSchema,
  totalResults: z.number().optional(),
});

export type ResearchResult = z.infer<typeof ResearchResultSchema>;
export type ResearchSearchParams = z.infer<typeof ResearchSearchParamsSchema>;
export type ResearchSearchResult = z.infer<typeof ResearchSearchResultSchema>;

export interface ResearchProvider {
  search(params: ResearchSearchParams): Promise<ResearchSearchResult>;
  getById(id: string): Promise<ResearchResult | null>;
}

export const RESEARCH_TYPE_LABELS: Record<ResearchResult["type"], string> = {
  article: "Article",
  guide: "Guide",
  forum: "Forum",
  video: "Video",
  official: "Official",
  blog: "Blog",
  review: "Review",
};

export const RESEARCH_TYPE_ICONS: Record<ResearchResult["type"], string> = {
  article: "file-text",
  guide: "book-open",
  forum: "message-square",
  video: "play-circle",
  official: "shield-check",
  blog: "pen-tool",
  review: "star",
};

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace("www.", "");
  } catch {
    return "unknown";
  }
}