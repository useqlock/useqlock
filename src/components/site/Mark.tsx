/* The brand mark from public/brand/mark.webp drawn as a CSS mask, so it takes the text colour (scripts/make-assets.mjs draws it;
   scripts/apply-owner-assets.mjs replaces it with the owner's file). */
export const MARK_V = "ec4160fc";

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

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <Mark size={30} className="text-lime" />
      <span className="ql-display text-[24px] leading-none tracking-tight">QLOCK</span>
    </span>
  );
}
