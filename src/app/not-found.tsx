import Link from "next/link";
import { Seal } from "@/components/site/Seal";

export default function NotFound() {
  return (
    <section className="ql-hero">
      <div className="ql-scan" aria-hidden="true" />
      <div className="ql-wrap relative z-[1] grid min-h-[64vh] items-center gap-10 py-20 lg:grid-cols-[1.2fr_1fr]">
        <div className="grid justify-items-start gap-5">
          <p className="ql-eyebrow">404</p>
          <h1 className="ql-h1">
            Nothing at this <span className="ql-word">address</span>
          </h1>
          <p className="ql-lead">This page does not exist. To check a contract address, paste it on the check page.</p>
          <Link href="/check" className="ql-btn ql-btn-lg">
            Check a CA
          </Link>
        </div>
        <div className="hidden lg:block">
          <Seal size="sm" />
        </div>
      </div>
    </section>
  );
}
