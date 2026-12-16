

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
  const halfW = spec.width * 0.5;
  const halfL = spec.length * 0.5;
  const bodyBottomY = wheelY + 0.08;
  const bodyTopY = bodyBottomY + spec.bodyHeight;
  const roofTopY = bodyTopY + spec.cabinHeight;

  // ካብ ጎድኒ ዝተቀረጸ ቅርጺ መኪና (ExtrudeGeometry)
  // ኣብ 2D shape: x = ርሕቐት ካብ ማእከል (z), y = ቁመት (y)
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

  // ን ExtrudeGeometry ምስ ናይ መኪና ኣንፈት (z = ቅድሚት/ድሕሪት, x = ጸጋም/የማን) ምስማዕ
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(extrudeDepth * 0.5, 0, 0);

  const sculptedBody = new THREE.Mesh(bodyGeo, paintMat);
  sculptedBody.castShadow = true;
  sculptedBody.receiveShadow = true;
  car.add(sculptedBody);

  // መስኮታት (ካቢና)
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

  // ናይ ቅድሚትን ድሕሪትን ባምፐርታት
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

  // ናይ ቅድሚት ግሪል
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.52, spec.bodyHeight * 0.4, 0.08),
    trimDarkMat
  );
  grille.position.set(0, bodyBottomY + spec.bodyHeight * 0.45, halfL + 0.04);
  car.add(grille);

  // ን SUV ወይ BUS ዝኸውን ናይ ጣሪያ ባር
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

  // ሾፌርን መሪን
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

  // ናይ ቅድሚትን ድሕሪትን መብራህቲ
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

  // ጎማታት ምስ spoke ሪምን hub capን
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

    // 5 spokeታት ኣብ ሪም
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

    
            
                    
