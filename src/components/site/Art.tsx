/*
 * Line illustrations for the information frames: thick outlines, flat fills and a dot stipple, drawn for QLOCK (no artwork
 * from any other site). Each loops a small story with CSS only (see .ql-art in globals.css); the base state is the finished
 * drawing, so they read the same with reduced motion or in a hidden tab.
 */

const Dots = ({ id, color = "#ccff00" }: { id: string; color?: string }) => (
  <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse">
    <circle cx="1.6" cy="1.6" r="1.25" fill={color} />
  </pattern>
);

/** The X proof post: an account card whose post types out the signer address. */
export function PostArt() {
  return (
    <svg className="ql-art block h-auto w-full" viewBox="0 0 520 360" role="img" aria-label="A post from the project's own X account containing its signer address">
      <defs>
        <Dots id="d1" />
      </defs>
      <rect x="300" y="40" width="170" height="120" fill="url(#d1)" opacity="0.55" />
      <rect x="40" y="70" width="400" height="230" rx="22" fill="#0b0d08" stroke="#f4f6ef" strokeWidth="4" />
      <circle cx="92" cy="122" r="24" fill="#ccff00" stroke="#000" strokeWidth="4" />
      <path d="M84 122l6 6 12-13" fill="none" stroke="#000" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="130" y="104" width="150" height="14" rx="7" fill="#f4f6ef" />
      <rect x="130" y="128" width="90" height="10" rx="5" fill="#f4f6ef" opacity="0.45" />
      <rect x="68" y="168" width="300" height="12" rx="6" fill="#f4f6ef" opacity="0.75" />
      <path className="type" d="M68 214h330" stroke="#ccff00" strokeWidth="16" strokeLinecap="round" />
      <rect x="68" y="244" width="220" height="12" rx="6" fill="#f4f6ef" opacity="0.45" />
      <rect x="350" y="250" width="120" height="70" rx="14" fill="#ccff00" stroke="#000" strokeWidth="4" className="slide" />
      <text x="410" y="292" textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="20" fill="#000" className="slide">
        0x…
      </text>
    </svg>
  );
}

/** An announcement: a block ticking by and an "announced" chip sliding onto a contract card. */
export function AnnounceArt() {
  return (
    <svg className="ql-art block h-auto w-full" viewBox="0 0 520 360" role="img" aria-label="A signer announcing a contract address in a block on chain">
      <defs>
        <Dots id="d2" />
      </defs>
      <rect x="40" y="200" width="170" height="120" fill="url(#d2)" opacity="0.5" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={70 + i * 130} y="60" width="104" height="80" rx="12" fill={i === 2 ? "#ccff00" : "#0b0d08"} stroke="#f4f6ef" strokeWidth="4" />
          <rect x={86 + i * 130} y="80" width="60" height="10" rx="5" fill={i === 2 ? "#000" : "#f4f6ef"} opacity={i === 2 ? 1 : 0.5} />
          <rect x={86 + i * 130} y="100" width="40" height="10" rx="5" fill={i === 2 ? "#000" : "#f4f6ef"} opacity={i === 2 ? 0.6 : 0.3} />
          {i < 2 ? <path d={`M${174 + i * 130} 100h26`} stroke="#f4f6ef" strokeWidth="4" /> : null}
        </g>
      ))}
      <rect x="120" y="180" width="320" height="120" rx="18" fill="#0b0d08" stroke="#f4f6ef" strokeWidth="4" />
      <rect x="146" y="206" width="180" height="14" rx="7" fill="#f4f6ef" />
      <rect x="146" y="232" width="250" height="10" rx="5" fill="#f4f6ef" opacity="0.45" />
      <g className="slide">
        <rect x="146" y="256" width="132" height="30" rx="15" fill="#ccff00" stroke="#000" strokeWidth="3" />
        <text x="212" y="277" textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="15" fill="#000">
          Announced
        </text>
      </g>
      <path d="M350 140v36" stroke="#ccff00" strokeWidth="4" strokeDasharray="6 6" />
    </svg>
  );
}

/** The SLH-DSA layer: a hash tree whose nodes light up from the leaves to the root. */
export function SlhArt() {
  return (
    <svg className="ql-art block h-auto w-full" viewBox="0 0 520 360" role="img" aria-label="A hash tree, the structure behind hash-based signatures">
      <defs>
        <Dots id="d3" />
      </defs>
      <rect x="320" y="30" width="160" height="110" fill="url(#d3)" opacity="0.5" />
      <g stroke="#f4f6ef" strokeWidth="4" fill="none">
        <path d="M100 270L160 200M220 270L160 200M280 270L340 200M400 270L340 200M160 200L250 120M340 200L250 120" />
      </g>
      {[100, 220, 280, 400].map((x, i) => (
        <rect key={x} x={x - 26} y="270" width="52" height="40" rx="8" stroke="#f4f6ef" strokeWidth="4" className="node" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
      {[160, 340].map((x, i) => (
        <circle key={x} cx={x} cy="200" r="22" stroke="#f4f6ef" strokeWidth="4" className="node" style={{ animationDelay: `${0.9 + i * 0.15}s` }} />
      ))}
      <circle cx="250" cy="120" r="30" stroke="#f4f6ef" strokeWidth="4" className="node" style={{ animationDelay: "1.6s" }} />
      <text x="250" y="70" textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="18" fill="#f4f6ef">
        FIPS 205
      </text>
    </svg>
  );
}

/** Free to check: a magnifier over a contract address. */
export function CheckArt() {
  return (
    <svg className="ql-art block h-auto w-full" viewBox="0 0 520 360" role="img" aria-label="Checking a contract address">
      <defs>
        <Dots id="d4" color="#000" />
      </defs>
      <rect x="60" y="80" width="300" height="200" fill="url(#d4)" opacity="0.35" />
      <rect x="70" y="120" width="330" height="70" rx="14" fill="#f7f7f2" stroke="#000" strokeWidth="4" />
      <path className="type" d="M98 155h270" stroke="#000" strokeWidth="12" strokeLinecap="round" />
      <circle cx="350" cy="210" r="62" fill="#ccff00" fillOpacity="0.18" stroke="#000" strokeWidth="8" />
      <path d="M394 254l54 54" stroke="#000" strokeWidth="16" strokeLinecap="round" />
      <path d="M326 210l16 16 30-34" fill="none" stroke="#000" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" className="slide" />
    </svg>
  );
}
