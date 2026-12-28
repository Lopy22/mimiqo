import { ImageResponse } from "next/og";
import sharp from "sharp";
import { withUsdLabel } from "@/lib/amounts";
import { sweptLabel } from "@/lib/arena";
import { getBook } from "@/lib/book";
import { brokerOf, callSign } from "@/lib/broker";
import { findEcho, isAddress } from "@/lib/present";
import { rasterSigil } from "@/lib/raster";

export const runtime = "nodejs";
export const alt = "Mimiq share card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function parseSigned(label: string | undefined): number {
  if (!label) return 0;
  const value = Number(label.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function percentLine(label: string): string {
  const value = parseSigned(label);
  if (value === 0) return "0.0%";
  const text = `${Math.abs(value).toFixed(1)}%`;
  return value > 0 ? `+${text}` : `-${text}`;
}

export default async function OpenGraphImage({ params }: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await params;
  const book = await getBook();
  const echo = isAddress(wallet) ? findEcho(book, wallet) : undefined;
  const id = echo ? callSign(echo.holder) : "MQ-????";
  const alive = Boolean(echo?.alive);
  const broker = echo ? brokerOf(echo.tokenId ?? echo.holder) : null;
  const pnl = echo ? (alive ? percentLine(echo.percentLabel) : "Swept") : "—";
  const ethUsd = book.ethUsd ?? book.nativeUsd;
  const balance = echo
    ? echo.alive
      ? withUsdLabel(echo.nativeBalance ?? echo.hypeBalance, ethUsd)
      : `${withUsdLabel(sweptLabel(book, echo), ethUsd)} fed to survivors`
    : "—";
  const pnlColor = !echo || !alive || parseSigned(echo.percentLabel) < 0
    ? "#ff8b9a"
    : parseSigned(echo.percentLabel) > 0
      ? "#3dffb0"
      : "#9aa3ad";

  let art = "";
  if (echo) {
    const webp = await rasterSigil(echo.tokenId ?? echo.holder, !echo.alive, 280);
    const png = await sharp(webp).png().toBuffer();
    art = `data:image/png;base64,${png.toString("base64")}`;
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          background: "#060908",
          color: "#f4f7f6",
          padding: "56px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            height: "100%",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "28px",
            background: "#0b1014",
            padding: "48px",
            alignItems: "center",
            gap: "48px",
          }}
        >
          <div
            style={{
              display: "flex",
              width: "300px",
              height: "345px",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "24px",
              background: alive ? "rgba(46,230,199,0.10)" : "rgba(255,255,255,0.04)",
              boxShadow: alive ? "0 0 40px rgba(46,230,199,0.25)" : "none",
            }}
          >
            {art ? <img src={art} width={260} height={299} alt="" /> : null}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1 }}>
            <div style={{ display: "flex", color: "#2ee6c7", fontSize: 22, letterSpacing: 6 }}>MIMIQO</div>
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div style={{ display: "flex", fontSize: 72, fontWeight: 600 }}>{id}</div>
              <div
                style={{
                  display: "flex",
                  padding: "8px 16px",
                  borderRadius: 999,
                  background: alive ? "rgba(46,230,199,0.14)" : "rgba(255,93,115,0.16)",
                  color: alive ? "#2ee6c7" : "#ff8b9a",
                  fontSize: 24,
                }}
              >
                {alive ? "ALIVE" : "DEAD"}
              </div>
            </div>
            {broker ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <div style={{ display: "flex", fontSize: 28, color: broker.materialColor }}>
                  {broker.material} · {broker.archetype}
                </div>
                <div style={{ display: "flex", fontSize: 22, color: "#c5d0cc" }}>{broker.persona}</div>
              </div>
            ) : null}
            <div style={{ display: "flex", fontSize: 64, color: pnlColor, fontWeight: 700 }}>{pnl}</div>
            <div style={{ display: "flex", fontSize: 30, color: "#c5d0cc" }}>{balance}</div>
            <div style={{ display: "flex", fontSize: 22, color: "#93a09c" }}>
              {book.chainName} · mimiqo.xyz
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
