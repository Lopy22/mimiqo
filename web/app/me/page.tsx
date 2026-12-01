import type { Metadata } from "next";
import { MyEchoStage } from "@/components/my-echo-stage";

export const metadata: Metadata = { title: "My Mimiq" };

export default function MePage() {
  return <MyEchoStage />;
}
