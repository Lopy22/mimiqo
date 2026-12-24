import { ImageResponse } from "next/og";
import { latestKill, prizePoolLabel } from "@/lib/arena";
import { getBook } from "@/lib/book";

export const runtime = "nodejs";
export const alt = "Mimiqo arena";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const book = await getBook();
  const alive = book.scorecard?.livingCount ?? book.echoes.filter((echo) => echo.alive).length;
  const dead = book.scorecard?.deadCount ?? book.echoes.filter((echo) => !echo.alive).length;
  const prize = prizePoolLabel(book);
  const kill = latestKill(book);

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
            <div
              style={{
                display: "flex",
                width: "54px",
                height: "62px",
                border: "2px solid #2ee6c7",
                borderRadius: "40px 40px 28px 28px",
                background: "#06241f",
              }}
            />
            <div style={{ display: "flex", color: "#2ee6c7", fontSize: 28, letterSpacing: 8 }}>MIMIQO</div>
          </div>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 600, letterSpacing: -2 }}>
            Paper hands feed diamond hands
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
            </div>
          </div>
          <div style={{ display: "flex", color: kill ? "#ffb3bd" : "#93a09c", fontSize: 24 }}>
            {kill ? kill.line : `${book.chainName} · mimiqo.xyz`}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
