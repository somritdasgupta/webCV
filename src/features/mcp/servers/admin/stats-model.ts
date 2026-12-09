import { daysBetween, isPublic, tagFrequency, type PostRecord } from "./corpus";
import { todayDateOnly } from "../../shared/mdx";

type Frequency = "daily" | "weekly" | "bi-weekly" | "monthly" | "irregular";

function publishFrequency(dates: string[]): Frequency {
  if (dates.length < 3) return "irregular";
  const gaps = dates.slice(1).map((date, index) => daysBetween(dates[index], date)).sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  if (median <= 2) return "daily";
  if (median <= 9) return "weekly";
  if (median <= 18) return "bi-weekly";
  if (median <= 40) return "monthly";
  return "irregular";
}

export function buildStats(all: PostRecord[], includeUnpublished: boolean) {
  const published = all.filter(isPublic);
  const dates = published.map((post) => post.date).filter(Boolean).sort();
  const reading = published.map((post) => post.readingTime);
  const words = published.reduce((sum, post) => sum + post.wordCount, 0);
  const perMonth: Record<string, number> = {};
  for (const date of dates) perMonth[date.slice(0, 7)] = (perMonth[date.slice(0, 7)] ?? 0) + 1;
  const frequency = tagFrequency(published);
  const top = Object.entries(frequency).sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count }));
  const oldest = dates[0] ?? null;
  const newest = dates[dates.length - 1] ?? null;
  const average = (value: number) => published.length ? Math.round((value / published.length) * 10) / 10 : 0;

  return {
    total_posts: includeUnpublished ? all.length : published.length,
    ...(includeUnpublished && {
      draft_count: all.filter((post) => post.draft).length,
      scheduled_count: all.filter((post) => post.scheduled).length,
    }),
    published_count: published.length,
    total_words: words,
    avg_words_per_post: average(words),
    avg_reading_time: average(reading.reduce((sum, value) => sum + value, 0)),
    min_reading_time: reading.length ? Math.min(...reading) : 0,
    max_reading_time: reading.length ? Math.max(...reading) : 0,
    oldest_post_date: oldest,
    newest_post_date: newest,
    date_range_days: oldest && newest ? daysBetween(oldest, newest) : 0,
    posts_per_month: perMonth,
    tag_frequency: frequency,
    top_tags: top.slice(0, 10),
    most_used_tags: top.slice(0, 5).map((tag) => tag.tag),
    publish_frequency: publishFrequency(dates),
    last_published: newest,
    streak_current_days: newest ? daysBetween(newest, todayDateOnly()) : null,
  };
}