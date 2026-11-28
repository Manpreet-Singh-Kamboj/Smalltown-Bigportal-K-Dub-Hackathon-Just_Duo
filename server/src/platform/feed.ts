/**
 * A tiny shared "feed" so modules can show each other's things without importing each other.
 * A module registers a source for a named feed (for example "weekend"); another module reads
 * the feed. If the source's module is switched off, it simply never registers.
 */
export interface FeedItem {
  /** Unique across sources, for example "ec:exp_12". */
  id: string;
  /** Which module supplied it, shown as a small label. */
  source: string;
  kind: string;
  title: string;
  summary: string;
  startsAt: string;
  endsAt: string | null;
  where: string;
  /** A path on this site, for example "/elder-connections/exp_12". */
  url: string;
  free: boolean | null;
}

export interface FeedRange {
  from: Date;
  to: Date;
}

type Source = (range: FeedRange) => Promise<FeedItem[]>;
const sources = new Map<string, Map<string, Source>>();

export function registerFeedSource(feed: string, sourceId: string, load: Source) {
  const forFeed = sources.get(feed) ?? new Map<string, Source>();
  forFeed.set(sourceId, load);
  sources.set(feed, forFeed);
}

export async function readFeed(feed: string, range: FeedRange): Promise<FeedItem[]> {
  const loaders = [...(sources.get(feed)?.values() ?? [])];
  const lists = await Promise.all(loaders.map((load) => load(range).catch(() => [] as FeedItem[])));
  return lists.flat().sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
