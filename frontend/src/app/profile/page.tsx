import type { Metadata } from "next";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "プロフィール | MONO FIT." };

export default function ProfilePage() {
  return <ProfileView />;
}
