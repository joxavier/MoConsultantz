// The Mo ecosystem apps (formerly the MoOS page, now part of the home page).

export type MoApp = {
  name: string;
  description: string;
  link?: string;
  isActive: boolean;
  category: "ecosystem" | "launchpad";
};

export const MO_APPS: MoApp[] = [
  { name: "MoCoin", description: "The ecosystem's token on Solana, with MoPass recurring buys.", link: "https://mocoin.modevz.ca", isActive: true, category: "ecosystem" },
  {
    name: "Strategic Reserve",
    description: "The assets backing MoCoin, at live prices. Holders sign in for the Watchlist and Overview.",
    link: "https://mocoin.modevz.ca/#reserve",
    isActive: true,
    category: "ecosystem",
  },
  { name: "Ank", description: "Multichain digital identity for small business owners. Business accounts in early access.", link: "https://ank.modevz.ca", isActive: true, category: "ecosystem" },
  { name: "Metaparlour", description: "Wellness platform.", link: "https://metaparlour.io", isActive: true, category: "ecosystem" },
  { name: "Blot", description: "Entertainment for the community: poker and other games with tournaments and rewards, live streams and BLOT Radio, members-only content for BLOT holders, and events.", link: "https://blot.modevz.ca", isActive: true, category: "ecosystem" },
  { name: "Xavier Academy", description: "Hands-on tech training.", link: "https://xavieracademy.modevz.ca", isActive: true, category: "ecosystem" },
  { name: "Domin8 AI", description: "Security for small businesses, with a quantum check in Ank.", link: "https://domin8ai.modevz.ca", isActive: true, category: "ecosystem" },
  { name: "6Cylndr", description: "Coming soon to the ecosystem.", link: "https://6cylndr.com", isActive: true, category: "launchpad" },
];
