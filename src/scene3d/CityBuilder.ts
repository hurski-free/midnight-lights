import type { BiomeSample } from '../data/planetMap';
import type { DistrictArchitecture } from '../types/world';
import { buildBiomeSurroundings, sampleMeshSurfaceY } from './biomePrimitives';
import { buildLaunchPad, type TriFn } from './buildingPrimitives';
import { CityContext } from './cityContext';
import { populateCityGreenery } from './cityGreenery';
import { buildSmartSettlement } from './cityLayouts';

export interface CityMeshData {
  pos: Float32Array;
  norm: Float32Array;
  col: Float32Array;
  count: number;
  solidCount: number;
}

function createTriPusher(
  pos: number[], norm: number[], col: number[],
  shPos: number[], shNorm: number[], shCol: number[]
): TriFn {
  return (x1, y1, z1, x2, y2, z2, x3, y3, z3, r, g, b, a = 1, customNormX) => {
    const isShadow = a < 0.5;
    const tPos = isShadow ? shPos : pos;
    const tNorm = isShadow ? shNorm : norm;
    const tCol = isShadow ? shCol : col;
    if (customNormX !== undefined) {
      const getVertH = (yv: number) => (yv <= 0 ? -yv : yv > 0.2155 ? customNormX : 0);
      const h1 = getVertH(y1), h2 = getVertH(y2), h3 = getVertH(y3);
      const groundY = y1 > 0.25 ? y1 : 0.215;
      tPos.push(x1, groundY, z1, x2, groundY, z2, x3, groundY, z3);
      tNorm.push(h1, h1 > 0.01 ? 1 : 0, 0, h2, h2 > 0.01 ? 1 : 0, 0, h3, h3 > 0.01 ? 1 : 0, 0);
    } else {
      const ux = x2 - x1, uy = y2 - y1, uz = z2 - z1;
      const vx = x3 - x1, vy = y3 - y1, vz = z3 - z1;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      if (Math.abs(ny) > 0.98) { nx = 0; ny = 1; nz = 0; }
      tPos.push(x1, y1, z1, x2, y2, z2, x3, y3, z3);
      tNorm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    tCol.push(r, g, b, a, r, g, b, a, r, g, b, a);
  };
}

function resolveTier(arch: DistrictArchitecture, rawPop: number, districtCount: number): 'town' | 'city' | 'metropolis' {
  if (arch.tier === 'metropolis' || arch.tier === 'city' || arch.tier === 'town') return arch.tier;
  if (arch.layout === 'radial_metropolis' || arch.maxHeight >= 26 || rawPop >= 500000 || districtCount >= 4) return 'metropolis';
  if (arch.layout !== 'village' || arch.maxHeight >= 15 || rawPop >= 20000 || districtCount >= 2) return 'city';
  return 'town';
}

export function buildDistrictMesh(arch: DistrictArchitecture, sample: BiomeSample): CityMeshData {
  const pos: number[] = [], norm: number[] = [], col: number[] = [];
  const shPos: number[] = [], shNorm: number[] = [], shCol: number[] = [];
  const pushTri = createTriPusher(pos, norm, col, shPos, shNorm, shCol);

  buildBiomeSurroundings(pushTri, arch.seed, sample);

  const ctx = new CityContext(pushTri, (x, z) => sampleMeshSurfaceY(x, z, arch.seed, sample));
  if (arch.structure && arch.structure.buildings.length > 0) {
    ctx.buildFromStructure(arch.structure, arch.seed);
  } else {
    const rawPop = arch.population ?? 0;
    const targets = arch.allLaunchPositions && arch.allLaunchPositions.length > 0 ? arch.allLaunchPositions : new Array(arch.launchPos);
    const tier = resolveTier(arch, rawPop, targets.length);
    const pop = Math.max(rawPop, tier === 'town' ? 2500 : tier === 'city' ? 95000 : 1600000);

    buildSmartSettlement(ctx, arch.seed, tier, pop, sample.nearWater, targets);
    arch.structure = ctx.exportStructure();
  }
  populateCityGreenery(ctx, arch.seed, sample);
  for (const lp of ctx.launchPads) buildLaunchPad(pushTri, lp.x, lp.y, lp.z);

  const solidCount = pos.length / 3;
  for (let i = 0; i < shPos.length; i++) pos.push(shPos[i]);
  for (let i = 0; i < shNorm.length; i++) norm.push(shNorm[i]);
  for (let i = 0; i < shCol.length; i++) col.push(shCol[i]);

  const qSpan = 720, qy = 0.215;
  const qVerts = new Array(
    new Array(-qSpan, qy, -qSpan), new Array(qSpan, qy, -qSpan), new Array(qSpan, qy, qSpan),
    new Array(-qSpan, qy, -qSpan), new Array(qSpan, qy, qSpan), new Array(-qSpan, qy, qSpan)
  );
  for (const v of qVerts) { pos.push(v[0], v[1], v[2]); norm.push(0, 0, 0); col.push(1, 1, 1, 0.25); }

  return { pos: new Float32Array(pos), norm: new Float32Array(norm), col: new Float32Array(col), count: pos.length / 3, solidCount };
}
