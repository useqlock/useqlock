# QLOCK

QLOCK is a signed contract-address registry on Robinhood Chain. Impostor accounts post look-alike contract addresses (CAs) under a project's name, and a buyer has no plain way to tell which address the project itself stands behind. With QLOCK a project binds a signer wallet to its X account with one public post, then announces each of its real CAs in an on-chain registry; anyone can paste a CA and an X handle and see "signed by @handle", "revoked" or "not signed", next to the addresses the handle did sign. It locks nothing: no liquidity, no tokens, no funds.

Fake accounts post fake contract addresses every day. QLOCK lets a project sign its real CA once, and lets anyone check a CA against that signature before buying.

## Read this before anything else

This repository is the working code behind https://useqlock.xyz.

- **What runs today.** The check page (CA + handle, no wallet), signer and handle pages with every claim and its age, the event log, and the project desk (claim a handle, name the proof post, announce, revoke, retire, optional SLH-DSA key) with a dry run of every call. All of it runs against the `QlockRegistry` contract in this repository.
- **The contract is deployed.** `QlockRegistry` is live on Robinhood Chain mainnet at `0xf8dceb20115cddd418602a5b59593ccc4b13e8ca` since 15 Dec 2026, with its source verified on Blockscout. No signer has claimed a handle and no contract address has been announced yet, so the site shows zero claims and zero announcements. The one-click example ("Check a real CA") stays disabled until a real team post and announcement exist on chain.
- **Where each check runs.** Claims and announcements are events and storage of `QlockRegistry` on Robinhood Chain, read by your browser from the chain's RPC. The X proof post is read on the QLOCK server (browsers cannot read X) from X's public embed and syndication endpoints, and the post link is always shown so you can open it yourself. The optional SLH-DSA (NIST FIPS 205) signature is verified in your browser with the noble post-quantum library.
- **A claim without a valid X proof never counts.** Anyone can claim any handle; such claims are listed in red as "not linked to the account" and never produce "signed".
- **What nothing here claims.** "Signed" means the registered key announced this address. It says nothing about the token's safety; a green result is not a safety guarantee. A taken-over X account can register a new key, so the site shows every key's age and history. The SLH-DSA layer is an extra hash-based signature; it does not make Robinhood Chain post-quantum. Planned: a Telegram / X CA-check bot (Stage 2), not built.

## Layout

| Path | What it is |
|---|---|
| `src/app/` | Pages and API routes (Next.js App Router): `/check`, `/signer/[address]`, `/handle/[handle]`, `/signers`, `/announce`, `/docs`, `/evidence`, `/roadmap`, `/token`, `/api/*`, `/llms.txt`. |
| `src/components/` | Interface components: the check runner, the project desk, the wallet dialog (EIP-6963 + WalletConnect). |
| `src/config/` | `brand.ts` (name, ticker, token address, links) and `contracts.ts` (registry address, deploy block, the one-click example, team signer list). |
| `src/lib/qlock/` | The rules the tests cover: SLH-DSA message and signing, X proof rules and parsers, the verdict, the encrypted key file. |
| `src/lib/server/` | Server reads: registry event index, X proof fetcher, rate limits, store. |
| `contracts/` | `src/QlockRegistry.sol` and Foundry tests (`test/`): unit, hostile, fuzz, invariant, Robinhood Chain fork. |
| `scripts/` | `verify-deployment`, the contract artifact builder, the Blockscout kit writer, local end-to-end scripts, artwork scripts. |
| `public/` | Brand mark and wallet logos. |

## Run the tests

Node.js 20 or newer.

```
npm install
npm run typecheck
npm test
```

Contracts use [Foundry](https://book.getfoundry.sh/):

```
cd contracts
bash setup.sh
forge test
```

The fork test runs against Robinhood Chain: `forge test --match-contract QlockForkTest --fork-url <Robinhood Chain RPC> --evm-version cancun`.

### What was checked for this snapshot

12 Dec 2026 (UTC), Node.js 25.8.2, forge 1.5.1: `npm run typecheck` exit 0; `npm test` 68 pass / 0 fail (includes the NIST ACVP SLH-DSA-SHA2-128s key generation, signature verification and deterministic signing vectors); `npm run build` 26 routes; `forge test` 30 passed, 1 skipped without a fork (QlockRegistryTest unit + hostile + fuzz, QlockInvariantTest, QlockForkTest); fork run on Robinhood Chain 2 passed. A local browser run (anvil with chain id 4663, Chrome, injected wallet) passed 44 checks, including register, announce with an SLH-DSA signature, revoke and re-announce, the SLH-DSA check in the browser, and the handle page listing proven claims before unproven ones. 15 Dec 2026 (UTC), after the mainnet deploy: `npm run verify-deployment` against `0xf8dceb20115cddd418602a5b59593ccc4b13e8ca` and its creation transaction passed every check (chain id, exact bytecode from this repository, created address, fixed rules, `normalize` and `slhMessage` agreeing with the site, no ETH held; counters 0 / 0 / 0 / 0), and the deploy used 1,836,907 gas; `npm test` 78 pass / 0 fail; `npm run build` 25 routes (the local-only deploy page removed). The X proof against real posts was not run end to end, because no project has posted a proof or registered yet: its rules are covered by the unit tests.

## Look at the site

```
npm install
npm run build
npm start
```

Open http://localhost:4982. With no configuration the site reads the public Robinhood Chain RPC, keeps rate limits and caches in memory, and reads the deployed `QlockRegistry` on Robinhood Chain mainnet (no claims or announcements exist on it yet). WalletConnect shows "Not configured on this site yet" unless `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` (32 hex characters) is set.

## Contracts

| Contract | Address | Explorer |
|---|---|---|
| QlockRegistry | `0xf8dceb20115cddd418602a5b59593ccc4b13e8ca` | [Blockscout (verified source)](https://robinhoodchain.blockscout.com/address/0xf8dceb20115cddd418602a5b59593ccc4b13e8ca?tab=contract) |

Deployed 15 Dec 2026 on Robinhood Chain mainnet (chain id 4663) in block 138,645,591, transaction [`0x6c305924…d30b27ea`](https://robinhoodchain.blockscout.com/tx/0x6c305924fa339d54ed5b41b85cb49631b2ea6bbd9493b225149c4331d30b27ea), gas used 1,836,907.

`QlockRegistry` records handle claims (signer, lower-cased handle hash, time, X post id), announcements of contract addresses per signer (time, version, note hash, SLH-DSA key and signature hash, with the full signature in the `Announced` event), revokes and retired claims. Handles are 1 to 15 characters of `A-Z a-z 0-9 _`; SLH-DSA-SHA2-128s signatures are exactly 7,856 bytes over `"QLOCK-CA-V1" ‖ chain id ‖ registry ‖ signer ‖ contract address`. Every function acts only on the caller's own records. It has no owner, no admin, no fee, no pause, no upgrade, and holds no funds. It does not verify X posts or SLH-DSA signatures itself: it records them, and the site says where each one is checked.

## Verify a deployment

```
npm run verify-deployment -- --registry 0x… --tx 0x…
```

The script checks the chain id, that the creation transaction carries exactly the bytecode built from this repository (no constructor arguments) and created that address, the fixed rules read back from the contract, that `normalize` and `slhMessage` agree with the site's code, and that the contract holds no ETH. It prints PASS or FAIL per check. `VERIFY_RPC_URL` points it at another RPC.

For the live mainnet registry:

```
npm run verify-deployment -- --registry 0xf8dceb20115cddd418602a5b59593ccc4b13e8ca --tx 0x6c305924fa339d54ed5b41b85cb49631b2ea6bbd9493b225149c4331d30b27ea
```

## Add the network to your wallet

| Field | Value |
|---|---|
| Network | Robinhood Chain |
| Chain ID | 4663 |
| Currency | ETH |
| RPC | https://rpc.mainnet.chain.robinhood.com |
| Explorer | https://robinhoodchain.blockscout.com |

The site offers to add it when you connect.

## Data sources and limits

- Robinhood Chain RPC (official endpoint, or `NEXT_PUBLIC_ROBINHOOD_RPC_URL` / `ROBINHOOD_RPC_URL`): every claim, announcement and token name. The browser reads it directly and falls back to this site's read-only relay, which forwards reads only and never transactions.
- The registry's event history is read with `eth_getLogs` from the deploy block and then extended block by block; ranges that could not be read are named on the page.
- X posts: publish.x.com (embed) and cdn.syndication.twimg.com, then two public read-only mirrors only when neither can be reached (if X says the post is gone, it is "not found" and no mirror is asked; a result read from a mirror names it). Cached 10 minutes, 1 minute when X could not be read. If no source answers, the claim shows "X not reachable" and does not count.
- Token names and symbols come from the token contracts themselves and are not checked. Values that could not be read show "—".

## Token

$QLOCK is the QLOCK token on Robinhood Chain. Contract address on Robinhood Chain: `0x9ff1d2d1ab7987a9973cdf8590449ad5ea2b7f31` (launched on Pons; the same address is on https://useqlock.xyz/token). It has no promised value. Token features (a verification widget for project sites and a Telegram CA-check bot, paid in $QLOCK) are a Concept; registering, announcing and checking stay free.

## Deploy your own

1. Import the repository into a Next.js host (Vercel preset Next.js, root `./`) or build the `Dockerfile`.
2. Optional environment variables (names and formats only):

| Variable | What it is for | Format |
|---|---|---|
| `ROBINHOOD_RPC_URL` | server-side RPC | https URL |
| `NEXT_PUBLIC_ROBINHOOD_RPC_URL` | browser RPC (also added to the content security policy) | https URL |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect in the wallet dialog | 32 hex characters |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | shared store for rate limits and caches | https URL + token |
| `REDIS_URL` | alternative store | `redis://` or `rediss://` URL |
| `STORE_KEY_PREFIX` | key prefix in a shared store | short string |
| `TRUST_PROXY_HEADERS` | read the client IP from `X-Forwarded-For` behind your own proxy | `1` |
| `TRUSTED_PROXY_HOPS` / `CLIENT_IP_HEADER` | proxy depth / a header that carries the client IP | integer / header name |

3. Deploy `QlockRegistry` (no constructor arguments): `cd contracts && forge create src/QlockRegistry.sol:QlockRegistry --rpc-url <RPC> --broadcast` with your own key. Put the address, block and transaction into `src/config/contracts.ts` (`DEPLOYED`) and run `npm run verify-deployment`.
4. After the deploy, check `/` (200), `/api/health` (chain id 4663 and a block number) and `/api/proof`.

## Contributing

Fork the repository, branch from `main`, and run `npm run typecheck`, `npm test` and `npm run build`, and `bash setup.sh && forge test` in `contracts/` before opening a pull request. For a bug, open an issue with the expected and actual behavior and minimal steps. Keep private keys, seed phrases and environment values out of issues.

## Security

Please do not open a public issue for a suspected vulnerability. Use GitHub private vulnerability reporting: open the **Security** tab of this repository and choose **Report a vulnerability**. The contract, the API routes (including the X proof fetcher and the RPC relay), transaction building and the in-browser key storage are in scope; wallets, RPC providers, X, explorers and launchpads are not. There is no bug bounty.

## Notices and license

This project's original code is released under the [MIT License](LICENSE). Shipped third-party files: the Inter and JetBrains Mono fonts (SIL Open Font License, texts in `src/fonts/`) and wallet logos in `public/wallets/` (owned by their projects, used only to identify each wallet). SLH-DSA comes from the noble post-quantum library by Paul Miller (MIT), installed as an npm dependency; forge-std is fetched by `contracts/setup.sh` and keeps its own license. The QLOCK name, logo and artwork belong to the project and are not licensed for reuse as a brand.
