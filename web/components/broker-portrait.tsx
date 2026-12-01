import { Sigil } from "@/components/sigil";

export function BrokerPortrait({
  address,
  retired = false,
  size = 176,
}: {
  address: string;
  tier?: string;
  retired?: boolean;
  size?: number;
  priority?: boolean;
}) {
  return <Sigil address={address} retired={retired} size={size} />;
}
