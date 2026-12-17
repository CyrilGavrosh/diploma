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
  items: Building[];
  features: string[];
  cities: string[];
  specialties: string[];
};
