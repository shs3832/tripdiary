import type { Metadata } from "next";
import { TripCreateForm } from "./trip-create-form";

export const metadata: Metadata = {
  title: "새 여행 만들기 | Trip Diary",
};

export default function NewTripPage() {
  return <TripCreateForm />;
}
