import { describe, expect, it } from "vitest";
import { buildStats } from "../servers/admin/stats-model";
import type { PostRecord } from "../servers/admin/corpus";
import { isPublishedPost } from "../servers/reader/public-post";

function post(overrides: Partial<PostRecord>): PostRecord {
  return {
    slug: "example",
    path: "content/blog/example.mdx",
    sha: "",
    title: "Example",
    description: "",
    date: "2026-01-01",
    tags: [],
    draft: false,
    scheduled: false,
    readingTime: 1,
    wordCount: 100,
    body: "Example body",
    source: "",
    url: "https://somritdasgupta.in/notes/example",
    ...overrides,
  };
}

describe("public MCP visibility", () => {
  it("only allows published posts in public reads", () => {
    expect(isPublishedPost({ date: "2026-05-01" }, "2026-05-01")).toBe(true);
    expect(isPublishedPost({ draft: true, date: "2026-04-30" }, "2026-05-01")).toBe(false);
    expect(isPublishedPost({ date: "2026-05-02" }, "2026-05-01")).toBe(false);
    expect(isPublishedPost({ date: "not-a-date" }, "2026-05-01")).toBe(false);
  });

  it("omits unpublished totals unless an owner session is verified", () => {
    const posts = [
      post({ slug: "published" }),
      post({ slug: "draft", draft: true }),
      post({ slug: "scheduled", scheduled: true, date: "2099-01-01" }),
    ];

    const publicStats = buildStats(posts, false);
    expect(publicStats.total_posts).toBe(1);
    expect(publicStats.published_count).toBe(1);
    expect(publicStats).not.toHaveProperty("draft_count");
    expect(publicStats).not.toHaveProperty("scheduled_count");

    const ownerStats = buildStats(posts, true);
    expect(ownerStats.total_posts).toBe(3);
    expect(ownerStats.draft_count).toBe(1);
    expect(ownerStats.scheduled_count).toBe(1);
  });
});