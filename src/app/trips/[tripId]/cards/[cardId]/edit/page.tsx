import type { Metadata } from "next";
import { CardEditor } from "@/features/trips/core/card-editor";

export const metadata: Metadata = { title: "카드 편집 | Trip Diary" };

export default async function CardEditPage({ params }: {
  params: Promise<{ tripId: string; cardId: string }>;
}) {
  const { tripId, cardId } = await params;
  return <CardEditor key={cardId} tripId={tripId} cardId={cardId} />;
}
