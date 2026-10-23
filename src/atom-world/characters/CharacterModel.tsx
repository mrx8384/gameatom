"use client";

import { useFrame } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { CharacterDef } from "../data/characters";
import { type AnimInput, blendPose, neutralPose, targetPose } from "./CharacterAnimations";
import { applyPose, buildToonCharacter } from "./buildToonCharacter";
import { GltfCharacter } from "./GltfCharacter";

/** What the controller (or the selector screen) tells the model every frame. */
export type AnimSource = { current: Omit<AnimInput, "time"> };

interface Props {
  def: CharacterDef;
  anim: AnimSource;
  castShadow?: boolean;
}

/**
 * Renders a character: the final GLB when `def.model` is set, otherwise the temporary
 * procedural model. Both are driven by the same AnimSource.
 */
export function CharacterModel({ def, anim, castShadow = true }: Props) {
  if (def.model) {
    return (
      <Suspense fallback={<ToonCharacter def={def} anim={anim} castShadow={castShadow} />}>
        <GltfCharacter model={def.model} anim={anim} castShadow={castShadow} />
      </Suspense>
    );
  }
  return <ToonCharacter def={def} anim={anim} castShadow={castShadow} />;
}

function ToonCharacter({ def, anim, castShadow }: Props) {
  const rig = useMemo(() => buildToonCharacter(def.look, castShadow), [def.look, castShadow]);
  useEffect(() => () => rig.dispose(), [rig]);
  const pose = useRef(neutralPose());
  const target = useRef(neutralPose());
  const time = useRef(def.id === "boy" ? 0 : 1.7);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    time.current += dt;
    targetPose({ ...anim.current, time: time.current }, target.current);
    blendPose(pose.current, target.current, dt, anim.current.state === "run" || anim.current.state === "walk" ? 16 : 10);
    applyPose(rig, pose.current, time.current);
  });

  return <primitive object={rig.root} />;
}
