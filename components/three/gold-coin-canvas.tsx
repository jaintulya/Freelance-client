"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";

interface PointerVector {
  x: number;
  y: number;
}

function createCoinTextures(emblem: string) {
  const size = 512;
  const center = size / 2;

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d");

  if (cCtx && bCtx && rCtx) {
    // 1. Color texture: warm brushed gold radial sheen
    const bgGrad = cCtx.createRadialGradient(
      center * 0.72,
      center * 0.64,
      20,
      center,
      center,
      center
    );
    bgGrad.addColorStop(0, "#F5E2AE");
    bgGrad.addColorStop(0.55, "#D9B876");
    bgGrad.addColorStop(1, "#AC8640");
    cCtx.fillStyle = bgGrad;
    cCtx.fillRect(0, 0, size, size);

    // Subtle brushed lathe grain rings
    for (let r = 36; r < center; r += 3) {
      cCtx.beginPath();
      cCtx.arc(center, center, r, 0, Math.PI * 2);
      cCtx.strokeStyle =
        r % 6 === 0
          ? "rgba(255, 244, 214, 0.09)"
          : "rgba(96, 68, 22, 0.08)";
      cCtx.lineWidth = 1;
      cCtx.stroke();
    }

    // Precision chapter ring ticks
    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2;
      const inner = center - 44;
      const outer = center - 30;
      cCtx.beginPath();
      cCtx.moveTo(center + Math.cos(angle) * inner, center + Math.sin(angle) * inner);
      cCtx.lineTo(center + Math.cos(angle) * outer, center + Math.sin(angle) * outer);
      cCtx.strokeStyle = "rgba(116, 84, 28, 0.32)";
      cCtx.lineWidth = i % 5 === 0 ? 2.2 : 1.1;
      cCtx.stroke();
    }

    // Center emblem color accent
    cCtx.font = "400 220px Georgia, serif";
    cCtx.textAlign = "center";
    cCtx.textBaseline = "middle";
    cCtx.fillStyle = "#E6C783";
    cCtx.fillText(emblem, center, center + 12);

    // 2. Bump texture: raised outer rim, inner collar, ticks & embossed emblem
    bCtx.fillStyle = "#707070";
    bCtx.fillRect(0, 0, size, size);

    bCtx.beginPath();
    bCtx.arc(center, center, center - 18, 0, Math.PI * 2);
    bCtx.strokeStyle = "#EEEEEE";
    bCtx.lineWidth = 22;
    bCtx.stroke();

    bCtx.beginPath();
    bCtx.arc(center, center, center - 54, 0, Math.PI * 2);
    bCtx.strokeStyle = "#DCDCDC";
    bCtx.lineWidth = 8;
    bCtx.stroke();

    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2;
      const inner = center - 44;
      const outer = center - 30;
      bCtx.beginPath();
      bCtx.moveTo(center + Math.cos(angle) * inner, center + Math.sin(angle) * inner);
      bCtx.lineTo(center + Math.cos(angle) * outer, center + Math.sin(angle) * outer);
      bCtx.strokeStyle = "#C8C8C8";
      bCtx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
      bCtx.stroke();
    }

    bCtx.font = "400 220px Georgia, serif";
    bCtx.textAlign = "center";
    bCtx.textBaseline = "middle";
    bCtx.strokeStyle = "#B8B8B8";
    bCtx.lineWidth = 8;
    bCtx.strokeText(emblem, center, center + 12);
    bCtx.fillStyle = "#F5F5F5";
    bCtx.fillText(emblem, center, center + 12);

    // 3. Roughness map: mirror-bright relief against satin coin field
    rCtx.fillStyle = "#5A5A5A";
    rCtx.fillRect(0, 0, size, size);

    rCtx.beginPath();
    rCtx.arc(center, center, center - 18, 0, Math.PI * 2);
    rCtx.strokeStyle = "#222222";
    rCtx.lineWidth = 22;
    rCtx.stroke();

    rCtx.font = "400 220px Georgia, serif";
    rCtx.textAlign = "center";
    rCtx.textBaseline = "middle";
    rCtx.fillStyle = "#1E1E1E";
    rCtx.fillText(emblem, center, center + 12);
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  return { colorMap, bumpMap, roughnessMap };
}

function GoldCoinMesh({
  emblem,
  paused,
  spinSpeed,
  interactive = true,
  pointerRef,
}: {
  emblem: string;
  paused: boolean;
  spinSpeed: number;
  interactive?: boolean;
  pointerRef?: React.RefObject<PointerVector>;
}) {
  const floatRef = React.useRef<THREE.Group>(null);
  const tiltRef = React.useRef<THREE.Group>(null);
  const spinRef = React.useRef<THREE.Group>(null);

  const textures = React.useMemo(() => createCoinTextures(emblem), [emblem]);

  React.useEffect(() => {
    return () => {
      textures.colorMap.dispose();
      textures.bumpMap.dispose();
      textures.roughnessMap.dispose();
    };
  }, [textures]);

  useFrame((state, delta) => {
    if (paused) return;

    const clampedDelta = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (floatRef.current) {
      floatRef.current.position.y = Math.sin(t * 1.15) * 0.05;
    }

    if (spinRef.current) {
      spinRef.current.rotation.y += clampedDelta * spinSpeed;
    }

    if (tiltRef.current) {
      const targetX = interactive
        ? -(pointerRef?.current.y ?? state.pointer.y) * 0.22 - 0.1
        : -0.08;
      const targetY = interactive
        ? (pointerRef?.current.x ?? state.pointer.x) * 0.34
        : 0;
      const lerpAlpha = 1 - Math.exp(-clampedDelta * 6);
      tiltRef.current.rotation.x = THREE.MathUtils.lerp(
        tiltRef.current.rotation.x,
        targetX,
        lerpAlpha
      );
      tiltRef.current.rotation.y = THREE.MathUtils.lerp(
        tiltRef.current.rotation.y,
        targetY,
        lerpAlpha
      );
    }
  });

  const rimColor = "#C9A152";
  const brightRimColor = "#E7CF98";

  return (
    <group ref={floatRef}>
      <group ref={tiltRef}>
        <group ref={spinRef}>
          {/* Outer reeded coin edge */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.46, 1.46, 0.22, 96, 1, true]} />
            <meshStandardMaterial
              color={rimColor}
              metalness={0.95}
              roughness={0.28}
              envMapIntensity={1.55}
            />
          </mesh>

          {/* Front & Back bevelled rims */}
          <mesh position={[0, 0, 0.1]} castShadow>
            <torusGeometry args={[1.43, 0.052, 24, 96]} />
            <meshStandardMaterial
              color={brightRimColor}
              metalness={0.96}
              roughness={0.18}
              envMapIntensity={1.7}
            />
          </mesh>
          <mesh position={[0, 0, -0.1]} castShadow>
            <torusGeometry args={[1.43, 0.052, 24, 96]} />
            <meshStandardMaterial
              color={brightRimColor}
              metalness={0.96}
              roughness={0.18}
              envMapIntensity={1.7}
            />
          </mesh>

          {/* Front & Back embossed fields */}
          <mesh position={[0, 0, 0.114]} receiveShadow>
            <circleGeometry args={[1.42, 96]} />
            <meshStandardMaterial
              map={textures.colorMap}
              bumpMap={textures.bumpMap}
              bumpScale={0.045}
              roughnessMap={textures.roughnessMap}
              roughness={0.42}
              metalness={0.9}
              envMapIntensity={1.45}
            />
          </mesh>
          <mesh position={[0, 0, -0.114]} rotation={[0, Math.PI, 0]} receiveShadow>
            <circleGeometry args={[1.42, 96]} />
            <meshStandardMaterial
              map={textures.colorMap}
              bumpMap={textures.bumpMap}
              bumpScale={0.045}
              roughnessMap={textures.roughnessMap}
              roughness={0.42}
              metalness={0.9}
              envMapIntensity={1.45}
            />
          </mesh>

          {/* Inner jewel collar rings */}
          <mesh position={[0, 0, 0.12]}>
            <torusGeometry args={[1.18, 0.018, 16, 96]} />
            <meshStandardMaterial
              color={brightRimColor}
              metalness={0.96}
              roughness={0.16}
              envMapIntensity={1.7}
            />
          </mesh>
          <mesh position={[0, 0, -0.12]}>
            <torusGeometry args={[1.18, 0.018, 16, 96]} />
            <meshStandardMaterial
              color={brightRimColor}
              metalness={0.96}
              roughness={0.16}
              envMapIntensity={1.7}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function GoldCoinCanvas({
  emblem = "₹",
  paused = false,
  spinSpeed = 0.52,
  interactive = true,
  pointerRef,
  onReady,
}: {
  emblem?: string;
  paused?: boolean;
  spinSpeed?: number;
  interactive?: boolean;
  pointerRef?: React.RefObject<PointerVector>;
  onReady?: () => void;
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 0, 5.25], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={() => {
        onReady?.();
      }}
      className="h-full w-full"
    >
      <ambientLight intensity={0.42} />
      <directionalLight
        position={[4, 5, 5]}
        intensity={1.9}
        color="#FFF3D4"
      />
      <directionalLight
        position={[-4, 3, -5]}
        intensity={1.55}
        color="#FFE7AE"
      />
      <pointLight position={[-4, -2, 3]} intensity={1.3} color="#D9B876" />
      <pointLight position={[4, -2, -3]} intensity={1.15} color="#E7CF98" />

      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#FFF7E2"
          scale={[10, 4, 1]}
          position={[0, 5, 3]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={3.0}
          color="#F3D899"
          scale={[3, 8, 1]}
          position={[-5, 2, 4]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#F3D899"
          scale={[5, 8, 1]}
          position={[0, 2, -6]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color="#E7DFC9"
          scale={[4, 6, 1]}
          position={[5, -1, 3]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.2}
          color="#C9A45C"
          scale={6}
          position={[0, -5, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      <GoldCoinMesh
        emblem={emblem}
        paused={paused}
        spinSpeed={spinSpeed}
        interactive={interactive}
        pointerRef={pointerRef}
      />

      <ContactShadows
        position={[0, -1.62, 0]}
        opacity={0.28}
        scale={5.2}
        blur={2.8}
        far={3.5}
        frames={1}
        color="#070604"
      />
    </Canvas>
  );
}
