import React, { useRef, useState } from "react";

export type GearMode = "D" | "N" | "R";

export interface DrivingInputState {
  steering: number; // -1 (left) to +1 (right)
  gas: boolean;
  brake: boolean;
  gear: GearMode;
}

interface DrivingControlsProps {
  input: DrivingInputState;
  onChange: (next: DrivingInputState) => void;
}

export const DrivingControls: React.FC<DrivingControlsProps> = ({
  input,
  onChange,
}) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [draggingWheel, setDraggingWheel] = useState(false);

  const updateSteeringFromClientX = (clientX: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const maxRadius = rect.width * 0.45;
    const normalized = Math.max(-1, Math.min(1, (clientX - centerX) / maxRadius));
    onChange({ ...input, steering: normalized });
  };

  const resetSteering = () => {
    setDraggingWheel(false);
    onChange({ ...input, steering: 0 });
  };

  const setGear = (gear: GearMode) => {
    onChange({ ...input, gear });
  };

  const setGas = (gas: boolean) => {
    onChange({ ...input, gas });
  };

  const setBrake = (brake: boolean) => {
    onChange({ ...input, brake });
  };

  const wheelAngleDeg = input.steering * 135;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 select-none">
      {/* Top bar: Gear selector (D / N / R) */}
      <div className="flex items-center justify-center">
        <div className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-slate-900/85 px-3 py-2 backdrop-blur border border-white/15 shadow-lg">
          <span className="text-xs font-semibold tracking-wider text-slate-300 mr-1">
            GEAR
          </span>
          {(["R", "N", "D"] as GearMode[]).map((g) => {
            const active = input.gear === g;
            const activeColor =
              g === "R"
                ? "bg-amber-500 text-slate-950"
                : g === "D"
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-600 text-white";
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGear(g)}
                className={`h-10 w-10 rounded-xl font-bold text-sm transition active:scale-95 ${
                  active ? activeColor : "bg-slate-800 text-slate-300"
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom bar: Steering Wheel (Left) & Pedals (Right) */}
      <div className="flex items-end justify-between gap-4">
        {/* Steering Wheel */}
        <div
          ref={wheelRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDraggingWheel(true);
            updateSteeringFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingWheel) return;
            updateSteeringFromClientX(e.clientX);
          }}
          onPointerUp={resetSteering}
          onPointerCancel={resetSteering}
          className="pointer-events-auto relative flex h-32 w-32 items-center justify-center rounded-full border-8 border-slate-200 bg-slate-900/75 shadow-2xl touch-none"
          style={{
            transform: `rotate(${wheelAngleDeg}deg)`,
            transition: draggingWheel ? "none" : "transform 140ms ease-out",
          }}
        >
          {/* Horizontal & vertical wheel spokes */}
          <div className="h-2.5 w-full bg-slate-300 rounded-full" />
          <div className="absolute bottom-1.5 h-12 w-2.5 bg-slate-300 rounded-full" />
          <div className="absolute flex h-11 w-11 items-center justify-center rounded-full bg-slate-800 border-2 border-slate-400 text-[10px] font-bold text-white">
            PARK
          </div>
        </div>

        {/* Pedals: Brake & Gas */}
        <div className="pointer-events-auto flex items-end gap-3">
          <button
            type="button"
            onPointerDown={() => setBrake(true)}
            onPointerUp={() => setBrake(false)}
            onPointerLeave={() => setBrake(false)}
            onPointerCancel={() => setBrake(false)}
            className={`flex h-24 w-16 flex-col items-center justify-center rounded-xl border-2 font-bold text-xs shadow-lg touch-none transition active:scale-95 ${
              input.brake
                ? "border-red-300 bg-red-600 text-white"
                : "border-red-500/60 bg-slate-900/85 text-red-400"
            }`}
          >
            <span>BRAKE</span>
          </button>

          <button
            type="button"
            onPointerDown={() => setGas(true)}
            onPointerUp={() => setGas(false)}
            onPointerLeave={() => setGas(false)}
            onPointerCancel={() => setGas(false)}
            className={`flex h-28 w-16 flex-col items-center justify-center rounded-xl border-2 font-bold text-xs shadow-lg touch-none transition active:scale-95 ${
              input.gas
                ? "border-emerald-300 bg-emerald-500 text-slate-950"
                : "border-emerald-500/60 bg-slate-900/85 text-emerald-400"
            }`}
          >
            <span>GAS</span>
          </button>
        </div>
      </div>
    </div>
  );
};
import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { DrivingControls, DrivingInputState } from "./DrivingControls";

function buildCarMesh(colorHex = 0xe53935) {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.65,
    roughness: 0.25,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x102030,
    metalness: 0.1,
    roughness: 0.08,
    transparent: true,
    opacity: 0.82,
  });

  const lowerBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.55, 4.4),
    paintMat
  );
  lowerBody.position.set(0, 0.65, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  car.add(lowerBody);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.62, 2.2),
    glassMat
  );
  cabin.position.set(0, 1.2, -0.15);
  cabin.castShadow = true;
  car.add(cabin);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.08, 1.85),
    paintMat
  );
  roof.position.set(0, 1.53, -0.18);
  roof.castShadow = true;
  car.add(roof);

  // Driver inside cabin
  const driverBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0x2b3a4a })
  );
  driverBody.position.set(-0.38, 1.05, 0.15);
  car.add(driverBody);

  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xd9a077 })
  );
  driverHead.position.set(-0.38, 1.36, 0.15);
  car.add(driverHead);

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

  [-0.68, 0.68].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headLightMat);
    hl.position.set(x, 0.72, 2.22);
    car.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), tailLightMat);
    tl.position.set(x, 0.74, -2.22);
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

  const wheelConfigs: { pos: [number, number, number]; front: boolean }[] = [
    { pos: [-1.02, 0.38, 1.35], front: true },
    { pos: [1.02, 0.38, 1.35], front: true },
    { pos: [-1.02, 0.38, -1.35], front: false },
    { pos: [1.02, 0.38, -1.35], front: false },
  ];

  const frontPivots: THREE.Group[] = [];
  const spinMeshes: THREE.Object3D[] = [];

  wheelConfigs.forEach(({ pos, front }) => {
    const pivot = new THREE.Group();
    pivot.position.set(...pos);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.32, 24),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;

    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.34, 16),
      rimMat
    );
    rim.rotation.z = Math.PI / 2;

    spinGroup.add(tire, rim);
    pivot.add(spinGroup);
    car.add(pivot);

    spinMeshes.push(spinGroup);
    if (front) frontPivots.push(pivot);
  });

  return { car, frontPivots, spinMeshes, tailLightMat };
}

export const ParkingGame: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [input, setInput] = useState<DrivingInputState>({
    steering: 0,
    gas: false,
    brake: false,
    gear: "D",
  });

  const inputRef = useRef<DrivingInputState>(input);
  inputRef.current = input;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87b7e8);

    const camera = new THREE.PerspectiveCamera(
      52,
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
    dirLight.position.set(12, 18, 12);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: 0x363a40, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const spot = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 5.4),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.7 })
    );
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(0, 0.01, -12);
    scene.add(spot);

    const { car, frontPivots, spinMeshes, tailLightMat } = buildCarMesh(0xe53935);
    scene.add(car);

    let speed = 0;
    let heading = 0;
    let animId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const cur = inputRef.current;
      const maxSpeed = cur.gear === "R" ? 5.5 : 10.5;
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

      speed = Math.max(-maxSpeed, Math.min(maxSpeed, speed));

      // Steer front wheels & turn car when moving
      const maxSteerAngle = 0.52;
      const targetSteer = -cur.steering * maxSteerAngle;
      frontPivots.forEach((p) => {
        p.rotation.y += (targetSteer - p.rotation.y) * Math.min(1, dt * 12);
      });

      if (Math.abs(speed) > 0.05) {
        const turnRate = 1.9 * cur.steering * Math.sign(speed || 1);
        heading -= turnRate * (Math.abs(speed) / maxSpeed) * dt;
      }

      car.rotation.y = heading;
      car.position.x += Math.sin(heading) * speed * dt;
      car.position.z += Math.cos(heading) * speed * dt;

      // Spin wheels
      spinMeshes.forEach((sg) => {
        sg.children[0].rotation.x += speed * dt * 2.5;
      });

      // Brake light intensity
      tailLightMat.emissiveIntensity = cur.brake ? 2.6 : 1.0;

      // Chase camera following behind car
      const camDist = 7.5;
      const camHeight = 4.2;
      const desiredCamX = car.position.x - Math.sin(heading) * camDist;
      const desiredCamZ = car.position.z - Math.cos(heading) * camDist;
      camera.position.lerp(
        new THREE.Vector3(desiredCamX, camHeight, desiredCamZ),
        Math.min(1, dt * 6)
      );
      camera.lookAt(car.position.x, car.position.y + 1.0, car.position.z);

      renderer.render(scene, camera);
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <div ref={mountRef} className="h-full w-full" />
      <DrivingControls input={input} onChange={setInput} />
    </div>
  );
};
