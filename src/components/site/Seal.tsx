/*
 * The QLOCK seal: a CSS 3D coin. Two rendered faces (public/art/seal-*.webp, drawn by scripts/make-visuals.mjs) and a stack
 * of edge discs give it thickness while it turns slowly on Y (styles in globals.css, .ql-seal*). The front carries the
 * owner's mark; QLOCK still locks nothing. Decorative only; Motion pauses it when it is off screen.
 */
const EDGE_LAYERS = 18;

export function Seal({ size = "lg" }: { size?: "lg" | "sm" }) {
  const depth = size === "lg" ? 30 : 14;
  const step = depth / (EDGE_LAYERS - 1);
  return (
    <div className={`ql-seal-stage ${size === "sm" ? "ql-seal-mini" : ""}`} aria-hidden="true" data-seal>
      <span className="ql-seal-floor" />
      <div className="ql-seal-tilt">
        <div className="ql-seal" style={{ ["--half" as string]: `${depth / 2}px` }}>
          {Array.from({ length: EDGE_LAYERS }, (_, i) => (
            <span key={i} className="edge" style={{ transform: `translateZ(${(-depth / 2 + i * step).toFixed(2)}px)` }} />
          ))}
          <span className="face front" style={{ backgroundImage: "url(/art/seal-front.webp)" }} />
          <span className="face back" style={{ backgroundImage: "url(/art/seal-back.webp)" }} />
        </div>
      </div>
    </div>
  );
}
