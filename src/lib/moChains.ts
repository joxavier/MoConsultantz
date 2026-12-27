import { verifyPersonalMessageSignature } from "@mysten/sui/verify";
import { Address as BtcAddress, Verifier as BtcVerifier } from "bip322-js";
import * as rippleKeypairs from "ripple-keypairs";
import { isWalletAddress, verifyWalletSignature, type WalletChain } from "@/lib/moAuth";

// Wallet sign-in on every chain Blot supports: Solana (Ed25519, as before),
// Sui (personal-message signatures) and the XRP Ledger (GemWallet signs the
// message; the public key must derive the address). Ported from Blot's
// web/lib/web3Auth.ts so a wallet proves itself the same way on both sites.

export const CHAINS: WalletChain[] = ["solana", "sui", "xrp", "btc"];

export const normalizeChain = (value: unknown): WalletChain | null =>
  value === "solana" || value === "sui" || value === "xrp" || value === "btc" ? value : null;

export function normalizeAddress(chain: WalletChain, value: unknown) {
  if (typeof value !== "string") return null;
  const address = value.trim();
  return chain === "sui" ? address.toLowerCase() : address;
}

const XRP_ADDRESS = /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/;

export function isChainAddress(chain: WalletChain, address: string) {
  if (chain === "solana") return isWalletAddress(address);
  if (chain === "sui") return /^0x[0-9a-f]{64}$/.test(address);
  if (chain === "btc") {
    // Mainnet addresses only: legacy (1…), nested SegWit (3…), native SegWit and Taproot (bc1…).
    if (address.length > 90 || !/^(bc1|[13])/.test(address)) return false;
    try {
      return BtcAddress.isValidBitcoinAddress(address);
    } catch {
      return false;
    }
  }
  return XRP_ADDRESS.test(address);
}

export async function verifyChainSignature(input: { chain: WalletChain; address: string; message: string; signature: string; publicKey?: string }) {
  const signature = input.signature.trim();
  if (!signature || signature.length > 512) return false;

  if (input.chain === "solana") return verifyWalletSignature(input.address, input.message, Buffer.from(signature, "base64"));

  if (input.chain === "sui") {
    try {
      await verifyPersonalMessageSignature(new TextEncoder().encode(input.message), signature, { address: input.address });
      return true;
    } catch {
      return false;
    }
  }

  // Bitcoin: BIP-322 (what UniSat, OKX and Xverse produce for SegWit and
  // Taproot) or the older BIP-137 "signmessage" format, both base64.
  if (input.chain === "btc") {
    try {
      return BtcVerifier.verifySignature(input.address, input.message, signature);
    } catch {
      return false;
    }
  }

  // XRP: ED… (Ed25519) or 02/03… (secp256k1) public key, DER or raw signature.
  const publicKey = input.publicKey?.trim().toUpperCase();
  if (!publicKey || !/^(?:ED[0-9A-F]{64}|0[23][0-9A-F]{64})$/.test(publicKey) || !/^(?:[0-9A-F]{128}|30[0-9A-F]{138,142})$/i.test(signature)) return false;
  try {
    if (rippleKeypairs.deriveAddress(publicKey) !== input.address) return false;
    return rippleKeypairs.verify(Buffer.from(input.message, "utf8").toString("hex"), signature.toUpperCase(), publicKey);
  } catch {
    return false;
  }
}
