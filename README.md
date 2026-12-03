# Arc USDC Receipt Guard — LuxeDigitalNest

A free, no-wallet, read-only browser tool for inspecting **Arc testnet** transaction receipts. It parses the canonical **native EIP-7708 USDC Transfer event** from the Arc system emitter (18 decimals), verifies receipt and event identity, and presents exact BigInt amounts without floating point errors.

**Status:** Working public GitHub Pages app verified; 19 original tests passed on GitHub Actions, extended to 21 after an explicit provenance regression. The live read-only public Arc RPC recovered the historical third-party testnet receipt cited below. The final 21-test commit was independently rerun and CI verified; a subsequent enhancement adds live same-endpoint block membership checking. See the current regression suite. No wallet access or transaction broadcast; no cash or grant awarded. This is a new clean reconstruction of previous Arc receipt-guard work, **not** a byte-identical recovery of the earlier archived ZIP.

## Why this matters

Arc's official documentation describes native USDC as its gas token and identifies **two distinct Transfer emitters**: the native system emitter `0xfffffffffffffffffffffffffffffffffffffffe` with 18 decimals and the ERC-20 USDC interface `0x3600000000000000000000000000000000000000` with 6 decimals. An ERC-20-interface transfer may emit both; **count one economic movement only once**. This implementation deliberately restricts results to the native system emitter and excludes duplicate ERC-20-interface events, so it is narrower than a comprehensive pre-Zero5 historical indexer.

Official specification: https://docs.arc.io/integrate/infrastructure/indexing-events

## What the product does

- Accepts a read-only pasted JSON-RPC `eth_getTransactionReceipt` result or fetches one using official public testnet RPC `https://rpc.testnet.arc.io` (where browser CORS permits).
- Checks Arc testnet chain ID **5042002** during live RPC lookup. In offline paste mode network origin is explicitly **not independently authenticated**; it checks receipt structure, status, hash, event fields and quantities, not trust in a pasted source.
- Parses only canonical native EIP-7708 USDC Transfer events (18 decimals); validates indexed addresses and each event's transaction/block hashes when present; rejects duplicate log indexes.
- Live lookup checks the returned block at the receipt height, exact block hash, transaction index and unique transaction membership. RPC response IDs and protocol fields are validated. Offline pasted receipts do not gain this live provenance. This is same-endpoint consistency, not a cryptographic inclusion or independent consensus proof.
- Does not ask for a wallet, identity, mnemonic, private key, approval or funds; cannot submit any transaction.
- Uses semantic HTML and live-region feedback for errors.
- Separates verified ledger receipts from **off-chain payment**, human invoice, or grant payout claims.

## Reproduce

Requires Node.js 20+ (tested locally using Node version installed on execution host).

```bash
node --test verifier.test.mjs
```

Open `index.html` through a static local web server or GitHub Pages; direct file URLs can block JavaScript ES modules. No `npm install` necessary.

The test suite covers decimals, large BigInt amounts, wrong chain, failed receipt, malformed block/hash/index/address, unrelated token and event filtering, duplicate events, missing receipt and empty/removed logs.

## Historical public Arc receipt reference (prior investigation, not newly checked here)

An earlier project session inspected this real public *third-party testnet transfer* using Arc RPC and explorer:

https://explorer.testnet.arc.io/tx/0x168e9f7fd76fd36147ff3257ceb6aa578671e55aeeccca61f61c8cb14abab9c6

On 30 November this site's live Arc testnet RPC read-only lookup independently recovered **9.678436 test USDC** in block **74150460**, counting the native system event once. That does not prove a user's payment, and future RPC access may change due to historical retention. This repository's tests use synthetic samples, not a secretly fetched or fabricated live current receipt.

## Fresh same-endpoint membership test (2026-12-03 UTC)

A read-only live check at 23:00:37 UTC on Arc testnet chain 5042002 matched public third-party transaction
0x4d895f3f5edaac75a71dd09d0adcf49475ea8dcade83fcdd8191314b0740cc02
to block 75471576 at index 0 and parsed 5.033088 test USDC. The result was independently reproduced through a fresh local Chrome browser session. This was not a user payment or independent consensus proof. The older historical receipt was unavailable on the current RPC during this test. All 38 local regression tests passed.

## Safety and limitations

- Public testnet only; funds are virtual test assets. No Circle grant or payable reward has been awarded for this tool.
- Offline pasted JSON is **untrusted input**; its network identity and source are not verified. Only the live lookup checks the RPC's returned chain ID.
- Valid receipt is evidence only of transaction inclusion/finality as defined by chain; it does not prove invoice satisfaction, off-network settlement, transfer reversibility, recipient identity or economic eligibility.
- `eth_getTransactionReceipt` alone does not provide authoritative proof of independent source consensus, malicious RPC behavior or current bridge settlement.
- Browser access to the official RPC may be blocked by CORS, latency, outage or rate limiting. Pasting an independently obtained authorized JSON receipt provides an offline fallback.
- Only native system Transfer events since the relevant network activation are considered; no historical pre-Zero5 `NativeCoin*` mapping, Memo events, CCTP, EURC, blocklist updates or full node indexer is implemented.
- Error states are explicit and fail closed rather than labeling missing or unauthorized information as a failed payment.

## Future build milestones (not delivered, not a grant commitment)

Independent RPC verification (same-endpoint receipt/block consistency implemented); public historical fixtures and provenance; full-native and ERC-20 event reconciliation across protocol transitions; screenshot and screen-reader QA; published software bill of materials; and a properly scoped funding application **only when official grant eligibility and reviewer requirements are confirmed**.

**Open-source reference:** MIT-licensed work by LuxeDigitalNest. Feedback through GitHub Issues.
