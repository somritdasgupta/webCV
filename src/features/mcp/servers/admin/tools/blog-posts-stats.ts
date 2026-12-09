import { defineTool } from "@lovable.dev/mcp-js";
import { loadCorpus, readerToken } from "../corpus";
import { optionalSessionField } from "../fields";
import { respond } from "../response";
import { buildStats } from "../stats-model";

export default defineTool({
  name: "blog_posts_stats",
  title: "Blog statistics",
  description:
    "Aggregate statistics: counts, word totals, reading-time spread, posts per month, tag frequency, publishing cadence, and days since the last published post (streak_current_days). Content figures cover published posts; draft and scheduled counts need session_token to be complete.",
  inputSchema: { session_token: optionalSessionField },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  handler: async ({ session_token }) =>
    respond("blog_posts_stats", async () => {
      const token = await readerToken(session_token, false);
      const includesUnpublished = Boolean(token);
      const stats = buildStats(await loadCorpus(token), includesUnpublished);
      return {
        data: { ...stats, includes_unpublished: includesUnpublished },
        userMessage: `${stats.published_count} published posts, ${stats.total_words} words in total.`,
      };
    }),
});
