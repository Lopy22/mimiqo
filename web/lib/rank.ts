import type { EchoProfile } from "@/lib/present";

export type RankName = "Bronze" | "Silver" | "Gold" | "Platinum" | "Diamond" | "Legend" | "Fallen";

export function rankOf(echo: EchoProfile): { name: RankName; color: string } {
  if (!echo.alive) return { name: "Fallen", color: "#ff4d6a" };
  const profit = Number.parseFloat(echo.dayPnlHype) || 0;
  if (profit >= 8) return { name: "Legend", color: "#ffe38a" };
  if (profit >= 4) return { name: "Diamond", color: "#9be7ff" };
  if (profit >= 2.5) return { name: "Platinum", color: "#d6ff4a" };
  if (profit >= 1) return { name: "Gold", color: "#ffd56a" };
  if (profit >= 0.4) return { name: "Silver", color: "#d5deea" };
  return { name: "Bronze", color: "#e0a070" };
}
