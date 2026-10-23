"use client";

import { ENTRANCE_DOOR, HALL } from "../data/environment";

/**
 * Glass entrance façade seen from inside (entrance/entrance-glass-white-sofas.jpg,
 * ground-floor/air-hockey-left-wall.jpg): full-height glass with aluminium frames, a frameless
 * glass door with steel patch fittings, white roller blinds at the top, night street outside.
 *
 * ⚠️ The OUTSIDE (entrance steps, signboard, flower pots, street) is not modelled yet: there is no
 * photo of the building from the street. Phase 2 starts the game in front of the entrance once
 * those photos exist.
 */
export function Entrance() {
  const z = HALL.halfLength;
  const hw = HALL.halfWidth;
  const posts = [-hw, -3.2, -1.5, 0.3, 2.4, hw];
  return (
    <group>
      {/* glass panes */}
      <mesh position={[0, HALL.height / 2, z - 0.02]} rotation-y={Math.PI}>
        <planeGeometry args={[HALL.width, HALL.height]} />
        <meshStandardMaterial color="#9fc3cc" transparent opacity={0.16} roughness={0.05} metalness={0.2} depthWrite={false} />
      </mesh>
      {/* aluminium posts and transoms */}
      {posts.map((x) => (
        <mesh key={x} position={[x, HALL.height / 2, z - 0.04]}>
          <boxGeometry args={[0.07, HALL.height, 0.08]} />
          <meshStandardMaterial color="#c8ccd0" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
      {[2.6, 4.3].map((y) => (
        <mesh key={y} position={[0, y, z - 0.04]}>
          <boxGeometry args={[HALL.width, 0.07, 0.08]} />
          <meshStandardMaterial color="#c8ccd0" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
      {/* frameless glass door: steel patch fittings + handle bar */}
      {[ENTRANCE_DOOR.xMin + 0.08, ENTRANCE_DOOR.xMax - 0.08].map((x) => (
        <group key={x}>
          {[0.12, 2.45].map((y) => (
            <mesh key={y} position={[x, y, z - 0.08]}>
              <boxGeometry args={[0.18, 0.1, 0.05]} />
              <meshStandardMaterial color="#dfe2e6" metalness={1} roughness={0.2} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[(ENTRANCE_DOOR.xMin + ENTRANCE_DOOR.xMax) / 2 + 0.12, 1.05, z - 0.12]}>
        <boxGeometry args={[0.03, 0.9, 0.03]} />
        <meshStandardMaterial color="#dfe2e6" metalness={1} roughness={0.2} />
      </mesh>
      {/* white roller blinds, half down */}
      <mesh position={[0, 4.95, z - 0.1]} rotation-y={Math.PI}>
        <planeGeometry args={[HALL.width - 0.1, 1.3]} />
        <meshStandardMaterial color="#f1f1ee" roughness={0.9} />
      </mesh>
      {/* night outside */}
      <mesh position={[0, 3, z + 6]} rotation-y={Math.PI}>
        <planeGeometry args={[40, 12]} />
        <meshBasicMaterial color="#0b1220" />
      </mesh>
      <mesh position={[0, 0.001, z + 3]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[40, 6]} />
        <meshStandardMaterial color="#2a2d33" roughness={0.9} />
      </mesh>
      {[-6, -1, 5, 9].map((x) => (
        <mesh key={x} position={[x, 3.2, z + 5.9]} rotation-y={Math.PI}>
          <circleGeometry args={[0.12, 12]} />
          <meshBasicMaterial color="#ffd27a" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
