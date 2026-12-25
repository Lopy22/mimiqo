"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
    router.push(`/mimiq/${next}`);
  }

  return (
    <form onSubmit={onSubmit} className="lookup">
      <label htmlFor="wallet">Look up a wallet</label>
      <div className="lookup-row">
        <input
          id="wallet"
          name="wallet"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="0x…"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "wallet-error" : "wallet-hint"}
        />
        <button className="lookup-open" type="submit">Open</button>
      </div>
      {error ? (
        <p id="wallet-error" className="form-error" role="alert">{error}</p>
      ) : (
        <p id="wallet-hint" className="form-hint">Paste an address to open its Mimiq profile. To mint a new Mimiq, paste the wallet on Activate Mimiq. No wallet connection is needed.</p>
      )}
    </form>
  );
}
