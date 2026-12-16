
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { DrivingControls, DrivingInputState } from "./DrivingControls";

export type CameraViewMode = "CHASE" | "BUMPER" | "TOP" | "DRIVER";
export type GameStatus = "DRIVING" | "PARKED" | "CRASHED";
export type VehicleType = "CAR" | "SUV" | "BUS";

const CAMERA_MODES: CameraViewMode[] = ["CHASE", "BUMPER", "TOP", "DRIVER"];
const VEHICLE_TYPES: VehicleType[] = ["CAR", "SUV", "BUS"];
const TOTAL_LEVELS = 60;
const COINS_STORAGE_KEY = "park_master_3d_coins_v1";
const UNLOCKED_STORAGE_KEY = "park_master_3d_unlocked_v1";

interface VehicleSpec {
  type: VehicleType;
  label: string;
  unlockCost: number;
  colorHex: number;
  width: number;
  length: number;
  bodyHeight: number;
  cabinHeight: number;
  cabinLength: number;
  cabinOffsetZ: number;
  wheelRadius: number;
  wheelWidth: number;
  frontAxleZ: number;
  rearAxleZ: number;
  eyeHeight: number;
  bumperZ: number;
  collisionRadius: number;
  maxForwardSpeed: number;
  maxReverseSpeed: number;
  turnRate: number;
}

const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  CAR: {
    type: "CAR",
    label: "Sedan",
    unlockCost: 0,
    colorHex: 0xe53935,
    width: 2.0,
    length: 4.4,
    bodyHeight: 0.55,
    cabinHeight: 0.62,
    cabinLength: 2.2,
    cabinOffsetZ: -0.15,
    wheelRadius: 0.38,
    wheelWidth: 0.32,
    frontAxleZ: 1.35,
    rearAxleZ: -1.35,
    eyeHeight: 1.38,
    bumperZ: 2.45,
    collisionRadius: 1.25,
    maxForwardSpeed: 10.5,
    maxReverseSpeed: 5.5,
    turnRate: 1.9,
  },
  SUV: {
    type: "SUV",
    label: "SUV",
    unlockCost: 120,
    colorHex: 0x1e88e5,
    width: 2.2,
    length: 4.85,
    bodyHeight: 0.72,
    cabinHeight: 0.78,
    cabinLength: 2.85,
    cabinOffsetZ: -0.32,
    wheelRadius: 0.45,
    wheelWidth: 0.36,
    frontAxleZ: 1.5,
    rearAxleZ: -1.45,
    eyeHeight: 1.66,
    bumperZ: 2.68,
    collisionRadius: 1.45,
    maxForwardSpeed: 9.2,
    maxReverseSpeed: 4.8,
    turnRate: 1.65,
  },
  BUS: {
    type: "BUS",
    label: "City Bus",
    unlockCost: 250,
    colorHex: 0xf9a825,
    width: 2.55,
    length: 8.2,
    bodyHeight: 1.15,
    cabinHeight: 1.35,
    cabinLength: 6.8,
    cabinOffsetZ: -0.25,
    wheelRadius: 0.54,
    wheelWidth: 0.42,
    frontAxleZ: 2.65,
    rearAxleZ: -2.6,
    eyeHeight: 2.35,
    bumperZ: 4.35,
    collisionRadius: 2.15,
    maxForwardSpeed: 7.5,
    maxReverseSpeed: 3.8,
    turnRate: 1.25,
  },
};

interface LevelConfig {
  level: number;
  title: string;
  rewardCoins: number;
  startPos: { x: number; z: number; heading: number };
  spotPos: { x: number; z: number };
  spotHalfW: number;
  spotHalfL: number;
  cones: [number, number][];
  slopeStrength: number;
  slopeCenterZ: number;
  slopeLength: number;
  slopePeakHeight: number;
}

function getLevelConfig(level: number): LevelConfig {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, level));
  const t = (clamped - 1) / (TOTAL_LEVELS - 1);

  const rewardCoins = 50 + (clamped - 1) * 10;

  const laneCycle = clamped % 4;
  const spotX =
    laneCycle === 1 ? 0 : laneCycle === 2 ? -5.5 : laneCycle === 3 ? 5.5 : 0;
  const spotZ = Math.max(-28, -13 - Math.floor((clamped - 1) / 3) * 1.4);

  const spotHalfW = Number((2.35 - t * 0.8).toFixed(2));
  const spotHalfL = Number((5.2 - t * 0.45).toFixed(2));

  const slopeMode = clamped % 3;
  const slopePeakHeight = Number((1.6 + t * 4.2).toFixed(2));
  const slopeStrength =
    slopeMode === 1 ? 1 : slopeMode === 2 ? -1 : clamped % 2 === 0 ? 1 : -1;
  const slopeCenterZ = Number(((8 + spotZ) * 0.5).toFixed(2));
  const slopeLength = Math.max(12, Math.abs(8 - spotZ) * 0.85);

  const cones: [number, number][] = [
    [spotX - (spotHalfW + 0.75), spotZ + spotHalfL * 0.72],
    [spotX + (spotHalfW + 0.75), spotZ + spotHalfL * 0.72],
    [spotX - (spotHalfW + 0.75), spotZ - spotHalfL * 0.72],
    [spotX + (spotHalfW + 0.75), spotZ - spotHalfL * 0.72],
  ];

  const extraCount = Math.min(18, 2 + Math.floor(t * 16));
  for (let i = 0; i < extraCount; i++) {
    const progress = (i + 1) / (extraCount + 1);
    const z = Number((5.5 + (spotZ + 5.5 - 5.5) * progress).toFixed(2));
    const wave = Math.sin(clamped * 1.7 + i * 2.1) * (5.2 - t * 1.8);
    let x = Number(wave.toFixed(2));

    if (
      Math.abs(x - spotX) < spotHalfW + 0.65 &&
      Math.abs(z - spotZ) < spotHalfL + 2.2
    ) {
      x = x >= 0 ? spotX + spotHalfW + 1.5 : spotX - spotHalfW - 1.5;
    }

    cones.push([x, z]);
  }

  const gradeLabel =
    slopeStrength > 0 ? "Uphill" : slopeStrength < 0 ? "Downhill" : "Flat";

  return {
    level: clamped,
    title: `Lvl ${clamped} · ${gradeLabel}`,
    rewardCoins,
    startPos: { x: 0, z: 9, heading: 0 },
    spotPos: { x: spotX, z: spotZ },
    spotHalfW,
    spotHalfL,
    cones,
    slopeStrength,
    slopeCenterZ,
    slopeLength,
    slopePeakHeight,
  };
}

function loadInitialCoins(): number {
  try {
    const raw = window.localStorage.getItem(COINS_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 150;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 150;
  } catch {
    return 150;
  }
}

function loadInitialUnlocked(): Record<VehicleType, boolean> {
  try {
    const raw = window.localStorage.getItem(UNLOCKED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        CAR: true,
        SUV: Boolean(parsed.SUV),
        BUS: Boolean(parsed.BUS),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { CAR: true, SUV: false, BUS: false };
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playBeep(freq = 880, duration = 0.07, gainPeak = 0.12) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }

  playParked() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  playCrash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.35);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }
}

function sampleTerrainHeight(z: number, cfg: LevelConfig): number {
  if (cfg.slopeStrength === 0) return 0;
  const dist = (z - cfg.slopeCenterZ) / (cfg.slopeLength * 0.5);
  if (Math.abs(dist) >= 1) {
    if (cfg.slopeStrength > 0) {
      return z < cfg.slopeCenterZ ? cfg.slopePeakHeight : 0;
    } else {
      return z < cfg.slopeCenterZ ? -cfg.slopePeakHeight : 0;
    }
  }
  const smooth = 0.5 - 0.5 * Math.cos(Math.PI * ((1 - dist) * 0.5));
  return cfg.slopeStrength * smooth * cfg.slopePeakHeight;
}

function sampleTerrainSlope(z: number, cfg: LevelConfig): number {
  const eps = 0.25;
  const h1 = sampleTerrainHeight(z - eps, cfg);
  const h2 = sampleTerrainHeight(z + eps, cfg);
  return (h2 - h1) / (2 * eps);
}

const ARENA_HALF_SIZE = 44;

interface Obstacle {
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Object3D;
  beaconMat: THREE.MeshStandardMaterial;
}

function buildVehicleMesh(spec: VehicleSpec) {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color: spec.colorHex,
    metalness: 0.78,
    roughness: 0.2,
  });

  const trimDarkMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    metalness: 0.4,
    roughness: 0.6,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeef2f6,
    metalness: 0.92,
    roughness: 0.14,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1622,
    metalness: 0.15,
    roughness: 0.05,
    transparent: true,
    opacity: 0.76,
  });

  const wheelY = spec.wheelRadius;
  const halfL = spec.length * 0.5;
  const bodyBottomY = wheelY + 0.08;
  const bodyTopY = bodyBottomY + spec.bodyHeight;
  const roofTopY = bodyTopY + spec.cabinHeight;

  const profile = new THREE.Shape();
  profile.moveTo(-halfL, bodyBottomY);
  profile.lineTo(halfL, bodyBottomY);
  profile.lineTo(halfL, bodyBottomY + spec.bodyHeight * 0.68);
  profile.lineTo(halfL * 0.62, bodyTopY);

  const hoodEndX = spec.cabinOffsetZ + spec.cabinLength * 0.5;
  const hoodStartX = spec.cabinOffsetZ - spec.cabinLength * 0.5;

  profile.lineTo(hoodEndX, bodyTopY);
  profile.lineTo(hoodEndX - 0.28, roofTopY);
  profile.lineTo(hoodStartX + 0.18, roofTopY);
  profile.lineTo(hoodStartX - 0.12, bodyTopY);
  profile.lineTo(-halfL, bodyTopY);
  profile.closePath();

  const extrudeDepth = spec.width * 0.92;
  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  });

  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(extrudeDepth * 0.5, 0, 0);

  const sculptedBody = new THREE.Mesh(bodyGeo, paintMat);
  sculptedBody.castShadow = true;
  sculptedBody.receiveShadow = true;
  car.add(sculptedBody);

  const cabinCenterY = bodyTopY + spec.cabinHeight * 0.48;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(
      spec.width * 0.87,
      spec.cabinHeight * 0.78,
      spec.cabinLength * 0.84
    ),
    glassMat
  );
  cabin.position.set(0, cabinCenterY, spec.cabinOffsetZ);
  cabin.castShadow = true;
  car.add(cabin);

  const bumperHeight = Math.min(0.22, spec.bodyHeight * 0.34);
  const bumperY = wheelY + bumperHeight * 0.5 + 0.02;

  const frontBumper = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 1.02, bumperHeight, 0.22),
    trimDarkMat
  );
  frontBumper.position.set(0, bumperY, halfL + 0.07);
  frontBumper.castShadow = true;
  car.add(frontBumper);

  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 1.02, bumperHeight, 0.22),
    trimDarkMat
  );
  rearBumper.position.set(0, bumperY, -halfL - 0.07);
  rearBumper.castShadow = true;
  car.add(rearBumper);

  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.52, spec.bodyHeight * 0.4, 0.08),
    trimDarkMat
  );
  grille.position.set(0, bodyBottomY + spec.bodyHeight * 0.45, halfL + 0.04);
  car.add(grille);

  if (spec.type === "SUV" || spec.type === "BUS") {
    const railX = spec.width * 0.34;
    const railY = roofTopY + 0.08;
    const railLen = spec.cabinLength * 0.72;
    [-railX, railX].forEach((rx) => {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.07, railLen),
        chromeMat
      );
      rail.position.set(rx, railY, spec.cabinOffsetZ);
      car.add(rail);
    });
  }

  const driverGroup = new THREE.Group();
  const seatOffsetX = -spec.width * 0.18;
  const seatOffsetZ =
    spec.type === "BUS"
      ? spec.length * 0.28
      : spec.cabinOffsetZ + spec.cabinLength * 0.12;

  const driverBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.23, 0.46, 14),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  driverBody.position.set(seatOffsetX, bodyTopY + 0.18, seatOffsetZ);

  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.145, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.6 })
  );
  driverHead.position.set(seatOffsetX, bodyTopY + 0.5, seatOffsetZ);

  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.025, 10, 20),
    trimDarkMat
  );
  steeringWheel.position.set(
    seatOffsetX,
    bodyTopY + 0.32,
    seatOffsetZ + 0.32
  );
  steeringWheel.rotation.x = Math.PI * 0.35;

  driverGroup.add(driverBody, driverHead, steeringWheel);
  car.add(driverGroup);

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3c4,
    emissiveIntensity: 1.8,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xd50000,
    emissiveIntensity: 1.2,
  });

  const lightX = spec.width * 0.34;
  const lightY = bodyBottomY + spec.bodyHeight * 0.52;
  const frontZ = halfL + 0.04;
  const backZ = -halfL - 0.04;

  [-lightX, lightX].forEach((x) => {
    const hlBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.2, 0.06),
      chromeMat
    );
    hlBezel.position.set(x, lightY, frontZ);
    car.add(hlBezel);

    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.15, 0.08),
      headLightMat
    );
    hl.position.set(x, lightY, frontZ + 0.01);
    car.add(hl);

    const tlBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.2, 0.06),
      trimDarkMat
    );
    tlBezel.position.set(x, lightY, backZ);
    car.add(tlBezel);

    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.15, 0.08),
      tailLightMat
    );
    tl.position.set(x, lightY, backZ - 0.01);
    car.add(tl);
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x121212,
    roughness: 0.85,
    metalness: 0.1,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    metalness: 0.9,
    roughness: 0.16,
  });

  const trackHalfX = spec.width * 0.5 + 0.04;
  const wheelConfigs: { pos: [number, number, number]; front: boolean }[] = [
    { pos: [-trackHalfX, wheelY, spec.frontAxleZ], front: true },
    { pos: [trackHalfX, wheelY, spec.frontAxleZ], front: true },
    { pos: [-trackHalfX, wheelY, spec.rearAxleZ], front: false },
    { pos: [trackHalfX, wheelY, spec.rearAxleZ], front: false },
  ];

  const frontPivots: THREE.Group[] = [];
  const spinMeshes: THREE.Object3D[] = [];

  wheelConfigs.forEach(({ pos, front }) => {
    const pivot = new THREE.Group();
    pivot.position.set(...pos);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(
        spec.wheelRadius,
        spec.wheelRadius,
        spec.wheelWidth,
        28
      ),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(spec.wheelRadius * 0.58, 0.035, 10, 24),
      rimMat
    );
    rimRing.rotation.y = Math.PI / 2;

    const hubCap = new THREE.Mesh(
      new THREE.CylinderGeometry(
        spec.wheelRadius * 0.22,
        spec.wheelRadius * 0.22,
        spec.wheelWidth + 0.04,
        14
      ),
      chromeMat
    );
    hubCap.rotation.z = Math.PI / 2;

    spinGroup.add(tire, rimRing, hubCap);

    for (let s = 0; s < 5; s++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(
          spec.wheelWidth * 0.7,
          0.035,
          spec.wheelRadius * 0.56
        ),
        rimMat
      );
      const angle = (s / 5) * Math.PI * 2;
      spoke.position.set(
        0,
        Math.sin(angle) * spec.wheelRadius * 0.28,
        Math.cos(angle) * spec.wheelRadius * 0.28
      );
      spoke.rotation.x = -angle;
      spinGroup.add(spoke);
    }

    pivot.add(spinGroup);
    car.add(pivot);

    spinMeshes.push(spinGroup);
    if (front) frontPivots.push(pivot);
  });

  return {
    car,
    driverGroup,
    frontPivots,
    spinMeshes,
    tailLightMat,
    seatOffsetX,
    seatOffsetZ,
  };
}

function createConeMesh(x: number, y: number, z: number) {
  const coneGroup = new THREE.Group();
  coneGroup.position.set(x, y, z);

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.06, 0.55),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 })
  );
  base.position.y = 0.03;
  base.castShadow = true;

  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.72, 16),
    new THREE.MeshStandardMaterial({ color: 0xff6d00, roughness: 0.5 })
  );
  body.position.y = 0.42;
  body.castShadow = true;

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffab00,
    emissive: 0xff3d00,
    emissiveIntensity: 0.2,
  });
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 12),
    beaconMat
  );
  beacon.position.y = 0.83;

  coneGroup.add(base, body, beacon);
  return { coneGroup, beaconMat };
}

export const ParkingGame: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const soundRef = useRef<SoundEngine>(new SoundEngine());

  const [input, setInput] = useState<DrivingInputState>({
    steering: 0,
    gas: false,
    brake: false,
    gear: "D",
  });

  const [level, setLevel] = useState<number>(1);
  const [vehicleType, setVehicleType] = useState<VehicleType>("CAR");
  const [unlockedVehicles, setUnlockedVehicles] =
    useState<Record<VehicleType, boolean>>(loadInitialUnlocked);
  const [coins, setCoins] = useState<number>(loadInitialCoins);
  const [lastEarnedCoins, setLastEarnedCoins] = useState<number>(0);
  const [rewardMessage, setRewardMessage] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>("CHASE");
  const [status, setStatus] = useState<GameStatus>("DRIVING");
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [nearConeWarning, setNearConeWarning] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [resetTrigger, setResetTrigger] = useState(0);

  const claimedLevelsRef = useRef<Set<number>>(new Set());

  const inputRef = useRef<DrivingInputState>(input);
  inputRef.current = input;

  const cameraModeRef = useRef<CameraViewMode>(cameraMode);
  cameraModeRef.current = cameraMode;

  const statusRef = useRef<GameStatus>(status);
  statusRef.current = status;

  useEffect(() => {
    try {
      window.localStorage.setItem(COINS_STORAGE_KEY, String(coins));
    } catch {
      // ignore storage errors
    }
  }, [coins]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        UNLOCKED_STORAGE_KEY,
        JSON.stringify(unlockedVehicles)
      );
    } catch {
      // ignore storage errors
    }
  }, [unlockedVehicles]);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current.muted = next;
      return next;
    });
  };

  const showNotice = (msg: string) => {
    setRewardMessage(msg);
    window.setTimeout(() => {
      setRewardMessage((cur) => (cur === msg ? null : cur));
    }, 1800);
  };

  const handleVehicleAction = () => {
    const idx = VEHICLE_TYPES.indexOf(vehicleType);
    const nextType = VEHICLE_TYPES[(idx + 1) % VEHICLE_TYPES.length];
    const nextSpec = VEHICLE_SPECS[nextType];

    if (unlockedVehicles[nextType]) {
      setVehicleType(nextType);
      setStatus("DRIVING");
      setElapsedSec(0);
      setNearConeWarning(false);
      setInput({ steering: 0, gas: false, brake: false, gear: "D" });
      showNotice(`${nextSpec.label} Selected`);
      return;
    }

    if (coins >= nextSpec.unlockCost) {
      setCoins((c) => c - nextSpec.unlockCost);
      setUnlockedVehicles((prev) => ({ ...prev, [nextType]: true }));
      setVehicleType(nextType);
      setStatus("DRIVING");
      setElapsedSec(0);
      setNearConeWarning(false);
      setInput({ steering: 0, gas: false, brake: false, gear: "D" });
      soundRef.current.playParked();
      showNotice(`${nextSpec.label} Unlocked! (-${nextSpec.unlockCost})`);
    } else {
      showNotice(`Need ${nextSpec.unlockCost} coins for ${nextSpec.label}`);
    }
  };

  const cycleCameraMode = () => {
    setCameraMode((prev) => {
      const idx = CAMERA_MODES.indexOf(prev);
      return CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    });
  };

  const triggerReset = () => {
    setStatus("DRIVING");
    setElapsedSec(0);
    setLastEarnedCoins(0);
    setNearConeWarning(false);
    setInput({ steering: 0, gas: false, brake: false, gear: "D" });
    setResetTrigger((n) => n + 1);
  };

  const goToLevel = (targetLevel: number) => {
    const next = Math.max(1, Math.min(TOTAL_LEVELS, targetLevel));
    setLevel(next);
    setStatus("DRIVING");
    setElapsedSec(0);
    setLastEarnedCoins(0);
    setNearConeWarning(false);
    setInput({ steering: 0, gas: false, brake: false, gear: "D" });
    setResetTrigger((n) => n + 1);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const spec = VEHICLE_SPECS[vehicleType];
    const cfg = getLevelConfig(level);

    const getSize = () => {
      const w = container.clientWidth || window.innerWidth || 360;
      const h = container.clientHeight || window.innerHeight || 640;
      return { w, h };
    };

    const initialSize = getSize();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87b7e8);

    const camera = new THREE.PerspectiveCamera(
      55,
      initialSize.w / initialSize.h,
      0.1,
      280
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initialSize.w, initialSize.h);
    renderer.shadowMap.enabled = true;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const handleResize = () => {
      const nextSize = getSize();
      camera.aspect = nextSize.w / nextSize.h;
      camera.updateProjectionMatrix();
      renderer.setSize(nextSize.w, nextSize.h);
    };

    window.addEventListener("resize", handleResize);

    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const dirLight = new THREE.DirectionalLight(0xfff8e7, 1.45);
    dirLight.position.set(16, 26, 16);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const segX = 48;
    const segZ = 96;
    const groundGeo = new THREE.PlaneGeometry(
      ARENA_HALF_SIZE * 2,
      ARENA_HALF_SIZE * 2,
      segX,
      segZ
    );
    groundGeo.rotateX(-Math.PI / 2);

    const posAttr = groundGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vz = posAttr.getZ(i);
      posAttr.setY(i, sampleTerrainHeight(vz, cfg));
    }
    groundGeo.computeVertexNormals();

    const ground = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({ color: 0x363a40, roughness: 0.88 })
    );
    ground.receiveShadow = true;
    scene.add(ground);

    const spotY = sampleTerrainHeight(cfg.spotPos.z, cfg) + 0.03;
    const spotSlope = sampleTerrainSlope(cfg.spotPos.z, cfg);
    const spotMat = new THREE.MeshStandardMaterial({
      color: 0x2e7d32,
      roughness: 0.7,
    });
    const spot = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.spotHalfW * 2, cfg.spotHalfL * 2),
      spotMat
    );
    spot.rotation.x = -Math.PI / 2 - Math.atan(spotSlope);
    spot.position.set(cfg.spotPos.x, spotY, cfg.spotPos.z);
    scene.add(spot);

    const obstacles: Obstacle[] = cfg.cones.map(([x, z]) => {
      const y = sampleTerrainHeight(z, cfg);
      const { coneGroup, beaconMat } = createConeMesh(x, y, z);
      scene.add(coneGroup);
      return { x, z, radius: 0.35, mesh: coneGroup, beaconMat };
    });

    const {
      car,
      driverGroup,
      frontPivots,
      spinMeshes,
      tailLightMat,
      seatOffsetX,
      seatOffsetZ,
    } = buildVehicleMesh(spec);

    let speed = 0;
    let heading = cfg.startPos.heading;
    let runSeconds = 0;
    let lastUiTimerPush = 0;
    let nextBeepTime = 0;
    let wasNearCone = false;

    car.position.set(
      cfg.startPos.x,
      sampleTerrainHeight(cfg.startPos.z, cfg),
      cfg.startPos.z
    );
    car.rotation.y = heading;
    scene.add(car);

    let animId = 0;
    let lastTime = performance.now();
    let crashTimeoutId: number | undefined;

    const handleCrash = () => {
      if (statusRef.current === "CRASHED") return;
      statusRef.current = "CRASHED";
      speed = 0;
      setNearConeWarning(false);
      setStatus("CRASHED");
      soundRef.current.playCrash();

      crashTimeoutId = window.setTimeout(() => {
        triggerReset();
      }, 900);
    };

    const checkParkingSuccess = () => {
      const dx = Math.abs(car.position.x - cfg.spotPos.x);
      const dz = Math.abs(car.position.z - cfg.spotPos.z);
      const halfWidthMargin = spec.width * 0.5 + 0.12;
      const halfLengthMargin = spec.length * 0.5 + 0.12;

      const insideSpot =
        dx < cfg.spotHalfW - halfWidthMargin &&
        dz < cfg.spotHalfL - halfLengthMargin;
      const nearlyStopped = Math.abs(speed) < 0.25;

      const normAngle = Math.atan2(Math.sin(heading), Math.cos(heading));
      const aligned =
        Math.abs(normAngle) < 0.3 ||
        Math.abs(Math.abs(normAngle) - Math.PI) < 0.3;

      if (
        insideSpot &&
        nearlyStopped &&
        aligned &&
        statusRef.current === "DRIVING"
      ) {
        statusRef.current = "PARKED";
        spotMat.color.setHex(0x00c853);
        setNearConeWarning(false);
        setStatus("PARKED");
        soundRef.current.playParked();

        const claimKey = level * 10 + VEHICLE_TYPES.indexOf(vehicleType);
        if (!claimedLevelsRef.current.has(claimKey)) {
          claimedLevelsRef.current.add(claimKey);
          const vehicleBonus =
            spec.type === "BUS" ? 30 : spec.type === "SUV" ? 15 : 0;
          const speedBonus = Math.max(0, Math.round((30 - runSeconds) * 2));
          const totalReward = cfg.rewardCoins + vehicleBonus + speedBonus;
          setLastEarnedCoins(totalReward);
          setCoins((c) => c + totalReward);
        } else {
          setLastEarnedCoins(0);
        }
      } else if (!insideSpot && statusRef.current === "PARKED") {
        statusRef.current = "DRIVING";
        spotMat.color.setHex(0x2e7d32);
        setStatus("DRIVING");
      }
    };

    const updateProximityWarnings = (nowMs: number) => {
      if (statusRef.current !== "DRIVING") {
        obstacles.forEach((o) => {
          o.beaconMat.emissiveIntensity = 0.2;
        });
        if (wasNearCone) {
          wasNearCone = false;
          setNearConeWarning(false);
        }
        return;
      }

      const warnRange = spec.collisionRadius + 1.55;
      let closestDist = Infinity;

      for (const obs of obstacles) {
        const dist = Math.hypot(car.position.x - obs.x, car.position.z - obs.z);
        if (dist < closestDist) closestDist = dist;

        if (dist < warnRange) {
          const proximity =
            1 - Math.max(0, dist - spec.collisionRadius) / 1.55;
          obs.beaconMat.emissive.setHex(
            proximity > 0.65 ? 0xff1744 : 0xff9100
          );
          obs.beaconMat.emissiveIntensity = 1.2 + proximity * 2.8;
        } else {
          obs.beaconMat.emissive.setHex(0xff3d00);
          obs.beaconMat.emissiveIntensity = 0.2;
        }
      }

      const isNear = closestDist < warnRange;
      if (isNear !== wasNearCone) {
        wasNearCone = isNear;
        setNearConeWarning(isNear);
      }

      if (isNear && nowMs >= nextBeepTime) {
        const proximity = Math.max(
          0,
          Math.min(1, 1 - (closestDist - spec.collisionRadius) / 1.55)
        );
        const intervalMs = Math.max(110, 460 - proximity * 350);
        const pitch = 740 + proximity * 520;
        soundRef.current.playBeep(pitch, 0.065, 0.11);
        nextBeepTime = nowMs + intervalMs;
      }
    };

    const checkCollisions = () => {
      if (
        Math.abs(car.position.x) > ARENA_HALF_SIZE - spec.width * 0.6 ||
        Math.abs(car.position.z) > ARENA_HALF_SIZE - spec.length * 0.55
      ) {
        handleCrash();
        return;
      }

      for (const obs of obstacles) {
        const dist = Math.hypot(car.position.x - obs.x, car.position.z - obs.z);
        if (dist < spec.collisionRadius + obs.radius) {
          handleCrash();
          return;
        }
      }
    };

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cur = inputRef.current;
      const mode = cameraModeRef.current;

      if (statusRef.current === "DRIVING") {
        runSeconds += dt;
        if (now - lastUiTimerPush > 100) {
          lastUiTimerPush = now;
          setElapsedSec(Number(runSeconds.toFixed(1)));
        }
      }

      if (statusRef.current !== "CRASHED") {
        const maxSpeed =
          cur.gear === "R" ? spec.maxReverseSpeed : spec.maxForwardSpeed;
        const accel = 9.5;
        const brakeDecel = 14.5;
        const drag = 3.2;

        const slopeZ = sampleTerrainSlope(car.position.z, cfg);
        const gravityPull = -slopeZ * Math.cos(heading) * 7.5;

        if (cur.gas && cur.gear !== "N") {
          const dir = cur.gear === "D" ? 1 : -1;
          speed += (dir * accel + gravityPull * 0.45) * dt;
        } else if (cur.brake) {
          if (Math.abs(speed) < 0.2) {
            speed = 0;
          } else {
            speed -= Math.sign(speed) * brakeDecel * dt;
          }
        } else {
          speed += gravityPull * 0.55 * dt;
          const drop = Math.min(Math.abs(speed), drag * dt);
          speed -= Math.sign(speed) * drop;
        }

        speed = Math.max(
          -spec.maxReverseSpeed,
          Math.min(spec.maxForwardSpeed, speed)
        );

        const maxSteerAngle = 0.52;
        const targetSteer = -cur.steering * maxSteerAngle;
        frontPivots.forEach((p) => {
          p.rotation.y += (targetSteer - p.rotation.y) * Math.min(1, dt * 12);
        });

        if (Math.abs(speed) > 0.05) {
          const turnFactor =
            spec.turnRate * cur.steering * Math.sign(speed || 1);
          heading -= turnFactor * (Math.abs(speed) / maxSpeed) * dt;
        }

        const nextX = car.position.x + Math.sin(heading) * speed * dt;
        const nextZ = car.position.z + Math.cos(heading) * speed * dt;
        const nextY = sampleTerrainHeight(nextZ, cfg);

        car.position.set(nextX, nextY, nextZ);
        car.rotation.order = "YXZ";
        car.rotation.y = heading;
        car.rotation.x = -Math.atan(slopeZ) * Math.cos(heading);

        updateProximityWarnings(now);
        checkCollisions();
        if (statusRef.current !== "CRASHED") {
          checkParkingSuccess();
        }
      }

      spinMeshes.forEach((sg) => {
        sg.children[0].rotation.x += speed * dt * 2.5;
      });

      tailLightMat.emissiveIntensity = cur.brake ? 2.6 : 1.0;

      driverGroup.visible = mode !== "DRIVER";

      const sinH = Math.sin(heading);
      const cosH = Math.cos(heading);
      const rightX = cosH;
      const rightZ = -sinH;

      const chaseDist =
        spec.type === "BUS" ? 11.5 : spec.type === "SUV" ? 8.4 : 7.5;
      const chaseHeight =
        spec.type === "BUS" ? 6.2 : spec.type === "SUV" ? 4.8 : 4.2;

      if (mode === "CHASE") {
        const desired = new THREE.Vector3(
          car.position.x - sinH * chaseDist,
          car.position.y + chaseHeight,
          car.position.z - cosH * chaseDist
        );
        camera.position.lerp(desired, Math.min(1, dt * 6));
        camera.lookAt(car.position.x, car.position.y + 1.1, car.position.z);
      } else if (mode === "BUMPER") {
        const bumperGroundY = sampleTerrainHeight(
          car.position.z + cosH * spec.bumperZ,
          cfg
        );
        const desired = new THREE.Vector3(
          car.position.x + sinH * spec.bumperZ,
          bumperGroundY + 0.78,
          car.position.z + cosH * spec.bumperZ
        );
        camera.position.copy(desired);
        camera.lookAt(
          car.position.x + sinH * 10.0,
          bumperGroundY + 0.7,
          car.position.z + cosH * 10.0
        );
      } else if (mode === "TOP") {
        const topHeight = spec.type === "BUS" ? 19.5 : 15.5;
        const desired = new THREE.Vector3(
          car.position.x - sinH * 1.2,
          car.position.y + topHeight,
          car.position.z - cosH * 1.2 - 1.5
        );
        camera.position.lerp(desired, Math.min(1, dt * 6));
        camera.lookAt(car.position.x, car.position.y, car.position.z - 2.0);
      } else if (mode === "DRIVER") {
        const seatX =
          car.position.x + rightX * seatOffsetX + sinH * seatOffsetZ;
        const seatZ =
          car.position.z + rightZ * seatOffsetX + cosH * seatOffsetZ;
        const seatGroundY = sampleTerrainHeight(seatZ, cfg);
        camera.position.set(seatX, seatGroundY + spec.eyeHeight, seatZ);
        camera.lookAt(
          seatX + sinH * 11.0,
          seatGroundY + spec.eyeHeight - 0.22,
          seatZ + cosH * 11.0
        );
      }

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      if (crashTimeoutId !== undefined) {
        window.clearTimeout(crashTimeoutId);
      }
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animId);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [level, vehicleType, resetTrigger]);

  const currentCfg = getLevelConfig(level);
  const nextVehicleIdx =
    (VEHICLE_TYPES.indexOf(vehicleType) + 1) % VEHICLE_TYPES.length;
  const nextVehicleSpec = VEHICLE_SPECS[VEHICLE_TYPES[nextVehicleIdx]];
  const nextIsLocked = !unlockedVehicles[nextVehicleSpec.type];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      <div ref={mountRef} className="h-full w-full" />

      {/* Top HUD */}
      <div className="pointer-events-none fixed top-3 inset-x-2.5 z-30 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <div className="rounded-2xl bg-slate-900/90 px-2.5 py-2 text-[11px] font-extrabold text-amber-300 border border-amber-400/30 shadow-lg backdrop-blur">
            <span>COIN </span>
            <span>{coins}</span>
          </div>

          <div className="rounded-2xl bg-slate-900/90 px-2.5 py-2 text-[11px] font-extrabold text-cyan-300 border border-cyan-400/30 shadow-lg backdrop-blur">
            <span>{elapsedSec.toFixed(1)}s</span>
          </div>

          <button
            type="button"
            onClick={triggerReset}
            className="pointer-events-auto rounded-2xl bg-slate-900/85 px-2.5 py-2 text-[11px] font-bold text-slate-200 border border-white/15 shadow-lg backdrop-blur active:scale-95"
          >
            RESET
          </button>

          <div className="pointer-events-auto flex items-center rounded-2xl bg-slate-900/85 border border-white/15 shadow-lg backdrop-blur overflow-hidden">
            <button
              type="button"
              onClick={() => goToLevel(level - 1)}
              className="px-2 py-2 text-xs font-extrabold text-slate-200 active:bg-white/10"
            >
              ‹
            </button>
            <span className="px-1.5 text-[11px] font-extrabold text-emerald-300">
              {currentCfg.title}
            </span>
            <button
              type="button"
              onClick={() => goToLevel(level + 1)}
              className="px-2 py-2 text-xs font-extrabold text-slate-200 active:bg-white/10"
            >
              ›
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleVehicleAction}
            className="pointer-events-auto flex items-center gap-1 rounded-2xl bg-slate-900/85 px-2.5 py-2 text-[11px] font-bold text-white border border-white/15 shadow-lg backdrop-blur active:scale-95"
          >
            <span className="text-amber-400">
              {nextIsLocked ? `LOCK ${nextVehicleSpec.unlockCost}` : "VEH"}
            </span>
            <span>
              {nextIsLocked
                ? `→ ${nextVehicleSpec.label}`
                : VEHICLE_SPECS[vehicleType].label}
            </span>
          </button>

          <button
            type="button"
            onClick={cycleCameraMode}
            className="pointer-events-auto flex items-center gap-1 rounded-2xl bg-slate-900/85 px-2.5 py-2 text-[11px] font-bold text-white border border-white/15 shadow-lg backdrop-blur active:scale-95"
          >
            <span className="text-sky-400">CAM</span>
            <span>{cameraMode}</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="pointer-events-auto rounded-2xl bg-slate-900/85 px-2.5 py-2 text-[11px] font-extrabold text-slate-200 border border-white/15 shadow-lg backdrop-blur active:scale-95"
          >
            {muted ? "MUTE" : "SFX"}
          </button>
        </div>
      </div>

      {/* Proximity warning banner near cones */}
      {nearConeWarning && status === "DRIVING" && (
        <div className="pointer-events-none fixed top-16 inset-x-0 z-30 flex justify-center px-4">
          <div className="rounded-2xl bg-amber-600/95 px-4 py-1 text-xs font-extrabold text-white shadow-xl border border-amber-200/50 animate-pulse">
            WARN! Cone Nearby
          </div>
        </div>
      )}

      {/* Reward / Unlock toast */}
      {rewardMessage && (
        <div className="pointer-events-none fixed top-24 inset-x-0 z-30 flex justify-center px-4">
          <div className="rounded-2xl bg-slate-900/95 px-4 py-1.5 text-xs font-extrabold text-amber-300 border border-amber-400/30 shadow-xl">
            {rewardMessage}
          </div>
        </div>
      )}

      {/* Parked banner */}
      {status === "PARKED" && (
        <div className="fixed top-24 inset-x-0 z-30 flex flex-col items-center gap-2 px-4">
          <div className="pointer-events-none rounded-2xl bg-emerald-600/95 px-6 py-2.5 text-base font-extrabold text-white shadow-2xl border border-emerald-200/40 text-center">
            <div>Parked! ({elapsedSec.toFixed(1)}s)</div>
            {lastEarnedCoins > 0 && (
              <div className="text-xs font-bold text-amber-200 mt-0.5">
                +{lastEarnedCoins} Coins
              </div>
            )}
          </div>
          {level < TOTAL_LEVELS && (
            <button
              type="button"
              onClick={() => goToLevel(level + 1)}
              className="rounded-2xl bg-sky-600/95 px-5 py-2 text-xs font-extrabold text-white shadow-xl border border-sky-200/40 active:scale-95"
            >
              Next Level ({level + 1}) ›
            </button>
          )}
        </div>
      )}

      {status === "CRASHED" && (
        <div className="pointer-events-none fixed top-24 inset-x-0 z-30 flex justify-center px-4">
          <div className="rounded-2xl bg-red-600/95 px-6 py-3 text-sm font-extrabold text-white shadow-2xl border border-red-200/40">
            Crash! Restarting...
          </div>
        </div>
      )}

      <DrivingControls input={input} onChange={setInput} />
    </div>
  );
};

    
            
                    
