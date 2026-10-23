"use client";

import { useFrame, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { AnimState, CharacterDef } from "../data/characters";
import type { AnimSource } from "./CharacterModel";

/**
 * Final character from a rigged GLB/GLTF (phase 3).
 * Requirements for the file: faces +Z, Y-up, metres; clips named as in data/characters.ts.
 * Use uncompressed or Meshopt/Draco-compressed GLB — decoders must be self-hosted (no CDN).
 */
export function GltfCharacter({
  model,
  anim,
  castShadow,
}: {
  model: NonNullable<CharacterDef["model"]>;
  anim: AnimSource;
  castShadow?: boolean;
}) {
  const gltf = useLoader(GLTFLoader, model.url);
  const { scene, mixer, actions } = useMemo(() => {
    const scene = cloneSkinned(gltf.scene) as THREE.Group;
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = !!castShadow;
    });
    // normalise height and put the feet on y = 0
    const bbox = new THREE.Box3().setFromObject(scene);
    const h = bbox.max.y - bbox.min.y || 1;
    const s = model.height / h;
    scene.scale.setScalar(s);
    scene.position.y = -bbox.min.y * s;
    const wrapper = new THREE.Group();
    wrapper.add(scene);
    const mixer = new THREE.AnimationMixer(scene);
    const actions = new Map<AnimState, THREE.AnimationAction>();
    for (const [state, clipName] of Object.entries(model.clips) as [AnimState, string][]) {
      const clip = gltf.animations.find((c) => c.name === clipName);
      if (clip) actions.set(state, mixer.clipAction(clip));
    }
    return { scene: wrapper, mixer, actions };
  }, [gltf, model, castShadow]);

  const current = useRef<THREE.AnimationAction | null>(null);
  useEffect(() => () => void mixer.stopAllAction(), [mixer]);

  useFrame((_, dt) => {
    const st = anim.current.state;
    const fallback: AnimState = st === "run" || st === "stairs" ? "walk" : "idle";
    const next = actions.get(st) ?? actions.get(fallback) ?? actions.get("idle") ?? null;
    if (next && next !== current.current) {
      next.reset().fadeIn(0.2).play();
      current.current?.fadeOut(0.2);
      current.current = next;
    }
    mixer.update(Math.min(dt, 0.05));
  });

  return <primitive object={scene} />;
}
