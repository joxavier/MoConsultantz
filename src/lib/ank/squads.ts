import { PublicKey } from "@solana/web3.js";
import { getAllTokenBalances, getConnection } from "@/lib/treasury/solana";

// View-only reader for a Squads v4 multisig vault on Solana: who the members
// are and what they may do, how many approvals a transaction needs, what the
// vault holds, and the latest proposals with their votes. Reads accounts
// straight from the chain; it never signs or sends anything.
export const SQUADS_V4 = new PublicKey("SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf");
const PROPOSALS_SHOWN = 5;

export type SquadsMember = { key: string; initiate: boolean; vote: boolean; execute: boolean };
export type SquadsProposal = {
  index: number;
  address: string;
  status: string;
  timestamp: number | null;
  approved: number;
  rejected: number;
};
export type SquadsToken = { mint: string; amount: number; symbol: string | null; priceUsd: number | null; valueUsd: number | null };
export type SquadsVault = {
  multisig: string;
  vault: string;
  vaultIndex: number;
  threshold: number;
  timeLockSeconds: number;
  transactionIndex: number;
  members: SquadsMember[];
  sol: number;
  solUsd: number | null;
  tokens: SquadsToken[];
  totalUsd: number | null;
  proposals: SquadsProposal[];
  readAt: string;
};

export class SquadsError extends Error {}

const u64 = (data: Buffer, offset: number) => Number(data.readBigUInt64LE(offset));
const key = (data: Buffer, offset: number) => new PublicKey(data.subarray(offset, offset + 32)).toBase58();

// Multisig account: discriminator (8), create_key, config_authority (32 each),
// threshold u16, time_lock u32, transaction_index u64,
// stale_transaction_index u64, rent_collector Option<Pubkey>, bump u8,
// members Vec<{ key: Pubkey, permissions: u8 mask (1 initiate, 2 vote, 4 execute) }>.
export function decodeMultisig(data: Buffer) {
  let o = 72;
  const threshold = data.readUInt16LE(o);
  const timeLockSeconds = data.readUInt32LE(o + 2);
  const transactionIndex = u64(data, o + 6);
  o += 22;
  o += data[o] === 1 ? 33 : 1; // rent_collector
  o += 1; // bump
  const count = data.readUInt32LE(o);
  o += 4;
  const members: SquadsMember[] = [];
  for (let i = 0; i < count && o + 33 <= data.length; i++, o += 33) {
    const mask = data[o + 32];
    members.push({ key: key(data, o), initiate: Boolean(mask & 1), vote: Boolean(mask & 2), execute: Boolean(mask & 4) });
  }
  return { threshold, timeLockSeconds, transactionIndex, members };
}

const PROPOSAL_STATUS = ["Draft", "Active", "Rejected", "Approved", "Executing", "Executed", "Cancelled"];

// Proposal account: discriminator, multisig (32), transaction_index u64,
// status (enum tag u8, then an i64 timestamp except for Executing), bump u8,
// approved Vec<Pubkey>, rejected Vec<Pubkey>, cancelled Vec<Pubkey>.
export function decodeProposal(data: Buffer, index: number, address: string): SquadsProposal {
  let o = 48;
  const tag = data[o];
  o += 1;
  let timestamp: number | null = null;
  if (tag !== 4) {
    timestamp = Number(data.readBigInt64LE(o));
    o += 8;
  }
  o += 1; // bump
  const approved = data.readUInt32LE(o);
  o += 4 + approved * 32;
  const rejected = data.readUInt32LE(o);
  return { index, address, status: PROPOSAL_STATUS[tag] || "Unknown", timestamp, approved, rejected };
}

const indexSeed = (index: number) => {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64LE(BigInt(index));
  return buffer;
};

export const vaultAddress = (multisig: PublicKey, index = 0) =>
  PublicKey.findProgramAddressSync([Buffer.from("multisig"), multisig.toBuffer(), Buffer.from("vault"), Buffer.from([index])], SQUADS_V4)[0];

const proposalAddress = (multisig: PublicKey, index: number) =>
  PublicKey.findProgramAddressSync([Buffer.from("multisig"), multisig.toBuffer(), Buffer.from("transaction"), indexSeed(index), Buffer.from("proposal")], SQUADS_V4)[0];

type DexPair = { chainId: string; baseToken: { address: string; symbol: string }; priceUsd?: string; liquidity?: { usd?: number } };

// Symbols and USD prices from DexScreener (deepest pool per token).
async function tokenPrices(mints: string[]): Promise<Record<string, { symbol: string; priceUsd: number }>> {
  if (!mints.length) return {};
  const response = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${mints.slice(0, 30).join(",")}`, { headers: { Accept: "application/json" } });
  if (!response.ok) return {};
  const pairs = ((await response.json()) || []) as DexPair[];
  const best: Record<string, DexPair> = {};
  for (const pair of pairs) {
    const mint = pair.baseToken?.address;
    if (!mint || !mints.includes(mint) || !(Number(pair.priceUsd) > 0)) continue;
    if (!best[mint] || (pair.liquidity?.usd || 0) > (best[mint].liquidity?.usd || 0)) best[mint] = pair;
  }
  const out: Record<string, { symbol: string; priceUsd: number }> = {};
  for (const mint of Object.keys(best)) out[mint] = { symbol: best[mint].baseToken.symbol, priceUsd: Number(best[mint].priceUsd) };
  return out;
}

const WSOL = "So11111111111111111111111111111111111111112";

export async function readSquadsVault(address: string, vaultIndex = 0): Promise<SquadsVault> {
  let multisig: PublicKey;
  try {
    multisig = new PublicKey(address.trim());
  } catch {
    throw new SquadsError("That isn't a Solana address.");
  }
  const connection = getConnection();
  const account = await connection.getAccountInfo(multisig);
  if (!account) throw new SquadsError("No account at that address.");
  if (!account.owner.equals(SQUADS_V4)) {
    throw new SquadsError("That address isn't a Squads v4 multisig. Use the multisig address from Squads (Settings), not the vault address.");
  }
  const config = decodeMultisig(account.data);
  const vault = vaultAddress(multisig, vaultIndex);

  const indexes: number[] = [];
  for (let index = config.transactionIndex; index > 0 && indexes.length < PROPOSALS_SHOWN; index--) indexes.push(index);
  const proposalKeys = indexes.map((index) => proposalAddress(multisig, index));

  const [lamports, balances, proposalAccounts] = await Promise.all([
    connection.getBalance(vault),
    getAllTokenBalances(vault.toBase58()),
    proposalKeys.length ? connection.getMultipleAccountsInfo(proposalKeys) : Promise.resolve([]),
  ]);

  const proposals: SquadsProposal[] = [];
  proposalAccounts.forEach((proposal, i) => {
    if (proposal?.owner.equals(SQUADS_V4)) {
      try {
        proposals.push(decodeProposal(proposal.data, indexes[i], proposalKeys[i].toBase58()));
      } catch {
        // A proposal that doesn't decode is skipped rather than failing the read.
      }
    }
  });

  const held = Object.keys(balances).filter((mint) => balances[mint] > 0);
  const prices = await tokenPrices([WSOL, ...held]).catch(() => ({} as Record<string, { symbol: string; priceUsd: number }>));
  const sol = lamports / 1e9;
  const solUsd = prices[WSOL] ? sol * prices[WSOL].priceUsd : null;
  const tokens: SquadsToken[] = held
    .map((mint) => {
      const price = prices[mint];
      return { mint, amount: balances[mint], symbol: price?.symbol || null, priceUsd: price?.priceUsd ?? null, valueUsd: price ? balances[mint] * price.priceUsd : null };
    })
    .sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));
  const priced = [solUsd, ...tokens.map((token) => token.valueUsd)].filter((value): value is number => value != null);

  return {
    multisig: multisig.toBase58(),
    vault: vault.toBase58(),
    vaultIndex,
    ...config,
    sol,
    solUsd,
    tokens,
    totalUsd: priced.length ? priced.reduce((sum, value) => sum + value, 0) : null,
    proposals,
    readAt: new Date().toISOString(),
  };
}
