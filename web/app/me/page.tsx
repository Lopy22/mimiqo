import type { Metadata } from "next";
import { MyMimiq } from "@/components/my-mimiq";

export const metadata: Metadata = { title: "My Mimiq" };

export default function MePage() {
  return <MyMimiq />;
}
