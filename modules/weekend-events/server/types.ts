import type { Recurrence } from './recurrence';

/** The event as stored. Field names follow data/seed/events.json. */
export interface EventRecord {
  id: string;
  title: string;
  type: string;
  starts: string;
  ends: string | null;
  venue: { kind: 'place' | 'business'; id: string } | null;
  location_text: string | null;
  organizer: { kind: 'business' | 'group' | 'town'; id?: string } | null;
  performers: { kind: string; id: string }[];
  description: string;
  tickets: { name: string; price: number; currency: string; availability: string }[];
  is_free: boolean;
  capacity: number | null;
  age_range: string | null;
  attendance_mode: 'in_person' | 'online' | 'mixed';
  online_url: string | null;
  recurrence: Recurrence | null;
  parent_event_id: string | null;
  rsvp_url: string | null;
  event_status: 'scheduled' | 'cancelled' | 'postponed' | 'rescheduled' | 'moved_online';
  previous_starts: string[];
  moderation_status: 'approved' | 'pending' | 'rejected';
  source: string;
  created_by?: string | null;
}

