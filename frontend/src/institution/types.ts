export type SiteDetails = {
  photos: { src: string; alt: string }[];
  title: string;
  reviews: { text: string; created_at: string }[];
  source: string;
  support: string;
  updated: string;
  verified: string | null;
  contacts: {
    department: string;
    phone: string;
    email: string;
    hours: string;
  }[];
  admissions: {
    program__specialty__name: string;
    mode__name: string;
    year: number;
    requirements: string;
  }[];
  buildings: {
    id: number;
    label: string;
    dormitory: boolean;
    evidence: Record<
      string,
      { notes: string; checked: string | null; source: string }
    >;
  }[];
  documents: { title: string; url: string; number: string; adopted: string }[];
};
export const date = (s: string) => new Date(s).toLocaleDateString("ru-RU");
