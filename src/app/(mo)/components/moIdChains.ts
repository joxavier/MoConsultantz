'use client';

import { getAddress, getPublicKey, isInstalled, signMessage } from '@gemwallet/api';
import { getWallets } from '@wallet-standard/app';

// Sui and XRP wallet sign-in for Mo ID, loaded only when someone picks one of
// those chains. Same wallets and calls as Blot's sign-in (components/
// sign-in-button.tsx there): any Sui wallet via the Wallet Standard (Slush,
// Suiet, OKX Wallet…) and GemWallet for the XRP Ledger.

type Signed = { wallet: string; signature: string; publicKey?: string };
type Challenge = (wallet: string) => Promise<string>;

const SUI_SIGN = 'sui:signPersonalMessage';
const CONNECT = 'standard:connect';

function suiWallets() {
  return getWallets()
    .get()
    .filter((wallet) => wallet.features[SUI_SIGN] && wallet.features[CONNECT] && wallet.chains.some((chain) => chain.startsWith('sui:')));
}

// Wallet extensions register a moment after the page loads; wait briefly.
async function findSuiWallet() {
  let found = suiWallets();
  for (let i = 0; i < 10 && !found.length; i++) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    found = suiWallets();
  }
  return found[0] || null;
}

export async function signWithSui(challenge: Challenge): Promise<Signed> {
  const wallet = await findSuiWallet();
  if (!wallet) throw new Error('No Sui wallet found. Install Slush, Suiet or OKX Wallet, then try again.');
  const { accounts } = await (wallet.features[CONNECT] as any).connect();
  const account = accounts.find((entry: any) => entry.chains?.some((chain: string) => chain.startsWith('sui:'))) || accounts[0];
  if (!account?.address) throw new Error("The Sui wallet didn't share an address.");
  const address = String(account.address).toLowerCase();
  const message = await challenge(address);
  const signed = await (wallet.features[SUI_SIGN] as any).signPersonalMessage({ message: new TextEncoder().encode(message), account });
  return { wallet: address, signature: signed.signature };
}

export async function signWithXrp(challenge: Challenge): Promise<Signed> {
  const installed = await isInstalled();
  if (!installed.result.isInstalled) throw new Error('Install GemWallet to sign in with an XRP Ledger wallet.');
  const response = await getAddress();
  if (response.type !== 'response' || !response.result?.address) throw new Error('XRP wallet connection was cancelled.');
  const address = response.result.address;
  const message = await challenge(address);
  const key = await getPublicKey();
  if (key.type !== 'response' || !key.result?.publicKey || key.result.address !== address) throw new Error('Could not confirm the XRP wallet public key.');
  const signed = await signMessage(message);
  if (signed.type !== 'response' || !signed.result?.signedMessage) throw new Error('XRP wallet signing was cancelled.');
  return { wallet: address, signature: signed.result.signedMessage, publicKey: key.result.publicKey };
}

// Bitcoin: UniSat's injected API, which OKX Wallet and Bitget also provide.
// Signs a BIP-322 message (checked on the server with bip322-js).
type BtcProvider = {
  requestAccounts?: () => Promise<string[]>;
  connect?: () => Promise<{ address: string }>;
  signMessage: (message: string, type?: string) => Promise<string>;
};

function findBtcProvider(): BtcProvider | null {
  const w = window as any;
  return w.unisat ?? w.okxwallet?.bitcoin ?? w.bitkeep?.unisat ?? null;
}

export async function signWithBtc(challenge: Challenge): Promise<Signed> {
  const provider = findBtcProvider();
  if (!provider) throw new Error('No Bitcoin wallet found. Install UniSat, OKX Wallet or Bitget, then try again.');
  const address = provider.requestAccounts ? (await provider.requestAccounts())[0] : (await provider.connect?.())?.address;
  if (!address) throw new Error("The Bitcoin wallet didn't share an address.");
  const message = await challenge(address);
  const signature = await provider.signMessage(message, 'bip322-simple');
  if (!signature) throw new Error('Bitcoin wallet signing was cancelled.');
  return { wallet: address, signature };
}
