"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CharacterController } from "../characters/CharacterController";
import { characters } from "../data/characters";
import { ConstructionZone } from "../environments/ConstructionZone";
import { GroundFloor } from "../environments/GroundFloor";
import { UpperFloor } from "../environments/UpperFloor";
import { StaticBatch } from "../systems/StaticBatch";
import { InteractionSystem } from "../interactions/InteractionSystem";
import { useWorld, worldStore } from "../store";
import { releasePhotoTextures } from "../systems/AssetLoader";
import { CameraController } from "../systems/CameraController";
import { QUALITY_PRESETS, type QualityPreset } from "../systems/QualityManager";
import { RuntimeContext, type RuntimeRef, useRuntimeRef } from "../systems/runtime";

/** The 3D game view. Remounts (new WebGL context) when the quality preset changes. */
export function GameCanvas({ runtime }: { runtime: RuntimeRef }) {
  const quality = useWorld((s) => s.quality);
  const characterId = useWorld((s) => s.character);
  const inZone = useWorld((s) => s.area === "zone");
  const preset = QUALITY_PRESETS[quality];

  useEffect(() => () => releasePhotoTextures(), []);

  return (
    <Canvas
      key={quality}
      shadows={preset.shadows ? "soft" : false}
      dpr={[1, preset.maxDpr]}
      gl={{ antialias: preset.antialias, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 55, near: 0.1, far: 60, position: [0, 3, 14] }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        if (new URLSearchParams(window.location.search).has("debug")) {
          (window as unknown as { __atomWorldRenderer?: unknown }).__atomWorldRenderer = gl;
          (window as unknown as { __atomWorldScene?: unknown }).__atomWorldScene = scene;
        }
      }}
      style={{ position: "absolute", inset: 0, touchAction: "none" }}
    >
      <color attach="background" args={["#0b0c0d"]} />
      <RuntimeContext.Provider value={runtime}>
        <Lights preset={preset} />
        {preset.envMap && <RoomReflections />}
        <Suspense fallback={null}>
          {/* only the area the player is in is drawn (the zone is a separate module) */}
          <group visible={!inZone}>
            <GroundFloor castShadow={preset.shadows} floorTexSize={preset.maxTexture >= 1024 ? 1024 : 512} />
            <StaticBatch>
              <UpperFloor castShadow={preset.shadows} />
            </StaticBatch>
          </group>
          <group visible={inZone}>
            <StaticBatch>
              <ConstructionZone castShadow={preset.shadows} />
            </StaticBatch>
          </group>
          <Ready />
        </Suspense>
        <CharacterController def={characters[characterId]} castShadow={preset.shadows} />
        <CameraController />
        <InteractionSystem />
      </RuntimeContext.Provider>
    </Canvas>
  );
}

/** Marks the scene as loaded once the suspended assets have resolved. */
function Ready() {
  useEffect(() => {
    worldStore.set({ ready: true });
    return () => worldStore.set({ ready: false });
  }, []);
  return null;
}

function Lights({ preset }: { preset: QualityPreset }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const get = useThree((s) => s.get);
  const target = useMemo(() => new THREE.Object3D(), []);
  const rtRef = useRuntimeRef();

  useEffect(() => {
    const scene = get().scene;
    scene.add(target);
    return () => {
      scene.remove(target);
    };
  }, [get, target]);

  // The shadow camera covers a small area around the player and moves with them (sharper shadows).
  useFrame(() => {
    const l = sun.current;
    if (!l) return;
    const rt = rtRef.current;
    const snap = 0.25;
    const x = Math.round(rt.player.x / snap) * snap;
    const z = Math.round(rt.player.z / snap) * snap;
    target.position.set(x, 0, z);
    l.position.set(x + 2.5, 9, z + 3.5);
    l.target = target;
  });

  return (
    <>
      <hemisphereLight args={["#ffffff", "#b9b2a4", 1.15]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        ref={sun}
        intensity={1.5}
        color="#fffaf2"
        castShadow={preset.shadows}
        shadow-mapSize={[preset.shadowMapSize || 512, preset.shadowMapSize || 512]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={25}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      {preset.pointLights &&
        [8, 1, -6].map((z) => <pointLight key={z} position={[0, 4.8, z]} intensity={6} distance={9} decay={1.6} color="#fff5e6" />)}
    </>
  );
}

/** Soft studio-like reflections for the glossy floor (generated locally, no HDR download). */
function RoomReflections() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { gl, scene } = get();
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.45;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [get]);
  return null;
}
