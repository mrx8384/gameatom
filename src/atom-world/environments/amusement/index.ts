import { buildGroundFloorColliders, HALL, INTERACTABLES, KIDS_CARPET, type Box, box } from "../../data/environment";
import { baseFloorAt, buildExteriorColliders, FACADE_Z, STAIR_DOOR, STREET_SPAWN, STREET_Y } from "../../data/exterior";
import { CAGE_STOOL, EDGE, FOOT_POOL, FOOTBALLS_SIZE, FOOTBALLS_TABLES, GRAY_SOFA, SCORE_STOOL, UPPER_INTERACTABLES, UPPER_Y, WOOD_PILLAR } from "../../data/upperFloor";
import type { EnvironmentDef } from "../../world/types";

/**
 * 🎡 The amusement hall (شهربازی): street & entrance, ground floor, upper floor — after the photos
 * in public/atom-world/references/{entrance,ground-floor,upper-floor}.
 */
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

export const amusement: EnvironmentDef = {
  id: "amusement",
  name: "سالن شهربازی",
  bounds: { xMin: -16, xMax: 16, zMin: -16, zMax: 28 },
  colliders: () => [...buildGroundFloorColliders(), ...buildExteriorColliders(), ...buildUpperFloorColliders()],
  baseFloor: baseFloorAt,
  interactables: [...INTERACTABLES, ...UPPER_INTERACTABLES],
  spawns: {
    // the game starts on the sidewalk in front of the entrance steps
    default: { x: STREET_SPAWN.x, y: STREET_Y, z: STREET_SPAWN.z, heading: STREET_SPAWN.heading },
    // inside, next to the counter (where you arrive from places that have no confirmed doorway yet)
    counter: { x: 1.6, y: 0, z: 3.0, heading: Math.PI },
    // on the sidewalk in front of the gaming-center door, looking along the street towards the hall
    "gaming-door": { x: (STAIR_DOOR.xMin + STAIR_DOOR.xMax) / 2, y: STREET_Y, z: FACADE_Z + 1.5, heading: -Math.PI / 2 },
  },
  portals: [
    // the street door under the orange sign: stairs down to the gaming center (walk in)
    {
      id: "gc-street-door",
      kind: "stairs",
      at: [(STAIR_DOOR.xMin + STAIR_DOOR.xMax) / 2, STREET_Y + 1, FACADE_Z + 0.35],
      radius: 0.6,
      promptRadius: 1.9,
      to: { env: "gaming-center", spawn: "from-street" },
      prompt: "🎮 پایین رفتن به گیم‌نت",
      walkThrough: true,
    },
  ],
  areaAt: (_x, y, z) => (z > FACADE_Z - 0.05 ? "street" : y > UPPER_Y - 0.4 ? "upper" : "ground"),
  areaLabels: { street: "ورودی مجموعه", ground: "طبقهٔ همکف", upper: "طبقهٔ دوم" },
  surfaceAt: (x, y, z, onStairs) => {
    if (onStairs) return y < 0 ? "street" : "stairs";
    if (z > FACADE_Z - 0.05) return "street";
    if (y < 0.05 && x > KIDS_CARPET.xMin && x < KIDS_CARPET.xMax && z > KIDS_CARPET.zMin && z < KIDS_CARPET.zMax) return "carpet";
    return "tile";
  },
  scene: () => import("./Scene"),
  load: "initial",
  assets: ["textures/*", "photos/*", "models/*"],
};
