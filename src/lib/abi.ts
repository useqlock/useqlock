import { parseAbi, type Abi } from "viem";
import registryAbi from "@/lib/contracts/registry-abi.json";

/** QlockRegistry, from the forge build (scripts/contracts-artifacts.mjs). */
export const REGISTRY_ABI = registryAbi as Abi;

export const ERC20_ABI = parseAbi([
  "function symbol() view returns (string)",
  "function name() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
]);
