import { describe, expect, it } from "vitest";
import { buildGroundFloorColliders, HALL, MEZZANINE, SPAWN, STAIRS, type Box } from "@/atom-world/data/environment";
import { type Body, CollisionWorld } from "@/atom-world/systems/CollisionSystem";

const body = (x: number, z: number, y = 0): Body => ({ x, y, z, radius: 0.28, height: 1.65, stepHeight: 0.33 });

/** Walks a body in straight steps like the controller does, applying ground snapping. */
function walk(world: CollisionWorld, b: Body, dx: number, dz: number, steps: number) {
  for (let i = 0; i < steps; i++) {
    b.x += dx;
    b.z += dz;
    world.resolve(b);
    const g = world.groundHeight(b.x, b.z, 0.16, b.y, b.stepHeight);
    b.y = g;
  }
}

describe("CollisionWorld", () => {
  const wall: Box = { min: [-1, 0, -1], max: [1, 3, 1], tag: "wall" };

  it("pushes a body out of a wall", () => {
    const w = new CollisionWorld([wall]);
    const b = body(1.1, 0);
    expect(w.resolve(b)).toBe(true);
    expect(b.x).toBeCloseTo(1.28, 5);
  });

  it("ignores boxes low enough to step on and reports them as ground", () => {
    const step: Box = { min: [0, 0, 0], max: [1, 0.2, 1], tag: "stairs" };
    const w = new CollisionWorld([step]);
    const b = body(0.5, 0.5);
    expect(w.resolve(b)).toBe(false);
    expect(w.groundHeight(0.5, 0.5, 0.16, 0, 0.33)).toBeCloseTo(0.2);
  });

  it("raycast hits the first box and respects camera flags", () => {
    const furniture: Box = { min: [2, 0, -1], max: [3, 1, 1], tag: "furniture", camera: false };
    const w = new CollisionWorld([wall, furniture]);
    expect(w.raycast(-5, 1, 0, 1, 0, 0, 20)).toBeCloseTo(4);
    expect(w.raycast(1.5, 0.5, 0, 1, 0, 0, 20)).toBe(20);
  });

  it("can disable a tag", () => {
    const barrier: Box = { min: [-1, 0, -1], max: [1, 1, 1], tag: "barrier" };
    const w = new CollisionWorld([barrier]);
    w.setTagEnabled("barrier", false);
    const b = body(0, 0);
    expect(w.resolve(b)).toBe(false);
  });
});

describe("ground floor layout", () => {
  const world = new CollisionWorld(buildGroundFloorColliders());

  it("spawn point is free", () => {
    const b = body(SPAWN.x, SPAWN.z);
    expect(world.resolve(b)).toBe(false);
  });

  it("walls keep the player inside the hall", () => {
    const b = body(0, 0);
    walk(world, b, 0.1, 0, 200);
    expect(b.x).toBeLessThanOrEqual(HALL.halfWidth - 0.27);
    const c = body(-0.3, 11);
    walk(world, c, 0, 0.1, 100);
    expect(c.z).toBeLessThanOrEqual(HALL.halfLength - 0.27);
  });

  it("phase-1 barrier blocks the stairs", () => {
    const b = body((STAIRS.xMin + STAIRS.xMax) / 2, STAIRS.zStart + 1.0);
    walk(world, b, 0, -0.05, 120);
    expect(b.y).toBe(0);
    expect(b.z).toBeGreaterThan(STAIRS.zStart);
  });

  it("without the barrier the stairs are climbable step by step up to the mezzanine", () => {
    const w = new CollisionWorld(buildGroundFloorColliders());
    w.setTagEnabled("barrier", false);
    const b = body((STAIRS.xMin + STAIRS.xMax) / 2 + 0.05, STAIRS.zStart + 0.6);
    walk(w, b, 0, -0.05, 120);
    expect(b.y).toBeCloseTo(MEZZANINE.top, 2);
  });
});
