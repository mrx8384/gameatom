"use client";

import { createContext, useContext } from "react";
import { ZONE_SPAWN, zoneToWorld } from "../data/constructionZone";
import { type Vec3 } from "../data/environment";
import { baseFloorAt, STREET_SPAWN, STREET_Y } from "../data/exterior";
import { buildWorldColliders, WORLD_INTERACTABLES } from "../data/world";
import { CollisionWorld } from "./CollisionSystem";
import { createInput, type InputState } from "./input";

/** Per-session mutable game state shared by the systems inside the Canvas (never triggers renders). */
export interface Runtime {
  input: InputState;
  world: CollisionWorld;
  camera: { yaw: number; pitch: number; distance: number; /** jump straight to the player next frame */ snap: boolean };
  player: { x: number; y: number; z: number; heading: number; vy: number; grounded: boolean; speed: number; onStairs: boolean };
  interactables: { id: string; machineId: string; position: Vec3; radius: number }[];
  /** Interactable the camera should focus on (info panel open), or null. */
  focus: Vec3 | null;
}

export function createRuntime(): Runtime {
  const world = new CollisionWorld(buildWorldColliders(), baseFloorAt);
  return {
    input: createInput(),
    world,
    // the game starts on the sidewalk in front of the entrance steps
    camera: { yaw: STREET_SPAWN.heading + Math.PI, pitch: 0.28, distance: 4.6, snap: true },
    player: { x: STREET_SPAWN.x, y: STREET_Y, z: STREET_SPAWN.z, heading: STREET_SPAWN.heading, vy: 0, grounded: true, speed: 0, onStairs: false },
    interactables: WORLD_INTERACTABLES.map((i) => ({ ...i })),
    focus: null,
  };
}

/** Moves the player to another area (used for the stand-alone construction zone). */
export function travelTo(rt: Runtime, area: "hall" | "construction-zone") {
  const p = rt.player;
  if (area === "construction-zone") {
    const [x, z] = zoneToWorld(ZONE_SPAWN.x, ZONE_SPAWN.z);
    Object.assign(p, { x, z, y: 0, heading: ZONE_SPAWN.heading });
  } else {
    // back in the hall, next to the counter (the zone has no confirmed doorway yet)
    Object.assign(p, { x: 1.6, z: 3.0, y: 0, heading: Math.PI });
  }
  p.vy = 0;
  rt.camera.yaw = p.heading + Math.PI;
  rt.camera.pitch = 0.32;
  rt.camera.snap = true;
  rt.focus = null;
}

export type RuntimeRef = { readonly current: Runtime };

export const RuntimeContext = createContext<RuntimeRef | null>(null);

/** Ref to the session runtime. Read `.current` inside frame callbacks / handlers, not during render. */
export function useRuntimeRef(): RuntimeRef {
  const r = useContext(RuntimeContext);
  if (!r) throw new Error("useRuntimeRef outside RuntimeContext");
  return r;
}
