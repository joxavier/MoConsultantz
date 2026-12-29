// Domin8's quantum check, used by Ank: how exposed a wallet would be if a
// quantum computer could break today's signatures. Those attacks need the
// wallet's public key, so what matters is whether the address already shows it.
// Worked out from the address's format alone: nothing is sent anywhere, and it
// doesn't look up whether the wallet has been used.
export type QuantumChain = "solana" | "sui" | "xrp" | "btc" | "evm";
export type QuantumReport = {
  chain: QuantumChain;
  chainName: string;
  // "visible": the address is, or contains, the public key.
  // "until-spent": it's a hash; the key shows once the wallet sends.
  exposure: "visible" | "until-spent";
  why: string;
  advice: string;
};

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

// Bytes a base58 string decodes to, or -1 if it isn't base58.
function base58Length(value: string) {
  const bytes: number[] = [];
  for (const char of value) {
    let carry = ALPHABET.indexOf(char);
    if (carry < 0) return -1;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  return bytes.length + (value.match(/^1*/)?.[0].length ?? 0);
}

const NAMES: Record<QuantumChain, string> = { solana: "Solana", sui: "Sui", xrp: "XRP Ledger", btc: "Bitcoin", evm: "Ethereum and other EVM chains" };

const untilSpent = (chain: QuantumChain): QuantumReport => ({
  chain,
  chainName: NAMES[chain],
  exposure: "until-spent",
  why: "The address is a hash, so it hides the public key until this wallet first sends a transaction.",
  advice: "If it has already sent, treat it as visible. Keep long-term funds in a wallet that has only ever received.",
});

export function quantumReport(input: string): QuantumReport | null {
  const address = input.trim();
  if (!address || address.length > 90) return null;
  if (/^0x[0-9a-f]{64}$/i.test(address)) return untilSpent("sui");
  if (/^0x[0-9a-f]{40}$/i.test(address)) return untilSpent("evm");
  if (/^bc1p[02-9ac-hj-np-z]{58}$/i.test(address)) {
    return {
      chain: "btc",
      chainName: "Bitcoin (Taproot)",
      exposure: "visible",
      why: "A Taproot address contains its public key.",
      advice: "Keep long-term bitcoin in a bc1q address you have never spent from.",
    };
  }
  if (/^bc1q([02-9ac-hj-np-z]{38}|[02-9ac-hj-np-z]{58})$/i.test(address)) return untilSpent("btc");
  const bytes = base58Length(address);
  if (/^[13]/.test(address) && bytes === 25) return untilSpent("btc");
  if (/^r/.test(address) && bytes === 25) return untilSpent("xrp");
  if (bytes === 32) {
    return {
      chain: "solana",
      chainName: NAMES.solana,
      exposure: "visible",
      why: "On Solana, a wallet's address is its public key.",
      advice: "There's nothing to fix today. Plan to move this wallet when Solana's quantum-safe signatures arrive.",
    };
  }
  return null;
}
