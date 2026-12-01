import { memo } from "react";
import { sigilMarkup } from "@/lib/sigil";

export const Sigil = memo(function Sigil({
  address,
  retired = false,
  size = 176,
  depth,
  salt,
}: {
  address: string;
  retired?: boolean;
  size?: number;
  depth?: boolean;
  salt?: string;
}) {
  const height = Math.round(size * (460 / 400));
  const markup = sigilMarkup({
    address,
    retired,
    depth: depth === true,
    lite: size < 48,
    salt: salt ?? String(size),
  });
  return (
    <span className="sigil" style={{ width: size, height }} dangerouslySetInnerHTML={{ __html: markup }} />
  );
});
