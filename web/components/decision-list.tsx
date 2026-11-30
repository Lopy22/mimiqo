"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { kindLabel, shortAddress, type Entry, type Kind } from "@/lib/present";

const filters: { id: "all" | Kind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "copy_buy", label: "Buys" },
  { id: "copy_sell", label: "Sales" },
  { id: "skip", label: "Skips" },
  { id: "death", label: "Deaths" },
];

function tone(kind: Kind): string {
  if (kind === "copy_buy" || kind === "spawn" || kind === "claim") return "border-l-primary";
  if (kind === "copy_sell") return "border-l-amber-400";
  if (kind === "death") return "border-l-destructive";
  return "border-l-muted-foreground/40";
}

function badgeVariant(kind: Kind): "default" | "secondary" | "destructive" | "outline" {
  if (kind === "death") return "destructive";
  if (kind === "skip" || kind === "hold") return "outline";
  if (kind === "copy_sell") return "secondary";
  return "default";
}

export function DecisionList({ entries, linked = true }: { entries: Entry[]; linked?: boolean }) {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const shown = useMemo(
    () => (filter === "all" ? entries : entries.filter((entry) => entry.kind === filter)),
    [entries, filter],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter the feed">
        {filters.map((item) => (
          <Button
            key={item.id}
            type="button"
            size="sm"
            variant={filter === item.id ? "default" : "outline"}
            onClick={() => setFilter(item.id)}
            aria-pressed={filter === item.id}
          >
            {item.label}
          </Button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">
          Nothing in this pile. Try another filter, or wait for the engine to record a decision.
        </p>
      ) : (
        <ol className="space-y-3">
          {shown.map((entry) => (
            <li key={entry.id} className={`rounded-xl border border-border border-l-4 bg-card px-4 py-4 ${tone(entry.kind)}`}>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={badgeVariant(entry.kind)}>{kindLabel(entry.kind)}</Badge>
                <span className="text-sm font-medium text-foreground">{entry.tokenSymbol}</span>
                <span className="text-xs text-muted-foreground">
                  {new Date(entry.at).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" })}{" "}
                  UTC
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-foreground">{entry.reason}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {linked && entry.echoWallet.startsWith("0x") ? (
                  <Link className="underline-offset-4 hover:underline" href={`/echo/${entry.holder}`}>
                    {entry.name} · {shortAddress(entry.holder)}
                  </Link>
                ) : (
                  <span>
                    {entry.name} · {shortAddress(entry.holder)}
                  </span>
                )}
                {entry.amount ? <span> · {entry.amount}</span> : null}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
