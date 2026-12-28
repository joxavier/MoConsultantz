import { PublicKey } from "@solana/web3.js";
import { getConnection } from "@/lib/treasury/solana";
import type { PoolAudit } from "@/lib/treasury/types";

// Live on-chain audit of the reserve's liquidity pools: each pool's own
// account is read straight from Solana and decoded, then its token vaults,
// so the reserves shown are what the chain holds right now, not a market
// data feed. Two batched RPC calls cover every pool.
//
// Supported: Raydium CPMM (standard pools with an LP mint) and Raydium CLMM
// (concentrated liquidity; positions are NFTs, so no LP mint). Pools on
// other programs are reported as not audited.
const RAYDIUM_CPMM = "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C";
const RAYDIUM_CLMM = "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK";

type Decoded = {
  program: PoolAudit["program"];
  mints: [string, string];
  vaults: [string, string];
  decimals: [number, number];
  // Fees the protocol owns that still sit in the vaults (CPMM only).
  fees: [bigint, bigint];
  lpMint: string | null;
  lpSupply: number | null;
};

const key = (data: Buffer, offset: number) => new PublicKey(data.subarray(offset, offset + 32)).toBase58();
const u64 = (data: Buffer, offset: number) => data.readBigUInt64LE(offset);

// Raydium CPMM PoolState (after the 8-byte discriminator): amm_config,
// pool_creator, token_0_vault, token_1_vault, lp_mint, token_0_mint,
// token_1_mint, token_0_program, token_1_program, observation_key (32 bytes
// each), then auth_bump, status, lp_mint_decimals, mint_0_decimals,
// mint_1_decimals (u8), lp_supply, protocol_fees_0/1, fund_fees_0/1 (u64).
function decodeCpmm(data: Buffer): Decoded {
  const o = 8 + 32 * 10;
  const lpDecimals = data[o + 2];
  const n = o + 5;
  return {
    program: "Raydium CPMM",
    vaults: [key(data, 8 + 64), key(data, 8 + 96)],
    lpMint: key(data, 8 + 128),
    mints: [key(data, 8 + 160), key(data, 8 + 192)],
    decimals: [data[o + 3], data[o + 4]],
    lpSupply: Number(u64(data, n)) / 10 ** lpDecimals,
    fees: [u64(data, n + 8) + u64(data, n + 24), u64(data, n + 16) + u64(data, n + 32)],
  };
}

// Raydium CLMM PoolState: discriminator, bump (u8), amm_config, owner,
// token_mint_0, token_mint_1, token_vault_0, token_vault_1, observation_key
// (32 bytes each), mint_decimals_0, mint_decimals_1 (u8).
function decodeClmm(data: Buffer): Decoded {
  return {
    program: "Raydium CLMM",
    mints: [key(data, 73), key(data, 105)],
    vaults: [key(data, 137), key(data, 169)],
    decimals: [data[233], data[234]],
    fees: [BigInt(0), BigInt(0)],
    lpMint: null,
    lpSupply: null,
  };
}

// SPL token account: mint (32), owner (32), amount (u64).
const tokenAmount = (data: Buffer | undefined) => (data && data.length >= 72 ? u64(data, 64) : null);

export async function auditPools(addresses: string[]): Promise<Record<string, PoolAudit>> {
  const unique = Array.from(new Set(addresses)).slice(0, 100);
  if (!unique.length) return {};
  const connection = getConnection();
  const poolAccounts = await connection.getMultipleAccountsInfo(unique.map((address) => new PublicKey(address)));
  const slot = await connection.getSlot("confirmed").catch(() => null);

  const decoded: Record<string, Decoded> = {};
  const audits: Record<string, PoolAudit> = {};
  unique.forEach((address, index) => {
    const account = poolAccounts[index];
    const owner = account?.owner.toBase58();
    try {
      if (account && owner === RAYDIUM_CPMM) decoded[address] = decodeCpmm(account.data);
      else if (account && owner === RAYDIUM_CLMM) decoded[address] = decodeClmm(account.data);
      else audits[address] = { status: account ? "unsupported" : "missing", program: owner || null, slot };
    } catch {
      audits[address] = { status: "unsupported", program: owner || null, slot };
    }
  });

  const pools = Object.keys(decoded);
  const vaultKeys = pools.flatMap((address) => decoded[address].vaults);
  const vaultAccounts = vaultKeys.length ? await connection.getMultipleAccountsInfo(vaultKeys.map((vault) => new PublicKey(vault))) : [];

  pools.forEach((address, index) => {
    const pool = decoded[address];
    const raw = [tokenAmount(vaultAccounts[index * 2]?.data), tokenAmount(vaultAccounts[index * 2 + 1]?.data)];
    if (raw[0] == null || raw[1] == null) {
      audits[address] = { status: "missing", program: pool.program, slot };
      return;
    }
    const net = raw.map((amount, side) => {
      const value = (amount as bigint) - pool.fees[side];
      return value > BigInt(0) ? value : BigInt(0);
    });
    audits[address] = {
      status: "verified",
      program: pool.program,
      slot,
      mints: pool.mints,
      vaults: pool.vaults,
      reserves: [Number(net[0]) / 10 ** pool.decimals[0], Number(net[1]) / 10 ** pool.decimals[1]],
      lpMint: pool.lpMint,
      lpSupply: pool.lpSupply,
    };
  });

  return audits;
}
