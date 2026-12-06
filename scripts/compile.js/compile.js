// Compile contracts/AgentDecisionLog.sol with solc-js into artifacts/
import solc from "solc";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

const source = readFileSync(join(ROOT, "contracts", "AgentDecisionLog.sol"), "utf8");
const input = {
  language: "Solidity",
  sources: { "AgentDecisionLog.sol": { content: source } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));
let failed = false;
for (const err of output.errors || []) {
  console.log(`${err.severity}: ${err.formattedMessage}`);
  if (err.severity === "error") failed = true;
}
if (failed) process.exit(1);

const contract = output.contracts["AgentDecisionLog.sol"]["AgentDecisionLog"];
mkdirSync(join(ROOT, "artifacts"), { recursive: true });
writeFileSync(
  join(ROOT, "artifacts", "AgentDecisionLog.json"),
  JSON.stringify({ abi: contract.abi, bytecode: contract.evm.bytecode.object }, null, 2)
);
console.log("Compiled OK -> artifacts/AgentDecisionLog.json");
