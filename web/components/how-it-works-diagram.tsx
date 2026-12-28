"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLive } from "@/components/live-provider";
import { formatEthValue, formatUsdApprox, withUsdLabel } from "@/lib/amounts";
import { prizePoolLabel } from "@/lib/arena";

type StepId = "hold" | "awaken" | "mirror" | "fork" | "survive" | "swept";
type Scenario = "full" | "diamond" | "paper";
type EdgeId = "hold-awaken" | "awaken-mirror" | "mirror-fork" | "fork-survive" | "fork-swept" | "swept-pool";

type Step = {
  id: StepId;
  num: string;
  kicker: string;
  title: string;
  body: string;
};

const STEPS: Step[] = [
  {
    id: "hold",
    num: "1",
    kicker: "Your Wallet",
    title: "Hold $50+ $MIMIQ",
    body: "Hold at least $50 of $MIMIQ, paste your wallet address on /me, and click Activate. No wallet connection is needed. Your personal wallet stays untouched.",
  },
  {
    id: "awaken",
    num: "2",
    kicker: "On-Chain Mimiq",
    title: "Mimiq Awakens",
    body: "A dedicated on-chain Mimiq wallet spawns for you and is funded with ETH from $MIMIQ trading fees.",
  },
  {
    id: "mirror",
    num: "3",
    kicker: "Auto-Copy",
    title: "Mirror Your Trades",
    body: "Whenever your wallet trades supported tokens on Ink, your Mimiq mirrors those trades with its own ETH and builds its own PnL.",
  },
  {
    id: "fork",
    num: "4",
    kicker: "Survival Fork",
    title: "Stay Above $10?",
    body: "Activate at $50. After that, the core rule is checked continuously: keep holding $MIMIQ and your Mimiq stays alive. Sell or transfer until less than $10 of $MIMIQ remains, and you lose it. A price drop alone never kills a Mimiq.",
  },
  {
    id: "survive",
    num: "5A",
    kicker: "Top 3 Daily Prizes",
    title: "Diamond Hands: Survive & Win",
    body: "Keep holding and your Mimiq stays alive, compounds gains, and competes on the leaderboard. Every day at 00:00 UTC, the top 3 living Mimiqs by PnL split 20% of the Daily Prize Pool. That ETH prize pays straight to each winning holder's personal wallet. The Mimiq wallet stays locked as arena ammo.",
  },
  {
    id: "swept",
    num: "5B",
    kicker: "Feeds Survivors",
    title: "Paper Hands: Dead / Swept",
    body: "Sell or transfer $MIMIQ below $10 and your Mimiq dies on-chain. Its positions liquidate, and its ETH is swept to fund the surviving Diamond Hands. Swept ETH feeds the Daily Prize Pool.",
  },
];

const EDGES: { id: EdgeId; from: StepId; to: StepId; tone: "flow" | "survive" | "swept" }[] = [
  { id: "hold-awaken", from: "hold", to: "awaken", tone: "flow" },
  { id: "awaken-mirror", from: "awaken", to: "mirror", tone: "flow" },
  { id: "mirror-fork", from: "mirror", to: "fork", tone: "flow" },
  { id: "fork-survive", from: "fork", to: "survive", tone: "survive" },
  { id: "fork-swept", from: "fork", to: "swept", tone: "swept" },
  { id: "swept-pool", from: "swept", to: "survive", tone: "swept" },
];

const WALK: Record<Scenario, StepId[]> = {
  full: ["hold", "awaken", "mirror", "fork", "survive", "swept"],
  diamond: ["hold", "awaken", "mirror", "fork", "survive"],
  paper: ["hold", "awaken", "mirror", "fork", "swept"],
};

type Point = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };

function center(box: Box): Point {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

function edgePath(from: Box, to: Box, kind: EdgeId, vertical: boolean): string {
  const a = center(from);
  const b = center(to);
  if (kind === "swept-pool") {
    const start = { x: a.x, y: from.y + from.h };
    const end = { x: b.x, y: to.y + to.h };
    const dip = Math.max(start.y, end.y) + 26;
    return `M ${start.x} ${start.y} C ${start.x} ${dip}, ${end.x} ${dip}, ${end.x} ${end.y}`;
  }
  if (kind === "fork-survive" || kind === "fork-swept" || vertical) {
    const start = { x: a.x, y: from.y + from.h };
    const end = { x: b.x, y: to.y };
    const mid = (start.y + end.y) / 2;
    return `M ${start.x} ${start.y} C ${start.x} ${mid}, ${end.x} ${mid}, ${end.x} ${end.y}`;
  }
  const start = { x: from.x + from.w, y: a.y };
  const end = { x: to.x, y: b.y };
  const mid = (start.x + end.x) / 2;
  return `M ${start.x} ${start.y} C ${mid} ${start.y}, ${mid} ${end.y}, ${end.x} ${end.y}`;
}

function loopLabelPoint(from: Box, to: Box): Point {
  return { x: (center(from).x + center(to).x) / 2, y: Math.max(from.y + from.h, to.y + to.h) + 20 };
}

function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(query.matches);
    const onChange = () => setReduce(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduce;
}

export function HowItWorksDiagram() {
  const live = useLive();
  const reduce = usePrefersReducedMotion();
  const uid = useId().replace(/:/g, "");
  const stageRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Partial<Record<StepId, HTMLButtonElement | null>>>({});
  const [scenario, setScenario] = useState<Scenario>("full");
  const [selected, setSelected] = useState<StepId>("hold");
  const [autoplay, setAutoplay] = useState(false);
  const [boxes, setBoxes] = useState<Partial<Record<StepId, Box>>>({});
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [vertical, setVertical] = useState(false);

  const symbol = live.book.nativeSymbol ?? "ETH";
  const ethUsd = live.book.ethUsd ?? live.book.nativeUsd;
  const card = live.book.scorecard;
  const alive = card?.livingCount ?? live.living;
  const dead = card?.deadCount ?? live.book.echoes.filter((echo) => !echo.alive).length;
  const prize = prizePoolLabel(live.book);
  const prizeUsd = formatUsdApprox((card?.treasuryBalance ?? live.book.stats?.treasuryBalance ?? 0) * 0.2, ethUsd);
  const swept = card?.recycledLabel ?? formatEthValue(card?.totalRecycledNative ?? 0, symbol);
  const sweptUsd = formatUsdApprox(card?.totalRecycledNative ?? 0, ethUsd);
  const fees = card?.feesLabel ?? formatEthValue(card?.totalFeesCollected ?? live.book.stats?.totalFeesCollected ?? 0, symbol);
  const feesUsd = formatUsdApprox(card?.totalFeesCollected ?? live.book.stats?.totalFeesCollected ?? 0, ethUsd);
  const feePool = card?.livingPoolLabel ?? formatEthValue(card?.livingFeePool ?? 0, symbol);
  const feePoolUsd = formatUsdApprox(card?.livingFeePool ?? 0, ethUsd);
  const step = STEPS.find((item) => item.id === selected) ?? STEPS[0];
  const walk = WALK[scenario];
  const walkIndex = Math.max(0, walk.indexOf(selected));

  const liveLine = useMemo(() => {
    if (selected === "hold") return `Activate at $50 · ${alive} Mimiqs alive now`;
    if (selected === "awaken") return `Fee pool ${withUsdLabel(feePool, ethUsd)} · Fees collected ${withUsdLabel(fees, ethUsd)}`;
    if (selected === "mirror") return `${alive} living Mimiqs are copying trades on ${live.book.chainName}`;
    if (selected === "fork") return `${alive} alive · ${dead} Dead / Swept`;
    if (selected === "survive") return `Daily Prize Pool ${prize}${prizeUsd ? ` (${prizeUsd})` : ""} · ${alive} still alive`;
    return `Swept ${swept}${sweptUsd ? ` (${sweptUsd})` : ""} · ${dead} Dead / Swept · Prize pool ${prize}${prizeUsd ? ` (${prizeUsd})` : ""}`;
  }, [alive, dead, ethUsd, feePool, fees, live.book.chainName, prize, prizeUsd, selected, swept, sweptUsd]);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const measure = () => {
      const stageBox = stageEl.getBoundingClientRect();
      const next: Partial<Record<StepId, Box>> = {};
      for (const item of STEPS) {
        const node = nodeRefs.current[item.id];
        if (!node) continue;
        const rect = node.getBoundingClientRect();
        next[item.id] = {
          x: rect.left - stageBox.left,
          y: rect.top - stageBox.top,
          w: rect.width,
          h: rect.height,
        };
      }
      setBoxes(next);
      setStage({ w: stageBox.width, h: stageBox.height });
      const hold = next.hold;
      const awaken = next.awaken;
      setVertical(Boolean(hold && awaken && Math.abs(hold.y - awaken.y) > 12));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stageEl);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  useEffect(() => {
    if (!autoplay || reduce) return;
    const timer = window.setInterval(() => {
      setSelected((current) => {
        const index = walk.indexOf(current);
        return walk[(index + 1) % walk.length];
      });
    }, 2400);
    return () => window.clearInterval(timer);
  }, [autoplay, reduce, walk]);

  function stopAutoplay() {
    setAutoplay(false);
  }

  function chooseStep(id: StepId) {
    stopAutoplay();
    setSelected(id);
  }

  function chooseScenario(next: Scenario) {
    stopAutoplay();
    setScenario(next);
    setSelected(WALK[next][0]);
  }

  function go(delta: number) {
    stopAutoplay();
    const next = walk[(walkIndex + delta + walk.length) % walk.length];
    setSelected(next);
  }

  function edgeState(edge: (typeof EDGES)[number]): "on" | "dim" | "idle" {
    const diamondPath = edge.id !== "fork-swept" && edge.id !== "swept-pool";
    const paperPath = edge.id !== "fork-survive";
    if (scenario === "diamond") return diamondPath ? "on" : "dim";
    if (scenario === "paper") return paperPath ? "on" : "dim";
    if (selected === "survive" && (edge.id === "fork-swept" || edge.id === "swept-pool")) return "dim";
    if (selected === "swept" && edge.id === "fork-survive") return "dim";
    if (selected === "hold" && edge.from !== "hold") return "idle";
    return "on";
  }

  function nodeState(id: StepId): string {
    const classes = ["hiw-node", `hiw-node-${id}`];
    if (selected === id) classes.push("is-selected");
    if (scenario === "diamond" && id === "swept") classes.push("is-dim");
    if (scenario === "paper" && id === "survive") classes.push("is-dim");
    if (id === "survive") classes.push("is-survive");
    if (id === "swept") classes.push("is-swept");
    if (id === "fork") classes.push("is-fork");
    return classes.join(" ");
  }

  const loopFrom = boxes.swept;
  const loopTo = boxes.survive;
  const loopLabel = loopFrom && loopTo ? loopLabelPoint(loopFrom, loopTo) : null;

  return (
    <section className="hiw" id="how-it-works" aria-labelledby={`${uid}-title`}>
      <header className="hiw-head">
        <div>
          <p className="eyebrow">How it works</p>
          <h2 id={`${uid}-title`}>From $50 of $MIMIQ to a living Mimiq.</h2>
          <p className="hero-copy">Hold, activate, copy trades, then either stay alive for the daily prize or get swept so survivors can win.</p>
        </div>
        <div className="hiw-live" aria-label="Live Ink stats">
          <span><b>{alive}</b> alive</span>
          <span><b>{dead}</b> dead</span>
          <span>Prize {prize}{prizeUsd ? ` · ${prizeUsd}` : ""}</span>
        </div>
      </header>

      <div className="hiw-toolbar">
        <div className="seg hiw-scenarios" role="tablist" aria-label="Scenario">
          {([
            ["full", "Full Loop"],
            ["diamond", "Diamond Hands (Survive & Win)"],
            ["paper", "Paper Hands (Sell & Get Swept)"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={scenario === id}
              className={scenario === id ? "seg-btn on" : "seg-btn"}
              onClick={() => chooseScenario(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="hiw-walk">
          <button type="button" className="btn btn-ghost" onClick={() => go(-1)}>Prev</button>
          <button type="button" className="btn btn-ghost" onClick={() => go(1)}>Next</button>
          <button
            type="button"
            className={autoplay ? "btn btn-primary" : "btn btn-ghost"}
            aria-pressed={autoplay}
            onClick={() => setAutoplay((value) => !value)}
          >
            {autoplay ? "Auto-play on" : "Auto-play"}
          </button>
        </div>
      </div>

      <div className={`hiw-layout scenario-${scenario}`}>
        <div className="hiw-stage" ref={stageRef}>
          <svg className="hiw-edges" width={stage.w} height={stage.h} viewBox={`0 0 ${Math.max(stage.w, 1)} ${Math.max(stage.h, 1)}`} aria-hidden>
            <defs>
              <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="currentColor" />
              </marker>
            </defs>
            {EDGES.map((edge) => {
              const from = boxes[edge.from];
              const to = boxes[edge.to];
              if (!from || !to) return null;
              const state = edgeState(edge);
              return (
                <path
                  key={edge.id}
                  className={`hiw-edge tone-${edge.tone} is-${state}${reduce ? " is-still" : ""}`}
                  d={edgePath(from, to, edge.id, vertical)}
                  markerEnd={`url(#${uid}-arrow)`}
                />
              );
            })}
            {loopLabel ? (
              <text className={`hiw-loop-label${scenario === "diamond" ? " is-dim" : ""}`} x={loopLabel.x} y={loopLabel.y} textAnchor="middle">
                Swept ETH feeds pool
              </text>
            ) : null}
          </svg>
          <div className="hiw-nodes">
            {STEPS.map((item) => (
              <button
                key={item.id}
                type="button"
                ref={(node) => {
                  nodeRefs.current[item.id] = node;
                }}
                className={nodeState(item.id)}
                aria-pressed={selected === item.id}
                onClick={() => chooseStep(item.id)}
              >
                <span className="hiw-num">{item.num}</span>
                <span className="hiw-kicker">{item.kicker}</span>
                <strong>{item.title}</strong>
                {item.id === "survive" ? <em>Prize {prize}{prizeUsd ? ` · ${prizeUsd}` : ""}</em> : null}
                {item.id === "swept" ? <em>{swept}{sweptUsd ? ` · ${sweptUsd}` : ""} swept</em> : null}
                {item.id === "awaken" ? <em>Fee pool {feePoolUsd ?? feePool}</em> : null}
              </button>
            ))}
          </div>
        </div>

        <aside className="hiw-inspector" aria-live="polite">
          <p className="eyebrow">Step {step.num} · {step.kicker}</p>
          <h3>{step.title}</h3>
          <p>{step.body}</p>
          <p className="hiw-inspector-live">{liveLine}</p>
          <dl className="hiw-stats">
            <div>
              <dt>Alive</dt>
              <dd>{alive}</dd>
            </div>
            <div>
              <dt>Dead</dt>
              <dd>{dead}</dd>
            </div>
            <div>
              <dt>Daily Prize Pool</dt>
              <dd>{prize}{prizeUsd ? <small>{prizeUsd}</small> : null}</dd>
            </div>
            <div>
              <dt>Swept ETH</dt>
              <dd>{swept}{sweptUsd ? <small>{sweptUsd}</small> : null}</dd>
            </div>
            <div>
              <dt>Fee pool</dt>
              <dd>{feePool}{feePoolUsd ? <small>{feePoolUsd}</small> : null}</dd>
            </div>
            <div>
              <dt>Fees collected</dt>
              <dd>{fees}{feesUsd ? <small>{feesUsd}</small> : null}</dd>
            </div>
          </dl>
          <Link className="btn btn-primary" href="/me">Activate your Mimiq →</Link>
        </aside>
      </div>
    </section>
  );
}
