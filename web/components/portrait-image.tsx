"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";

export function PortraitImage({
  src,
  alt,
  width,
  height,
  priority = false,
  retired = false,
  overlays = [],
  fallback,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  priority?: boolean;
  retired?: boolean;
  overlays?: string[];
  fallback: ReactNode;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="portrait-slot is-fallback" style={{ width, height }}>
        {fallback}
      </span>
    );
  }
  return (
    <span className={retired ? "portrait-slot is-retired" : "portrait-slot"} style={{ width, height }}>
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        sizes={`${width}px`}
        className="portrait"
        onError={() => setFailed(true)}
        {...(priority ? { priority: true } : { loading: "lazy" as const })}
      />
      {overlays.map((layer) => (
        <Image
          key={layer}
          src={layer}
          alt=""
          width={width}
          height={height}
          sizes={`${width}px`}
          className="portrait-layer"
          aria-hidden
        />
      ))}
      <svg className="tier-ring" viewBox="0 0 200 214" aria-hidden="true">
        <circle cx="100" cy="100" r="78" fill="none" stroke="currentColor" strokeWidth="2.5" />
      </svg>
    </span>
  );
}
