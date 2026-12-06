// AgentLedger — autonomous treasury agent (minimum viable build)
//
// One decision cycle:
//   1. Identify the counterparty by ENS name (Ethereum mainnet).
//   2. Ask Uniswap V3 for a live quote (WETH -> USDC, mainnet QuoterV2).
//   3. Apply a simple, explicit policy to the quote.
//   4. Write the decision + the evidence used into the AgentDecisionLog
//      contract (Sepolia testnet) so anyone can audit it later.
//
// Run:
//   bun run src/agent.js                # dry-run if no deployment exists
//   DEPLOYER_PRIVATE_KEY=0x... bun run src/agent.js
//
// Optional env:
//   COUNTERPARTY_ENS   ENS name of the counterparty (default: vitalik.eth)
//   AMOUNT_WETH        trade size in WETH          (default: 0.1)
//   MIN_USDC_OUT       policy threshold in USDC    (default: 120)

import { ethers } from "ethers";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

const MAINNET_RPC = process.env.MAINNET_RPC || "https://ethereum-rpc.publicnode.com";
const SEPOLIA_RPC = process.env.SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com";

// Uniswap V3 QuoterV2 (mainnet) and token addresses
const QUOTER_V2 = "0x61fFE014bA17989E743c5F6cB21bF9697530B21e";
const WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";
const USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48";
const FEE_TIER = 3000; // 0.3% pool

const QUOTER_ABI = [
  "function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96) params) external returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)",
];

const LOG_ABI = [
  "function recordDecision(string counterpartyEns, address counterparty, string action, string pair, uint256 amountIn, uint256 quotedOut) external returns (uint256)",
  "function count() external view returns (uint256)",
];

async function main() {
  const ensName = process.env.COUNTERPARTY_ENS || "vitalik.eth";
  const amountWeth = process.env.AMOUNT_WETH || "0.1";
  const minUsdcOut = Number(process.env.MIN_USDC_OUT || "120");
  const amountIn = ethers.parseEther(amountWeth);

  console.log("=== AgentLedger decision cycle ===");
  console.log(`Counterparty (ENS): ${ensName}`);
  console.log(`Proposed trade   : sell ${amountWeth} WETH -> USDC (Uniswap V3, fee ${FEE_TIER})`);
  console.log(`Policy           : approve only if quote >= ${minUsdcOut} USDC`);

  // 1) ENS identity
  const mainnet = new ethers.JsonRpcProvider(MAINNET_RPC);
  const counterparty = await mainnet.resolveName(ensName);
  if (!counterparty) throw new Error(`ENS name did not resolve: ${ensName}`);
  console.log(`\n[ENS] ${ensName} -> ${counterparty}`);

  // 2) Uniswap V3 live quote
  const quoter = new ethers.Contract(QUOTER_V2, QUOTER_ABI, mainnet);
  const [amountOut] = await quoter.quoteExactInputSingle.staticCall({
    tokenIn: WETH,
    tokenOut: USDC,
    amountIn,
    fee: FEE_TIER,
    sqrtPriceLimitX96: 0,
  });
  const quotedUsdc = Number(ethers.formatUnits(amountOut, 6));
  console.log(`[Uniswap V3] quote: ${amountWeth} WETH -> ${quotedUsdc.toFixed(2)} USDC`);

  // 3) Policy
  const action = quotedUsdc >= minUsdcOut ? "APPROVE_SWAP" : "SKIP_SWAP";
  console.log(`[Policy] decision: ${action}`);

  // 4) On-chain audit log (Sepolia)
  const deploymentPath = join(ROOT, "deployment.json");
  const key = process.env.DEPLOYER_PRIVATE_KEY;
  if (!existsSync(deploymentPath) || !key) {
    console.log(
      "\n[Log] DRY RUN — no deployment.json or no DEPLOYER_PRIVATE_KEY set.\n" +
        "      The decision record that would be written on-chain:\n" +
        `      { ens: "${ensName}", counterparty: "${counterparty}", action: "${action}", ` +
        `pair: "WETH/USDC", amountIn: "${amountIn.toString()}", quotedOut: "${amountOut.toString()}" }`
    );
    return;
  }

  const deployment = JSON.parse(readFileSync(deploymentPath, "utf8"));
  const sepolia = new ethers.JsonRpcProvider(SEPOLIA_RPC);
  const wallet = new ethers.Wallet(key, sepolia);
  const log = new ethers.Contract(deployment.contractAddress, LOG_ABI, wallet);
  const tx = await log.recordDecision(ensName, counterparty, action, "WETH/USDC", amountIn, amountOut);
  const receipt = await tx.wait();
  const total = await log.count();
  console.log(`\n[Log] decision written on-chain (Sepolia)`);
  console.log(`      contract : ${deployment.contractAddress}`);
  console.log(`      tx       : ${receipt.hash}`);
  console.log(`      records  : ${total.toString()} total`);
}

main().catch((e) => {
  console.error("Agent failed:", e.message || e);
  process.exit(1);
});
