/* The owner's mark (padlock-shaped Q, applied 13 Dec 2026 from the owner's QLOCK.png by scripts/apply-owner-assets.mjs: trimmed,
   padded to a square, white on transparent) drawn as a CSS mask, so it takes the text colour. */
export const MARK_V = "e0c2ef55";

export function Mark({ size = 22, className = "" }: { size?: number; className?: string }) {
  const url = `url(/brand/mark.webp?v=${MARK_V})`;
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ width: size, height: size, WebkitMaskImage: url, maskImage: url, WebkitMaskSize: "contain", maskSize: "contain", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", maskPosition: "center" }}
    />
  );
}

/** Wordmark like the owner's banner: the lime mark and a bold white QLOCK. On a light bar the mark sits in a black tile. */
export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {light ? (
        <span className="grid size-[34px] place-items-center rounded-[10px] bg-[#111]">
          <Mark size={24} className="text-lime" />
        </span>
      ) : (
        <Mark size={30} className="text-lime" />
      )}
      <span className={`font-display text-[22px] font-bold leading-none tracking-[0.01em] ${light ? "text-[#111]" : "text-white"}`}>QLOCK</span>
    </span>
  );
}
