export type TripSummary = {
  id: string;
  title: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
};

export type CardLink = { id: string; url: string; label: string | null };

export type TripCard = {
  id: string;
  title: string;
  content: string | null;
  scheduledDate: string | null;
  links: CardLink[];
};

export type Workspace = { trip: TripSummary; version: string; cards: TripCard[] };
export type TripPeriod = { startDate: string; endDate: string };
export type CardLinkInput = Omit<CardLink, "id"> & { id?: string };
export type CardEditInput = Pick<TripCard, "title" | "content"> & { links: CardLinkInput[] };
