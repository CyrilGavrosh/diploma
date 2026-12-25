export type Building = {
  id: number;
  institution: number;
  name: string;
  fullName: string;
  kind: string;
  city: string;
  address: string;
  lat: number | null;
  lng: number | null;
  website: string;
  description: string;
  specialties: string[];
  conditions: Record<string, boolean | null>;
};
export type Catalog = {
  locations: Record<number, Record<string, number[]>>;
  courses: Record<number, { name: string; mode: string; profile: string }[]>;
  profiles: Record<number, Record<string, string[]>>;
  items: Building[];
  features: string[];
  featureIds: Record<string, number>;
  cities: string[];
  specialties: string[];
};
