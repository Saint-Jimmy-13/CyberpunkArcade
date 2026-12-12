// ROBOT 
// Builds the humanoid hierarchically.
// The joints are Groups (pivots): the animation (updateRobot) rotates the pivots.
function buildRobottino() {
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1d2330, roughness: 0.6, metalness: 0.25 });
    const limbMat   = new THREE.MeshStandardMaterial({ color: 0x2a3346, roughness: 0.55, metalness: 0.3 });
    const skinMat   = new THREE.MeshStandardMaterial({ color: 0xd7b49e, roughness: 0.9, metalness: 0.0 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.3 });
    const shoeMat   = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });

    const model = new THREE.Group();
    const P = {};   // pivot references, used by the animation

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 1.5, 0);
    model.add(pelvis); P.pelvis = pelvis;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 1.15, 16), jacketMat);
    torso.position.y = 0.6; pelvis.add(torso); P.torso = torso;

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.05), accentMat);
    chest.position.set(0, 0.8, 0.34); pelvis.add(chest);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 12), skinMat);
    neck.position.y = 1.22; pelvis.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 20), skinMat);
    head.position.y = 1.52; pelvis.add(head); P.head = head;

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.55), jacketMat);
    cap.position.y = 1.52; pelvis.add(cap);

    // arm: shoulder(pivot) -> upper arm; elbow(pivot) -> forearm + hand
    const makeArm = (side) => {
        const shoulder = new THREE.Group();
        shoulder.position.set(side * 0.6, 1.15, 0); pelvis.add(shoulder);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.7, 12), jacketMat);
        upper.position.y = -0.35; shoulder.add(upper);
        const elbow = new THREE.Group();
        elbow.position.y = -0.7; shoulder.add(elbow);
        const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.62, 12), limbMat);
        fore.position.y = -0.31; elbow.add(fore);
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinMat);
        hand.position.y = -0.62; elbow.add(hand);
        return { shoulder, elbow };
    };
    const la = makeArm(-1); P.leftArm = la.shoulder;  P.leftForeArm = la.elbow;
    const ra = makeArm(1);  P.rightArm = ra.shoulder; P.rightForeArm = ra.elbow;

    // leg: hip(pivot) -> thigh; knee(pivot) -> shin + foot
    const makeLeg = (side) => {
        const hip = new THREE.Group();
        hip.position.set(side * 0.26, 0.05, 0); pelvis.add(hip);
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.85, 12), jacketMat);
        thigh.position.y = -0.42; hip.add(thigh);
        const knee = new THREE.Group();
        knee.position.y = -0.85; hip.add(knee);
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.8, 12), limbMat);
        shin.position.y = -0.4; knee.add(shin);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.5), shoeMat);
        foot.position.set(0, -0.82, 0.12); knee.add(foot);
        return { hip, knee };
    };
    const ll = makeLeg(-1); P.leftLeg = ll.hip;  P.leftShin = ll.knee;
    const rl = makeLeg(1);  P.rightLeg = rl.hip; P.rightShin = rl.knee;

    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    model.userData.parts = P;
    return model;
}

function createRobot() {
    robotGroup = new THREE.Group();

    robotModel = buildRobottino();
    robotModel.rotation.y = Math.PI;   // back to the camera (runs toward -Z)
    robotModel.position.y = 0.2;       // feet resting on the ground
    robotGroup.add(robotModel);

    robotGroup.position.set(0, baseFloorY, 5);
    scene.add(robotGroup);
}

function setupControls() {
    window.addEventListener('keydown', e => {
        if (e.key === 'm' || e.key === 'M') {        // mute / unmute the music
            if (music) music.muted = !music.muted;
            return;
        }
        if (e.code === 'Space' || e.key === ' ') {
            e.preventDefault();
            if (!isStarted || isGameOver) return;
            isPaused = !isPaused;
            if (pauseDiv) pauseDiv.style.display = isPaused ? 'block' : 'none';
            if (music) { isPaused ? music.pause() : music.play().catch(() => {}); }
            return;
        }

        if (isGameOver || !isStarted || isPaused) return;

        const key = e.key.toLowerCase();

        //  changing lanes: left/right arrows or A/D keys; jump: up arrow or W key
        if ((e.key === 'ArrowLeft' || key === 'a') && currentLane > -1 && !laneTweening && !isJumping) {
            currentLane--;
            laneTweening = true;
            new TWEEN.Tween(robotGroup.position)
                .to({ x: currentLane * LANE_WIDTH }, 130)
                .easing(TWEEN.Easing.Quadratic.Out)
                .onComplete(() => { laneTweening = false; })
                .start();
        } else if ((e.key === 'ArrowRight' || key === 'd') && currentLane < 1 && !laneTweening && !isJumping) {
            currentLane++;
            laneTweening = true;
            new TWEEN.Tween(robotGroup.position)
                .to({ x: currentLane * LANE_WIDTH }, 130)
                .easing(TWEEN.Easing.Quadratic.Out)
                .onComplete(() => { laneTweening = false; })
                .start();
        } else if (e.key === 'ArrowUp' || key === 'w') {
            // jump: only if not already jumping
            if (!isJumping) {
                isJumping = true; jumpDescending = false;
                const down = new TWEEN.Tween(robotGroup.position)
                    .to({ y: baseFloorY }, 440)
                    .easing(TWEEN.Easing.Quadratic.In)
                    .onComplete(() => { isJumping = false; });
                new TWEEN.Tween(robotGroup.position)
                    .to({ y: baseFloorY + 5.2 }, 420)        
                    .easing(TWEEN.Easing.Quadratic.Out)
                    .onComplete(() => { jumpDescending = true; })   
                    .chain(down)
                    .start();
            }
        }
    });
}

// ROBOT MOTION: HIERARCHICAL animation
function updateRobot(dt, currentSpeed) {
    const P = robotModel && robotModel.userData.parts;
    if (!P) return;

    if (isJumping) {
        // jump: r goes from 0 (ground) to 1 (apex). Legs tucked, arms up.
        const r = THREE.MathUtils.clamp((robotGroup.position.y - baseFloorY) / 5.2, 0, 1);
        P.leftLeg.rotation.x  = -0.55 - 0.7 * r;  P.rightLeg.rotation.x  = -0.55 - 0.7 * r;
        P.leftShin.rotation.x =  1.0  + 0.5 * r;  P.rightShin.rotation.x =  1.0  + 0.5 * r;
        P.leftArm.rotation.x  = -1.3 * r;         P.rightArm.rotation.x  = -1.3 * r;
        P.leftForeArm.rotation.x = -0.8;          P.rightForeArm.rotation.x = -0.8;
        P.torso.rotation.x = 0.18 * r;
        robotModel.position.y = 0.2;
    } else {
        // RUN CYCLE: cadence tied to the world speed (steps speed up with it).
        robotPhase += dt * Math.min(5 + currentSpeed * 0.55, 16);
        const s  = Math.sin(robotPhase);
        const s2 = Math.sin(robotPhase + Math.PI);   // opposite side (inverted phase)

        // arms opposed to the legs, elbow bent
        P.leftArm.rotation.x  = s  * 0.95;
        P.rightArm.rotation.x = s2 * 0.95;
        P.leftForeArm.rotation.x  = -0.5 - Math.max(0, s)  * 0.5;
        P.rightForeArm.rotation.x = -0.5 - Math.max(0, s2) * 0.5;

        // thigh swings; knee bends during the recovery phase
        P.leftLeg.rotation.x  = s2 * 0.95;
        P.rightLeg.rotation.x = s  * 0.95;
        P.leftShin.rotation.x  = Math.max(0, -s2) * 1.3;
        P.rightShin.rotation.x = Math.max(0, -s ) * 1.3;

        P.torso.rotation.x = 0.06;
        // slight vertical bounce on every step
        robotModel.position.y = 0.2 + Math.abs(Math.sin(robotPhase)) * 0.06;
    }
}

