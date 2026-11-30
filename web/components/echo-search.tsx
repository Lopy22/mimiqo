"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isAddress } from "@/lib/present";

export function EchoSearch({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const next = value.trim();
    if (!isAddress(next)) {
      setError("That is not a wallet address. Paste the full address, starting with 0x and 40 letters or numbers after it.");
      return;
    }
    setError("");
    router.push(`/echo/${next}`);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label htmlFor="wallet" className="block text-sm text-foreground">
        Wallet that holds $ECHO, or the Echo's own contract wallet
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="wallet"
          name="wallet"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="0x…"
          autoComplete="off"
          spellCheck={false}
          className="h-11 font-mono text-sm"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "wallet-error" : undefined}
        />
        <Button type="submit" size="lg" className="h-11">
          Look up
        </Button>
      </div>
      {error ? (
        <p id="wallet-error" className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          An Echo is tied to one wallet, forever. It cannot be sent to anyone else.
        </p>
      )}
    </form>
  );
}
