/**
 * Compatibility facade: the playable world is now assembled from the environment modules in
 * `world/registry.ts` (docs/ENVIRONMENTS.md). Existing imports keep working.
 */
import { areaAt, buildWorldColliders, surfaceAt, worldInteractables } from "../world/registry";

export { buildUpperFloorColliders } from "../environments/amusement";
export { buildConstructionZoneColliders } from "../environments/construction-zone";
export { areaAt, buildWorldColliders, surfaceAt };

export const WORLD_INTERACTABLES = worldInteractables();

/** Area id (amusement: "street" | "ground" | "upper"; RC club: "zone"; new environments add their own). */
export type Area = string;
