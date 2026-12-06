// Deploy AgentDecisionLog to Sepolia and write deployment.json
// Requires: DEPLOYER_PRIVATE_KEY (funded with Sepolia ETH)
import { ethers } from "ethers";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

const SEPOLIA_RPC = process.env.SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com";

async function main() {
  const key = process.env.DEPLOYER_PRIVATE_KEY;
  if (!key) throw new Error("DEPLOYER_PRIVATE_KEY is not set");

  const artifact = JSON.parse(readFileSync(join(ROOT, "artifacts", "AgentDecisionLog.json"), "utf8"));
  const provider = new ethers.JsonRpcProvider(SEPOLIA_RPC);
  const wallet = new ethers.Wallet(key, provider);

  const balance = await provider.getBalance(wallet.address);
  console.log(`Deployer : ${wallet.address}`);
  console.log(`Balance  : ${ethers.formatEther(balance)} Sepolia ETH`);
  if (balance === 0n) throw new Error("Deployer has no Sepolia ETH — fund it from a faucet first.");

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, wallet);
  const contract = await factory.deploy();
  const receipt = await contract.deploymentTransaction().wait();
  const address = await contract.getAddress();

  const deployment = {
    contract: "AgentDecisionLog",
    chain: "sepolia",
    chainId: 11155111,
    contractAddress: address,
    deployer: wallet.address,
    txHash: receipt.hash,
    blockNumber: receipt.blockNumber,
    deployedAt: new Date().toISOString(),
  };
  writeFileSync(join(ROOT, "deployment.json"), JSON.stringify(deployment, null, 2));
  console.log(`Deployed : ${address}`);
  console.log(`Tx       : ${receipt.hash}`);
  console.log("Wrote deployment.json");
}

main().catch((e) => {
  console.error("Deploy failed:", e.message || e);
  process.exit(1);
});
