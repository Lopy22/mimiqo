import { Sigil } from "@/components/sigil";

export function BrokerPortrait({
  address,
  seed,
  retired = false,
  size = 176,
}: {
  address: string;
  seed?: string;
  tier?: string;
  retired?: boolean;
  size?: number;
  priority?: boolean;
}) {
  return <Sigil address={address} seed={seed} retired={retired} size={size} salt={seed} />;
}
