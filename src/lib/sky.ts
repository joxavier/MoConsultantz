// Where things are in the sky for a place and time. Angles are in degrees.
// Star positions are J2000 and are not precessed, which puts them within
// about half a degree: plenty for a star map on a web page.

export type Vec = [number, number, number];
const RAD = Math.PI / 180;

// Right ascension and declination as a direction in space.
export function equatorial(ra: number, dec: number): Vec {
  const c = Math.cos(dec * RAD);
  return [c * Math.cos(ra * RAD), c * Math.sin(ra * RAD), Math.sin(dec * RAD)];
}

// Turns a direction in space into [east, north, up] for a place and time.
export function horizonTransform(time: number, lat: number, lon: number): (v: Vec) => Vec {
  const days = time / 86400000 + 2440587.5 - 2451545;
  const sidereal = ((280.46061837 + 360.98564736629 * days + lon) % 360) * RAD;
  const [cs, ss, cl, sl] = [Math.cos(sidereal), Math.sin(sidereal), Math.cos(lat * RAD), Math.sin(lat * RAD)];
  return ([x, y, z]) => {
    const meridian = x * cs + y * ss;
    return [y * cs - x * ss, z * cl - meridian * sl, meridian * cl + z * sl];
  };
}

export const altitudeOf = (v: Vec) => Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD;
// Clockwise from north: 90 is east.
export const azimuthOf = (v: Vec) => (Math.atan2(v[0], v[1]) / RAD + 360) % 360;

// Stereographic view of the sky towards an azimuth and altitude, as star
// charts use: constellations keep their shapes. Returns [right, up], where 1
// is about 57 degrees near the centre, or null for the far side of the sky.
export function viewTransform(azimuth: number, altitude: number): (v: Vec) => [number, number] | null {
  const [ca, sa, ch, sh] = [Math.cos(azimuth * RAD), Math.sin(azimuth * RAD), Math.cos(altitude * RAD), Math.sin(altitude * RAD)];
  return ([e, n, u]) => {
    const ahead = e * ch * sa + n * ch * ca + u * sh;
    if (ahead < -0.3) return null;
    const k = 2 / (1 + ahead);
    return [k * (e * ca - n * sa), k * (u * ch - e * sh * sa - n * sh * ca)];
  };
}

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const compass = (azimuth: number) => COMPASS[Math.round(azimuth / 45) % 8];
