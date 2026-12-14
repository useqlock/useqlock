/*
 * Illustrations for the home page, drawn for QLOCK: the isometric wireframe with the mark cube (one per tab), the phone frame,
 * the chip with glowing pins, and 32 px line icons. All decorative; motion lives in globals.css (.ql-iso*, .ql-pin*).
 */
import { MARK_V } from "@/components/site/Mark";

/** Isometric dotted wireframe around a green cube that carries the mark. `variant` changes the outer frame per tab. */
export function IsoArt({ variant }: { variant: "chain" | "server" | "browser" }) {
  const hex = (r: number) => {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      return [220 + r * Math.cos(a), 220 + r * Math.sin(a)] as const;
    });
    return pts;
  };
  const outer = hex(variant === "server" ? 190 : 175);
  const mid = hex(variant === "browser" ? 120 : 110);
  const inner = hex(62);
  const line = (a: readonly [number, number], b: readonly [number, number], k: string) => <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className="ql-iso-line" />;
  return (
    <svg viewBox="0 0 440 440" className="ql-iso" role="img" aria-label="">
      {outer.map((p, i) => line(p, outer[(i + 1) % 6], `o${i}`))}
      {mid.map((p, i) => line(p, mid[(i + 1) % 6], `m${i}`))}
      {outer.map((p, i) => line(p, mid[i], `s${i}`))}
      {variant !== "browser" ? [0, 2, 4].map((i) => line(mid[i], inner[i], `c${i}`)) : [1, 3, 5].map((i) => line(mid[i], inner[i], `c${i}`))}
      {line([220, 30], [220, 410], "v")}
      {[...outer, ...mid].map((p, i) => (
        <circle key={`d${i}`} cx={p[0]} cy={p[1]} r="3.2" className="ql-iso-node" style={{ animationDelay: `${(i % 6) * 0.35}s` }} />
      ))}
      {/* the cube */}
      <g className="ql-iso-cube">
        <path d="M220 168 L265 194 L220 220 L175 194 Z" fill="#d9ff4d" />
        <path d="M175 194 L220 220 L220 272 L175 246 Z" fill="#9ccc00" />
        <path d="M265 194 L220 220 L220 272 L265 246 Z" fill="#6f9400" />
      </g>
      {/* the mark on the cube's top face (white mask image turned near-black) */}
      <image href={`/brand/mark.webp?v=${MARK_V}`} x="-16" y="-16" width="32" height="32" className="ql-iso-mark" transform="matrix(0.872 0.504 -0.872 0.504 220 194)" />
    </svg>
  );
}

/** A phone outline (dark or light) with a screen slot. Purely a frame: what is inside is labelled as an example. */
export function Phone({ light = false, children }: { light?: boolean; children: React.ReactNode }) {
  return (
    <div className={`ql-phone ${light ? "light" : ""}`}>
      <div className="ql-phone-notch" />
      <div className="ql-phone-status">
        <span>9:41</span>
        <span className="ql-phone-icons" />
      </div>
      <div className="ql-phone-screen">{children}</div>
    </div>
  );
}

/** The chip: a rendered die with the mark, and SVG pins on four sides with light pulses running along them. */
export function Chip() {
  const pins = Array.from({ length: 16 }, (_, i) => i);
  return (
    <div className="ql-chip3d" aria-hidden="true">
      <svg viewBox="0 0 600 600" className="ql-pins">
        {pins.map((i) => {
          const o = 150 + i * 19;
          return (
            <g key={i} style={{ animationDelay: `${(i % 8) * 0.28}s` }}>
              <line x1={o} y1="0" x2={o} y2="150" className="ql-pin" style={{ animationDelay: `${(i % 8) * 0.28}s` }} />
              <line x1={o} y1="450" x2={o} y2="600" className="ql-pin" style={{ animationDelay: `${((i + 3) % 8) * 0.28}s` }} />
              <line x1="0" y1={o} x2="150" y2={o} className="ql-pin" style={{ animationDelay: `${((i + 5) % 8) * 0.28}s` }} />
              <line x1="450" y1={o} x2="600" y2={o} className="ql-pin" style={{ animationDelay: `${((i + 1) % 8) * 0.28}s` }} />
            </g>
          );
        })}
      </svg>
      <img src="/art/chip.webp" alt="" width={720} height={720} loading="lazy" decoding="async" className="ql-chip-img" />
    </div>
  );
}

/* 32 px line icons (stroke = currentColor). */
const I = ({ children }: { children: React.ReactNode }) => (
  <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
export const IcoChain = () => (
  <I>
    <rect x="4" y="11" width="11" height="10" rx="3" />
    <rect x="17" y="11" width="11" height="10" rx="3" />
    <path d="M13 16h6" />
  </I>
);
export const IcoHistory = () => (
  <I>
    <circle cx="16" cy="16" r="11" />
    <path d="M16 9v7l5 3" />
  </I>
);
export const IcoNoKey = () => (
  <I>
    <circle cx="11" cy="20" r="5" />
    <path d="M15 16l9-9M21 10l3 3M5 5l22 22" />
  </I>
);
export const IcoServer = () => (
  <I>
    <rect x="5" y="5" width="22" height="9" rx="2.5" />
    <rect x="5" y="18" width="22" height="9" rx="2.5" />
    <path d="M10 9.5h.01M10 22.5h.01" />
  </I>
);
export const IcoMirror = () => (
  <I>
    <path d="M6 10h14l-4-4M26 22H12l4 4" />
  </I>
);
export const IcoLock = () => (
  <I>
    <rect x="7" y="14" width="18" height="13" rx="3" />
    <path d="M11 14v-3a5 5 0 0110 0v3" />
  </I>
);
export const IcoBrowser = () => (
  <I>
    <rect x="4" y="6" width="24" height="20" rx="3" />
    <path d="M4 11h24M8 8.5h.01M11 8.5h.01" />
  </I>
);
export const IcoKey = () => (
  <I>
    <circle cx="10" cy="22" r="5" />
    <path d="M14 18l11-11M21 11l3 3M18 14l2 2" />
  </I>
);
export const IcoPen = () => (
  <I>
    <path d="M21 5l6 6-14 14H7v-6z" />
  </I>
);
export const IcoAt = () => (
  <I>
    <circle cx="16" cy="16" r="4.5" />
    <path d="M20.5 16v2a3.5 3.5 0 007 0V16a11.5 11.5 0 10-4.5 9.1" />
  </I>
);
export const IcoPost = () => (
  <I>
    <rect x="5" y="5" width="22" height="22" rx="4" />
    <path d="M10 12h12M10 17h12M10 22h7" />
  </I>
);
export const IcoTick = () => (
  <I>
    <circle cx="16" cy="16" r="11" />
    <path d="M11 16.5l3.5 3.5L21 13" />
  </I>
);
export const IcoScan = () => (
  <I>
    <path d="M5 11V7a2 2 0 012-2h4M21 5h4a2 2 0 012 2v4M27 21v4a2 2 0 01-2 2h-4M11 27H7a2 2 0 01-2-2v-4M10 16h12" />
  </I>
);
export const IcoHash = () => (
  <I>
    <path d="M12 5L9 27M23 5l-3 22M6 12h21M5 20h21" />
  </I>
);
export const IcoLayers = () => (
  <I>
    <path d="M16 5l11 6-11 6L5 11z" />
    <path d="M5 17l11 6 11-6" />
  </I>
);
export const IcoFree = () => (
  <I>
    <circle cx="16" cy="16" r="11" />
    <path d="M12 20l8-8M12.5 12.5h.01M19.5 19.5h.01" />
  </I>
);
