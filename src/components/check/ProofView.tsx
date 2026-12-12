import { ExternalIcon } from "@/components/site/Icons";
import { STATUS_WORDS, mirrorNote, type ProofStatus } from "@/lib/qlock/xpost";

export type ProofShown = { status: ProofStatus; postUrl: string | null; text: string | null; mirror?: string | null };

/* How one claim's X proof reads, the same on server-rendered pages and in ProofBadge: chip, post link, and the mirror's name
 * when the post was not read from X's own endpoints. */
export function ProofView({ id, p, showText = false }: { id: number; p: ProofShown; showText?: boolean }) {
  const cls = p.status === "proven" ? "good" : p.status === "unreachable" ? "warn" : "bad";
  return (
    <span className="inline-grid gap-1" data-testid={`proof-${id}`} data-status={p.status}>
      <span className="flex flex-wrap items-center gap-2">
        <span className={`ql-chip ${cls}`} title={STATUS_WORDS[p.status]}>
          {p.status === "proven" ? "X proof valid" : p.status === "unreachable" ? "X not reachable" : "no valid X proof"}
        </span>
        {p.postUrl ? (
          <a className="ql-link inline-flex items-center gap-1 text-[13px]" href={p.postUrl} target="_blank" rel="noreferrer">
            open post <ExternalIcon size={11} />
          </a>
        ) : null}
      </span>
      {p.mirror ? (
        <span className="ql-small" data-testid={`proof-mirror-${id}`}>
          {mirrorNote(p.mirror)}
        </span>
      ) : null}
      {showText ? <span className="ql-small">{STATUS_WORDS[p.status]}</span> : null}
      {showText && p.text ? <span className="ql-small italic">&ldquo;{p.text}&rdquo;</span> : null}
    </span>
  );
}
