import { AnnounceDesk } from "@/components/announce/AnnounceDesk";
import { POWERS } from "@/config/contracts";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/announce",
  title: "Register and announce | QLOCK",
  description: "For projects: claim your X handle with a signer wallet, post one proof from the official account, then announce each real contract address. Optional SLH-DSA signature made in your browser.",
});

export default function AnnouncePage() {
  return (
    <div className="ql-wrap grid gap-8 pb-24 pt-14">
      <div className="grid max-w-[780px] gap-3">
        <h1 className="ql-h1 ql-rise">Register and announce</h1>
        <p className="ql-lead ql-rise">For projects. Three steps, each one transaction from your own wallet: claim the handle, post the proof from your official X account, announce each real CA.</p>
      </div>
      <AnnounceDesk />
      <section className="grid gap-3">
        <h2 className="ql-h3">Who can do what</h2>
        <ul className="ql-body grid list-disc gap-2 pl-5">
          {POWERS.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
