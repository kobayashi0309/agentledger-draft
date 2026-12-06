# AgentLedger

**An autonomous treasury agent whose every decision is auditable on-chain.**

Built for **ETHGlobal Agentic Markets** (December 2026) by SHOGO KOBAYASHI (solo).

## The problem

AI agents are starting to move money in on-chain markets, but their decisions
are usually a black box: a swap happens and nobody can reconstruct *who* the
agent thought it was trading with, *what price* it saw, or *why* it acted.

## What AgentLedger does

Each decision cycle, the agent:

1. **Identifies the counterparty by ENS name** (Ethereum mainnet) — the agent
   trades with a human-readable identity, not a bare hex address, and records
   the resolved address as evidence.
2. **Gets a live quote from Uniswap V3** (mainnet `QuoterV2`) for the proposed
   trade — in this build, selling WETH for USDC.
3. **Applies an explicit policy** to the quote (approve only above a USDC
   threshold). The policy is small, readable, and easy to change.
4. **Writes the decision and its evidence to an on-chain log contract**
   (`AgentDecisionLog`, Sepolia): ENS name, resolved address, action, pair,
   amount in, and the exact quote it saw — timestamped by the block.

Anyone can later replay the agent's reasoning from the chain alone.

## Sponsor technology

- **ENS** — counterparty identity. The agent resolves the counterparty's ENS
  name on mainnet and binds the decision record to both the name and the
  resolved address.
- **Uniswap (V3)** — market data / execution pricing. The agent calls the
  Uniswap V3 `QuoterV2` contract (`0x61fFE014bA17989E743c5F6cB21bF9697530B21e`)
  for a real quote and bases its policy decision on it.

## Contracts

| Contract | Chain | Address |
| --- | --- | --- |
| AgentDecisionLog | Sepolia (11155111) | see `deployment.json` (filled in after deployment) |

Source: [`contracts/AgentDecisionLog.sol`](contracts/AgentDecisionLog.sol) —
an append-only log with a `DecisionRecorded` event per entry.

## Run it

```bash
bun install

# 1. See one decision cycle (reads mainnet ENS + Uniswap, prints the record)
bun run src/agent.js

# 2. Compile the contract
bun run scripts/compile.js

# 3. Deploy to Sepolia (needs a faucet-funded key)
DEPLOYER_PRIVATE_KEY=0x... bun run scripts/deploy.js

# 4. Run the agent so it writes its decision on-chain
DEPLOYER_PRIVATE_KEY=0x... bun run src/agent.js
```

Optional environment: `COUNTERPARTY_ENS` (default `vitalik.eth`),
`AMOUNT_WETH` (default `0.1`), `MIN_USDC_OUT` (default `120`),
`MAINNET_RPC`, `SEPOLIA_RPC`.

## Demo

A ≤3-minute demo video accompanies the ETHGlobal submission: it shows one
full cycle — ENS resolution, the live Uniswap quote, the policy decision, and
the decision appearing in the on-chain log (verified in a block explorer).

## Roadmap

- Execute the approved swap through the Uniswap router (currently the agent
  stops at a logged, auditable decision — deliberate for a treasury setting).
- Multi-counterparty watchlists and per-ENS risk limits stored in the log
  contract.
- Hedera Agent Kit integration so the same audit log pattern runs on Hedera.

## License

MIT
