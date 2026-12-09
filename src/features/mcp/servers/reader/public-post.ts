import { todayDateOnly, toDateOnly } from "../../shared/mdx";

/** Use the same publication rule for public lists and individual reads. */
export function isPublishedPost(
  metadata: Record<string, unknown>,
  today = todayDateOnly(),
): boolean {
  if (metadata.draft === true) return false;

  const rawDate = typeof metadata.date === "string" ? metadata.date.trim() : "";
  if (!rawDate) return true;

  const date = toDateOnly(rawDate);
  return date !== null && date <= today;
}