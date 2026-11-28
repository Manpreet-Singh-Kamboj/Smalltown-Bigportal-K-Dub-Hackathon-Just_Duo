export interface OpenStatus {
  open: boolean | null;
  label: string;
}

export interface BusinessSummary {
  id: string;
  name: string;
  category: string;
  subcategory: string | null;
  description: string | null;
  neighbourhood: string | null;
  street: string | null;
  phone: string | null;
  logo: string | null;
  claimStatus: 'unclaimed' | 'pending' | 'verified';
  lastUpdated: string | null;
  now: OpenStatus;
}

export interface GalleryImage {
  id: string;
  url: string;
  alt: string;
}

export type Hours = Record<string, [string, string][]>;

export interface BusinessDetail {
  taken_down?: boolean;
  id: string;
  name: string;
  category: string;
  subcategory?: string | null;
  description?: string | null;
  address?: { street?: string; neighbourhood?: string; town?: string; province?: string };
  phone?: string | null;
  website?: string | null;
  booking_url?: string | null;
  social?: Record<string, string> | null;
  hours?: Hours | null;
  hours_note?: string | null;
  languages?: string[] | null;
  payment?: string[] | null;
  accepting_new_patients?: boolean | null;
  attributes?: Record<string, unknown> | null;
  owner_content?: { text: string; edited: string | null } | null;
  deals?: { text: string; url: string | null; starts: string | null; ends: string | null }[];
  sources?: { fields: string[]; source: string; as_of: string }[];
  last_updated?: string | null;
  data_note?: string | null;
  logo?: { url: string } | null;
  gallery?: GalleryImage[];
  flyers?: Flyer[];
  claimStatus: 'unclaimed' | 'pending' | 'verified';
}

export type FlyerTemplate = 'menu' | 'offer' | 'notice';
export type FlyerTheme = 'green' | 'gold' | 'plum' | 'river' | 'brick';
export interface Flyer {
  id: string;
  template: FlyerTemplate;
  theme: FlyerTheme;
  title: string;
  subtitle: string;
  items: { name: string; note: string }[];
  footer: string;
  starts: string | null;
  ends: string | null;
}

export interface Category {
  id: string;
  name: string;
  count: number;
}
