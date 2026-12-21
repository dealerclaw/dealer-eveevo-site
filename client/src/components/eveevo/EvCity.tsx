/**
 * EVEEVO City: a 3D, clickable town on the home page. Every building is a feature of the
 * app (cars, finance, Rebecca, charging, add-ons, protection, compare, petrol & diesel,
 * ChatGPT) and takes you to the same page as the menu. Built from primitives, no models.
 */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ASSISTANT as A } from "@/lib/assistant";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { EffectComposer, Bloom, N8AO, Vignette, ToneMapping, SMAA, TiltShift2 } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Cloud, Clouds, MeshReflectorMaterial, ContactShadows, Environment, Html, Lightformer, OrbitControls, RoundedBox, Sparkles, Float, Trail } from "@react-three/drei";
import * as THREE from "three";
import { useLocation } from "wouter";

export type District = { key: string; label: string; sub: string; href: string; angle: number; color: string };

export const DISTRICTS: District[] = [
  { key: "cars", label: "EV Showroom", sub: "Find your next car", href: "/browse", angle: 0, color: "#9bcb90" },
  { key: "finance", label: "Finance Bank", sub: "Get pre-approved", href: "/finance", angle: 40, color: "#f6e05e" },
  { key: "rebecca", label: A.studio, sub: "AI search & reviews", href: "/lifestyle-search", angle: 80, color: "#4fc0b4" },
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

/** Canvas textures, made once in code (nothing downloaded). */
const texCache = new Map<string, THREE.Texture>();
function canvasTex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  let t = texCache.get(key);
  if (!t) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d")!);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    texCache.set(key, t);
  }
  return t;
}
/** Glass facade: mullion grid with a mix of warm-lit and dark panes. */
function facade(key: string, cols: number, rows: number, tint = "#5f8296") {
  return canvasTex(`f-${key}`, 256, 256, (g) => {
    g.fillStyle = "#8d9497"; g.fillRect(0, 0, 256, 256);
    const cw = 256 / cols, rh = 256 / rows;
    let n = key.length * 7;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      n = (n * 9301 + 49297) % 233280; const lit = n / 233280 > 0.72;
      const gr = g.createLinearGradient(0, y * rh, 0, (y + 1) * rh);
      gr.addColorStop(0, lit ? "#ffe9b0" : tint); gr.addColorStop(1, lit ? "#f2c66d" : "#22394a");
      g.fillStyle = gr; g.fillRect(x * cw + 1.5, y * rh + 2, cw - 3, rh - 4);
    }
  });
}
function sign(text: string, color: string) {
  return canvasTex(`s-${text}`, 512, 128, (g) => {
    g.fillStyle = "#12130e"; g.fillRect(0, 0, 512, 128);
    g.fillStyle = color; g.fillRect(0, 112, 512, 16);
    g.font = "700 60px Rubik, Arial, sans-serif"; g.fillStyle = "#f4f6f2"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text.toUpperCase(), 256, 58, 480);
  });
}
const grassTex = () => canvasTex("grass", 256, 256, (g) => {
  g.fillStyle = "#3f7a46"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { g.fillStyle = ["#356b3c", "#4a8a50", "#44804a", "#5a9a55"][i % 4]; g.fillRect((i * 7919) % 256, (i * 104729) % 256, 2, 3); }
}, [18, 18]);
const asphaltTex = () => canvasTex("asphalt", 256, 256, (g) => {
  g.fillStyle = "#2a2b2d"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = 30 + ((i * 7919) % 30); g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect((i * 104729) % 256, (i * 1299709) % 256, 1.5, 1.5); }
}, [10, 10]);
const paveTex = () => canvasTex("pave", 128, 128, (g) => {
  g.fillStyle = "#b9bbb4"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#9a9c95"; g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); }
}, [3, 3]);

function Turbine({ position }: { position: [number, number, number] }) {
  const blades = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (blades.current) blades.current.rotation.z += d * 1.1; });
  const white = <meshStandardMaterial color="#eef0ec" roughness={0.35} />;
  return (
    <group position={position} scale={1.25}>
      <mesh position={[0, 1.7, 0]}><cylinderGeometry args={[0.04, 0.1, 3.4, 16]} />{white}</mesh>
      <RoundedBox args={[0.18, 0.16, 0.42]} radius={0.06} position={[0, 3.42, 0]}>{white}</RoundedBox>
      <group ref={blades} position={[0, 3.42, 0.24]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.07, 0.16, 16]} />{white}</mesh>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, 0, (i * 2 * Math.PI) / 3]}>
            <mesh position={[0, 0.85, 0]} scale={[1, 1, 0.25]}><cylinderGeometry args={[0.015, 0.06, 1.6, 8]} />{white}</mesh>
          </group>
        ))}
      </group>
      <mesh position={[0, 3.52, -0.1]}><sphereGeometry args={[0.025]} /><meshBasicMaterial color="#ff3030" toneMapped={false} /></mesh>
    </group>
  );
}

/** Pine or broadleaf, with several leaf clumps and a little colour variation. */
function Tree({ position, s = 1, kind = 0 }: { position: [number, number, number]; s?: number; kind?: number }) {
  return <group position={position}><Sway seed={position[0] * 3.1 + position[2]}><TreeShape position={[0, 0, 0]} s={s} kind={kind} /></Sway></group>;
}
function Sway({ seed, children }: { seed: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (g.current) { const t = clock.getElapsedTime(); g.current.rotation.z = Math.sin(t * 1.3 + seed) * 0.025; g.current.rotation.x = Math.cos(t * 1.1 + seed) * 0.015; } });
  return <group ref={g}>{children}</group>;
}
function TreeShape({ position, s = 1, kind = 0 }: { position: [number, number, number]; s?: number; kind?: number }) {
  const shade = ["#3d6b45", "#4b7d4f", "#567f3f", "#2f5a3c"][kind % 4];
  const leaf = <meshStandardMaterial color={shade} roughness={0.9} />;
  if (kind % 2 === 0) return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.04, 0.07, 0.6, 8]} /><meshStandardMaterial color="#5a4632" roughness={1} /></mesh>
      {[[0.55, 0.42, 0.7], [0.9, 0.34, 0.6], [1.2, 0.25, 0.5], [1.45, 0.15, 0.4]].map(([y, r, h], i) => (
        <mesh key={i} position={[0, y, 0]}><coneGeometry args={[r, h, 10]} />{leaf}</mesh>
      ))}
    </group>
  );
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.04, 0.07, 0.7, 8]} /><meshStandardMaterial color="#5a4632" roughness={1} /></mesh>
      {[[0, 0.95, 0, 0.38], [0.2, 0.82, 0.1, 0.28], [-0.18, 0.86, -0.08, 0.3], [0.04, 1.18, -0.05, 0.26]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]}><icosahedronGeometry args={[r, 1]} />{leaf}</mesh>
      ))}
    </group>
  );
}

function LampPost({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.55, 0]}><cylinderGeometry args={[0.02, 0.03, 1.1, 8]} /><meshStandardMaterial color="#30302e" metalness={0.6} /></mesh>
      <mesh position={[0, 1.12, 0]}><boxGeometry args={[0.16, 0.04, 0.08]} /><meshStandardMaterial color="#30302e" /></mesh>
      <mesh position={[0, 1.09, 0]}><boxGeometry args={[0.12, 0.01, 0.06]} /><meshBasicMaterial color="#fff4d6" toneMapped={false} /></mesh>
    </group>
  );
}

/** Covered grandstand with a crowd made of coloured dots. */
function Grandstand() {
  const crowd = useMemo(() => canvasTex("crowd", 256, 64, (g) => {
    g.fillStyle = "#3a3b3d"; g.fillRect(0, 0, 256, 64);
    const c = ["#f4f6f2", "#9bcb90", "#3a7bd5", "#d81721", "#f6e05e", "#12130e", "#feac5e"];
    for (let i = 0; i < 700; i++) { g.fillStyle = c[i % c.length]; g.beginPath(); g.arc((i * 37) % 256, 4 + ((i * 13) % 58), 2.2, 0, 7); g.fill(); }
  }), []);
  const a = Math.PI * 0.5 - 0.35;
  return (
    <group rotation={[0, -a, 0]}>
      <group position={[RING - 3.3, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 0.45, 0.25]} rotation={[-0.5, 0, 0]}><planeGeometry args={[4.2, 1.1]} /><meshStandardMaterial map={crowd} /></mesh>
        <mesh position={[0, 0.45, -0.05]}><boxGeometry args={[4.3, 0.9, 0.2]} /><meshStandardMaterial color="#d9dbd5" /></mesh>
        <mesh position={[0, 1.25, 0.35]} rotation={[0.15, 0, 0]}><boxGeometry args={[4.5, 0.05, 1.2]} /><meshStandardMaterial color="#f4f6f2" metalness={0.3} /></mesh>
        {[-2, 0, 2].map((x) => <mesh key={x} position={[x, 0.65, -0.05]}><cylinderGeometry args={[0.03, 0.03, 1.3, 8]} /><meshStandardMaterial color="#30302e" /></mesh>)}
      </group>
    </group>
  );
}

/** Real-looking architecture: glass and concrete, lit windows, signage, rooftop plant. */
function Building({ d, hovered }: { d: District; hovered: boolean }) {
  const glow = <meshStandardMaterial color={d.color} emissive={d.color} emissiveIntensity={hovered ? 1.4 : 0.5} toneMapped={false} />;
  const concrete = <meshStandardMaterial color="#e4e5df" roughness={0.85} />;
  const steel = <meshStandardMaterial color="#5d6466" metalness={0.8} roughness={0.35} />;
  const glass = (k: string, c: number, r: number) => <meshPhysicalMaterial map={facade(k, c, r)} metalness={0.25} roughness={0.08} clearcoat={1} emissiveMap={facade(k, c, r)} emissive="#ffffff" emissiveIntensity={hovered ? 0.45 : 0.18} />;
  const Sign = ({ y, z = 0.01, w = 1.6 }: { y: number; z?: number; w?: number }) => (
    <mesh position={[0, y, z]}><planeGeometry args={[w, w / 4]} /><meshBasicMaterial map={sign(d.label, d.color)} toneMapped={false} /></mesh>
  );
  const Box = ({ args, pos, k, c, r }: { args: [number, number, number]; pos: [number, number, number]; k: string; c: number; r: number }) => (
    <mesh position={pos}><boxGeometry args={args} />{glass(k, c, r)}</mesh>
  );
  const Roof = ({ y, w, dpt }: { y: number; w: number; dpt: number }) => (
    <group position={[0, y, 0]}>
      <mesh><boxGeometry args={[w + 0.06, 0.06, dpt + 0.06]} />{concrete}</mesh>
      <mesh position={[w * 0.2, 0.12, -dpt * 0.15]}><boxGeometry args={[w * 0.25, 0.18, dpt * 0.3]} />{steel}</mesh>
      <mesh position={[-w * 0.22, 0.06, dpt * 0.1]} rotation={[-0.3, 0, 0]}><boxGeometry args={[w * 0.35, 0.02, dpt * 0.4]} /><meshStandardMaterial color="#1e3a5f" metalness={0.6} roughness={0.2} /></mesh>
    </group>
  );
  switch (d.key) {
    case "cars": return ( // glass car showroom with cars inside
      <group>
        <mesh position={[0, 0.03, 0]}><boxGeometry args={[3, 0.06, 2.2]} /><meshStandardMaterial map={paveTex()} /></mesh>
        <mesh position={[0, 0.7, 0]}><boxGeometry args={[2.7, 1.3, 1.9]} /><meshPhysicalMaterial color="#dff1f0" transmission={0.85} roughness={0.04} thickness={0.2} transparent opacity={0.35} /></mesh>
        {[-1.33, -0.44, 0.44, 1.33].map((x) => <mesh key={x} position={[x, 0.7, 0.96]}><boxGeometry args={[0.04, 1.3, 0.04]} />{steel}</mesh>)}
        <mesh position={[0, 1.42, 0]}><boxGeometry args={[3, 0.14, 2.2]} />{concrete}</mesh>
        <Sign y={1.42} z={1.11} w={1.9} />
        <group position={[-0.55, 0.07, 0]} rotation={[0, 0.5, 0]}><EvCar color="#9bcb90" scale={0.3} /></group>
        <group position={[0.65, 0.07, -0.2]} rotation={[0, -0.4, 0]}><EvCar color="#f4f6f2" scale={0.3} glow={false} /></group>
      </group>
    );
    case "finance": return ( // stone bank with columns and a glass tower behind
      <group>
        <mesh position={[0, 0.1, 0.1]}><boxGeometry args={[2.4, 0.2, 1.7]} />{concrete}</mesh>
        {[0, 1, 2].map((i) => <mesh key={i} position={[0, 0.22 + i * 0.05, 0.95 - i * 0.07]}><boxGeometry args={[1.6, 0.05, 0.12]} />{concrete}</mesh>)}
        {[-0.75, -0.25, 0.25, 0.75].map((x) => (
          <group key={x} position={[x, 0, 0.72]}>
            <mesh position={[0, 0.85, 0]}><cylinderGeometry args={[0.08, 0.09, 1.2, 16]} />{concrete}</mesh>
            <mesh position={[0, 1.48, 0]}><boxGeometry args={[0.22, 0.06, 0.22]} />{concrete}</mesh>
          </group>
        ))}
        <mesh position={[0, 1.6, 0.4]}><boxGeometry args={[2, 0.2, 0.9]} />{concrete}</mesh>
        <mesh position={[0, 1.78, 0.75]} rotation={[0, 0, Math.PI / 4]} scale={[1, 0.28, 1]}><boxGeometry args={[1.4, 1.4, 0.15]} />{concrete}</mesh>
        <Sign y={1.6} z={0.86} w={1.5} />
        <Box args={[1.3, 2.8, 1]} pos={[0, 1.6, -0.45]} k="bank" c={6} r={12} />
        <Roof y={3.03} w={1.3} dpt={1} />
        <Float speed={3} floatIntensity={0.5}><mesh position={[0, 3.6, -0.45]}><torusGeometry args={[0.25, 0.06, 12, 32]} />{glow}</mesh></Float>
      </group>
    );
    case "rebecca": return ( // round glass studio with a dome
      <group>
        <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[1.25, 1.3, 0.1, 40]} />{concrete}</mesh>
        <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.95, 0.95, 1.6, 40, 1, true]} />{glass("rebecca", 16, 6)}</mesh>
        <mesh position={[0, 1.72, 0]}><cylinderGeometry args={[1.02, 1.02, 0.08, 40]} />{concrete}</mesh>
        <mesh position={[0, 1.76, 0]}><sphereGeometry args={[0.92, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#bfeee8" transmission={0.6} roughness={0.05} metalness={0.1} transparent opacity={0.7} /></mesh>
        <Sign y={0.3} z={0.98} w={1.4} />
        <Float speed={2} floatIntensity={0.6}><mesh position={[0, 3.0, 0]}><icosahedronGeometry args={[0.22, 1]} />{glow}</mesh></Float>
      </group>
    );
    case "charge": return ( // solar canopy with real-looking chargers and parked EVs
      <group>
        <mesh position={[0, 0.03, 0]}><boxGeometry args={[2.8, 0.06, 1.9]} /><meshStandardMaterial map={asphaltTex()} /></mesh>
        {[-0.9, 0, 0.9].map((x) => <mesh key={`b${x}`} position={[x + 0.45, 0.065, 0.15]}><boxGeometry args={[0.03, 0.005, 1]} /><meshBasicMaterial color="#f4f6f2" /></mesh>)}
        {[-1.25, 1.25].flatMap((x) => [-0.75, 0.75].map((z) => <mesh key={`${x}${z}`} position={[x, 0.75, z]}><cylinderGeometry args={[0.04, 0.04, 1.4, 10]} />{steel}</mesh>))}
        <mesh position={[0, 1.48, 0]} rotation={[0.12, 0, 0]}><boxGeometry args={[2.9, 0.05, 1.9]} />{steel}</mesh>
        {[-1, -0.33, 0.33, 1].flatMap((x) => [-0.45, 0.45].map((z) => (
          <mesh key={`p${x}${z}`} position={[x, 1.52, z]} rotation={[0.12, 0, 0]}><boxGeometry args={[0.62, 0.02, 0.86]} /><meshPhysicalMaterial color="#1b2f55" metalness={0.7} roughness={0.12} clearcoat={1} /></mesh>
        )))}
        <Sign y={1.3} z={0.96} w={1.4} />
        {[-0.9, 0, 0.9].map((x) => (
          <group key={x} position={[x, 0, -0.75]}>
            <RoundedBox args={[0.22, 0.75, 0.16]} radius={0.04} position={[0, 0.42, 0]}><meshStandardMaterial color="#f4f6f2" roughness={0.3} /></RoundedBox>
            <mesh position={[0, 0.6, 0.085]}><planeGeometry args={[0.14, 0.14]} />{glow}</mesh>
          </group>
        ))}
        <group position={[-0.45, 0.07, 0.1]} rotation={[0, Math.PI / 2, 0]}><EvCar color="#3a7bd5" scale={0.27} glow={false} /></group>
        <group position={[0.45, 0.07, 0.1]} rotation={[0, Math.PI / 2, 0]}><EvCar color="#f4f6f2" scale={0.27} glow={false} /></group>
      </group>
    );
    case "extras": return ( // test drive pit building with garage doors and a cone course
      <group>
        <mesh position={[0, 0.03, 0.3]}><boxGeometry args={[2.8, 0.06, 1.6]} /><meshStandardMaterial map={asphaltTex()} /></mesh>
        <Box args={[2.4, 0.9, 0.9]} pos={[0, 0.45, -0.6]} k="pits" c={10} r={3} />
        {[-0.8, 0, 0.8].map((x) => <mesh key={x} position={[x, 0.32, -0.14]}><planeGeometry args={[0.6, 0.6]} /><meshStandardMaterial color="#30302e" metalness={0.6} roughness={0.4} /></mesh>)}
        <Roof y={0.93} w={2.4} dpt={0.9} />
        <Sign y={0.78} z={-0.13} w={1.5} />
        {[-1, -0.5, 0, 0.5, 1].map((x, i) => (
          <mesh key={x} position={[x, 0.13, 0.55 + (i % 2) * 0.3]}><coneGeometry args={[0.06, 0.16, 12]} /><meshStandardMaterial color="#ff7a1a" /></mesh>
        ))}
        <group position={[0, 0.07, 0.45]} rotation={[0, 0.3, 0]}><EvCar color="#feac5e" scale={0.28} glow={false} /></group>
      </group>
    );
    case "protect": return ( // office tower
      <group>
        <mesh position={[0, 0.05, 0]}><boxGeometry args={[1.9, 0.1, 1.9]} /><meshStandardMaterial map={paveTex()} /></mesh>
        <mesh position={[0, 0.35, 0]}><boxGeometry args={[1.5, 0.5, 1.5]} />{concrete}</mesh>
        <Box args={[1.3, 2.6, 1.3]} pos={[0, 1.9, 0]} k="protect" c={6} r={14} />
        {[-0.66, 0.66].flatMap((x) => [-0.66, 0.66].map((z) => <mesh key={`${x}${z}`} position={[x, 1.9, z]}><boxGeometry args={[0.06, 2.6, 0.06]} />{concrete}</mesh>))}
        <Roof y={3.23} w={1.3} dpt={1.3} />
        <Sign y={0.35} z={0.76} w={1.3} />
        <mesh position={[0, 3.6, 0]}><cylinderGeometry args={[0.015, 0.015, 0.7, 6]} />{steel}</mesh>
        <mesh position={[0, 3.97, 0]}><sphereGeometry args={[0.05]} />{glow}</mesh>
      </group>
    );
    case "compare": return ( // three towers of different heights, like a range chart
      <group>
        <mesh position={[0, 0.05, 0]}><boxGeometry args={[2, 0.1, 1.3]} /><meshStandardMaterial map={paveTex()} /></mesh>
        {[[-0.6, 1.6, "#3a7bd5"], [0, 2.7, "#9bcb90"], [0.6, 3.6, "#feac5e"]].map(([x, h, c], i) => (
          <group key={i} position={[x as number, 0, 0]}>
            <Box args={[0.5, h as number, 0.6]} pos={[0, (h as number) / 2 + 0.1, 0]} k={`range${i}`} c={3} r={Math.round((h as number) * 5)} />
            <mesh position={[0, (h as number) + 0.12, 0]}><boxGeometry args={[0.52, 0.05, 0.62]} /><meshStandardMaterial color={c as string} emissive={c as string} emissiveIntensity={hovered ? 1.2 : 0.5} toneMapped={false} /></mesh>
          </group>
        ))}
        <Sign y={0.4} z={0.66} w={1.5} />
      </group>
    );
    case "petrol": return ( // forecourt with canopy and pumps
      <group>
        <mesh position={[0, 0.03, 0]}><boxGeometry args={[2.8, 0.06, 2]} /><meshStandardMaterial map={paveTex()} /></mesh>
        <Box args={[1.8, 0.8, 0.7]} pos={[0, 0.45, -0.6]} k="kiosk" c={8} r={2} />
        <Roof y={0.88} w={1.8} dpt={0.7} />
        {[-0.9, 0.9].map((x) => <mesh key={x} position={[x, 0.65, 0.4]}><boxGeometry args={[0.1, 1.2, 0.1]} />{concrete}</mesh>)}
        <mesh position={[0, 1.3, 0.4]}><boxGeometry args={[2.4, 0.16, 1.1]} /><meshStandardMaterial color="#f4f6f2" /></mesh>
        <mesh position={[0, 1.3, 0.96]}><boxGeometry args={[2.4, 0.06, 0.01]} />{glow}</mesh>
        <Sign y={1.3} z={0.97} w={1.5} />
        {[-0.45, 0.45].map((x) => (
          <group key={x} position={[x, 0, 0.4]}>
            <mesh position={[0, 0.1, 0]}><boxGeometry args={[0.35, 0.08, 0.2]} />{concrete}</mesh>
            <RoundedBox args={[0.2, 0.55, 0.14]} radius={0.03} position={[0, 0.42, 0]}><meshStandardMaterial color="#d9d9d6" /></RoundedBox>
            <mesh position={[0, 0.55, 0.075]}><planeGeometry args={[0.12, 0.08]} /><meshBasicMaterial color="#0e171c" /></mesh>
          </group>
        ))}
      </group>
    );
    default: return ( // ChatGPT pavilion: glass cube with a floating knot
      <group>
        <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[1.1, 1.15, 0.1, 40]} /><meshStandardMaterial map={paveTex()} /></mesh>
        <mesh position={[0, 0.7, 0]}><boxGeometry args={[1.3, 1.2, 1.3]} /><meshPhysicalMaterial color="#e4f5df" transmission={0.85} roughness={0.03} thickness={0.3} transparent opacity={0.35} /></mesh>
        <mesh position={[0, 1.33, 0]}><boxGeometry args={[1.45, 0.08, 1.45]} />{concrete}</mesh>
        <Sign y={0.25} z={0.66} w={1.2} />
        <Float speed={2.5} rotationIntensity={0.6} floatIntensity={0.4}>
          <mesh position={[0, 0.75, 0]}><torusKnotGeometry args={[0.28, 0.08, 120, 16]} /><meshPhysicalMaterial color="#c3e6b9" emissive="#5c927a" emissiveIntensity={hovered ? 1 : 0.4} metalness={0.3} roughness={0.15} /></mesh>
        </Float>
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
        <ringGeometry args={[1.62, 1.75, 48]} />
        <meshBasicMaterial color={d.color} toneMapped={false} transparent opacity={hovered ? 1 : 0.35} />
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[14.6, 64]} /><meshStandardMaterial map={grassTex()} roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}><ringGeometry args={[RING - 1.2, RING + 1.2, 120]} /><meshStandardMaterial map={asphaltTex()} roughness={0.85} /></mesh>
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
      {trees.map(([x, y, z, s], i) => <Tree key={i} position={[x, y, z]} s={s} kind={(i * 7) % 4} />)}
      {Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2 + 0.13; return <LampPost key={i} position={[Math.cos(a) * (RING + 1.75), 0, Math.sin(a) * (RING + 1.75)]} />; })}
      <Grandstand />
      {/* rolling hills on the far edge */}
      {[[-9, -10.5, 2.6], [-3, -12.8, 2.2], [6.5, -11.4, 3], [11.5, -6, 2]].map(([x, z, r], i) => (
        <mesh key={i} position={[x, -0.2, z]} scale={[1.4, 0.45, 1]}><sphereGeometry args={[r, 24, 16]} /><meshStandardMaterial color={["#456f4a", "#3f6845", "#4b774f", "#41704a"][i]} roughness={1} /></mesh>
      ))}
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

/** Thousands of grass blades that move in the wind (one draw call, wind in the shader). */
function Grass({ count }: { count: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = { value: 0 };
      (m as any).userData.shader = sh;
      sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = position.y * position.y;
         transformed.x += sin(uTime * 1.6 + wp.x * 0.7 + wp.z * 0.4) * 0.35 * bend;
         transformed.z += cos(uTime * 1.2 + wp.z * 0.6) * 0.15 * bend;`
      );
    };
    return m;
  }, []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.035, 0.22, 1, 3);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) + 0.11; pos.setY(i, y); pos.setX(i, pos.getX(i) * (1 - y / 0.22)); }
    return g;
  }, []);
  useEffect(() => {
    const m = mesh.current; if (!m) return;
    const plots = DISTRICTS.map((d) => [Math.cos(rad(d.angle)) * PLOT, Math.sin(rad(d.angle)) * PLOT]);
    const o = new THREE.Object3D(); const c = new THREE.Color();
    let n = 0, seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    while (n < count) {
      const r = Math.sqrt(rnd()) * 14.3, a = rnd() * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(r - RING) < 1.6 || r < 3.9) continue;
      if (plots.some(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 < 3.4)) continue;
      if ((x + 3.97) ** 2 + (z + 2.78) ** 2 < 1.4) continue; // lake
      o.position.set(x, 0, z); o.rotation.set(0, rnd() * Math.PI, 0);
      const sc = 0.6 + rnd() * 0.9; o.scale.set(sc, sc * (0.7 + rnd() * 0.8), sc); o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      c.setHSL(0.27 + rnd() * 0.06, 0.45 + rnd() * 0.2, 0.26 + rnd() * 0.14); m.setColorAt(n, c);
      n++;
    }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [count]);
  useFrame(({ clock }) => { const sh = (mat as any).userData.shader; if (sh) sh.uniforms.uTime.value = clock.getElapsedTime(); });
  return <instancedMesh ref={mesh} args={[geo, mat, count]} frustumCulled={false} />;
}

/** Soft puff texture for the clouds, drawn in code. */
function cloudPuff() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.5, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return c.toDataURL();
}

function SkyClouds() {
  const tex = useMemo(cloudPuff, []);
  return (
    <Clouds texture={tex} limit={200} material={THREE.MeshLambertMaterial}>
      <Cloud seed={1} segments={18} bounds={[8, 1.5, 3]} volume={7} color="#f6e2cc" fade={40} speed={0.08} position={[-12, 13, -22]} opacity={0.75} />
      <Cloud seed={2} segments={14} bounds={[7, 1.2, 3]} volume={6} color="#f2d6bf" fade={40} speed={0.06} position={[14, 15, -26]} opacity={0.7} />
      <Cloud seed={3} segments={12} bounds={[6, 1, 2]} volume={5} color="#eadbd0" fade={40} speed={0.1} position={[2, 17, -30]} opacity={0.6} />
    </Clouds>
  );
}

/** Lake with real reflections of the town. */
function Lake({ reflect }: { reflect: boolean }) {
  return (
    <group position={[-3.97, 0.025, -2.78]} rotation={[-Math.PI / 2, 0, 0.96]}>
      <mesh scale={[0.85, 0.5, 1]}>
        <circleGeometry args={[1.2, 48]} />
        {reflect
          ? <MeshReflectorMaterial resolution={512} mirror={0.6} mixStrength={2.5} blur={[200, 60]} mixBlur={1} color="#1d4a57" metalness={0.4} roughness={0.15} />
          : <meshPhysicalMaterial color="#2c5d6e" roughness={0.05} metalness={0.3} clearcoat={1} />}
      </mesh>
      <mesh scale={[0.85, 0.5, 1]} position={[0, 0, -0.005]}><ringGeometry args={[1.2, 1.32, 48]} /><meshStandardMaterial color="#c9b98f" roughness={1} /></mesh>
    </group>
  );
}

/** Every solid mesh casts and receives real shadows (glow, glass and labels don't). */
function ShadowSetup() {
  const { scene } = useThree();
  useEffect(() => {
    const apply = () => scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.Material & { transparent?: boolean };
      const basic = (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
      m.castShadow = !basic && !mat.transparent;
      m.receiveShadow = !basic;
    });
    apply();
    const t = setTimeout(apply, 800);
    return () => clearTimeout(t);
  }, [scene]);
  return null;
}

/** Dusk sky: a big gradient dome from deep night teal to a warm horizon. */
function SkyDome() {
  const tex = useMemo(() => canvasTex("sky", 4, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#06110c"); gr.addColorStop(0.45, "#0f2a22"); gr.addColorStop(0.72, "#2c5a55"); gr.addColorStop(0.86, "#d99a6c"); gr.addColorStop(1, "#f2c68e");
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  }), []);
  return (<>
    {/* distant countryside reaching to the horizon */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.25, 0]}><circleGeometry args={[78, 48]} /><meshStandardMaterial color="#244a31" roughness={1} /></mesh>
    {Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; const r = 34 + (i % 3) * 6; return (
      <mesh key={i} position={[Math.cos(a) * r, -1.4, Math.sin(a) * r]} scale={[2.2, 0.5 + (i % 4) * 0.12, 1.6]}><sphereGeometry args={[5, 20, 12]} /><meshStandardMaterial color={i % 2 ? "#2c5536" : "#335f3c"} roughness={1} /></mesh>
    ); })}
    <mesh scale={[1, 1, 1]}><sphereGeometry args={[80, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2 + 0.6]} /><meshBasicMaterial map={tex} side={THREE.BackSide} fog={false} depthWrite={false} /></mesh>
  </>);
}

/** Delivery drones circling the town with blinking lights. */
function Drones() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const lights = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const D = [{ r: 9, h: 5.5, sp: 0.22, o: 0 }, { r: 11.5, h: 7, sp: -0.16, o: 2 }, { r: 5.5, h: 6.2, sp: 0.3, o: 4 }];
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    D.forEach((d, i) => {
      const g = refs.current[i]; if (!g) return;
      const a = t * d.sp + d.o;
      g.position.set(Math.cos(a) * d.r, d.h + Math.sin(t * 1.3 + i) * 0.25, Math.sin(a) * d.r);
      g.rotation.y = -a + (d.sp > 0 ? -Math.PI / 2 : Math.PI / 2);
      const l = lights.current[i]; if (l) l.color.set(Math.sin(t * 6 + i) > 0.6 ? "#ffffff" : "#4fc0b4");
    });
  });
  return (
    <>
      {D.map((_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }} scale={0.55}>
          <RoundedBox args={[0.5, 0.12, 0.5]} radius={0.05}><meshPhysicalMaterial color="#f4f6f2" metalness={0.4} roughness={0.2} clearcoat={1} /></RoundedBox>
          {[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => (
            <group key={`${x}${z}`} position={[x * 0.38, 0.04, z * 0.38]}>
              <mesh rotation={[0, 0, 0]}><cylinderGeometry args={[0.03, 0.03, 0.08, 8]} /><meshStandardMaterial color="#30302e" /></mesh>
              <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.2, 0.2, 0.005, 20]} /><meshBasicMaterial color="#c3e6b9" transparent opacity={0.25} /></mesh>
            </group>
          ))}
          <mesh position={[0, -0.08, 0]}><sphereGeometry args={[0.05]} /><meshBasicMaterial ref={(m) => { lights.current[i] = m; }} color="#4fc0b4" toneMapped={false} /></mesh>
          <mesh position={[0, -0.25, 0]}><boxGeometry args={[0.22, 0.18, 0.22]} /><meshStandardMaterial color="#9bcb90" /></mesh>
        </group>
      ))}
    </>
  );
}

/** Hologram rings over Rebecca's studio: the AI at the heart of the town. */
function Hologram() {
  const g = useRef<THREE.Group>(null);
  const d = DISTRICTS.find((x) => x.key === "rebecca")!;
  const a = rad(d.angle);
  useFrame((_, dt) => { if (g.current) g.current.rotation.y += dt * 0.8; });
  return (
    <group position={[Math.cos(a) * PLOT, 3.4, Math.sin(a) * PLOT]}>
      <group ref={g}>
        {[0.55, 0.8, 1.05].map((r, i) => (
          <mesh key={r} rotation={[Math.PI / 2 + i * 0.35, i * 0.6, 0]}><torusGeometry args={[r, 0.012, 8, 64]} /><meshBasicMaterial color="#4fc0b4" toneMapped={false} transparent opacity={0.85} /></mesh>
        ))}
      </group>
      <mesh position={[0, -1.4, 0]}><coneGeometry args={[1.1, 2.6, 32, 1, true]} /><meshBasicMaterial color="#4fc0b4" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    </group>
  );
}

function Effects({ lite, explore }: { lite: boolean; explore: boolean }) {
  return (
    <EffectComposer multisampling={0}>
      {lite ? <></> : <N8AO halfRes aoRadius={1.2} intensity={2.2} distanceFalloff={0.6} />}
      <Bloom mipmapBlur intensity={0.9} luminanceThreshold={0.85} luminanceSmoothing={0.2} />
      {explore && !lite ? <TiltShift2 blur={0.12} taper={0.6} /> : <></>}
      <Vignette offset={0.25} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <SMAA />
    </EffectComposer>
  );
}

function Scene({ onGo, active, setActive, autoRotate, touch, follow, passing, onPassing }: { onGo: (d: District) => void; active: string | null; setActive: (k: string | null) => void; autoRotate: boolean; touch: boolean; follow: boolean; passing: string | null; onPassing: (k: string | null) => void }) {
  return (
    <>
      <color attach="background" args={["#0b1a13"]} />
      <fog attach="fog" args={["#6f7f62", 30, 78]} />
      <SkyDome />
      {!touch && <SkyClouds />}
      <hemisphereLight args={["#ffe3c4", "#12201a", 0.55]} />
      {/* Reflections for the paint, made from light panels in code (nothing downloaded). */}
      <Environment resolution={256} frames={1}>
        <Lightformer intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 3, 1]} color="#ffffff" />
        <Lightformer intensity={1.5} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 2, 1]} color="#c3e6b9" />
        <Lightformer intensity={1.5} position={[6, 2, -3]} rotation-y={-Math.PI / 2} scale={[8, 2, 1]} color="#4fc0b4" />
        <Lightformer form="ring" intensity={2} position={[0, 3, -8]} scale={3} color="#ffffff" />
      </Environment>
      {/* Low warm sun for long golden-hour shadows. */}
      <directionalLight
        position={[-14, 11, -10]} intensity={2.4} color="#ffd2a1" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={17} shadow-camera-bottom={-17} shadow-camera-near={1} shadow-camera-far={60}
      />
      <directionalLight position={[10, 12, 10]} intensity={0.5} color="#bfe8ff" />
      <pointLight position={[0, 4, 0]} intensity={18} color="#9bcb90" distance={14} />
      <Turntable spin={touch && autoRotate && !follow} paused={!!active}>
        <Island />
        <Plaza />
        <RaceLoop follow={follow} onPassing={onPassing} />
        <Drones />
        <Grass count={touch ? 3500 : 14000} />
        <Lake reflect={!touch} />
        <Hologram />
        {DISTRICTS.map((d) => <Plot key={d.key} d={d} onGo={onGo} active={active} setActive={setActive} passing={passing === d.key} labels={!follow} />)}
      </Turntable>
      <ContactShadows position={[0, 0.19, 0]} opacity={0.6} scale={9} resolution={1024} blur={2} far={3} />
      <OverviewCamera follow={follow} narrow={touch} />
      <ShadowSetup />
      <Effects lite={touch} explore={!follow} />
      {!touch && !follow && <OrbitControls
        enablePan={false} minDistance={14} maxDistance={48} minPolarAngle={0.5} maxPolarAngle={1.25}
        autoRotate={autoRotate && !active} autoRotateSpeed={0.55} enableDamping makeDefault
      />}
    </>
  );
}

export default function EvCity({ className = "", onDistrict, fullScreen = false }: {
  className?: string;
  /** Instead of going to the district's page (e.g. the EVEEVO app handles it natively). */
  onDistrict?: (d: District) => void;
  /** The scene fills the screen (app race view): touch drags the camera instead of scrolling the page. */
  fullScreen?: boolean;
}) {
  const [, setLocation] = useLocation();
  const [active, setActive] = useState<string | null>(null);
  const [passing, setPassing] = useState<string | null>(null);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const narrow = typeof window !== "undefined" && window.innerWidth < 640;
  const [follow, setFollow] = useState(!reduced);
  const now = DISTRICTS.find((d) => d.key === passing);
  const onGo = (d: District) => {
    document.body.style.cursor = "";
    if (onDistrict) return onDistrict(d);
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
        shadows="soft"
        gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
        frameloop={reduced ? "demand" : "always"}
        onPointerMissed={() => setActive(null)}
        style={{ touchAction: narrow && !fullScreen ? "pan-y" : "none" }}
      >
        <Suspense fallback={null}>
          <Scene onGo={onGo} active={active} setActive={setActive} autoRotate={!reduced} touch={narrow} follow={follow} passing={passing} onPassing={setPassing} />
        </Suspense>
      </Canvas>
    </div>
  );
}
