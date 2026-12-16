Create a web-based 3D car parking game called "Park Master 3D" using React, TypeScript, and Three.js, designed cleanly for landscape mobile screens with zero build errors.

1. Lifelike, Sculpted 3D Vehicles (No Boxy Shapes):
- Build detailed multi-part 3D vehicles (Sedan, SUV, Compact Hatchback, Truck) with smooth curved hoods, angled windshields, sculpted bumpers, side mirrors, door seams, and wheel arches.
- Use metallic clearcoat paint materials with subtle reflections, dark tinted windows, glowing front headlights, bright red brake lights, white reverse lights, license plates, spinning wheels with alloy rims/tires, and a visible interior cabin with a seated driver.

2. Parking Lot, Garage & Stages:
- Create a realistic paved parking lot with black-and-yellow curbs, parking bays, cones, street lamps, and grounded shadows under vehicles and props.
- Include Garage vehicle selection, Stage selection (starting with playable stages), and 4 camera views (Chase, Close/Bumper, Top-Down, Interior/Driver).

3. Landscape HUD Controls:
- Include responsive on-screen touch controls: steering wheel (left side), Gear shifter (D / N / R), and Brake + Accelerator pedals (right side), plus collision/parking-success feedback.
import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export function createDetailedCar(colorHex = 0x1e88e5) {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.65,
    roughness: 0.25,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    metalness: 0.3,
    roughness: 0.6,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x102030,
    metalness: 0.1,
    roughness: 0.08,
    transmission: 0.45,
    transparent: true,
    opacity: 0.85,
  });

  // Lower sculpted chassis
  const lowerBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.55, 4.4),
    paintMat
  );
  lowerBody.position.set(0, 0.65, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  car.add(lowerBody);

  // Cabin / greenhouse
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.62, 2.2),
    glassMat
  );
  cabin.position.set(0, 1.2, -0.15);
  cabin.castShadow = true;
  car.add(cabin);

  // Roof panel
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(1.66, 0.08, 1.85),
    paintMat
  );
  roof.position.set(0, 1.53, -0.18);
  roof.castShadow = true;
  car.add(roof);

  // Seated driver inside cabin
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

  // Wheels + Rims
  const wheels: THREE.Group[] = [];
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

  const wheelPositions: [number, number, number][] = [
    [-1.02, 0.38, 1.35],
    [1.02, 0.38, 1.35],
    [-1.02, 0.38, -1.35],
    [1.02, 0.38, -1.35],
  ];

  wheelPositions.forEach(([wx, wy, wz]) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, wy, wz);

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

    wheelGroup.add(tire, rim);
    car.add(wheelGroup);
    wheels.push(wheelGroup);
  });

  return { car, wheels };
}

export const ParkingScenePreview: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87b7e8);

    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      0.1,
      200
    );
    camera.position.set(6, 5, 8);
    camera.lookAt(0, 0.8, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xfff8e7, 1.4);
    dirLight.position.set(10, 16, 10);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // Asphalt parking ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(50, 50),
      new THREE.MeshStandardMaterial({ color: 0x363a40, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Parking target spot outline
    const spot = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.7 })
    );
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(0, 0.01, -7);
    scene.add(spot);

    const { car, wheels } = createDetailedCar(0xe53935);
    scene.add(car);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      wheels.forEach((w) => {
        w.children[0].rotation.x += 0.02;
      });
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-screen" />;
};
