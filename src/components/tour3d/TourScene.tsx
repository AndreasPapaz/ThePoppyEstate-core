"use client";

import { CameraControls, ContactShadows, Html, PerformanceMonitor, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  BUILDING_LENGTH_FT as L,
  BUILDING_WIDTH_FT as W,
  floors,
  GHOST_SIGN,
  ROOF_FT,
  roomById,
  STOREY_HEIGHTS_FT,
  storeyBase,
  TOWER,
  type Floor,
  type Room,
} from "@/content/tourSpace";
import type { TourState } from "@/lib/tourState";
import { labelPoint } from "@/lib/tourGeometry";
import {
  BUILDING_BOUNDS,
  buildFireEscape,
  buildLamps,
  buildFloor,
  buildLowWalls,
  buildMonogram,
  buildNeighbours,
  buildParking,
  buildPatio,
  buildRiver,
  buildRoads,
  buildRoof,
  buildStorey,
  buildTowerCap,
  buildTowerTop,
  buildTrim,
  roomGeometry,
  toWorld,
  wx,
  wz,
} from "./geometry";
import { brickTexture, concreteTexture, ghostSignTexture, hardwoodTexture, pavingTexture, plainTexture, roundelTexture } from "./textures";

type Props = {
  state: TourState;
  reducedMotion: boolean;
  planOverlay: boolean;
  onEnter: () => void;
  onSelect: (roomId: string) => void;
  onFail: () => void;
};

const SKY = "#e6e9e7";
const GOLD = "#ecc63f";
const BURGUNDY = "#571c2b";

export function TourScene(props: Props) {
  const [dpr, setDpr] = useState(() => Math.min(2, window.devicePixelRatio || 1));
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      camera={{ fov: 38, near: 1, far: 4000, position: [-160, 110, -260] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          props.onFail();
        });
      }}
      aria-label="Interactive 3D model of The Poppy Estate"
      role="img"
      style={{ touchAction: "none" }}
    >
      <PerformanceMonitor
        onDecline={() => setDpr(1)}
        onIncline={() => setDpr(Math.min(2, window.devicePixelRatio || 1))}
        flipflops={3}
        onFallback={() => setDpr(1)}
      />
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 700, 1600]} />
      <hemisphereLight args={["#fbf7ef", "#7a6a5a", 1.25]} />
      <directionalLight position={[220, 260, -200]} intensity={2.1} color="#fff1dd" />
      <Ground />
      <Building mode={props.state.mode} floorId={props.state.floor} onEnter={props.onEnter} />
      {floors.map((f) => (
        <Interior
          key={f.id}
          floor={f}
          visible={props.state.mode !== "exterior" && props.state.floor === f.id}
          selectedRoomId={props.state.roomId}
          onSelect={props.onSelect}
          planOverlay={props.planOverlay}
        />
      ))}
      <ContactShadows position={[0, 0.03, 0]} scale={420} far={70} blur={2.4} opacity={0.45} frames={1} resolution={512} />
      <CameraRig state={props.state} reducedMotion={props.reducedMotion} />
    </Canvas>
  );
}

/* ---------------------------------------------------------------- camera */

function CameraRig({ state, reducedMotion }: { state: TourState; reducedMotion: boolean }) {
  const ref = useRef<CameraControls>(null);
  const { size, invalidate } = useThree();
  const [interacted, setInteracted] = useState(false);
  const aspect = size.width / Math.max(1, size.height);
  const first = useRef(true);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.maxPolarAngle = Math.PI / 2 - 0.1; // never below the ground
    c.minDistance = 20;
    c.maxDistance = 420;
    c.setBoundary(new THREE.Box3(new THREE.Vector3(-260, -2, -260), new THREE.Vector3(260, 90, 260)));
    c.dollyToCursor = true;
    const onStart = () => setInteracted(true);
    c.addEventListener("controlstart", onStart);
    return () => c.removeEventListener("controlstart", onStart);
  }, []);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const tanV = Math.tan(THREE.MathUtils.degToRad(38 / 2));
    const fit = (halfW: number, halfH: number) => Math.max(halfW / (tanV * aspect), halfH / tanV);
    const animate = !reducedMotion && !first.current;
    first.current = false;
    const portrait = aspect < 0.85;
    let offset: [number, number] = [0, 0];
    if (state.mode === "exterior") {
      // Three-quarter view of the parking-lot facade and the tower; on phones, crop the ends a little.
      const d = portrait ? fit(70, 50) : fit(118, 62) * 1.08;
      const dir = new THREE.Vector3(-0.42, 0.3, -0.86).normalize();
      void c.setLookAt(dir.x * d + 6, 20 + dir.y * d, dir.z * d, 6, 20, 0, animate);
    } else {
      const floor = floors.find((f) => f.id === state.floor)!;
      const e = floor.elevationFt;
      const room = state.mode === "room" && state.roomId ? roomById(state.roomId) : undefined;
      // Landscape: seen from the Gale St side, so it reads like the published plans (tower end on the left).
      // Portrait: seen from the SE end, so the building's long axis runs down the screen.
      const dir = portrait ? new THREE.Vector3(0.53, 0.84, 0.1).normalize() : new THREE.Vector3(-0.12, 0.84, 0.53).normalize();
      const across = (w: number, h: number) => (portrait ? [h, w] : [w, h]) as [number, number];
      if (room) {
        const [cx, cy] = labelPoint(room.polygon);
        const xs = room.polygon.map((p) => p[0]);
        const ys = room.polygon.map((p) => p[1]);
        const [hw, hh] = across(Math.max(20, (Math.max(...xs) - Math.min(...xs)) / 2 + 12), Math.max(16, (Math.max(...ys) - Math.min(...ys)) / 2 + 12));
        const d = fit(hw, hh) * 1.25;
        const t = toWorld([cx, cy], e + 1);
        void c.setLookAt(t.x + dir.x * d, t.y + dir.y * d, t.z + dir.z * d, t.x, t.y, t.z, animate);
        // Keep the room clear of the card: it sits on the right (380 px) on wide screens, at the bottom on phones.
        const visH = 2 * d * tanV;
        const visW = visH * aspect;
        offset = size.width >= 640 ? [(200 / size.width) * visW, 0] : [0, 0.3 * visH];
      } else {
        const [hw, hh] = across(L / 2 + 6, W / 2 + 10);
        const d = fit(hw, hh);
        void c.setLookAt(dir.x * d, e + dir.y * d, dir.z * d - 2, 0, e, -2, animate);
      }
    }
    void c.setFocalOffset(offset[0], offset[1], 0, animate);
    invalidate();
  }, [state.mode, state.floor, state.roomId, aspect, size.width, reducedMotion, invalidate]);

  // Slow turntable on the exterior until the visitor takes over (never with reduced motion).
  const spinning = state.mode === "exterior" && !reducedMotion && !interacted;
  useFrame((s, dt) => {
    if (!spinning || !ref.current) return;
    ref.current.rotate(dt * 0.05, 0, false);
    s.invalidate();
  });
  useEffect(() => {
    if (spinning) invalidate();
  }, [spinning, invalidate]);

  return <CameraControls ref={ref} makeDefault smoothTime={0.6} />;
}

/* ---------------------------------------------------------------- ground */

const Ground = memo(function Ground() {
  const geo = useMemo(() => ({ neighbours: buildNeighbours(), roads: buildRoads(), river: buildRiver(), ...buildParking() }), []);
  const mats = useMemo(() => {
    const asphalt = pavingTexture("#8d8e90", 21);
    const concrete = pavingTexture("#c9c6be", 22);
    concrete.repeat.set(1 / 30, 1 / 30);
    return {
      ground: new THREE.MeshStandardMaterial({ color: "#bdb9a8", roughness: 1 }),
      neighbours: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
      roads: new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.95 }),
      river: new THREE.MeshStandardMaterial({ color: "#8fa3a6", roughness: 0.35, metalness: 0.05 }),
      lot: new THREE.MeshStandardMaterial({ map: concrete, roughness: 0.9 }),
      stripes: new THREE.MeshBasicMaterial({ color: "#e0bd52" }),
    };
  }, []);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} material={mats.ground}>
        <planeGeometry args={[3600, 3600]} />
      </mesh>
      <mesh geometry={geo.river} material={mats.river} />
      <mesh geometry={geo.roads} material={mats.roads} />
      <mesh geometry={geo.lot} material={mats.lot} />
      <mesh geometry={geo.stripes} material={mats.stripes} />
      <mesh geometry={geo.neighbours} material={mats.neighbours} />
    </group>
  );
});

/* -------------------------------------------------------------- building */

function useBuildingMaterials() {
  return useMemo(() => {
    const red = brickTexture("red", 1);
    const buff = brickTexture("buff", 2);
    const black = new THREE.MeshStandardMaterial({ color: "#1d1f21", roughness: 0.6, metalness: 0.3 });
    return {
      red: new THREE.MeshStandardMaterial({ map: red, roughness: 0.95 }),
      buff: new THREE.MeshStandardMaterial({ map: buff, roughness: 0.95 }),
      trim: new THREE.MeshStandardMaterial({ color: "#3c3632", roughness: 0.9 }),
      roof: new THREE.MeshStandardMaterial({ color: "#77736c", roughness: 1 }),
      glass: new THREE.MeshStandardMaterial({ color: "#2b3236", roughness: 0.15, metalness: 0.6, emissive: "#6b4a22", emissiveIntensity: 0.18, side: THREE.DoubleSide }),
      frames: black,
      steel: black,
      patio: new THREE.MeshStandardMaterial({ color: "#b9b4aa", roughness: 0.85 }),
      hedge: new THREE.MeshStandardMaterial({ color: "#3f5a35", roughness: 1, flatShading: true }),
      monogram: new THREE.MeshStandardMaterial({ color: "#f2efe8", roughness: 0.3, metalness: 0.6 }),
    };
  }, []);
}

const Building = memo(function Building({
  mode,
  floorId,
  onEnter,
}: {
  mode: TourState["mode"];
  floorId: Floor["id"];
  onEnter: () => void;
}) {
  const mats = useBuildingMaterials();
  const geo = useMemo(
    () => ({
      storeys: STOREY_HEIGHTS_FT.map((_, i) => buildStorey(i)),
      low: STOREY_HEIGHTS_FT.map((_, i) => buildLowWalls(i)),
      trim: buildTrim(),
      roof: buildRoof(),
      tower: buildTowerTop(),
      towerCap: buildTowerCap(),
      fireEscape: buildFireEscape(),
      patio: buildPatio(),
      monogram: buildMonogram(),
      lamps: buildLamps(),
    }),
    [],
  );
  const signs = useMemo(() => {
    const top = ROOF_FT - 2.5;
    const bottom = storeyBase(1) + 1.5;
    const sign = ghostSignTexture(GHOST_SIGN, W / (top - bottom));
    return {
      sign: new THREE.MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.8 }),
      roundel: new THREE.MeshBasicMaterial({ map: roundelTexture(), transparent: true, depthWrite: false, toneMapped: false }),
      top,
      bottom,
    };
  }, []);

  const exterior = mode === "exterior";
  const cut = floors.findIndex((f) => f.id === floorId);
  const [, ty0, , ty1] = TOWER.rect;

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!exterior || e.delta > 6) return;
    e.stopPropagation();
    onEnter();
  };

  return (
    <group>
      {geo.storeys.map((s, i) => {
        const full = exterior || i < cut;
        const low = !exterior && i === cut;
        const wallMat = i === 0 ? mats.buff : mats.red;
        return (
          <group key={i}>
            <group visible={full}>
              <mesh geometry={s.wall} material={wallMat} />
              <mesh geometry={s.glass} material={mats.glass} />
              <mesh geometry={s.frames} material={mats.frames} />
            </group>
            <mesh visible={low} geometry={geo.low[i]} material={wallMat} />
          </group>
        );
      })}
      <mesh geometry={geo.trim.band} material={mats.trim} visible={exterior || cut >= 1} />
      <group visible={exterior}>
        <mesh geometry={geo.roof} material={mats.roof} />
        <mesh geometry={geo.trim.cornice} material={mats.trim} />
        <mesh geometry={geo.tower} material={mats.red} />
        <mesh geometry={geo.towerCap} material={mats.trim} />
        <mesh geometry={geo.monogram} material={mats.monogram} />
        <mesh geometry={geo.fireEscape} material={mats.steel} />
        {/* ghost sign on the NW end wall, and the IH roundel high on the tower */}
        <mesh position={[-L / 2 - 0.06, (signs.top + signs.bottom) / 2, 0]} rotation-y={-Math.PI / 2} material={signs.sign}>
          <planeGeometry args={[W - 3, signs.top - signs.bottom]} />
        </mesh>
        <mesh position={[-L / 2 - 0.06, TOWER.topFt - 6, wz((ty0 + ty1) / 2)]} rotation-y={-Math.PI / 2} material={signs.roundel}>
          <planeGeometry args={[9, 9]} />
        </mesh>
      </group>
      <mesh geometry={geo.patio.slab} material={mats.patio} />
      <mesh geometry={geo.patio.fence} material={mats.steel} />
      <mesh geometry={geo.patio.hedges} material={mats.hedge} />
      <mesh geometry={geo.lamps} material={mats.steel} visible={exterior} />
      {/* invisible hit box: tap the building to go inside */}
      {exterior && (
        <mesh
          position={BUILDING_BOUNDS.getCenter(new THREE.Vector3())}
          onClick={onClick}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "")}
        >
          <boxGeometry args={BUILDING_BOUNDS.getSize(new THREE.Vector3()).toArray()} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
});

/* -------------------------------------------------------------- interior */

function useInteriorMaterials(finish: Floor["floorFinish"]) {
  return useMemo(
    () => ({
      floor: new THREE.MeshStandardMaterial({ map: finish === "concrete" ? concreteTexture() : hardwoodTexture(), roughness: finish === "concrete" ? 0.35 : 0.6 }),
      partition: new THREE.MeshStandardMaterial({ map: brickTexture("white", 9), roughness: 0.95 }),
      plaster: new THREE.MeshStandardMaterial({ map: plainTexture("#efece6"), roughness: 0.9 }),
      timber: new THREE.MeshStandardMaterial({ map: plainTexture("#f3f0e9", 10, 4), roughness: 0.85 }),
      counter: new THREE.MeshStandardMaterial({ color: "#ece8df", roughness: 0.7 }),
      marble: new THREE.MeshStandardMaterial({ color: "#f4f2ee", roughness: 0.25, metalness: 0.05 }),
      stairs: new THREE.MeshStandardMaterial({ color: "#8d8a84", roughness: 0.9 }),
      brass: new THREE.MeshStandardMaterial({ color: "#a8834a", roughness: 0.35, metalness: 0.8, emissive: "#5c3a10", emissiveIntensity: 0.25 }),
    }),
    [finish],
  );
}

const Interior = memo(function Interior({
  floor,
  visible,
  selectedRoomId,
  onSelect,
  planOverlay,
}: {
  floor: Floor;
  visible: boolean;
  selectedRoomId: string | null;
  onSelect: (id: string) => void;
  planOverlay: boolean;
}) {
  const geo = useMemo(() => buildFloor(floor), [floor]);
  const mats = useInteriorMaterials(floor.floorFinish);
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <group visible={visible}>
      <mesh geometry={geo.slab} material={mats.floor} />
      <mesh geometry={geo.partitions} material={mats.partition} />
      <mesh geometry={geo.shafts} material={mats.plaster} />
      <mesh geometry={geo.counters} material={mats.counter} />
      <mesh geometry={geo.counterTops} material={mats.marble} />
      <mesh geometry={geo.stairs} material={mats.stairs} />
      <mesh geometry={geo.columns} material={mats.timber} />
      <mesh geometry={geo.chandeliers} material={mats.brass} />
      {visible &&
        floor.rooms.map((room) => (
          <RoomArea
            key={room.id}
            room={room}
            elevation={floor.elevationFt}
            hovered={hovered === room.id}
            selected={selectedRoomId === room.id}
            onHover={setHovered}
            onSelect={onSelect}
          />
        ))}
      {visible && planOverlay && <PlanOverlay floor={floor} />}
    </group>
  );
});

function RoomArea({
  room,
  elevation,
  hovered,
  selected,
  onHover,
  onSelect,
}: {
  room: Room;
  elevation: number;
  hovered: boolean;
  selected: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const geometry = useMemo(() => roomGeometry(room.polygon, elevation), [room.polygon, elevation]);
  const label = useMemo(() => labelPoint(room.polygon), [room.polygon]);
  const opacity = selected ? 0.32 : hovered ? 0.3 : 0;
  const showLabel = room.featured || hovered || selected;

  return (
    <group>
      <mesh
        geometry={geometry}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(room.id);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onHover(null);
          document.body.style.cursor = "";
        }}
        onClick={(e) => {
          if (e.delta > 6) return;
          e.stopPropagation();
          onSelect(room.id);
        }}
      >
        <meshBasicMaterial color={selected ? BURGUNDY : GOLD} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {showLabel && (
        <Html position={toWorld(label, elevation + (room.featured ? 9 : 4))} center zIndexRange={[20, 0]}>
          {room.featured ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => onSelect(room.id)}
              onPointerEnter={() => onHover(room.id)}
              onPointerLeave={() => onHover(null)}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 font-dm-sans text-[12px] uppercase tracking-[0.08em] shadow-[0_2px_8px_rgba(0,0,0,0.25)] ${
                selected ? "border-burgundy bg-burgundy text-white" : "border-white bg-white/95 text-black hover:bg-[#ecc63f]"
              }`}
            >
              {room.name}
            </button>
          ) : (
            <span className="pointer-events-none whitespace-nowrap rounded-full bg-black/70 px-2.5 py-1 font-dm-sans text-[11px] text-white">{room.name}</span>
          )}
        </Html>
      )}
    </group>
  );
}

/** Dev-only check: the published plan image laid over the 3D floor. */
function PlanOverlay({ floor }: { floor: Floor }) {
  const tex = useTexture(floor.planImage.src);
  const { widthFt: w, heightFt: h } = floor.planImage;
  return (
    <mesh position={[wx(w / 2), floor.elevationFt + 8.2, wz(h / 2)]} rotation-x={-Math.PI / 2} renderOrder={10}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex} transparent opacity={0.55} depthTest={false} toneMapped={false} />
    </mesh>
  );
}
