/** The inner-page header in the home hero's language: #111 band with the line pattern and green glow, large light title,
 *  and the rendered 3D mark floating on the right on wide screens. */
export function PageHero({ eyebrow, title, lead, children, mono = false }: { eyebrow: string; title: React.ReactNode; lead?: React.ReactNode; children?: React.ReactNode; mono?: boolean }) {
  return (
    <section className="ql-pagehero">
      <div className="ql-hero-pattern" aria-hidden="true" />
      <div className="ql-wrap ql-pagehero-grid">
        <div className="grid min-w-0 max-w-[820px] gap-5">
          <p className="ql-pagehero-eyebrow ql-rise">{eyebrow}</p>
          <h1 className={`ql-rise ${mono ? "ql-mono ql-break text-[26px] leading-9 md:text-[30px] md:leading-[40px]" : "ql-pagehero-h1"}`} style={{ ["--i" as string]: 1 }}>
            {title}
          </h1>
          {lead ? (
            <div className="ql-pagehero-lead ql-rise" style={{ ["--i" as string]: 2 }}>
              {lead}
            </div>
          ) : null}
          {children}
        </div>
        <div className="ql-seal-in hidden lg:block" aria-hidden="true">
          <img src="/art/mark-3d-sm.webp" alt="" width={520} height={676} className="ql-pagehero-mark" />
        </div>
      </div>
    </section>
  );
}
