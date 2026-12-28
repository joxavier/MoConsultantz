import type { Vec } from "./sky";

// Turns a phone's motion sensor readings into where its camera points.
// Directions are [east, north, up], angles are in degrees.

const RAD = Math.PI / 180;

export type Basis = { right: Vec; up: Vec; forward: Vec };

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
export const wrapAngle = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

// The view through the back camera, from a DeviceOrientationEvent's angles
// (W3C order: alpha about up, then beta, then gamma). alpha must already
// count from true north. screenAngle is screen.orientation.angle.
export function deviceBasis(alpha: number, beta: number, gamma: number, screenAngle: number): Basis {
  const [ca, sa, cb, sb, cg, sg] = [alpha, beta, gamma].flatMap((angle) => [Math.cos(angle * RAD), Math.sin(angle * RAD)]);
  const x: Vec = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg];
  const y: Vec = [-sa * cb, ca * cb, sb];
  const z: Vec = [ca * sg + sa * sb * cg, sa * sg - ca * sb * cg, cb * cg];
  const [c, s] = [Math.cos(screenAngle * RAD), Math.sin(screenAngle * RAD)];
  return {
    right: [c * x[0] - s * y[0], c * x[1] - s * y[1], c * x[2] - s * y[2]],
    up: [s * x[0] + c * y[0], s * x[1] + c * y[1], s * x[2] + c * y[2]],
    forward: [-z[0], -z[1], -z[2]],
  };
}

// The view towards an azimuth and altitude, held level.
export function levelBasis(azimuth: number, altitude: number): Basis {
  const [ca, sa, ch, sh] = [Math.cos(azimuth * RAD), Math.sin(azimuth * RAD), Math.cos(altitude * RAD), Math.sin(altitude * RAD)];
  return { right: [ca, -sa, 0], up: [-sh * sa, -sh * ca, ch], forward: [ch * sa, ch * ca, sh] };
}

// Part of the way from one view to another, to steady the sensors' jitter.
export function blendBasis(from: Basis, to: Basis, amount: number): Basis {
  if (dot(from.forward, to.forward) < 0) return to;
  const mix = (a: Vec, b: Vec): Vec => [a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount, a[2] + (b[2] - a[2]) * amount];
  const forward = unit(mix(from.forward, to.forward));
  const right = unit(cross(forward, mix(from.up, to.up)));
  return { right, up: cross(right, forward), forward };
}

// What to add to an iPhone's alpha, which starts from an arbitrary direction,
// so it counts from magnetic north. Null while the phone is held too upright:
// its compass heading is for the phone's top edge, which means nothing when
// that edge points at the sky.
export function compassOffset(heading: number, alpha: number, beta: number, gamma: number): number | null {
  if (Math.abs(beta) > 65 || Math.abs(gamma) > 50) return null;
  return wrapAngle(-heading - alpha);
}
