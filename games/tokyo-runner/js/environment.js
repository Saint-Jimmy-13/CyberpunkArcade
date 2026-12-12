// ENVIRONMENT — lights, day/sunset/night cycle and the Japanese
function setupLights() {
    hemiLight = new THREE.HemisphereLight(0xbfe3ff, 0x7a6a55, 0.85); //simulating sky and ground light
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff3d6, 1.25); // for sun and shadows
    sunLight.position.set(18, 36, 12);
    sunLight.castShadow = true;

    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 150;
    sunLight.shadow.camera.left = -26;         
    sunLight.shadow.camera.right = 26;
    sunLight.shadow.camera.top = 34;           
    sunLight.shadow.camera.bottom = -34;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    // center the shadow camera on the robot's position (updated in animate())
    sunLight.target.position.set(0, 0, -8);
    scene.add(sunLight.target);
    scene.add(sunLight);

    fillLight = new THREE.DirectionalLight(0x9bb8ff, 0.35);
    fillLight.position.set(-14, 12, -6);
    scene.add(fillLight);

    applyTimeOfDay(timeOfDay);
}

// Day / Sunset / Night change: background, fog, hemisphere light, sun light, fill light, tone mapping exposure, neon intensity
const TOD_PRESETS = {
    day:    { bg: 0x9fd6f5, fog: 0xfce4b8, hemiSky: 0xbfe3ff, hemiGround: 0x7a6a55, hemiI: 0.85,
              sun: 0xfff3d6, sunI: 1.25, sunPos: [18, 36, 12], fill: 0x9bb8ff, fillI: 0.35, exp: 1.05, neon: 1.1 },
    sunset: { bg: 0xff9966, fog: 0xff8a5c, hemiSky: 0xffc24d, hemiGround: 0x5e2b30, hemiI: 0.75,
              sun: 0xff6a2c, sunI: 1.35, sunPos: [30, 10, 8], fill: 0x9a5cff, fillI: 0.3, exp: 1.1, neon: 1.7 },
    night:  { bg: 0x16204a, fog: 0x24305e, hemiSky: 0x5566b0, hemiGround: 0x1a1c30, hemiI: 0.75,
              sun: 0xc2ccff, sunI: 0.8, sunPos: [-20, 30, -12], fill: 0xffb070, fillI: 0.45, exp: 1.45, neon: 2.6 },
};

function applyTimeOfDay(mode) {
    timeOfDay = mode;
    const p = TOD_PRESETS[mode] || TOD_PRESETS.day;
    if (scene.background) scene.background.setHex(p.bg);
    if (scene.fog) scene.fog.color.setHex(p.fog);
    if (hemiLight) { hemiLight.color.setHex(p.hemiSky); hemiLight.groundColor.setHex(p.hemiGround); hemiLight.intensity = p.hemiI; }
    if (sunLight) { sunLight.color.setHex(p.sun); sunLight.intensity = p.sunI; sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]); }
    if (fillLight) { fillLight.color.setHex(p.fill); fillLight.intensity = p.fillI; }
    if (renderer) renderer.toneMappingExposure = p.exp;
    neonBoost = p.neon;
    // clouds visible only in day/sunset, not at night
    clouds.forEach(c => c.visible = (mode !== 'night'));
    // lampHeadMat emissiveIntensity: 0.5 (day), 1.4 (sunset), 2.6 (night)
    if (lampHeadMat) lampHeadMat.emissiveIntensity = (mode === 'night') ? 2.6 : (mode === 'sunset' ? 1.4 : 0.5);
}


// Street segment: road + sidewalk + buildings + sakura + neon signs + street lamps

function createStreetSegment(zPos) {
    const seg = new THREE.Group();

    const road = new THREE.Mesh(
        new THREE.PlaneGeometry(14, SEG_LEN),
        new THREE.MeshStandardMaterial({ map: roadTex, normalMap: roadNormalTex,
            normalScale: new THREE.Vector2(0.7, 0.7), color: 0xffffff, roughness: 0.9 })
    );
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    seg.add(road);

    // pedestrian crossing stripes (optional, random)
    if (Math.random() < 0.35) {
        [-30, 20].forEach(zOffset => {
            for (let x = -5.5; x <= 5.5; x += 1.8) {
                const stripe = new THREE.Mesh(stripeGeo, stripeMat);
                stripe.rotation.x = -Math.PI / 2;
                stripe.position.set(x, 0.04, zOffset);
                stripe.receiveShadow = true;
                seg.add(stripe);
            }
        });
    }

    // textured sidewalks
    const swGeo = new THREE.BoxGeometry(14, 0.4, SEG_LEN);
    const swMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, normalMap: sidewalkNormalTex,
        normalScale: new THREE.Vector2(0.6, 0.6), color: 0xffffff, roughness: 0.85 });
    const swL = new THREE.Mesh(swGeo, swMat); swL.position.set(-14, 0.2, 0); swL.receiveShadow = true; seg.add(swL);
    const swR = new THREE.Mesh(swGeo, swMat); swR.position.set( 14, 0.2, 0); swR.receiveShadow = true; seg.add(swR);

    const bldPattern = ['building', 'building2', 'building3', 'konbini', 'building2', 'building', 'building3'];
    const X_POSITION = 13.0;
    const FRONTAGE = 14.0;    
    const DEPTH    = 13.0;     
    const baseIndex = Math.round((zPos + SEG_LEN / 2) / FRONTAGE);

    let z = -SEG_LEN / 2;
    let idx = baseIndex;
    let guard = 0;
    while (z < SEG_LEN / 2 && guard < 60) {
        guard++;
        const key = bldPattern[((idx % bldPattern.length) + bldPattern.length) % bldPattern.length];
        const m = models[key];
        const myIdx = idx;
        idx++;
        if (!m) { z += FRONTAGE; continue; }

        const size = m.userData.size || { x: 1.7, y: 4, z: 1.7 };
        const isKonbini = (key === 'konbini');

        
        const sx = FRONTAGE / Math.max(0.1, size.x);   
        const sz = DEPTH    / Math.max(0.1, size.z);   
      
        let targetH;
        if (isKonbini) targetH = 8;
        else if (key === 'building3') targetH = 22;
        else targetH = 12 + (myIdx * 53 % 5) * 2.0;   
        const sy = targetH / Math.max(0.1, size.y);

        const widthZ = FRONTAGE;                       
        const yBase = m.userData.yOffset * sy + 0.4;

        const bldL = m.clone();
        bldL.scale.set(sx, sy, sz);
        bldL.position.set(-X_POSITION, yBase, z + widthZ / 2);
        bldL.rotation.y = Math.PI / 2;
        seg.add(bldL);

        const bldR = m.clone();
        bldR.scale.set(sx, sy, sz);
        bldR.position.set(X_POSITION, yBase, z + widthZ / 2);
        bldR.rotation.y = -Math.PI / 2;
        seg.add(bldR);

        // neon sign: mounted on the building facade 
        if (!isKonbini && Math.random() < 0.3) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const tex = neonTexPool[Math.floor(Math.random() * neonTexPool.length)];
            const sign = new THREE.Mesh(
                new THREE.PlaneGeometry(1.8, 4.5),
                new THREE.MeshStandardMaterial({
                    map: tex, emissive: 0xffffff, emissiveMap: tex,
                    emissiveIntensity: 1.4, side: THREE.DoubleSide
                })
            );
        
            sign.position.set(side * 6.3, 4.2, z + widthZ / 2);
            sign.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
            sign.userData.pulse = Math.random() * Math.PI * 2;
            seg.add(sign);
            neonSigns.push(sign);
        }

        z += widthZ;
    }

    // sakura along the sidewalks
    if (models.sakura) {
        for (let zz = -SEG_LEN / 2 + 20; zz < SEG_LEN / 2; zz += 80) {
            const side = (Math.round(zz / 80) % 2 === 0) ? 7.6 : -7.6;
            const s = models.sakura.clone();
            s.scale.set(3.8, 3.8, 3.8);
            s.position.set(side, models.sakura.userData.yOffset * 3.8 + 0.4, zz);
            s.traverse(c => { if (c.isMesh) c.castShadow = false; });
            seg.add(s);
        }
    }

    // street lamps along the sidewalks (fake emissive light, glows at night)
    const lampHeadGeo = new THREE.SphereGeometry(0.5, 10, 8);
    const lampPoleGeo = new THREE.CylinderGeometry(0.12, 0.16, 5.2, 6);
    for (let lz = -SEG_LEN / 2 + 16; lz < SEG_LEN / 2; lz += 26) {
        [-8.3, 8.3].forEach(lx => {
            const pole = new THREE.Mesh(lampPoleGeo, lampPoleMat);
            pole.position.set(lx, 2.6 + 0.4, lz);
            seg.add(pole);
            const head = new THREE.Mesh(lampHeadGeo, lampHeadMat);
            head.position.set(lx, 5.3 + 0.4, lz);
            seg.add(head);
        });
    }

    seg.position.z = zPos;
    scene.add(seg);
    return seg;
}

