/**
 * EVEEVO City: a 3D, clickable town on the home page. Every building is a feature of the
 * app (cars, finance, Rebecca, charging, add-ons, protection, compare, petrol & diesel,
 * ChatGPT) and takes you to the same page as the menu. Built from primitives, no models.
 */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Html, Lightformer, OrbitControls, RoundedBox, Sparkles, Float, Trail } from "@react-three/drei";
import * as THREE from "three";
import { useLocation } from "wouter";

export type District = { key: string; label: string; sub: string; href: string; angle: number; color: string };

export const DISTRICTS: District[] = [
  { key: "cars", label: "EV Showroom", sub: "Find your next car", href: "/browse", angle: 0, color: "#9bcb90" },
  { key: "finance", label: "Finance Bank", sub: "Free finance check", href: "/finance-check", angle: 40, color: "#f6e05e" },
  { key: "rebecca", label: "Rebecca's Studio", sub: "AI search & reviews", href: "/lifestyle-search", angle: 80, color: "#4fc0b4" },
  { key: "charge", label: "Charging Hub", sub: "Home charger & card", href: "/smart/recharge", angle: 120, color: "#43cea2" },
  { key: "extras", label: "Test Drive Track", sub: "Try before you buy", href: "/smart/add-on-extras", angle: 160, color: "#feac5e" },
  { key: "protect", label: "Protection HQ", sub: "Warranty & insurance", href: "/smart/trusted-protection", angle: 200, color: "#3a7bd5" },
  { key: "compare", label: "Range Tower", sub: "Compare real range", href: "/compare", angle: 240, color: "#00d2ff" },
  { key: "petrol", label: "Petrol & Diesel", sub: "Not ready for EV yet", href: "/dealerclaw-cars", angle: 280, color: "#b4b4b4" },
  { key: "chatgpt", label: "EVEEVO in ChatGPT", sub: "Find cars in ChatGPT", href: "#chatgpt", angle: 320, color: "#c3e6b9" },
];

const RING = 7.2; // road radius
const PLOT = 10.2; // building ring radius
const rad = (d: number) => (d * Math.PI) / 180;

/** An original low-poly EV: extruded fastback profile, glass cabin, light bars. */
function EvCar({ color = "#9bcb90", scale = 1, glow = true }: { color?: string; scale?: number; glow?: boolean }) {
  const { body, cabin } = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-2.1, 0.25); s.lineTo(-2.15, 0.62); s.quadraticCurveTo(-2.1, 0.8, -1.8, 0.84);
    s.lineTo(1.7, 0.84); s.quadraticCurveTo(2.15, 0.78, 2.2, 0.5); s.lineTo(2.15, 0.25); s.closePath();
    const c = new THREE.Shape();
    c.moveTo(-1.55, 0.82);
    c.quadraticCurveTo(-1.2, 1.32, -0.2, 1.36); c.quadraticCurveTo(0.9, 1.33, 1.35, 0.82); c.closePath();
    const opt = (d: number) => ({ depth: d, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3, curveSegments: 18 });
    const b = new THREE.ExtrudeGeometry(s, opt(1.5)); b.translate(0, 0, -0.75);
    const k = new THREE.ExtrudeGeometry(c, opt(1.2)); k.translate(0, 0, -0.6);
    return { body: b, cabin: k };
  }, []);
  return (
    <group scale={scale}>
      <mesh geometry={body} castShadow>
        <meshPhysicalMaterial color={color} metalness={0.6} roughness={0.25} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <mesh geometry={cabin}>
        <meshPhysicalMaterial color="#12130e" metalness={0.2} roughness={0.05} transmission={0.2} transparent opacity={0.92} />
      </mesh>
      {[[-1.35, 0.82], [1.4, 0.82], [-1.35, -0.82], [1.4, -0.82]].map(([x, z], i) => (
        <group key={i} position={[x, 0.32, z]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh><cylinderGeometry args={[0.36, 0.36, 0.26, 24]} /><meshStandardMaterial color="#1b1c17" roughness={0.6} /></mesh>
          <mesh position={[0, z > 0 ? 0.14 : -0.14, 0]}><cylinderGeometry args={[0.22, 0.22, 0.02, 20]} /><meshStandardMaterial color="#c9ccc5" metalness={0.9} roughness={0.2} /></mesh>
        </group>
      ))}
      {glow && (
        <>
          <mesh position={[2.24, 0.55, 0]}><boxGeometry args={[0.04, 0.07, 1.3]} /><meshBasicMaterial color="#eafff0" toneMapped={false} /></mesh>
          <mesh position={[-2.2, 0.62, 0]}><boxGeometry args={[0.04, 0.06, 1.4]} /><meshBasicMaterial color="#ff3b3b" toneMapped={false} /></mesh>
        </>
      )}
    </group>
  );
}

/** Livery decal: EVEEVO and race number, drawn once to a canvas. */
function useLivery() {
  return useMemo(() => {
    const c = document.createElement("canvas"); c.width = 512; c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#12130e"; g.fillRect(0, 0, 512, 128);
    g.fillStyle = "#9bcb90"; g.fillRect(0, 100, 512, 10);
    g.font = "700 74px Rubik, Arial, sans-serif"; g.fillStyle = "#f4f6f2"; g.textBaseline = "middle";
    g.fillText("EVEEVO", 24, 54);
    g.fillStyle = "#9bcb90"; g.font = "800 80px Rubik, Arial, sans-serif"; g.fillText("07", 392, 56);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }, []);
}

/** Soft round shadow under the car. */
function useBlob() {
  return useMemo(() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, "rgba(0,0,0,0.7)"); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
}

/** A racing tyre: rounded sidewalls and a flat tread, from a lathe profile, plus a spoked rim. */
function RaceWheel({ r, w, spin }: { r: number; w: number; spin: React.MutableRefObject<number> }) {
  const tyre = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const rim = r * 0.62, cr = Math.min(w, r - rim) * 0.42;
    pts.push(new THREE.Vector2(rim, -w / 2));
    for (let i = 0; i <= 8; i++) { const t = -Math.PI / 2 + (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(r - cr + Math.cos(t) * cr, -w / 2 + cr + Math.sin(t) * cr)); }
    for (let i = 0; i <= 8; i++) { const t = (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(r - cr + Math.cos(t) * cr, w / 2 - cr + Math.sin(t) * cr)); }
    pts.push(new THREE.Vector2(rim, w / 2));
    return new THREE.LatheGeometry(pts, 48);
  }, [r, w]);
  const g = useRef<THREE.Group>(null);
  useFrame(() => { if (g.current) g.current.rotation.y = spin.current; });
  const rimR = r * 0.62;
  return (
    <group ref={g}>
      <mesh geometry={tyre}><meshStandardMaterial color="#151515" roughness={0.85} side={THREE.DoubleSide} /></mesh>
      {[w / 2 - 0.02, -w / 2 + 0.02].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r * 0.8, 0.012, 6, 48]} /><meshStandardMaterial color="#9bcb90" emissive="#4fc0b4" emissiveIntensity={0.4} /></mesh>
      ))}
      <mesh><cylinderGeometry args={[rimR, rimR, w * 0.86, 40, 1, true]} /><meshStandardMaterial color="#1c1d19" metalness={0.9} roughness={0.3} side={THREE.DoubleSide} /></mesh>
      {[1, -1].map((side) => (
        <group key={side} position={[0, side * w * 0.36, 0]}>
          <mesh><cylinderGeometry args={[rimR * 0.98, rimR * 0.98, 0.02, 40]} /><meshStandardMaterial color="#2a2b26" metalness={0.9} roughness={0.25} /></mesh>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[0, side * 0.012, 0]} rotation={[0, (k * 2 * Math.PI) / 5, 0]}>
              <boxGeometry args={[rimR * 1.7, 0.02, 0.05]} /><meshStandardMaterial color="#9bcb90" metalness={0.85} roughness={0.2} />
            </mesh>
          ))}
          <mesh position={[0, side * 0.02, 0]}><cylinderGeometry args={[0.05, 0.05, 0.03, 16]} /><meshStandardMaterial color="#c9ccc5" metalness={1} roughness={0.15} /></mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * An original electric single-seater (Formula-E style, not any real team's car):
 * rounded monocoque and nose, sidepods, halo, layered wings, suspension arms,
 * EVEEVO livery, spinning wheels, glowing electric strips and a flashing rear light.
 */
function RaceCar({ speed = 0 }: { speed?: number }) {
  const livery = useLivery();
  const blob = useBlob();
  const geo = useMemo(() => {
    // Monocoque: a lathe along the car's length, flattened into an oval section.
    const prof: [number, number][] = [[-1.95, 0.06], [-1.75, 0.16], [-1.4, 0.24], [-0.8, 0.3], [-0.2, 0.32], [0.4, 0.3], [0.9, 0.25], [1.5, 0.19], [2.1, 0.13], [2.5, 0.08], [2.66, 0.02]];
    const tub = new THREE.LatheGeometry(prof.map(([x, r]) => new THREE.Vector2(r, x)), 48);
    tub.rotateZ(-Math.PI / 2); tub.scale(1, 0.72, 1.05);
    // Shark fin on the engine cover.
    const f = new THREE.Shape(); f.moveTo(-0.15, 0); f.quadraticCurveTo(-0.6, 0.42, -1.45, 0.4); f.lineTo(-1.7, 0); f.closePath();
    const fin = new THREE.ExtrudeGeometry(f, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }); fin.translate(0, 0, -0.0125);
    // Halo: a tube that sweeps round the cockpit.
    const halo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.35, 0.56, 0.27), new THREE.Vector3(-0.1, 0.8, 0.26), new THREE.Vector3(0.3, 0.84, 0.12), new THREE.Vector3(0.42, 0.84, 0),
      new THREE.Vector3(0.3, 0.84, -0.12), new THREE.Vector3(-0.1, 0.8, -0.26), new THREE.Vector3(-0.35, 0.56, -0.27),
    ]), 48, 0.035, 10, false);
    return { tub, fin, halo };
  }, []);
  const spin = useRef(0);
  const rear = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }, dt) => {
    spin.current -= dt * speed;
    if (rear.current) rear.current.color.set(Math.sin(clock.getElapsedTime() * 12) > 0 ? "#ff2d2d" : "#3a0000");
  });
  const paint = <meshPhysicalMaterial color="#8fc684" metalness={0.65} roughness={0.18} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={1.4} />;
  const carbon = <meshPhysicalMaterial color="#121310" metalness={0.5} roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.2} />;
  const volt = <meshBasicMaterial color="#4fc0b4" toneMapped={false} />;
  const arm = (from: [number, number, number], to: [number, number, number], k: string) => {
    const A = new THREE.Vector3(...from), B = new THREE.Vector3(...to);
    const mid = A.clone().add(B).multiplyScalar(0.5), len = A.distanceTo(B);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return <mesh key={k} position={mid} quaternion={q}><cylinderGeometry args={[0.018, 0.018, len, 6]} />{carbon}</mesh>;
  };
  const FW = 1.62, RW = -1.38, FZ = 0.8, RZ = 0.82;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.01, 0]}><planeGeometry args={[5.4, 2.6]} /><meshBasicMaterial map={blob} transparent depthWrite={false} /></mesh>
      {/* body */}
      <mesh geometry={geo.tub} position={[0, 0.4, 0]}>{paint}</mesh>
      <mesh geometry={geo.fin} position={[0, 0.58, 0]}>{paint}</mesh>
      {[0.0135, -0.0135].map((z) => (
        <mesh key={z} position={[-0.95, 0.76, z * 1.02]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[0.9, 0.22]} /><meshBasicMaterial map={livery} transparent /></mesh>
      ))}
      {/* cockpit opening, driver */}
      <mesh position={[0.05, 0.6, 0]} scale={[0.55, 0.12, 0.24]}><sphereGeometry args={[1, 24, 12]} /><meshStandardMaterial color="#050505" roughness={0.6} /></mesh>
      <mesh position={[-0.05, 0.72, 0]}><sphereGeometry args={[0.15, 24, 18]} /><meshPhysicalMaterial color="#f4f6f2" metalness={0.2} roughness={0.12} clearcoat={1} /></mesh>
      <mesh position={[0.06, 0.74, 0]} scale={[0.6, 0.45, 1]}><sphereGeometry args={[0.13, 20, 12, -Math.PI / 2, Math.PI]} /><meshPhysicalMaterial color="#1a3a2a" metalness={0.9} roughness={0.05} /></mesh>
      <mesh geometry={geo.halo}>{carbon}</mesh>
      {/* sidepods with livery and electric strips */}
      {[1, -1].map((side) => (
        <group key={side} position={[-0.5, 0.32, side * 0.46]}>
          <RoundedBox args={[1.6, 0.3, 0.36]} radius={0.12} smoothness={4}>{paint}</RoundedBox>
          <mesh position={[0.05, 0.02, side * 0.183]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[1.1, 0.24]} /><meshBasicMaterial map={livery} /></mesh>
          <mesh position={[0.05, -0.12, side * 0.17]}><boxGeometry args={[1.4, 0.025, 0.02]} />{volt}</mesh>
        </group>
      ))}
      {/* floor and diffuser */}
      <RoundedBox args={[3.9, 0.05, 1.3]} radius={0.02} position={[0.1, 0.12, 0]}>{carbon}</RoundedBox>
      <mesh position={[-1.95, 0.2, 0]} rotation={[0, 0, -0.35]}><boxGeometry args={[0.3, 0.03, 1.1]} />{carbon}</mesh>
      {/* front wing: three elements and endplates */}
      {[[0, 0.1, 0.5], [0.13, 0.15, 0.36], [0.22, 0.2, 0.26]].map(([dx, y, d], i) => (
        <mesh key={i} position={[2.4 - dx, y, 0]} rotation={[0, 0, 0.12 + i * 0.1]}><boxGeometry args={[d, 0.025, 1.9 - i * 0.08]} />{i === 0 ? carbon : paint}</mesh>
      ))}
      {[0.96, -0.96].map((z) => <RoundedBox key={z} args={[0.6, 0.2, 0.025]} radius={0.01} position={[2.3, 0.18, z]}>{carbon}</RoundedBox>)}
      {[0.12, -0.12].map((z) => <mesh key={z} position={[2.35, 0.22, z]}><boxGeometry args={[0.18, 0.18, 0.02]} />{carbon}</mesh>)}
      {/* rear wing: main plane, flap, endplates, swan neck */}
      <mesh position={[-1.9, 0.98, 0]} rotation={[0, 0, 0.1]}><boxGeometry args={[0.42, 0.035, 1.3]} />{carbon}</mesh>
      <mesh position={[-1.8, 1.07, 0]} rotation={[0, 0, 0.35]}><boxGeometry args={[0.22, 0.025, 1.3]} />{paint}</mesh>
      {[0.66, -0.66].map((z) => <RoundedBox key={z} args={[0.62, 0.42, 0.025]} radius={0.01} position={[-1.88, 0.9, z]}>{carbon}</RoundedBox>)}
      {[0.66, -0.66].map((z) => <mesh key={`l${z}`} position={[-1.62, 1.0, z * 1.02]}><boxGeometry args={[0.04, 0.2, 0.01]} />{volt}</mesh>)}
      {arm([-1.5, 0.55, 0], [-1.85, 0.98, 0], "swan")}
      {/* suspension arms */}
      {[1, -1].flatMap((sd) => [
        arm([1.25, 0.45, sd * 0.12], [FW, 0.33, sd * (FZ - 0.12)], `fu${sd}`), arm([1.75, 0.3, sd * 0.1], [FW, 0.3, sd * (FZ - 0.12)], `fl${sd}`),
        arm([-1.0, 0.45, sd * 0.25], [RW, 0.36, sd * (RZ - 0.16)], `ru${sd}`), arm([-1.7, 0.3, sd * 0.2], [RW, 0.32, sd * (RZ - 0.16)], `rl${sd}`),
      ])}
      {/* wheels */}
      {([[FW, FZ, 0.3, 0.27], [FW, -FZ, 0.3, 0.27], [RW, RZ, 0.34, 0.36], [RW, -RZ, 0.34, 0.36]] as const).map(([x, z, r, w]) => (
        <group key={`${x}${z}`} position={[x, r, z]} rotation={[Math.PI / 2, 0, 0]}><RaceWheel r={r} w={w} spin={spin} /></group>
      ))}
      {/* flashing rear light and nose light */}
      <mesh position={[-1.97, 0.42, 0]}><boxGeometry args={[0.03, 0.08, 0.18]} /><meshBasicMaterial ref={rear} color="#ff2d2d" toneMapped={false} /></mesh>
      <mesh position={[2.0, 0.43, 0]}><boxGeometry args={[0.3, 0.012, 0.05]} />{volt}</mesh>
    </group>
  );
}

const LAP_SECONDS = 26;

/** The race car lapping the circuit, its electric light trail, the "now passing" signal and the follow camera. */
function RaceLoop({ follow, onPassing }: { follow: boolean; onPassing: (key: string | null) => void }) {
  const car = useRef<THREE.Group>(null);
  const last = useRef<string | null>(null);
  const look = useRef(new THREE.Vector3());
  const angle = useRef(Math.PI * 0.5);
  useFrame(({ camera }, dt) => {
    angle.current += (dt * Math.PI * 2) / LAP_SECONDS;
    const a = angle.current;
    if (car.current) {
      car.current.position.set(Math.cos(a) * RING, 0.02, Math.sin(a) * RING);
      car.current.rotation.y = -a - Math.PI / 2;
    }
    const deg = ((a * 180) / Math.PI) % 360;
    const near = DISTRICTS.find((d) => Math.abs(((d.angle - deg + 540) % 360) - 180) < 17)?.key ?? null;
    if (near !== last.current) { last.current = near; onPassing(near); }
    if (follow) {
      // Ride inside the circuit, just behind the car, looking out past it at the buildings.
      const ca = a - 0.75;
      const want = new THREE.Vector3(Math.cos(ca) * 1.2, 4.6, Math.sin(ca) * 1.2);
      camera.position.lerp(want, Math.min(1, dt * 3));
      const tgt = new THREE.Vector3(Math.cos(a + 0.08) * (RING + 1.8), 0.9, Math.sin(a + 0.08) * (RING + 1.8));
      look.current.lerp(tgt, Math.min(1, dt * 3));
      camera.lookAt(look.current);
    }
  });
  return (
    <group ref={car}>
      <group scale={0.5}><RaceCar speed={(2 * Math.PI * RING) / LAP_SECONDS / 0.16} /></group>
      <Trail width={1.1} length={7} color="#9bcb90" attenuation={(w) => w * w}>
        <mesh position={[-0.8, 0.25, 0]}><sphereGeometry args={[0.02]} /><meshBasicMaterial color="#9bcb90" /></mesh>
      </Trail>
    </group>
  );
}

/** Cars driving the ring road. */
function Traffic() {
  const cars = useMemo(() => [
    { c: "#9bcb90", o: 0, sp: 0.16, lane: RING - 0.55 },
    { c: "#f4f6f2", o: 2.1, sp: 0.16, lane: RING - 0.55 },
    { c: "#2a9d8f", o: 4.2, sp: 0.16, lane: RING - 0.55 },
    { c: "#5c927a", o: 1.0, sp: -0.12, lane: RING + 0.55 },
    { c: "#3a7bd5", o: 3.9, sp: -0.12, lane: RING + 0.55 },
  ], []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    cars.forEach((car, i) => {
      const g = refs.current[i]; if (!g) return;
      const a = car.o + t * car.sp;
      g.position.set(Math.cos(a) * car.lane, 0.02, Math.sin(a) * car.lane);
      g.rotation.y = -a + (car.sp > 0 ? -Math.PI / 2 : Math.PI / 2);
    });
  });
  return <>{cars.map((car, i) => <group key={i} ref={(r) => { refs.current[i] = r; }}><EvCar color={car.c} scale={0.32} /></group>)}</>;
}

function Turbine({ position }: { position: [number, number, number] }) {
  const blades = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (blades.current) blades.current.rotation.z += d * 1.4; });
  return (
    <group position={position}>
      <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.05, 0.09, 3.2, 8]} /><meshStandardMaterial color="#f4f6f2" /></mesh>
      <group ref={blades} position={[0, 3.2, 0.12]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * 2 * Math.PI) / 3]} position={[0, 0, 0]}>
            <boxGeometry args={[0.08, 1.5, 0.02]} />
            <meshStandardMaterial color="#f4f6f2" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Tree({ position, s = 1 }: { position: [number, number, number]; s?: number }) {
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.05, 0.07, 0.5, 6]} /><meshStandardMaterial color="#5a4632" /></mesh>
      <mesh position={[0, 0.8, 0]} castShadow><coneGeometry args={[0.35, 0.9, 7]} /><meshStandardMaterial color="#5c927a" flatShading /></mesh>
      <mesh position={[0, 1.15, 0]}><coneGeometry args={[0.25, 0.6, 7]} /><meshStandardMaterial color="#7fb878" flatShading /></mesh>
    </group>
  );
}

/** One building per district; each has its own silhouette. */
function Building({ d, hovered }: { d: District; hovered: boolean }) {
  const glow = <meshStandardMaterial color={d.color} emissive={d.color} emissiveIntensity={hovered ? 1.4 : 0.55} toneMapped={false} />;
  const wall = <meshStandardMaterial color="#f4f6f2" roughness={0.4} />;
  const dark = <meshStandardMaterial color="#1f2a22" roughness={0.3} metalness={0.4} />;
  switch (d.key) {
    case "cars": return (
      <group>
        <RoundedBox args={[2.6, 1.3, 1.8]} radius={0.12} position={[0, 0.65, 0]}><meshPhysicalMaterial color="#cfe9d4" transmission={0.6} roughness={0.05} thickness={0.4} transparent opacity={0.55} /></RoundedBox>
        <mesh position={[0, 1.36, 0]}><boxGeometry args={[2.8, 0.1, 2]} />{glow}</mesh>
        <group position={[0, 0.05, 0]} rotation={[0, 0.6, 0]}><EvCar color="#9bcb90" scale={0.38} /></group>
      </group>
    );
    case "finance": return (
      <group>
        <mesh position={[0, 0.15, 0]}><boxGeometry args={[2.2, 0.3, 1.6]} />{wall}</mesh>
        {[-0.8, -0.27, 0.27, 0.8].map((x) => <mesh key={x} position={[x, 0.9, 0.6]}><cylinderGeometry args={[0.1, 0.1, 1.2, 12]} />{wall}</mesh>)}
        <mesh position={[0, 0.9, -0.1]}><boxGeometry args={[1.9, 1.2, 1.1]} />{wall}</mesh>
        <mesh position={[0, 1.75, 0.1]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[1.6, 0.6, 4]} />{wall}</mesh>
        <Float speed={3} floatIntensity={0.6}><mesh position={[0, 2.6, 0.1]}><torusGeometry args={[0.32, 0.08, 12, 32]} />{glow}</mesh></Float>
      </group>
    );
    case "rebecca": return (
      <group>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.9, 1.05, 1.8, 6]} /><meshStandardMaterial color="#e6f6f3" /></mesh>
        <mesh position={[0, 2.05, 0]}><sphereGeometry args={[0.75, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#4fc0b4" transmission={0.4} roughness={0.1} transparent opacity={0.8} /></mesh>
        <Float speed={2} floatIntensity={0.8}><mesh position={[0, 3.0, 0]}><icosahedronGeometry args={[0.28, 1]} />{glow}</mesh></Float>
      </group>
    );
    case "charge": return (
      <group>
        <mesh position={[0, 0.05, 0]}><boxGeometry args={[2.6, 0.1, 1.6]} />{dark}</mesh>
        <mesh position={[0, 1.4, 0]}><boxGeometry args={[2.8, 0.08, 1.8]} /><meshStandardMaterial color="#1e3a5f" metalness={0.5} roughness={0.2} /></mesh>
        {[-1.2, 1.2].map((x) => <mesh key={x} position={[x, 0.72, 0]}><boxGeometry args={[0.08, 1.3, 0.08]} />{wall}</mesh>)}
        {[-0.6, 0, 0.6].map((x) => (
          <group key={x} position={[x, 0, -0.4]}>
            <RoundedBox args={[0.3, 0.9, 0.22]} radius={0.06} position={[0, 0.5, 0]}><meshStandardMaterial color="#f4f6f2" /></RoundedBox>
            <mesh position={[0, 0.75, 0.12]}><boxGeometry args={[0.18, 0.18, 0.02]} />{glow}</mesh>
          </group>
        ))}
      </group>
    );
    case "extras": return (
      <group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><torusGeometry args={[0.95, 0.22, 8, 40]} />{dark}</mesh>
        <mesh position={[0, 0.9, -1.15]}><boxGeometry args={[1.8, 0.5, 0.1]} />{glow}</mesh>
        <mesh position={[-0.85, 0.45, -1.15]}><boxGeometry args={[0.08, 0.9, 0.08]} />{wall}</mesh>
        <mesh position={[0.85, 0.45, -1.15]}><boxGeometry args={[0.08, 0.9, 0.08]} />{wall}</mesh>
      </group>
    );
    case "protect": return (
      <group>
        <mesh position={[0, 1.1, 0]}><boxGeometry args={[1.4, 2.2, 1.4]} />{wall}</mesh>
        <Float speed={2} floatIntensity={0.5} rotationIntensity={0.4}>
          <mesh position={[0, 2.85, 0]} scale={[1, 1.15, 0.35]}><sphereGeometry args={[0.45, 20, 16]} />{glow}</mesh>
        </Float>
        {[0.5, 1.1, 1.7].map((y) => <mesh key={y} position={[0, y, 0.71]}><boxGeometry args={[1.0, 0.18, 0.02]} /><meshStandardMaterial color="#9fc3ec" emissive="#3a7bd5" emissiveIntensity={0.3} /></mesh>)}
      </group>
    );
    case "compare": return (
      <group>
        {[[-0.5, 1.4], [0, 2.4], [0.5, 3.2]].map(([x, h], i) => (
          <mesh key={i} position={[x, h / 2, 0]}><boxGeometry args={[0.42, h, 0.42]} />
            <meshStandardMaterial color={["#3a7bd5", "#9bcb90", "#feac5e"][i]} emissive={["#3a7bd5", "#9bcb90", "#feac5e"][i]} emissiveIntensity={hovered ? 0.9 : 0.35} toneMapped={false} />
          </mesh>
        ))}
      </group>
    );
    case "petrol": return (
      <group>
        <mesh position={[0, 0.45, -0.3]}><boxGeometry args={[2, 0.9, 1]} /><meshStandardMaterial color="#d9d9d6" /></mesh>
        <mesh position={[0, 1.15, 0.2]}><boxGeometry args={[2.3, 0.1, 1.6]} /><meshStandardMaterial color="#30302e" /></mesh>
        {[-0.5, 0.5].map((x) => <mesh key={x} position={[x, 0.5, 0.55]}><boxGeometry args={[0.25, 1, 0.2]} />{glow}</mesh>)}
      </group>
    );
    default: return ( // chatgpt portal
      <group>
        <Float speed={2.5} rotationIntensity={0.6} floatIntensity={0.6}>
          <mesh position={[0, 1.5, 0]}><torusKnotGeometry args={[0.55, 0.16, 120, 16]} /><meshPhysicalMaterial color="#c3e6b9" emissive="#5c927a" emissiveIntensity={hovered ? 1 : 0.4} metalness={0.3} roughness={0.15} /></mesh>
        </Float>
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.9, 1, 0.2, 32]} />{dark}</mesh>
      </group>
    );
  }
}

function Plot({ d, onGo, active, setActive, passing, labels }: { d: District; onGo: (d: District) => void; active: string | null; setActive: (k: string | null) => void; passing: boolean; labels: boolean }) {
  const g = useRef<THREE.Group>(null);
  const hovered = active === d.key || passing;
  const a = rad(d.angle);
  useFrame((_, dt) => {
    if (!g.current) return;
    const target = hovered ? 0.35 : 0;
    g.current.position.y += (target - g.current.position.y) * Math.min(1, dt * 8);
  });
  const over = (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setActive(d.key); document.body.style.cursor = "pointer"; };
  const out = () => { setActive(null); document.body.style.cursor = ""; };
  return (
    <group position={[Math.cos(a) * PLOT, 0, Math.sin(a) * PLOT]} rotation={[0, -a - Math.PI / 2, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, 0]}>
        <circleGeometry args={[1.75, 40]} />
        <meshStandardMaterial color={hovered ? d.color : "#2c4a35"} emissive={d.color} emissiveIntensity={hovered ? 0.5 : 0.08} />
      </mesh>
      <group ref={g} onPointerOver={over} onPointerOut={out} onClick={(e) => { e.stopPropagation(); onGo(d); }}>
        <Building d={d} hovered={hovered} />
      </group>
      {labels && <Html position={[0, 3.7, 0]} center distanceFactor={20} zIndexRange={[20, 0]} style={{ fontFamily: "Rubik, system-ui, sans-serif" }}>
        <button
          onClick={() => onGo(d)} onMouseEnter={() => setActive(d.key)} onMouseLeave={() => setActive(null)}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 text-left shadow-lg backdrop-blur transition-all ${hovered ? "scale-110 bg-white text-[#12130e]" : "bg-[#12130e]/70 text-white ring-1 ring-white/20"}`}
        >
          <span className="block text-sm font-semibold leading-tight">{d.label}</span>
          <span className={`block text-[11px] leading-tight ${hovered ? "text-[#5c927a]" : "text-white/70"}`}>{d.sub}</span>
        </button>
      </Html>}
    </group>
  );
}

/** Chequered start/finish line with an EVEEVO gantry over the track. */
function StartLine() {
  const a = Math.PI * 0.5 - 0.35; // just before where the car starts
  const squares = [];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) squares.push([RING - 1.1 + i * 0.2 + 0.1, j * 0.2 - 0.1, (i + j) % 2] as const);
  return (
    <group rotation={[0, -a, 0]}>
      {squares.map(([r, t, c], k) => (
        <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[r, 0.015, t]}><planeGeometry args={[0.2, 0.2]} /><meshBasicMaterial color={c ? "#12130e" : "#f4f6f2"} /></mesh>
      ))}
      {[RING - 1.55, RING + 1.55].map((r) => <mesh key={r} position={[r, 1.1, 0]}><boxGeometry args={[0.12, 2.2, 0.12]} /><meshStandardMaterial color="#30302e" /></mesh>)}
      <mesh position={[RING, 2.25, 0]}><boxGeometry args={[3.3, 0.36, 0.16]} /><meshStandardMaterial color="#12130e" /></mesh>
      <mesh position={[RING, 2.25, 0.085]}><boxGeometry args={[3.1, 0.2, 0.01]} /><meshBasicMaterial color="#9bcb90" toneMapped={false} /></mesh>
      <mesh position={[RING, 2.25, -0.085]}><boxGeometry args={[3.1, 0.2, 0.01]} /><meshBasicMaterial color="#9bcb90" toneMapped={false} /></mesh>
    </group>
  );
}

function Island() {
  const dashes = useMemo(() => Array.from({ length: 72 }, (_, i) => (i / 72) * Math.PI * 2), []);
  const trees = useMemo(() => {
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + 0.07;
      const r = 12.6 + (i % 3) * 0.7;
      out.push([Math.cos(a) * r, 0, Math.sin(a) * r, 0.8 + ((i * 37) % 10) / 20]);
    }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; out.push([Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6, 0.7]); }
    return out;
  }, []);
  return (
    <group>
      <mesh position={[0, -0.62, 0]}><cylinderGeometry args={[14.6, 13.6, 1.2, 64]} /><meshStandardMaterial color="#12130e" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[14.6, 64]} /><meshStandardMaterial color="#3f6e4f" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}><ringGeometry args={[RING - 1.2, RING + 1.2, 96]} /><meshStandardMaterial color="#26272a" roughness={0.9} /></mesh>
      {/* red and white racing kerbs */}
      {dashes.map((a, i) => [RING + 1.28, RING - 1.28].map((r) => (
        <mesh key={`${i}-${r}`} rotation={[-Math.PI / 2, 0, -a]} position={[Math.cos(a) * r, 0.014, Math.sin(a) * r]}>
          <planeGeometry args={[0.22, (2 * Math.PI * r) / dashes.length + 0.01]} /><meshStandardMaterial color={i % 2 ? "#f4f6f2" : "#d81721"} />
        </mesh>
      )))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}><ringGeometry args={[RING + 1.08, RING + 1.13, 120]} /><meshBasicMaterial color="#f4f6f2" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}><ringGeometry args={[RING - 1.13, RING - 1.08, 120]} /><meshBasicMaterial color="#f4f6f2" /></mesh>
      {/* glowing outer edge */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 0]}><ringGeometry args={[RING + 1.4, RING + 1.47, 120]} /><meshBasicMaterial color="#9bcb90" toneMapped={false} /></mesh>
      <StartLine />
      {trees.map(([x, y, z, s], i) => <Tree key={i} position={[x, y, z]} s={s} />)}
      {[[-4.2, 0, -12.6], [0.2, 0, -13.4], [4.4, 0, -12.4]].map((p, i) => <Turbine key={i} position={p as [number, number, number]} />)}
    </group>
  );
}

/** Infield: the five SMART orbs circling a glowing pad. */
function Plaza() {
  const turn = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (turn.current) turn.current.rotation.y += d * 0.25; });
  return (
    <group>
      <mesh position={[0, 0.08, 0]}><cylinderGeometry args={[3.6, 3.7, 0.16, 64]} /><meshStandardMaterial color="#1b2a20" metalness={0.5} roughness={0.3} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.17, 0]}><ringGeometry args={[3.4, 3.55, 64]} /><meshBasicMaterial color="#9bcb90" toneMapped={false} /></mesh>
      <group ref={turn} position={[0, 0.17, 0]}>
        {["S", "M", "A", "R", "T"].map((l, i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <Float key={l} speed={2} floatIntensity={0.8}>
              <mesh position={[Math.cos(a) * 2, 1.3, Math.sin(a) * 2]}>
                <sphereGeometry args={[0.42, 32, 24]} />
                <meshPhysicalMaterial color="#9bcb90" emissive="#5c927a" emissiveIntensity={0.5} roughness={0.15} clearcoat={1} />
              </mesh>
              <Html position={[Math.cos(a) * 2, 1.3, Math.sin(a) * 2]} center distanceFactor={16} zIndexRange={[10, 0]} style={{ pointerEvents: "none", fontFamily: "Rubik, system-ui, sans-serif" }}>
                <span className="text-lg font-bold text-white">{l}</span>
              </Html>
            </Float>
          );
        })}
      </group>
      <Sparkles count={40} scale={[6, 3, 6]} position={[0, 1.6, 0]} size={3} speed={0.4} color="#c3e6b9" />
    </group>
  );
}

/** Back to the overview when leaving race view. */
function OverviewCamera({ follow, narrow }: { follow: boolean; narrow: boolean }) {
  const { camera } = useThree();
  useEffect(() => {
    if (follow) return;
    camera.position.set(0, 17, narrow ? 25 : 27);
    camera.lookAt(0, 0, 0);
  }, [follow, narrow, camera]);
  return null;
}

/** On phones the world turns by itself (no drag, so the page still scrolls). */
function Turntable({ spin, paused, children }: { spin: boolean; paused: boolean; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (g.current && spin && !paused) g.current.rotation.y += d * 0.08; });
  return <group ref={g}>{children}</group>;
}

function Scene({ onGo, active, setActive, autoRotate, touch, follow, passing, onPassing }: { onGo: (d: District) => void; active: string | null; setActive: (k: string | null) => void; autoRotate: boolean; touch: boolean; follow: boolean; passing: string | null; onPassing: (k: string | null) => void }) {
  return (
    <>
      <color attach="background" args={["#0d1f14"]} />
      <fog attach="fog" args={["#0d1f14", 26, 52]} />
      <hemisphereLight args={["#e9f7e4", "#12130e", 0.9]} />
      {/* Reflections for the paint, made from light panels in code (nothing downloaded). */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 3, 1]} color="#ffffff" />
        <Lightformer intensity={1.5} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} color="#c3e6b9" />
        <Lightformer intensity={1.5} position={[6, 2, -3]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} color="#4fc0b4" />
        <Lightformer form="ring" intensity={2} position={[0, 3, -8]} scale={3} color="#ffffff" />
      </Environment>
      <directionalLight position={[10, 16, 8]} intensity={1.6} />
      <pointLight position={[0, 4, 0]} intensity={18} color="#9bcb90" distance={14} />
      <Turntable spin={touch && autoRotate && !follow} paused={!!active}>
        <Island />
        <Plaza />
        <RaceLoop follow={follow} onPassing={onPassing} />
        {DISTRICTS.map((d) => <Plot key={d.key} d={d} onGo={onGo} active={active} setActive={setActive} passing={passing === d.key} labels={!follow} />)}
      </Turntable>
      <ContactShadows position={[0, 0.19, 0]} opacity={0.6} scale={9} resolution={1024} blur={2} far={3} />
      <OverviewCamera follow={follow} narrow={touch} />
      {!touch && !follow && <OrbitControls
        enablePan={false} minDistance={14} maxDistance={48} minPolarAngle={0.5} maxPolarAngle={1.25}
        autoRotate={autoRotate && !active} autoRotateSpeed={0.55} enableDamping makeDefault
      />}
    </>
  );
}

export default function EvCity({ className = "" }: { className?: string }) {
  const [, setLocation] = useLocation();
  const [active, setActive] = useState<string | null>(null);
  const [passing, setPassing] = useState<string | null>(null);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const narrow = typeof window !== "undefined" && window.innerWidth < 640;
  const [follow, setFollow] = useState(!reduced);
  const now = DISTRICTS.find((d) => d.key === passing);
  const onGo = (d: District) => {
    document.body.style.cursor = "";
    if (d.href.startsWith("#")) document.querySelector(d.href)?.scrollIntoView({ behavior: "smooth" });
    else setLocation(d.href);
  };
  return (
    <div className={className}>
      <div className="absolute right-3 top-3 z-20 flex gap-1 rounded-full bg-black/45 p-1 text-xs text-white backdrop-blur">
        <button onClick={() => setFollow(true)} className={`rounded-full px-3 py-1.5 font-semibold transition ${follow ? "bg-[#9bcb90] text-[#12130e]" : "hover:bg-white/15"}`}>Race view</button>
        <button onClick={() => setFollow(false)} className={`rounded-full px-3 py-1.5 font-semibold transition ${!follow ? "bg-[#9bcb90] text-[#12130e]" : "hover:bg-white/15"}`}>Explore</button>
      </div>
      {follow && now && (
        <button onClick={() => onGo(now)} className="absolute left-1/2 top-14 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-white/95 px-4 py-2 text-[#12130e] shadow-xl transition hover:scale-105">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full" style={{ background: now.color }} />
          <span className="text-xs uppercase tracking-wider text-[#6b6b68]">Now passing</span>
          <span className="font-semibold">{now.label}</span>
          <span className="text-[#5c927a]">→</span>
        </button>
      )}
      <Canvas
        dpr={[1, 1.75]} camera={{ position: narrow ? [0, 17, 25] : [0, 17, 27], fov: narrow ? 50 : 40 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        frameloop={reduced ? "demand" : "always"}
        onPointerMissed={() => setActive(null)}
        style={{ touchAction: narrow ? "pan-y" : "none" }}
      >
        <Suspense fallback={null}>
          <Scene onGo={onGo} active={active} setActive={setActive} autoRotate={!reduced} touch={narrow} follow={follow} passing={passing} onPassing={setPassing} />
        </Suspense>
      </Canvas>
    </div>
  );
}
