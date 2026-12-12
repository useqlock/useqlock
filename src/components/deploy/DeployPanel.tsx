"use client";

import { useState } from "react";
import { CHAIN, explorerAddress, explorerTx } from "@/config/brand";
import { explain, waitForReceipt } from "@/lib/client";
import { useWallet } from "@/components/wallet/WalletProvider";
import { useWalletModal } from "@/components/wallet/WalletButton";

/** Sends the creation transaction (compiled bytecode, no constructor arguments) from the owner's wallet. */
export function DeployPanel({ bytecode }: { bytecode: string }) {
  const w = useWallet();
  const { open } = useWalletModal();
  const [state, setState] = useState<{ msg: string; hash?: string; address?: string; block?: number } | null>(null);
  async function deploy() {
    if (!w.address) return open();
    if (!w.onChain) return setState({ msg: `Switch the wallet to ${CHAIN.name} first.` });
    try {
      setState({ msg: "Confirm in your wallet…" });
      const hash = await w.sendTransaction({ data: bytecode });
      setState({ msg: "Sent, waiting for the block…", hash });
      const r = await waitForReceipt(hash, 300_000);
      setState({ msg: r.ok ? "Deployed. Put the address, block and tx into src/config/contracts.ts (DEPLOYED)." : "The deploy reverted.", hash, address: r.contractAddress ?? undefined, block: r.blockNumber });
    } catch (e) {
      setState({ msg: explain(e) });
    }
  }
  return (
    <div className="ql-panel grid gap-4 p-6">
      <p className="ql-body">No parameters: QlockRegistry has no owner, fee or settings. Gas is estimated by the site before the wallet opens.</p>
      <button type="button" className="ql-btn justify-self-start" onClick={() => void deploy()} data-testid="deploy-send">
        {w.address ? "Deploy from connected wallet" : "Connect wallet"}
      </button>
      {state ? (
        <div className="ql-note grid gap-1" data-testid="deploy-state">
          <span>{state.msg}</span>
          {state.hash ? <a className="ql-link ql-mono ql-break" href={explorerTx(state.hash)} target="_blank" rel="noreferrer">{state.hash}</a> : null}
          {state.address ? <a className="ql-link ql-mono ql-break" href={explorerAddress(state.address)} target="_blank" rel="noreferrer">{state.address} (block {state.block})</a> : null}
        </div>
      ) : null}
    </div>
  );
}
