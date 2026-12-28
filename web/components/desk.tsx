"use client";

import { HoldingsBoard } from "@/components/holdings-board";
import { HowItWorksDiagram } from "@/components/how-it-works-diagram";
import { SurvivalScorecard } from "@/components/survival-scorecard";
import { TokenFeeTreasury } from "@/components/token-fee-treasury";
import { TradeTable } from "@/components/trade-table";
import { useLive } from "@/components/live-provider";

export function Desk() {
  const live = useLive();
  return (
    <div className="home-stack">
      <SurvivalScorecard />
      <TokenFeeTreasury />
      <HoldingsBoard />
      <TradeTable rows={live.events} title="Tape" compact />
      <HowItWorksDiagram />
    </div>
  );
}
