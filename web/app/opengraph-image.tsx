import { ImageResponse } from "next/og";
import { formatUsdApprox, withUsdLabel } from "@/lib/amounts";
import { latestKill, prizePoolLabel } from "@/lib/arena";
import { getBook } from "@/lib/book";
import { callSign } from "@/lib/broker";

export const runtime = "nodejs";
export const alt = "Mimiqo arena";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const book = await getBook();
  const alive = book.scorecard?.livingCount ?? book.echoes.filter((echo) => echo.alive).length;
  const dead = book.scorecard?.deadCount ?? book.echoes.filter((echo) => !echo.alive).length;
  const prize = prizePoolLabel(book);
  const prizeUsd = formatUsdApprox((book.scorecard?.treasuryBalance ?? book.stats?.treasuryBalance ?? 0) * 0.1, book.ethUsd ?? book.nativeUsd);
  const kill = latestKill(book);
  const killUsd = kill ? withUsdLabel(kill.swept, book.ethUsd ?? book.nativeUsd) : null;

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
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "28px",
            background: "#0b1014",
            padding: "48px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <svg width="54" height="62" viewBox="0 0 40 46">
              <path
                d="M20 3C14 10 8 16 9 22C10 29 14 37 20 43C26 37 30 29 31 22C32 16 26 10 20 3Z"
                fill="#06241f"
                stroke="#2ee6c7"
                strokeWidth="1.8"
              />
              <path d="M12 20C16 17 24 17 28 20C24 23 16 23 12 20Z" fill="#2ee6c7" />
              <path d="M14 28L20 33L26 28" fill="none" stroke="#9ff7ea" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            <div style={{ display: "flex", color: "#2ee6c7", fontSize: 28, letterSpacing: 8 }}>MIMIQO</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 52, fontWeight: 600, letterSpacing: -1.6, lineHeight: 1.12 }}>
            <div style={{ display: "flex" }}>Your wallet trades.</div>
            <div style={{ display: "flex" }}>Your Mimiq fights to survive.</div>
          </div>
          <div style={{ display: "flex", gap: "28px" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", color: "#93a09c", fontSize: 18 }}>ALIVE</div>
              <div style={{ display: "flex", fontSize: 42 }}>{alive}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", color: "#93a09c", fontSize: 18 }}>DEAD</div>
              <div style={{ display: "flex", fontSize: 42 }}>{dead}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", color: "#93a09c", fontSize: 18 }}>DAILY PRIZE POOL</div>
              <div style={{ display: "flex", fontSize: 42 }}>{prize}</div>
              {prizeUsd ? <div style={{ display: "flex", color: "#93a09c", fontSize: 22 }}>{prizeUsd}</div> : null}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "18px 22px",
              borderRadius: 18,
              background: kill ? "rgba(255,93,115,0.12)" : "rgba(255,255,255,0.04)",
              color: kill ? "#ffb3bd" : "#93a09c",
              fontSize: 26,
            }}
          >
            <div style={{ display: "flex" }}>
              {kill ? `LATEST KILL · ${callSign(kill.echo.holder)} died${kill.at ? ` · ${kill.at}` : ""}` : `${book.chainName} · mimiqo.xyz`}
            </div>
            {kill ? <div style={{ display: "flex", fontWeight: 700, color: "#ff8b9a" }}>{killUsd} fed to survivors</div> : null}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
