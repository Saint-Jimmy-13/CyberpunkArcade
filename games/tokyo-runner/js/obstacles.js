// OBSTACLES
// manage obstacles, crossers, coins, konbini props
function spotBlocked(z, gap, lane, anyLane) {
    return obstacles.some(o => {
        if (Math.abs(o.position.z - z) >= gap) return false;
        if (anyLane || o.userData.movesX) return true;
        return Math.round(o.position.x / LANE_WIDTH) === lane;
    });
}

function spawnObstacle() {
    const types = ['fence', 'fence', 'car', 'fence', 'kid', 'fence'];

    const type = types[Math.floor(Math.random() * types.length)];
    const lane  = Math.floor(Math.random() * 3) - 1;
    const xLane = lane * LANE_WIDTH;
    const zFar  = -130;

    // overlap check
    if (type === 'kid') {
        if (spotBlocked(-95, 10, lane, true)) return;            
    } else if (type === 'car') {
        
        if (obstacles.some(o => o.position.z > -132 && o.position.z < -45 &&
            (o.userData.movesX || Math.round(o.position.x / LANE_WIDTH) === lane))) return;
    } else if (spotBlocked(zFar, 9, lane, false)) return;          

    let obs;

    if (type === 'fence') {
        obs = createFence();
        obs.position.set(xLane, 0, zFar);
        obs.userData = { type: 'fence', movesX: false, colliderSize: new THREE.Vector3(2.6, 1.9, 0.6) };
    }
    else if (type === 'kid') {
        const zB = -95;
        if (models.kid) {
            obs = models.kid.clone();
            obs.scale.set(2.2, 2.2, 2.2);
            obs.position.set(-7.5, models.kid.userData.yOffset * 2.2, zB); // road edge (visible)
            obs.rotation.y = Math.PI / 2;
        } else { obs = createFallbackBox(-7.5, zB, 0x0088ff, 2.2); }
        obs.userData = { type: 'kid', movesX: true, speedX: 5.5, startDelay: 0.3,
            colliderSize: new THREE.Vector3(1.5, 2.2, 1.5) };
    }
    else { // car: pick one of the two models at random; it moves forward (traffic)
        const carModel = (Math.random() < 0.5 && models.car2) ? models.car2 : models.car;
        if (carModel) {
            obs = carModel.clone();
            obs.scale.set(3.0, 3.0, 3.0);
            obs.position.set(xLane, carModel.userData.yOffset * 3.0, zFar);
            obs.rotation.y = Math.PI / 2;
        } else { obs = createFallbackBox(xLane, zFar, 0xff0000, 3.0); }
        // speedZ: own speed toward the player; grows GRADUALLY with the score (harder over time)
        obs.userData = { type: 'car', movesX: false,
            speedZ: 6 + Math.min(10, score / 800) + Math.random() * 2,
            colliderSize: new THREE.Vector3(3.0, 2.1, 4.4) };
    }

    scene.add(obs);
    obstacles.push(obs);
}

function spawnOldLady() {
    const zA = -80;                 // closer, clearly visible in the foreground
    if (spotBlocked(zA, 8, 0, true)) return false;
    const startX = -7.5;            // starts from the road edge
    let obs;
    if (models.oldLady) {
        obs = models.oldLady.clone();
        obs.scale.set(2.0, 2.0, 2.0);
        obs.position.set(startX, models.oldLady.userData.yOffset * 2.0, zA);
        obs.rotation.y = Math.PI / 2;
    } else {
        if (models.kid) {
            obs = models.kid.clone();
            obs.scale.set(1.7, 1.5, 1.7);
            obs.position.set(startX, models.kid.userData.yOffset * 1.5, zA);
            obs.rotation.y = Math.PI / 2;
            obs.traverse(c => { if (c.isMesh && c.material) {
                c.material = c.material.clone(); c.material.color.setHex(0x9a9a9a);
            }});
        } else { obs = createFallbackBox(startX, zA, 0x888888, 1.8); }
    }
    // much slower than the kid (2.0 vs 5.5)
    obs.userData = { type: 'oldLady', movesX: true, speedX: 2.0, startDelay: 0.2,
        colliderSize: new THREE.Vector3(1.5, 2.0, 1.5) };
    scene.add(obs);
    obstacles.push(obs);
    return true;
}

function spawnKonbiniProp() {
    if (!models.konbini) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    const k = models.konbini.clone();
    k.scale.set(4.2, 4.2, 4.2);
    k.position.set(side * 10.5, models.konbini.userData.yOffset * 4.2 + 0.4, -120);
    k.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(k);
    props.push(k);
}

// FENCE — a HIERARCHICAL obstacle
function createFence() {
    const fence = new THREE.Group();

    const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6, metalness: 0.1 });
    const red   = new THREE.MeshStandardMaterial({ color: 0xd12b2b, roughness: 0.55, metalness: 0.1 });


    const postGeo = new THREE.BoxGeometry(0.3, 1.9, 0.3);
    const postL = new THREE.Mesh(postGeo, white);
    postL.position.set(-1.15, 0.95, 0);
    fence.add(postL);
    const postR = new THREE.Mesh(postGeo, white);
    postR.position.set(1.15, 0.95, 0);
    fence.add(postR);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.5, 0.28), red);
    rail.position.set(0, 1.4, 0);
    fence.add(rail);

    fence.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return fence;
}

function createFallbackBox(x, z, color, size) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial({ color }));
    b.position.set(x, size / 2, z);
    b.castShadow = true;
    return b;
}

function spawnCoinRow() {
    let lane = Math.floor(Math.random() * 3) - 1;
    const targetZ = -100;

    let attempts = 0;
    while (attempts < 3) {
        const conflict = obstacles.some(obs => {
            const obsLane = Math.round(obs.position.x / LANE_WIDTH);
            return obsLane === lane && Math.abs(obs.position.z - targetZ) < 35;
        });
        if (!conflict) break;
        lane = ((lane + 2) % 3) - 1;
        attempts++;
    }

    for (let c = 0; c < 4; c++) {
        const coin = new THREE.Mesh(
            new THREE.CylinderGeometry(0.5, 0.5, 0.15, 14),
            new THREE.MeshStandardMaterial({ color: C.coinGold, metalness: 0.6, roughness: 0.25,
                emissive: 0x4a3a00, emissiveIntensity: 0.4 })
        );
        coin.rotation.x = Math.PI / 2;
        coin.position.set(lane * LANE_WIDTH, 1.3, targetZ - c * 3.5);
        scene.add(coin);
        coins.push(coin);
    }
}

