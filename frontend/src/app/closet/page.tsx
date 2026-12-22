import type { Metadata } from "next";
import { ClosetView } from "./closet-view";

export const metadata: Metadata = { title: "クローゼット | MONO FIT." };

export default function ClosetPage() {
  return <ClosetView />;
}
