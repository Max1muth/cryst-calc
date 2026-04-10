import * as THREE from 'three';

export interface CrystalParams {
  a: number;
  b: number;
  c: number;
  alpha: number;
  beta: number;
  gamma: number;
  h: number;
  k: number;
  l: number;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Calculates the basis vectors for the direct lattice.
 * Standard convention:
 * v1 is along X axis.
 * v2 is in XY plane.
 * v3 is calculated to satisfy alpha, beta, gamma.
 */
export function getBasisVectors(params: CrystalParams): [THREE.Vector3, THREE.Vector3, THREE.Vector3] {
  const { a, b, c, alpha: aDeg, beta: bDeg, gamma: gDeg } = params;
  const alpha = degToRad(aDeg);
  const beta = degToRad(bDeg);
  const gamma = degToRad(gDeg);

  // v1 = (a, 0, 0)
  const v1 = new THREE.Vector3(a, 0, 0);

  // v2 = (b*cos(gamma), b*sin(gamma), 0)
  const v2 = new THREE.Vector3(b * Math.cos(gamma), b * Math.sin(gamma), 0);

  // v3 = (cx, cy, cz)
  const cx = c * Math.cos(beta);
  const cy = c * (Math.cos(alpha) - Math.cos(beta) * Math.cos(gamma)) / Math.sin(gamma);
  const cz = Math.sqrt(Math.max(0, c * c - cx * cx - cy * cy));
  const v3 = new THREE.Vector3(cx, cy, cz);

  return [v1, v2, v3];
}

/**
 * Calculates the reciprocal lattice vectors.
 * a* = (b x c) / (a . (b x c))
 * b* = (c x a) / (a . (b x c))
 * c* = (a x b) / (a . (b x c))
 */
export function getReciprocalBasis(v1: THREE.Vector3, v2: THREE.Vector3, v3: THREE.Vector3): [THREE.Vector3, THREE.Vector3, THREE.Vector3] {
  const cp23 = new THREE.Vector3().crossVectors(v2, v3);
  const cp31 = new THREE.Vector3().crossVectors(v3, v1);
  const cp12 = new THREE.Vector3().crossVectors(v1, v2);

  const volume = v1.dot(cp23);

  const ra = cp23.divideScalar(volume);
  const rb = cp31.divideScalar(volume);
  const rc = cp12.divideScalar(volume);

  return [ra, rb, rc];
}

/**
 * Calculates the d-spacing for given Miller indices (hkl).
 * d = 1 / |G|, where G = h*a* + k*b* + l*c*
 */
export function calculateDSpacing(params: CrystalParams): number {
  const [v1, v2, v3] = getBasisVectors(params);
  const [ra, rb, rc] = getReciprocalBasis(v1, v2, v3);

  const { h, k, l } = params;
  if (h === 0 && k === 0 && l === 0) return 0;

  const G = new THREE.Vector3()
    .addScaledVector(ra, h)
    .addScaledVector(rb, k)
    .addScaledVector(rc, l);

  return 1 / G.length();
}

/**
 * Calculates the normal vector to the plane (hkl).
 * This is the G vector in reciprocal space.
 */
export function getPlaneNormal(params: CrystalParams): THREE.Vector3 {
  const [v1, v2, v3] = getBasisVectors(params);
  const [ra, rb, rc] = getReciprocalBasis(v1, v2, v3);

  const { h, k, l } = params;
  return new THREE.Vector3()
    .addScaledVector(ra, h)
    .addScaledVector(rb, k)
    .addScaledVector(rc, l);
}

/**
 * Finds the intersection points of the (hkl) plane with the unit cell edges.
 * The plane equation is hx + ky + lz = 1 in fractional coordinates.
 */
export function getPlaneIntersectionPoints(params: CrystalParams): THREE.Vector3[] {
  const [v1, v2, v3] = getBasisVectors(params);
  const { h, k, l } = params;

  if (h === 0 && k === 0 && l === 0) return [];

  const corners = [
    { v: new THREE.Vector3(0, 0, 0), val: 0 },
    { v: v1, val: h },
    { v: v2, val: k },
    { v: v3, val: l },
    { v: v1.clone().add(v2), val: h + k },
    { v: v1.clone().add(v3), val: h + l },
    { v: v2.clone().add(v3), val: k + l },
    { v: v1.clone().add(v2).add(v3), val: h + k + l }
  ];

  const edges = [
    [0, 1], [0, 2], [0, 3],
    [1, 4], [1, 5],
    [2, 4], [2, 6],
    [3, 5], [3, 6],
    [4, 7], [5, 7], [6, 7]
  ];

  const pts: THREE.Vector3[] = [];
  const eps = 1e-6;

  edges.forEach(([i1, i2]) => {
    const p1 = corners[i1];
    const p2 = corners[i2];

    if (Math.abs(p1.val - 1) < eps) {
      pts.push(p1.v.clone());
    } else if ((p1.val < 1 && p2.val > 1) || (p1.val > 1 && p2.val < 1)) {
      const t = (1 - p1.val) / (p2.val - p1.val);
      pts.push(p1.v.clone().lerp(p2.v, t));
    }
  });

  // Remove duplicates
  const unique: THREE.Vector3[] = [];
  pts.forEach(pt => {
    if (!unique.some(u => u.distanceTo(pt) < eps)) {
      unique.push(pt);
    }
  });

  if (unique.length < 3) return [];

  // Sort points to form a convex polygon
  const center = new THREE.Vector3();
  unique.forEach(p => center.add(p));
  center.divideScalar(unique.length);

  const normal = getPlaneNormal(params).normalize();
  const axis1 = unique[0].clone().sub(center).normalize();
  const axis2 = new THREE.Vector3().crossVectors(normal, axis1);

  unique.sort((a, b) => {
    const da = a.clone().sub(center);
    const db = b.clone().sub(center);
    return Math.atan2(da.dot(axis2), da.dot(axis1)) - Math.atan2(db.dot(axis2), db.dot(axis1));
  });

  return unique;
}
