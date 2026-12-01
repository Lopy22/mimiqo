import type { Metadata } from "next";
import { WinnersStage } from "@/components/winners-stage";

export const metadata: Metadata = { title: "Winners" };

export default function WinnersPage() {
  return <WinnersStage />;
}
