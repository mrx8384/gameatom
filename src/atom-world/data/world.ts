/** Every collider and interactable of the playable world (hall, upper floor, construction zone). */
import {
  COUNTER_TOP,
  PIT,
  PIT_COUNTERS,
  ZONE_INTERACTABLES,
  ZONE_ORIGIN,
  ZONE_ROOM,
  ZONE_WOOD_WALL,
} from "./constructionZone";
import { type Box, box, buildGroundFloorColliders, HALL, INTERACTABLES, KIDS_CARPET } from "./environment";
import type { Surface } from "../systems/AudioManager";
import { buildExteriorColliders, FACADE_Z } from "./exterior";
import {
  CAGE_STOOL,
  EDGE,
  FOOT_POOL,
  FOOTBALLS_SIZE,
  FOOTBALLS_TABLES,
  GRAY_SOFA,
  SCORE_STOOL,
  UPPER_INTERACTABLES,
  UPPER_Y,
  WOOD_PILLAR,
} from "./upperFloor";

export function buildUpperFloorColliders(): Box[] {
  const y = UPPER_Y;
  const out: Box[] = [
    // safety net + railing along the mezzanine edge (see-through: camera passes)
    box([EDGE.xMin, y, EDGE.z - 0.12], [EDGE.xMax, HALL.height, EDGE.z + 0.02], "wall", false),
    box([FOOT_POOL.xMin, y, FOOT_POOL.zMin], [FOOT_POOL.xMax, y + FOOT_POOL.height, FOOT_POOL.zMax], "machine", false),
    box([WOOD_PILLAR.xMin, y, WOOD_PILLAR.zMin], [WOOD_PILLAR.xMax, HALL.height, WOOD_PILLAR.zMax], "wall"),
    box([GRAY_SOFA.x - GRAY_SOFA.depth / 2, y, GRAY_SOFA.z - GRAY_SOFA.length / 2], [GRAY_SOFA.x + GRAY_SOFA.depth / 2, y + 0.95, GRAY_SOFA.z + GRAY_SOFA.length / 2], "furniture", false),
    box([SCORE_STOOL.x - 0.22, y, SCORE_STOOL.z - 0.22], [SCORE_STOOL.x + 0.22, y + 0.5, SCORE_STOOL.z + 0.22], "furniture", false),
  ];
  for (const t of FOOTBALLS_TABLES) {
    const zFront = t.z + FOOTBALLS_SIZE.z / 2;
    out.push(
      box([t.x - FOOTBALLS_SIZE.x / 2, y, t.z - FOOTBALLS_SIZE.z / 2], [t.x + FOOTBALLS_SIZE.x / 2, y + FOOTBALLS_SIZE.height, zFront], "machine", false),
      box([t.x - CAGE_STOOL.x / 2, y, zFront + 0.05], [t.x + CAGE_STOOL.x / 2, y + CAGE_STOOL.height, zFront + 0.05 + CAGE_STOOL.z], "furniture", false),
    );
  }
  return out;
}

export function buildConstructionZoneColliders(): Box[] {
  const ox = ZONE_ORIGIN.x;
  const oz = ZONE_ORIGIN.z;
  const r = ZONE_ROOM;
  const t = 0.3;
  const out: Box[] = [
    box([ox + r.xMin - t, 0, oz + r.zMin - t], [ox + r.xMin, r.height, oz + r.zMax + t], "wall"),
    box([ox + r.xMax, 0, oz + r.zMin - t], [ox + r.xMax + t, r.height, oz + r.zMax + t], "wall"),
    box([ox + r.xMin, 0, oz + r.zMin - t], [ox + r.xMax, r.height, oz + r.zMin], "wall"),
    box([ox + r.xMin, 0, oz + r.zMax], [ox + r.xMax, r.height, oz + r.zMax + t], "wall"),
    box([ox + r.xMin, r.height, oz + r.zMin], [ox + r.xMax, r.height + t, oz + r.zMax], "slab"),
    // the pit itself is not walkable (toy-scale sand bed behind the counters)
    box([ox + PIT.xMin, 0, oz + PIT.zMin], [ox + PIT.xMax, COUNTER_TOP, oz + PIT.zMax], "furniture", false),
    box([ox + ZONE_WOOD_WALL.x, 0, oz + ZONE_WOOD_WALL.zMin], [ox + ZONE_WOOD_WALL.x + 0.08, ZONE_WOOD_WALL.height, oz + ZONE_WOOD_WALL.zMax], "wall"),
  ];
  for (const c of PIT_COUNTERS) out.push(box([ox + c.xMin, 0, oz + c.zMin], [ox + c.xMax, COUNTER_TOP, oz + c.zMax], "furniture", false));
  return out;
}

export function buildWorldColliders(): Box[] {
  return [...buildGroundFloorColliders(), ...buildExteriorColliders(), ...buildUpperFloorColliders(), ...buildConstructionZoneColliders()];
}

export const WORLD_INTERACTABLES = [...INTERACTABLES, ...UPPER_INTERACTABLES, ...ZONE_INTERACTABLES];

export type Area = "street" | "ground" | "upper" | "zone";

/** What the feet are on (footstep sounds). */
export function surfaceAt(x: number, y: number, z: number, onStairs: boolean): Surface {
  if (onStairs) return y < 0 ? "street" : "stairs";
  const area = areaAt(x, y, z);
  if (area === "street") return "street";
  if (area === "ground" && y < 0.05 && x > KIDS_CARPET.xMin && x < KIDS_CARPET.xMax && z > KIDS_CARPET.zMin && z < KIDS_CARPET.zMax) return "carpet";
  return "tile";
}

export function areaAt(x: number, y: number, z = 0): Area {
  if (x > ZONE_ORIGIN.x - 15) return "zone";
  if (z > FACADE_Z - 0.05) return "street";
  return y > UPPER_Y - 0.4 ? "upper" : "ground";
}
