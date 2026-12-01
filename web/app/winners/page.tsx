import type { Metadata } from "next";
import { WinnersView } from "@/components/winners-view";

export const metadata: Metadata = { title: "Winners" };

export default function WinnersPage() {
  return <WinnersView />;
}
