import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { DrivingControls, DrivingInputState } from "./DrivingControls";

export type CameraViewMode = "CHASE" | "BUMPER" | "TOP" | "DRIVER";

const CAMERA_MODES: CameraViewMode[] = ["CHASE", "BUMPER", "TOP", "DRIVER"];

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

  // Driver inside cabin (visible in exterior & bumper/top views)
  const driverGroup = new THREE.Group();
  const driverBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0x2b3a4a })
  );
  driverBody.position.set(-0.38, 1.05, 0.15);

  const driverHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xd9a077 })
  );
  driverHead.position.set(-0.38, 1.36, 0.15);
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

  return { car, driverGroup, frontPivots, spinMeshes, tailLightMat };
}

export const ParkingGame: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [input, setInput] = useState<DrivingInputState>({
    steering: 0,
    gas: false,
    brake: false,
    gear: "D",
  });

  const [cameraMode, setCameraMode] = useState<CameraViewMode>("CHASE");

  const inputRef = useRef<DrivingInputState>(input);
  inputRef.current = input;

  const cameraModeRef = useRef<CameraViewMode>(cameraMode);
  cameraModeRef.current = cameraMode;

  const cycleCameraMode = () => {
    setCameraMode((prev) => {
      const idx = CAMERA_MODES.indexOf(prev);
      return CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    });
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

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

    const { car, driverGroup, frontPivots, spinMeshes, tailLightMat } =
      buildCarMesh(0xe53935);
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
      const mode = cameraModeRef.current;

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

      spinMeshes.forEach((sg) => {
        sg.children[0].rotation.x += speed * dt * 2.5;
      });

      tailLightMat.emissiveIntensity = cur.brake ? 2.6 : 1.0;

      // Hide driver model when sitting in the driver's seat so camera isn't blocked
      driverGroup.visible = mode !== "DRIVER";

      const sinH = Math.sin(heading);
      const cosH = Math.cos(heading);
      // Right vector on XZ plane for heading rotation around +Y
      const rightX = cosH;
      const rightZ = -sinH;

      if (mode === "CHASE") {
        const desired = new THREE.Vector3(
          car.position.x - sinH * 7.5,
          4.2,
          car.position.z - cosH * 7.5
        );
        camera.position.lerp(desired, Math.min(1, dt * 6));
        camera.lookAt(car.position.x, car.position.y + 1.0, car.position.z);
      } else if (mode === "BUMPER") {
        // Close low angle near the front bumper
        const desired = new THREE.Vector3(
          car.position.x + sinH * 2.45,
          0.72,
          car.position.z + cosH * 2.45
        );
        camera.position.copy(desired);
        camera.lookAt(
          car.position.x + sinH * 9.0,
          0.65,
          car.position.z + cosH * 9.0
        );
      } else if (mode === "TOP") {
        // High top-down parking view
        const desired = new THREE.Vector3(
          car.position.x - sinH * 1.2,
          14.5,
          car.position.z - cosH * 1.2 - 1.5
        );
        camera.position.lerp(desired, Math.min(1, dt * 6));
        camera.lookAt(car.position.x, 0, car.position.z - 2.0);
      } else if (mode === "DRIVER") {
        // Interior driver seat looking forward through windshield
        const seatX = car.position.x - rightX * 0.38 + sinH * 0.12;
        const seatZ = car.position.z - rightZ * 0.38 + cosH * 0.12;
        camera.position.set(seatX, 1.38, seatZ);
        camera.lookAt(
          seatX + sinH * 10.0,
          1.15,
          seatZ + cosH * 10.0
        );
      }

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

      {/* Camera switcher button (top-right) */}
      <div className="pointer-events-none fixed top-4 right-4 z-30">
        <button
          type="button"
          onClick={cycleCameraMode}
          className="pointer-events-auto flex items-center gap-2 rounded-2xl bg-slate-900/85 px-3.5 py-2.5 text-xs font-bold text-white border border-white/15 shadow-lg backdrop-blur active:scale-95"
        >
          <span className="text-sky-400">CAM</span>
          <span>{cameraMode}</span>
        </button>
      </div>

      <DrivingControls input={input} onChange={setInput} />
    </div>
  );
};
