"use client";

import { createContext, useContext } from "react";
import { buildGroundFloorColliders, INTERACTABLES, SPAWN, type Vec3 } from "../data/environment";
import { CollisionWorld } from "./CollisionSystem";
import { createInput, type InputState } from "./input";

/** Per-session mutable game state shared by the systems inside the Canvas (never triggers renders). */
export interface Runtime {
  input: InputState;
  world: CollisionWorld;
  camera: { yaw: number; pitch: number; distance: number };
  player: { x: number; y: number; z: number; heading: number; vy: number; grounded: boolean; speed: number };
  interactables: { id: string; machineId: string; position: Vec3; radius: number }[];
  /** Interactable the camera should focus on (info panel open), or null. */
  focus: Vec3 | null;
}

export function createRuntime(): Runtime {
  const world = new CollisionWorld(buildGroundFloorColliders());
  return {
    input: createInput(),
    world,
    camera: { yaw: SPAWN.heading + Math.PI, pitch: 0.32, distance: 4.2 },
    player: { x: SPAWN.x, y: 0, z: SPAWN.z, heading: SPAWN.heading, vy: 0, grounded: true, speed: 0 },
    interactables: INTERACTABLES.map((i) => ({ ...i })),
    focus: null,
  };
}

export type RuntimeRef = { readonly current: Runtime };

export const RuntimeContext = createContext<RuntimeRef | null>(null);

/** Ref to the session runtime. Read `.current` inside frame callbacks / handlers, not during render. */
export function useRuntimeRef(): RuntimeRef {
  const r = useContext(RuntimeContext);
  if (!r) throw new Error("useRuntimeRef outside RuntimeContext");
  return r;
}
