import { describe, expect, it } from "vitest";
import { box } from "../../src/atom-world/data/environment";
import { getMachine } from "../../src/atom-world/data/machines";
import { createRuntime, travelTo } from "../../src/atom-world/systems/runtime";
import {
  areaAt,
  areaLabel,
  buildWorldColliders,
  ENVIRONMENTS,
  envAt,
  portalMachineId,
  resolveSpawn,
  START_ENV,
  validateEnvironments,
  walkThroughPortalAt,
  worldInteractables,
} from "../../src/atom-world/world/registry";
import type { EnvironmentDef } from "../../src/atom-world/world/types";

describe("environment registry", () => {
  it("the real environments pass every consistency check", () => {
    expect(validateEnvironments(ENVIRONMENTS)).toEqual([]);
    expect(START_ENV).toBe("amusement");
    expect(ENVIRONMENTS.map((e) => e.id)).toEqual(["amusement", "construction-zone"]);
  });

  it("no hypothetical gaming center is registered yet", () => {
    expect(ENVIRONMENTS.some((e) => /gaming|gamenet/i.test(e.id))).toBe(false);
  });

  it("areas and labels are the same as before the refactor", () => {
    expect(areaAt(0, 0, 18)).toBe("street");
    expect(areaAt(0, 0, 5)).toBe("ground");
    expect(areaAt(-1, 2.9, -8)).toBe("upper");
    expect(areaAt(40, 0, 0)).toBe("zone");
    expect(areaLabel("upper")).toBe("طبقهٔ دوم");
    expect(areaLabel("zone")).toContain("ماشین‌آلات");
  });

  it("every doorway is an interactable with a travel machine", () => {
    for (const i of worldInteractables()) expect(getMachine(i.machineId), i.id).toBeTruthy();
    const exit = worldInteractables().find((i) => i.id === "zone-exit")!;
    expect(getMachine(exit.machineId)?.travel).toEqual({ env: "amusement", spawn: "counter" });
  });

  it("travel moves only the player: same session, spawns from the target environment", () => {
    const rt = createRuntime();
    const input = rt.input;
    expect(travelTo(rt, { env: "construction-zone" })).toBe(true);
    expect(envAt(rt.player.x, rt.player.z).id).toBe("construction-zone");
    expect(travelTo(rt, { env: "amusement", spawn: "counter" })).toBe(true);
    expect([rt.player.x, rt.player.z]).toEqual([1.6, 3.0]);
    expect(rt.input).toBe(input); // the same runtime / character controller keeps running
    expect(travelTo(rt, { env: "nowhere" })).toBe(false);
    // unknown spawn falls back to the default one
    expect(resolveSpawn({ env: "construction-zone", spawn: "x" })).toEqual(resolveSpawn({ env: "construction-zone" }));
  });
});

/** A made-up environment that exists only in this test (never in the game). */
function testEnv(over: Partial<EnvironmentDef> = {}): EnvironmentDef {
  return {
    id: "test-room",
    name: "اتاق آزمایشی",
    bounds: { xMin: 90, xMax: 110, zMin: -10, zMax: 10 },
    colliders: () => [box([95, 0, -5], [105, 3, -4.8], "wall")],
    interactables: [],
    spawns: { default: { x: 100, y: 0, z: 0, heading: 0 } },
    portals: [{ id: "test-door", kind: "door", at: [100, 1, 4], radius: 1, to: { env: "amusement", spawn: "counter" }, prompt: "🚪 بازگشت", walkThrough: true }],
    areaAt: () => "test-room",
    areaLabels: { "test-room": "اتاق آزمایشی" },
    scene: async () => ({ default: () => null }),
    load: "on-demand",
    ...over,
  };
}

describe("adding an environment needs no change in the core", () => {
  const list = [...ENVIRONMENTS, testEnv()];

  it("a new module plugs in: colliders, areas, doorways, travel targets", () => {
    expect(validateEnvironments(list)).toEqual([]);
    expect(buildWorldColliders(list).length).toBe(buildWorldColliders().length + 1);
    expect(areaAt(100, 0, 0, list)).toBe("test-room");
    expect(areaAt(0, 0, 5, list)).toBe("ground"); // the hall is unchanged
    expect(worldInteractables(list).map((i) => i.id)).toContain("test-door");
    expect(portalMachineId(list.at(-1)!.portals[0])).toBe("portal:test-door");
    expect(resolveSpawn({ env: "test-room" }, list)).toEqual({ x: 100, y: 0, z: 0, heading: 0 });
  });

  it("walk-through doorways are found by position", () => {
    expect(walkThroughPortalAt(100, 0, 4.2, list)?.id).toBe("test-door");
    expect(walkThroughPortalAt(100, 0, 0, list)).toBeNull();
  });

  it("mistakes in a new module are caught", () => {
    const bad = [
      ...ENVIRONMENTS,
      testEnv({
        bounds: { xMin: 30, xMax: 60, zMin: -10, zMax: 10 }, // overlaps the RC club
        spawns: { default: { x: 200, y: 0, z: 0, heading: 0 } },
        portals: [{ id: "d", kind: "door", at: [40, 1, 0], radius: 1, to: { env: "missing" }, prompt: "x" }],
        areaLabels: {},
      }),
    ];
    const errors = validateEnvironments(bad).join("\n");
    expect(errors).toContain("bounds overlap");
    expect(errors).toContain("outside its bounds");
    expect(errors).toContain('unknown environment "missing"');
    expect(errors).toContain("has no label");
  });
});
