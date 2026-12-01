import { memo } from "react";
import { sigilMarkup } from "@/lib/sigil";

export const Sigil = memo(function Sigil({
  address,
  retired = false,
  size = 176,
  depth,
  salt,
  seed,
}: {
  address: string;
  retired?: boolean;
  size?: number;
  depth?: boolean;
  salt?: string;
  seed?: string;
}) {
  const height = Math.round(size * (460 / 400));
  const markup = sigilMarkup({
    address,
    retired,
    depth: depth === true,
    lite: size < 48,
    salt: salt ?? seed ?? String(size),
    seed,
  });
  return (
    <span className="sigil" style={{ width: size, height }} dangerouslySetInnerHTML={{ __html: markup }} />
  );
});
