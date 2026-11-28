export interface HostRecord {
  id: string;
  kind: 'business' | 'group' | 'elder';
  ref_id: string | null; // business id, group id or (for elders) nothing public
  name: string;
  about: string;
  neighbourhood: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rep_user_id: string | null; // our own user id of the person who speaks for this host
  source: string;
}

export interface Session { id: string; starts: string }

export const CATEGORIES = { farm_visit: 'Farm visits', food_skills: 'Food skills', craft: 'Crafts', stories: 'Stories', garden: 'Gardens', music: 'Music', history: 'History' } as const;

export interface ExperienceRecord {
  id: string;
  host_id: string;
  title: string;
  category: keyof typeof CATEGORIES;
  summary: string;
  description: string;
  duration_minutes: number;
  capacity: number;
  accessibility: string;
  bring: string;
  min_age: number | null;
  free: boolean;
  sessions: Session[];
  status: 'pending' | 'approved' | 'rejected';
  source: string;
}

export interface OfferRecord {
  id: string;
  user_id: string; // our own user id
  name: string; // first name and last initial only
  neighbourhood: string | null;
  headline: string;
  topics: string[];
  about: string;
  availability: string;
  meet: string;
  years_in_town: string | null;
  status: 'pending' | 'approved' | 'rejected';
  source: string;
}

export const MEET_NOTE = 'Meetings happen in a public place or at a host\'s site, never at home.';
