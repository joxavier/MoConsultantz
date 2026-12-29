// The Mo ecosystem's ten main projects, each on one star of the constellation
// in the Mo logo. They appear in the sky tracker (_home/SkyTracker.tsx), at the
// real stars' places or brought in front of the visitor, and in the logo on the
// home page (_home/LogoJourney.tsx). Tapping one scrolls to the project in the
// home page's ecosystem section, so its name must match the one there
// (moosApps.ts, or a branch of Mo).
//
// star is an index into LOGO_STARS (components/moConstellation.tsx).
// handoff: the site opens on the same night sky and lands the star in its own
// logo (see starHandoff.ts). Leave it out for sites that don't have that.
export type StarProject = { star: number; name: string; about: string; url: string; handoff?: boolean };

export const STAR_PROJECTS: StarProject[] = [
  // On the top right of the M, for the m in Metaparlour's "mp".
  { star: 7, name: "Metaparlour", about: "Wellness services, products and creators", url: "https://metaparlour.io/", handoff: true },
  { star: 5, name: "MoCoin", about: "The ecosystem's token on Solana", url: "https://mocoin.modevz.ca/" },
  { star: 8, name: "Strategic Reserve", about: "The assets backing MoCoin, at live prices", url: "https://mocoin.modevz.ca/#reserve" },
  { star: 9, name: "Ank", about: "Digital business account for Canadian small businesses", url: "https://ank.modevz.ca/" },
  { star: 2, name: "Blot", about: "Poker, live streams, radio and events", url: "https://blot.modevz.ca/" },
  { star: 6, name: "6Cylndr", about: "Coming soon to the ecosystem", url: "https://6cylndr.com/" },
  { star: 3, name: "Xavier Academy", about: "Hands-on tech training", url: "https://xavieracademy.modevz.ca/" },
  { star: 4, name: "Domin8 AI", about: "AI security monitoring", url: "https://domin8ai.modevz.ca/" },
  // Two of Mo's branches, until the last two projects are chosen.
  { star: 1, name: "MoDevz", about: "Custom software, automation and cybersecurity", url: "https://modevz.ca/devz" },
  { star: 0, name: "MoConsultantz", about: "Business strategy with hands-on implementation", url: "https://modevz.ca/consultantz" },
];

export const hasHandoff = (name: string) => STAR_PROJECTS.some((project) => project.name === name && project.handoff);

// The real stars behind LOGO_STARS, in the same order: right ascension and
// declination in degrees, J2000.
export const REAL_STARS: [number, number][] = [
  [84.41, 21.14],
  [81.57, 28.61],
  [70.56, 22.96],
  [67.15, 19.18],
  [65.73, 17.54],
  [68.98, 16.51],
  [67.17, 15.87],
  [64.95, 15.63],
  [60.17, 12.49],
  [51.2, 9.03],
];
