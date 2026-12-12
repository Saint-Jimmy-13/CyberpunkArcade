// INIT
function init() {
    const style = document.createElement('style');
    style.textContent = `
        @keyframes trSpin { 0% { transform: rotate(0deg);} 100% { transform: rotate(360deg);} }
        .tr-spinner { width:50px; height:50px; border:5px dotted #ff4d6d; border-radius:50%;
            animation: trSpin 2s linear infinite; margin:25px auto 0 auto; }
    `;
    document.head.appendChild(style);

    createUI();

    scene = new THREE.Scene();
    scene.background = new THREE.Color(C.sky);
    scene.fog = new THREE.Fog(C.skyHorizon, 60, 170);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 320);
    camera.position.set(0, 5.5, 14);
    camera.lookAt(0, 1.8, -5);


    renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap; // soft shadows
    renderer.shadowMap.autoUpdate = false; // update the shadow on alternate frames (see animate)
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    document.body.appendChild(renderer.domElement);

    roadTex = makeAsphaltTexture();
    sidewalkTex = makeSidewalkTexture();
    roadNormalTex = makeNormalTexture(true, 0);       // asphalt grain
    roadNormalTex.repeat.set(2, 28);
    sidewalkNormalTex = makeNormalTexture(false, 32);  // tile grooves
    sidewalkNormalTex.repeat.set(2, 22);
    for (let i = 0; i < 6; i++) neonTexPool.push(makeNeonTexture()); // shared pool (no upload per sign)
    stripeGeo = new THREE.PlaneGeometry(0.7, 4.5);
    stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0 });

    // shared street-lamp materials (light intensity is tuned per time of day)
    lampHeadMat = new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffcf6e, emissiveIntensity: 0.6 });
    lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.7 });

    clock = new THREE.Clock();
    loader = new THREE.GLTFLoader();
    // the optimized models are Draco-compressed: the decoder is required
    const draco = new THREE.DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/libs/draco/');
    loader.setDRACOLoader(draco);
    setupLights();
    createClouds();
    applyTimeOfDay(timeOfDay);   // also sets the clouds' visibility
    loadAllModels();
}

// "Anime" clouds: groups of soft, flat white spheres, high in the sky (daytime only)
function createClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, emissive: 0xffeef4, emissiveIntensity: 0.3, roughness: 1, metalness: 0
    });
    for (let i = 0; i < 8; i++) {
        const cloud = new THREE.Group();
        const puffs = 4 + Math.floor(Math.random() * 3);
        for (let p = 0; p < puffs; p++) {
            const r = 5 + Math.random() * 5;
            const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), cloudMat);
            s.position.set((p - puffs / 2) * r * 0.85 + (Math.random() - 0.5) * 4,
                           (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 5);
            s.scale.y = 0.55;            // squashed: cartoon/anime look
            s.castShadow = false; s.receiveShadow = false;
            cloud.add(s);
        }
        cloud.position.set((Math.random() - 0.5) * 240, 40 + Math.random() * 30, -70 - Math.random() * 190);
        cloud.userData.driftX = 1.2 + Math.random() * 2.0;   // slow drift (units/s)
        scene.add(cloud);
        clouds.push(cloud);
    }
}

function startGame() {
    if (isStarted) return;
    isStarted = true;
    if (loadingDiv) loadingDiv.style.display = 'none';

    //road segments: 2 segments of 60 units each, moving under the robot
    roadSegments.push(createStreetSegment(0));
    roadSegments.push(createStreetSegment(-SEG_LEN));
    createRobot();
    setupControls();
    window.addEventListener('resize', onResize);

    
    if (!music) {
        music = new Audio('assets/music.mp3');
        music.loop = true;
        music.volume = 0.4;
    }
    music.play().catch(() => {});   

    clock.start();
    animate();
}

function loadAllModels() {
    const fileNames = [
        'kid.glb', 'oldLady.glb', 'car.glb', 'car2.glb', 'konbini.glb',
        'building.glb', 'building2.glb', 'building3.glb', 'sakura.glb'
    ];
    const keys = Object.keys(models);
    let loaded = 0;

    keys.forEach((key, i) => {
        loader.load('assets/opt/' + fileNames[i],
            gltf => {
                try {
                    const m = gltf.scene;
                    const b = new THREE.Box3().setFromObject(m);
                    const size = b.getSize(new THREE.Vector3());
                    m.userData.size = size;
                    m.userData.yOffset = (b.min.y === Infinity || b.min.y === -Infinity) ? 0 : -b.min.y;

                    m.traverse(child => {
                        if (child.isMesh) {
                            child.castShadow = true;      // obstacles, buildings, sakura cast shadows
                            child.receiveShadow = true;   // and receive shadows (self-shadowing)
                            if (child.material) {
                                child.material.metalness = 0.05;
                                child.material.roughness = 0.75;
                            }
                        }
                    });
                    models[key] = m;
                } catch (e) { console.error(e); }
                checkProgress();
            },
            undefined,
            () => { checkProgress(); }   // missing file: keep going (a fallback will be used)
        );
    });

    function checkProgress() {
        loaded++;
        if (loaded === keys.length) showStartMenu();
    }
}

function showStartMenu() {
    const loadStatus = document.getElementById('loadStatus');
    const startScreen = document.getElementById('startScreen');
    const startBtn = document.getElementById('startBtn');
    if (loadStatus) loadStatus.style.display = 'none';
    if (startScreen) startScreen.style.display = 'block';
    if (startBtn) startBtn.addEventListener('click', () => startGame());

    // time-of-day selector with sky preview
    document.querySelectorAll('.tod-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            applyTimeOfDay(btn.dataset.tod);
            document.querySelectorAll('.tod-btn').forEach(b => b.style.borderColor = 'transparent');
            btn.style.borderColor = '#ff4d6d';
            renderer.render(scene, camera);   // instant sky preview behind the menu
        });
    });
}


function animate() {
    requestAnimationFrame(animate);
    if (!isPaused) TWEEN.update();   // smooth interpolations (lane, jump, fall) - stopped while paused
    if (isGameOver || !isStarted) { renderer.render(scene, camera); return; }
    if (isPaused) { clock.getDelta(); renderer.render(scene, camera); return; }

    frameN++;
    // shadow recomputed only on alternate frames
    renderer.shadowMap.needsUpdate = (frameN % 2 === 0);

    let dt = clock.getDelta();
    if (dt > 0.05) dt = 0.05;  
    elapsed += dt;
    if (safetyTime > 0) safetyTime -= dt;

    // PROGRESSIVE DIFFICULTY
    const currentSpeed = speed + Math.min(13, score / 700);  
    const dz = currentSpeed * dt;

    // road that scrolls under the robot: 2 segments of 60 units each, recycled
    roadSegments.forEach(seg => {
        seg.position.z += dz;
        if (seg.position.z > SEG_LEN / 2 + 20) seg.position.z -= SEG_LEN * 2;
    });

    // clouds: slow drift across the sky, wrap around at the edges
    for (const c of clouds) {
        if (!c.visible) continue;
        c.position.x += c.userData.driftX * dt;
        if (c.position.x > 150) c.position.x = -150;
    }

    // on the ground the robot stays at height 0 (unless it's jumping)
    if (!isJumping) robotGroup.position.y = baseFloorY;

    if (konbiniZone) {
        konbiniZoneTime -= dt;
        oldLadyTimer -= dt;
        if (oldLadyTimer <= 0) {
            oldLadyTimer = spawnOldLady() ? (2.2 + Math.random() * 1.5) : 0.4;  // if blocked, retry soon
        }
        if (konbiniZoneTime <= 0) konbiniZone = false;
    } else {
        konbiniTimer -= dt;
        if (konbiniTimer <= 0) {
            konbiniZone = true;
            konbiniZoneTime = 5.0;
            oldLadyTimer = 0.5;
            konbiniTimer = 9.0 + Math.random() * 4.0;
            spawnKonbiniProp();
        }
    }

    // timed spawning of obstacles and coins
    const obstacleEvery = Math.max(0.6, 1.0 - Math.floor(score / 600) * 0.08);
    obstacleTimer -= dt;
    if (obstacleTimer <= 0) { spawnObstacle(); obstacleTimer = obstacleEvery; }
    coinTimer -= dt;
    if (coinTimer <= 0) { spawnCoinRow(); coinTimer = 0.7; }

    // decorative props (zone konbini)
    for (let i = props.length - 1; i >= 0; i--) {
        props[i].position.z += dz;
        if (props[i].position.z > 40) { scene.remove(props[i]); props.splice(i, 1); }
    }

    // robot hitbox
    robotBox.setFromCenterAndSize(
        new THREE.Vector3(robotGroup.position.x, robotGroup.position.y + 1.7, robotGroup.position.z),
        new THREE.Vector3(0.6, 1.5, 0.5)
    );

    // obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        // world scroll + (for cars) own forward speed = traffic
        obs.position.z += dz + (obs.userData.speedZ || 0) * dt;

        if (obs.userData.movesX) {
            if (obs.userData.startDelay > 0) obs.userData.startDelay -= dt;
            else obs.position.x += obs.userData.speedX * dt;
        }

        if (obs.position.z > 20 || obs.position.x > 16) {
            scene.remove(obs); obstacles.splice(i, 1);
            score += 15; updateUI();
            continue;
        }

        obstacleBox.setFromCenterAndSize(
            new THREE.Vector3(obs.position.x, obs.position.y + obs.userData.colliderSize.y / 2, obs.position.z),
            obs.userData.colliderSize
        );
        if (safetyTime <= 0 && robotBox.intersectsBox(obstacleBox)) triggerGameOver();
    }

    // coins
    for (let i = coins.length - 1; i >= 0; i--) {
        const coin = coins[i];
        coin.position.z += dz;
        coin.rotation.y += dt * 5;

        if (coin.position.z > 20) { scene.remove(coin); coins.splice(i, 1); continue; }

        const dZ = Math.abs(coin.position.z - robotGroup.position.z);
        const dX = Math.abs(coin.position.x - robotGroup.position.x);
        const dY = Math.abs(coin.position.y - (robotGroup.position.y + 1.3));
        if (dZ < 2.0 && dX < 2.0 && dY < 2.2) {
            coinCount++; score += 50; updateUI();
            scene.remove(coin); coins.splice(i, 1);
        }
    }

    // neon signs pulsing
    for (let i = 0; i < neonSigns.length; i++) {
        const s = neonSigns[i];
        if (s.material) s.material.emissiveIntensity = neonBoost * (0.8 + Math.sin(elapsed * 4 + s.userData.pulse) * 0.3);
    }

    // little robot animation (run/jump): all the logic is in robot.js
    updateRobot(dt, currentSpeed);

    // the camera follows the floor height
    camera.position.y += (CAM_BASE_Y + baseFloorY - camera.position.y) * Math.min(1, dt * 8);
    camera.lookAt(0, 1.8 + baseFloorY, -5);

    // score over time
    score += Math.round(dt * 60);
    updateUI();

    renderer.render(scene, camera);
}

function triggerGameOver() {
    isGameOver = true;
    if (music) music.pause();
    new TWEEN.Tween(robotGroup.rotation)
        .to({ z: Math.PI / 2 }, 300).easing(TWEEN.Easing.Quadratic.Out).start();  
    if (gameOverDiv) {
        gameOverDiv.innerHTML = `
            <h1 style="margin:0 0 15px 0; color:#ff4d6d; font-size:42px; text-shadow:2px 2px #fff;">GAME OVER</h1>
            <p style="margin:0 0 5px 0; font-size:20px; color:#4a0010; font-weight:bold;">TOTAL SCORE</p>
            <p style="margin:0 0 20px 0; color:#ff4d6d; font-size:46px; font-weight:bold; text-shadow:1px 1px #fff;">${score}</p>
            <p style="margin:0 0 30px 0; color:#e60026; font-size:18px; font-weight:bold;">🪙 COINS COLLECTED: ${coinCount}</p>
            <button onclick="location.reload()" style="background:#ff4d6d; color:#fff; border:none; padding:12px 35px; font-family:inherit; font-weight:bold; font-size:18px; cursor:pointer; border-radius:6px; box-shadow:0 5px 0 #c21a3a;">
                PLAY AGAIN
            </button>`;
        gameOverDiv.style.display = 'block';
    }
}

// UI
function createUI() {
    loadingDiv = document.createElement('div');
    loadingDiv.style.cssText = `position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); color:#4a0010; font-family:'Courier New',monospace; font-weight:bold; text-align:center; background:rgba(255,204,213,0.96); padding:45px; border-radius:12px; border:3px solid #ff4d6d; z-index:1000; box-shadow:0 0 25px rgba(255,77,109,0.4); width:340px;`;
    loadingDiv.innerHTML = `
        <div id="loadStatus">
            <div style="margin-bottom:10px; font-size:18px; letter-spacing:1px; color:#c21a3a;">PREPARING TOKYO...</div>
            <div class="tr-spinner"></div>
        </div>
        <div id="startScreen" style="display:none;">
            <h1 style="margin:0 0 5px 0; color:#ff4d6d; font-size:42px; text-shadow:2px 2px #fff; letter-spacing:2px;">TOKYO RUNNER</h1>
            <p style="margin:0 0 14px 0; color:#7a1f31; font-size:13px; line-height:1.4; font-weight:bold;">Controls: Arrows / A-D to Move<br>Up Arrow / W to Jump &nbsp;·&nbsp; SPACE to Pause &nbsp;·&nbsp; M to Mute</p>
            <div style="margin:0 0 8px 0; color:#7a1f31; font-size:12px; font-weight:bold; letter-spacing:1px;">TIME OF DAY</div>
            <div style="display:flex; gap:8px; justify-content:center; margin:0 0 22px 0;">
                <button class="tod-btn" data-tod="day" style="flex:1; background:#ffd76e; color:#5a3b00; border:3px solid #ff4d6d; padding:8px 0; font-family:inherit; font-weight:bold; font-size:13px; cursor:pointer; border-radius:6px;">DAY</button>
                <button class="tod-btn" data-tod="sunset" style="flex:1; background:#ff9966; color:#46180a; border:3px solid transparent; padding:8px 0; font-family:inherit; font-weight:bold; font-size:13px; cursor:pointer; border-radius:6px;">SUNSET</button>
                <button class="tod-btn" data-tod="night" style="flex:1; background:#26305c; color:#cdd6ff; border:3px solid transparent; padding:8px 0; font-family:inherit; font-weight:bold; font-size:13px; cursor:pointer; border-radius:6px;">NIGHT</button>
            </div>
            <button id="startBtn" style="background:#ff4d6d; color:#fff; border:none; padding:14px 45px; font-family:inherit; font-weight:bold; font-size:24px; cursor:pointer; border-radius:6px; box-shadow:0 5px 0 #c21a3a; letter-spacing:1px;">
                START
            </button>
        </div>`;
    document.body.appendChild(loadingDiv);

    gameOverDiv = document.createElement('div');
    gameOverDiv.style.cssText = `position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); color:#4a0010; font-family:'Courier New',monospace; text-align:center; background:rgba(255,219,226,0.98); padding:45px; border-radius:12px; border:3px solid #ff4d6d; z-index:2000; display:none; box-shadow:0 0 40px rgba(0,0,0,0.3); width:320px;`;
    document.body.appendChild(gameOverDiv);

    scoreDiv = document.createElement('div');
    scoreDiv.style.cssText = `position:absolute; top:15px; right:20px; text-align:right; color:#fff; font-family:'Courier New',monospace; font-size:24px; font-weight:bold; text-shadow:2px 2px #000;`;
    scoreDiv.textContent = 'SCORE: 0';
    document.body.appendChild(scoreDiv);

    coinDiv = document.createElement('div');
    coinDiv.style.cssText = `position:absolute; top:50px; right:20px; text-align:right; color:#f5c518; font-family:'Courier New',monospace; font-size:22px; font-weight:bold; text-shadow:2px 2px #000;`;
    coinDiv.textContent = '🪙 0';
    document.body.appendChild(coinDiv);

    pauseDiv = document.createElement('div');
    pauseDiv.style.cssText = `position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); color:#ff4d6d; font-family:'Courier New',monospace; font-weight:bold; text-align:center; background:rgba(255,219,226,0.95); padding:30px 50px; border-radius:12px; border:3px solid #ff4d6d; z-index:2000; display:none; box-shadow:0 0 30px rgba(0,0,0,0.3);`;
    pauseDiv.innerHTML = `<h1 style="margin:0 0 8px 0; font-size:40px; text-shadow:2px 2px #fff;">PAUSE</h1>
        <p style="margin:0; color:#7a1f31; font-size:15px; font-weight:bold;">Press SPACE to resume</p>`;
    document.body.appendChild(pauseDiv);
}

function updateUI() {
    if (scoreDiv) scoreDiv.textContent = 'SCORE: ' + score;
    if (coinDiv)  coinDiv.textContent  = '🪙 ' + coinCount;
}

function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && window.parent !== window) {
        window.parent.postMessage({ type: 'arcade:close' }, window.location.origin);
    }
});

window.addEventListener('DOMContentLoaded', init);
