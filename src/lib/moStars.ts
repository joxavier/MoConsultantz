// The projects anchored to stars in the Mo logo's constellation, on the home
// page (_home/LogoJourney.tsx). star is an index into LOGO_STARS
// (components/moConstellation.tsx): there are ten, for the ecosystem's ten
// main projects. Add a project here to light up its star.
//
// handoff: the site opens on the same night sky and lands the star in its own
// logo (see starHandoff.ts). Leave it out for sites that don't have that.
export type StarProject = { star: number; name: string; url: string; handoff?: boolean };

export const STAR_PROJECTS: StarProject[] = [
  // On the top right of the M, for the m in Metaparlour's "mp".
  { star: 7, name: "Metaparlour", url: "https://metaparlour.io/", handoff: true },
];
