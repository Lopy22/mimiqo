import { usdFromLabel } from "@/lib/amounts";

export function EthUsd({
  label,
  ethUsd,
  inline = false,
}: {
  label: string;
  ethUsd?: number;
  inline?: boolean;
}) {
  const usd = usdFromLabel(label, ethUsd);
  if (!usd) return <>{label}</>;
  if (inline) {
    return (
      <span className="eth-with-usd inline">
        <span>{label}</span>
        <small>({usd})</small>
      </span>
    );
  }
  return (
    <span className="eth-with-usd">
      <span>{label}</span>
      <small>{usd}</small>
    </span>
  );
}
