
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { DrivingControls, DrivingInputState } from "./DrivingControls";

export type CameraViewMode = "CHASE" | "BUMPER" | "TOP" | "DRIVER";
export type GameStatus = "DRIVING" | "PARKED" | "CRASHED";
export type VehicleType = "CAR" | "SUV" | "BUS";

const CAMERA_MODES: CameraViewMode[] = ["CHASE", "BUMPER", "TOP", "DRIVER"];
const VEHICLE_TYPES: VehicleType[] = ["CAR", "SUV", "BUS"];

interface VehicleSpec {
  type: VehicleType;
  label: string;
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

const SPOT_POS = { x: 0, z: -12 };
const SPOT_HALF_W = 1.65; // widened slightly so SUV & Bus also fit cleanly
const SPOT_HALF_L = 4.8; // long enough for Bus
const ARENA_HALF_SIZE = 42;

interface Obstacle {
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Object3D;
}

function buildVehicleMesh(spec: VehicleSpec) {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color: spec.colorHex,
    metalness: 0.6,
    roughness: 0.28,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x102030,
    metalness: 0.1,
    roughness: 0.08,
    transparent: true,
    opacity: 0.82,
  });

  const wheelY = spec.wheelRadius;
  const bodyCenterY = wheelY + spec.bodyHeight * 0.5 + 0.05;

  const lowerBody = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width, spec.bodyHeight, spec.length),
    paintMat
  );
  lowerBody.position.set(0, bodyCenterY, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  car.add(lowerBody);

  const cabinCenterY = bodyCenterY + spec.bodyHeight * 0.5 + spec.cabinHeight * 0.5 - 0.02;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.88, spec.cabinHeight, spec.cabinLength),
    glassMat
  );
  cabin.position.set(0, cabinCenterY, spec.cabinOffsetZ);
  cabin.castShadow = true;
  car.add(cabin);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.85, 0.09, spec.cabinLength * 0.9),
    paintMat
  );
  roof.position.set(
    0,
    cabinCenterY + spec.cabinHeight * 0.5 + 0.04,
    spec.cabinOffsetZ
  );
  roof.castShadow = true;
  car.add(roof);

  // Driver model inside cabin
  const driverGroup = new THREE.Group();
  const seatOffsetX = -spec.width * 0.18;
  const seatOffsetZ =
    spec.type === "BUS"
      ? spec.length * 0.28
      : spec.cabinOffsetZ + spec.cabinLength * 0.12;

  const driverBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0x2b3a4a })
  );
  driverBody.position.set(seatOffsetX, bodyCenterY + 0.35, seatOffsetZ);

  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xd9a077 })
  );
  driverHead.position.set(seatOffsetX, bodyCenterY + 0.66, seatOffsetZ);
  driverGroup.add(driverBody, driverHead);
  car.add(driverGroup);

  // Headlights & Taillights
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3c4,
    emissiveIntensity: 1.4,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e1e,
    emissive: 0xb80000,
    emissiveIntensity: 1.1,
  });

  const lightX = spec.width * 0.34;
  const frontZ = spec.length * 0.5 + 0.02;
  const backZ = -spec.length * 0.5 - 0.02;

  [-lightX, lightX].forEach((x) => {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.18, 0.08),
      headLightMat
    );
    hl.position.set(x, bodyCenterY + 0.05, frontZ);
    car.add(hl);

    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.08),
      tailLightMat
    );
    tl.position.set(x, bodyCenterY + 0.05, backZ);
    car.add(tl);
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141414,
    roughness: 0.85,
    metalness: 0.1,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd0d6dc,
    metalness: 0.85,
    roughness: 0.2,
  });

  const trackHalfX = spec.width * 0.5 + 0.03;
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
        24
      ),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(
        spec.wheelRadius * 0.62,
        spec.wheelRadius * 0.62,
        spec.wheelWidth + 0.02,
        16
      ),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;

    spinGroup.add(tire, rim);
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

function createConeMesh(x: number, z: number) {
  const coneGroup = new THREE.Group();
  coneGroup.position.set(x, 0, z);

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

  coneGroup.add(base, body);
  return coneGroup;
}

export const ParkingGame: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [input, setInput] = useState<DrivingInputState>({
    steering: 0,
    gas: false,
    brake: false,
    gear: "D",
  });

  const [vehicleType, setVehicleType] = useState<VehicleType>("CAR");
  const [cameraMode, setCameraMode] = useState<CameraViewMode>("CHASE");
  const [status, setStatus] = useState<GameStatus>("DRIVING");
  const [resetTrigger, setResetTrigger] = useState(0);

  const inputRef = useRef<DrivingInputState>(input);
  inputRef.current = input;

  const cameraModeRef = useRef<CameraViewMode>(cameraMode);
  cameraModeRef.current = cameraMode;

  const statusRef = useRef<GameStatus>(status);
  statusRef.current = status;

  const cycleVehicleType = () => {
    setVehicleType((prev) => {
      const idx = VEHICLE_TYPES.indexOf(prev);
      return VEHICLE_TYPES[(idx + 1) % VEHICLE_TYPES.length];
    });
    setStatus("DRIVING");
    setInput({ steering: 0, gas: false, brake: false, gear: "D" });
  };

  const cycleCameraMode = () => {
    setCameraMode((prev) => {
      const idx = CAMERA_MODES.indexOf(prev);
      return CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    });
  };

  const triggerReset = () => {
    setStatus("DRIVING");
    setInput({ steering: 0, gas: false, brake: false, gear: "D" });
    setResetTrigger((n) => n + 1);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const spec = VEHICLE_SPECS[vehicleType];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87b7e8);

    const camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / container.clientHeight,
      0.1,
      250
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xfff8e7, 1.4);
    dirLight.position.set(14, 22, 14);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_HALF_SIZE * 2, ARENA_HALF_SIZE * 2),
      new THREE.MeshStandardMaterial({ color: 0x363a40, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const spotMat = new THREE.MeshStandardMaterial({
      color: 0x2e7d32,
      roughness: 0.7,
    });
    const spot = new THREE.Mesh(
      new THREE.PlaneGeometry(SPOT_HALF_W * 2, SPOT_HALF_L * 2),
      spotMat
    );
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(SPOT_POS.x, 0.01, SPOT_POS.z);
    scene.add(spot);

    const coneCoords: [number, number][] = [
      [-2.3, -6.8],
      [2.3, -6.8],
      [-2.3, -17.2],
      [2.3, -17.2],
      [-4.2, -3.5],
      [4.2, -4.5],
    ];
    const obstacles: Obstacle[] = coneCoords.map(([x, z]) => {
      const mesh = createConeMesh(x, z);
      scene.add(mesh);
      return { x, z, radius: 0.35, mesh };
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
    car.position.set(0, 0, 8);
    scene.add(car);

    let speed = 0;
    let heading = 0;
    let animId = 0;
    let lastTime = performance.now();
    let crashTimeoutId: number | undefined;

    const handleCrash = () => {
      if (statusRef.current === "CRASHED") return;
      statusRef.current = "CRASHED";
      speed = 0;
      setStatus("CRASHED");

      crashTimeoutId = window.setTimeout(() => {
        triggerReset();
      }, 900);
    };

    const checkParkingSuccess = () => {
      const dx = Math.abs(car.position.x - SPOT_POS.x);
      const dz = Math.abs(car.position.z - SPOT_POS.z);
      const halfWidthMargin = spec.width * 0.5 + 0.15;
      const halfLengthMargin = spec.length * 0.5 + 0.15;

      const insideSpot =
        dx < SPOT_HALF_W - halfWidthMargin &&
        dz < SPOT_HALF_L - halfLengthMargin;
      const nearlyStopped = Math.abs(speed) < 0.25;

      const normAngle = Math.atan2(Math.sin(heading), Math.cos(heading));
      const aligned =
        Math.abs(normAngle) < 0.28 ||
        Math.abs(Math.abs(normAngle) - Math.PI) < 0.28;

      if (insideSpot && nearlyStopped && aligned && statusRef.current === "DRIVING") {
        statusRef.current = "PARKED";
        spotMat.color.setHex(0x00c853);
        setStatus("PARKED");
      } else if (!insideSpot && statusRef.current === "PARKED") {
        statusRef.current = "DRIVING";
        spotMat.color.setHex(0x2e7d32);
        setStatus("DRIVING");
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

      if (statusRef.current !== "CRASHED") {
        const maxSpeed =
          cur.gear === "R" ? spec.maxReverseSpeed : spec.maxForwardSpeed;
        const accel = 9.0;
        const brakeDecel = 14.0;
        const drag = 3.5;

        if (cur.gas && cur.gear !== "N") {
          const dir = cur.gear === "D" ? 1 : -1;
          speed += dir * accel * dt;
        } else if (cur.brake) {
          if (Math.abs(speed) < 0.2) {
            speed = 0;
          } else {
            speed -= Math.sign(speed) * brakeDecel * dt;
          }
        } else {
          const drop = Math.min(Math.abs(speed), drag * dt);
          speed -= Math.sign(speed) * drop;
        }

        speed = Math.max(-spec.maxReverseSpeed, Math.min(spec.maxForwardSpeed, speed));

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

        car.rotation.y = heading;
        car.position.x += Math.sin(heading) * speed * dt;
        car.position.z += Math.cos(heading) * speed * dt;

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

      const chaseDist = spec.type === "BUS" ? 11.5 : spec.type === "SUV" ? 8.4 : 7.5;
      const chaseHeight = spec.type === "BUS" ? 6.2 : spec.type === "SUV" ? 4.8 : 4.2;

      if (mode === "CHASE") {
        const desired = new THREE.Vector3(
          car.position.x - sinH * chaseDist,
          chaseHeight,
          car.position.z - cosH * chaseDist
        );
        camera.position.lerp(desired, Math.min(1, dt * 6));
        camera.lookAt(car.position.x, car.position.y + 1.1, car.position.z);
      } else if (mode === "BUMPER") {
        const desired = new THREE.Vector3(
          car.position.x + sinH * spec.bumperZ,
          0.78,
          car.position.z + cosH * spec.bumperZ
        );
        camera.position.copy(desired);
        camera.lookAt(
          car.position.x + sinH * 10.0,
          0.7,
          car.position.z + cosH * 10.0
        );
      } else if (mode === "TOP") {
        const topHeight = spec.type === "BUS" ? 19.0 : 15.0;
        const desired = new THREE.Vector3(
          car.position.x - sinH * 1.2,
          topHeight,
          car.position.z - cosH * 1.2 - 1.5
        );
        camera.position.lerp(desired, Math.min(1, dt * 6));
        camera.lookAt(car.position.x, 0, car.position.z - 2.0);
      } else if (mode === "DRIVER") {
        const seatX =
          car.position.x + rightX * seatOffsetX + sinH * seatOffsetZ;
        const seatZ =
          car.position.z + rightZ * seatOffsetX + cosH * seatOffsetZ;
        camera.position.set(seatX, spec.eyeHeight, seatZ);
        camera.lookAt(
          seatX + sinH * 11.0,
          spec.eyeHeight - 0.22,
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
      cancelAnimationFrame(animId);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [vehicleType, resetTrigger]);

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <div ref={mountRef} className="h-full w-full" />

      {/* Top bar: Reset (left), Vehicle switcher & Camera switcher (right) */}
      <div className="pointer-events-none fixed top-4 inset-x-4 z-30 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={triggerReset}
          className="pointer-events-auto flex items-center gap-1.5 rounded-2xl bg-slate-900/85 px-3.5 py-2.5 text-xs font-bold text-amber-300 border border-white/15 shadow-lg backdrop-blur active:scale-95"
        >
          <span>RESET</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleVehicleType}
            className="pointer-events-auto flex items-center gap-1.5 rounded-2xl bg-slate-900/85 px-3.5 py-2.5 text-xs font-bold text-white border border-white/15 shadow-lg backdrop-blur active:scale-95"
          >
            <span className="text-amber-400">VEH</span>
            <span>{VEHICLE_SPECS[vehicleType].label}</span>
          </button>

          <button
            type="button"
            onClick={cycleCameraMode}
            className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-slate-900/85 px-3.5 py-2.5 text-xs font-bold text-white border border-white/15 shadow-lg backdrop-blur active:scale-95"
          >
            <span className="text-sky-400">CAM</span>
            <span>{cameraMode}</span>
          </button>
        </div>
      </div>

      {status === "PARKED" && (
        <div className="pointer-events-none fixed top-20 inset-x-0 z-30 flex justify-center px-4">
          <div className="rounded-2xl bg-emerald-600/95 px-6 py-3 text-base font-extrabold text-white shadow-2xl border border-emerald-200/40">
            Parked!
          </div>
        </div>
      )}

      {status === "CRASHED" && (
        <div className="pointer-events-none fixed top-20 inset-x-0 z-30 flex justify-center px-4">
          <div className="rounded-2xl bg-red-600/95 px-6 py-3 text-sm font-extrabold text-white shadow-2xl border border-red-200/40">
            Crash! Restarting...
          </div>
        </div>
      )}

      <DrivingControls input={input} onChange={setInput} />
    </div>
  );
};

