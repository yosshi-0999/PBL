import type { Metadata } from "next";
import { OutfitsView } from "./outfits-view";

export const metadata: Metadata = { title: "コーデ | MONO FIT." };

export default function OutfitsPage() {
  return <OutfitsView />;
}
