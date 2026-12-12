import Link from "next/link";

export default function NotFound() {
  return (
    <div className="ql-wrap grid min-h-[50vh] place-content-center justify-items-center gap-4 py-20 text-center">
      <p className="ql-mono text-lime">404</p>
      <h1 className="ql-h2">Nothing at this address</h1>
      <p className="ql-body">This page does not exist. To check a contract address, paste it on the check page.</p>
      <Link href="/check" className="ql-btn">
        Check a CA
      </Link>
    </div>
  );
}
