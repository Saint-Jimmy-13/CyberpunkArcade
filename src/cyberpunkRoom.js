import * as THREE from "three";
import { input } from "./input.js";
import { ui } from "./ui.js";
import { PlayerController } from "./playerController.js";
import { ArcadeMachine } from "./models/arcadeMachine.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { RobotWaiter } from "./models/robotWaiter.js";

export class CyberpunkRoom {
    constructor(sceneManager) {
        this.sceneManager = sceneManager;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0b0f18);
        this.scene.fog = new THREE.Fog(0x0b0f18, 30, 60);

        this.camera = new THREE.PerspectiveCamera(
            65,
            window.innerWidth / window.innerHeight,
            0.1,
            1000
        );

        this.player = new PlayerController(this.camera);
        this.scene.add(this.player.root);

        this.robot = new RobotWaiter();
        this.robot.group.position.set(-7.5, 0, 0);  // Position the robot near the bar area
        this.scene.add(this.robot.group);
    
        this.env = new THREE.Group();
        this.env.scale.setScalar(0.75);
        this.scene.add(this.env);

        this.textureLoader = new THREE.TextureLoader();

        // Shared GLTF + Draco loader so we only initialize one decoder pool.
        this.gltfLoader = new GLTFLoader();
        this.dracoLoader = new DRACOLoader();
        this.dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.6/");
        this.gltfLoader.setDRACOLoader(this.dracoLoader);

        this.clockTime = 0;
        this.arcades = [];
        this.neonLights = [];
        this.neonMaterials = [];
        this.ceilingLights = [];
        this.ceilingLightMaterials = [];

        this.neonThemes = [0x00e5ff, 0xff00cc, 0xffdd00, 0x00ff88];
        this.neonThemeIndex = 0;

        this.lightsBrightness = 1.0;
        this._baseIntensities = null;

        this.createLights();
        this.createRoom();

        this.createCeilingDetails();
        this.createCeilingLightGrid();
        this.createHangingLamps();

        this.createDetails();
        this.createWallTechnicalPanels();
        
        this.createArcadeMachines();
        this.createHologram();
        this.loadAndCreateBar();
        this.createLounge();
        this.loadAndCreateBilliard();

        // Snapshot initial light intensities before turning neon lights off.
        this._baseIntensities = this.neonLights.map((l) => l.intensity);

        this.isLightsOn = false;
        this.setLightsEnabled(this.isLightsOn);
    }

    loadRepeatedTexture(path, repeatX, repeatY, isColor = false) {
        const tex = this.textureLoader.load(path);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX, repeatY);
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    }

    createLights() {
        const hemi = new THREE.HemisphereLight(0xaac8ff, 0x202020, 1.0);
        this.env.add(hemi);

        const ambient = new THREE.AmbientLight(0xffffff, 0.45);
        this.env.add(ambient);

        const mainTop = new THREE.SpotLight(
            0xffffff,
            300,
            40,
            Math.PI / 4,
            0.45,
            1.0
        );
        mainTop.position.set(0, 8, 2);
        mainTop.target.position.set(0, 0, 0);
        mainTop.castShadow = true;
        mainTop.shadow.mapSize.set(2048, 2048);
        mainTop.shadow.bias = -0.0001;
        this.env.add(mainTop);
        this.env.add(mainTop.target);

        const hologramLight = new THREE.PointLight(0x00e5ff, 12, 12, 2);
        hologramLight.position.set(0, 2.7, 0);
        this.env.add(hologramLight);
        this.neonLights.push(hologramLight);
    }

    createRoom() {
        const floorMat = new THREE.MeshStandardMaterial({
            color: 0x5a5f66,
            map: this.loadRepeatedTexture("./assets/textures/floor/basecolor.jpg", 8, 8, true),
            normalMap: this.loadRepeatedTexture("./assets/textures/floor/normal.jpg", 8, 8),
            roughnessMap: this.loadRepeatedTexture("./assets/textures/floor/roughness.jpg", 8, 8),
            roughness: 0.9,
            metalness: 0.2
        });

        const wallMat = new THREE.MeshStandardMaterial({
            color: 0x545a66,
            map: this.loadRepeatedTexture("./assets/textures/wall/basecolor.jpg", 5, 2, true),
            normalMap: this.loadRepeatedTexture("./assets/textures/wall/normal.jpg", 5, 2),
            roughnessMap: this.loadRepeatedTexture("./assets/textures/wall/roughness.jpg", 5, 2),
            roughness: 0.9,
            metalness: 0.08
        });

        const metalMat = new THREE.MeshStandardMaterial({
            color: 0x666c76,
            map: this.loadRepeatedTexture("./assets/textures/metal/basecolor.jpg", 3, 3, true),
            normalMap: this.loadRepeatedTexture("./assets/textures/metal/normal.jpg", 3, 3),
            roughnessMap: this.loadRepeatedTexture("./assets/textures/metal/roughness.jpg", 3, 3),
            roughness: 0.65,
            metalness: 0.45
        });

        const floor = new THREE.Mesh(
            new THREE.PlaneGeometry(24, 24),
            floorMat
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.env.add(floor);

        const ceiling = new THREE.Mesh(
            new THREE.PlaneGeometry(24, 24),
            metalMat
        );
        ceiling.rotation.x = Math.PI / 2;
        ceiling.position.y = 6;
        ceiling.receiveShadow = true;
        this.env.add(ceiling);
        this.ceiling = ceiling; 

        const backWall = new THREE.Mesh(
            new THREE.PlaneGeometry(24, 6),
            wallMat
        );
        backWall.position.set(0, 3, -12);
        backWall.receiveShadow = true;
        this.env.add(backWall);

        const frontWall = new THREE.Mesh(
            new THREE.PlaneGeometry(24, 6),
            wallMat
        );
        frontWall.rotation.y = Math.PI;
        frontWall.position.set(0, 3, 12);
        frontWall.receiveShadow = true;
        this.env.add(frontWall);

        const leftWall = new THREE.Mesh(
            new THREE.PlaneGeometry(24, 6),
            wallMat
        );
        leftWall.rotation.y = Math.PI / 2;
        leftWall.position.set(-12, 3, 0);
        leftWall.receiveShadow = true;
        this.env.add(leftWall);

        const rightWall = new THREE.Mesh(
            new THREE.PlaneGeometry(24, 6),
            wallMat
        );
        rightWall.rotation.y = -Math.PI / 2;
        rightWall.position.set(12, 3, 0);
        rightWall.receiveShadow = true;
        this.env.add(rightWall);

        for (let i = 0; i < 5; i++) {
            const beam = new THREE.Mesh(
                new THREE.BoxGeometry(24, 0.15, 0.25),
                metalMat
            );
            beam.position.set(0, 5.6, -9 + i * 4.5);
            beam.castShadow = true;
            beam.receiveShadow = true;
            this.env.add(beam);
        }

        this.createNeonWallStrips();
        this.createCeilingLights();
        this.createColumns(metalMat);
    }

    createColumns(metalMat) {
        const positions = [
            [-10, 1.5, -10],
            [10, 1.5, -10],
            [-10, 1.5, 10],
            [10, 1.5, 10]
        ];

        for (const [x, y, z] of positions) {
            const col = new THREE.Mesh(
                new THREE.BoxGeometry(0.7, 3.0, 0.7),
                metalMat
            );
            col.position.set(x, y, z);
            col.castShadow = true;
            col.receiveShadow = true;
            this.env.add(col);
        }
    }

    createCeilingLights() {
        for (let i = 0; i < 5; i++) {
            const color = i % 2 === 0 ? 0x00e5ff : 0xff00cc;

            const emissiveMat = new THREE.MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 1.2
            });

            this.neonMaterials.push(emissiveMat);

            const bar = new THREE.Mesh(
                new THREE.BoxGeometry(2.2, 0.05, 0.12),
                emissiveMat
            );
            bar.position.set(-7 + i * 3.5, 5.8, 8);
            this.env.add(bar);
        }
    }

    createNeonWallStrips() {
        for (let i = 0; i < 4; i++) {
            const color = this.neonThemes[i % this.neonThemes.length];

            const mat = new THREE.MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 1.4
            });

            this.neonMaterials.push(mat);

            const strip = new THREE.Mesh(
                new THREE.BoxGeometry(7, 0.06, 0.06),
                mat
            );
            strip.position.set(0, 3.0 + i * 0.35, -11.95);
            this.env.add(strip);
        }
    }

    createDetails() {
        for (let i = 0; i < 3; i++) {
            const cableMat = new THREE.MeshStandardMaterial({
                color: 0x111111,
                roughness: 0.9
            });

            const cable = new THREE.Mesh(
                new THREE.TorusGeometry(1.2 + i * 0.22, 0.03, 8, 80, Math.PI),
                cableMat
            );
            cable.rotation.set(Math.PI / 2, 0, 0);
            cable.position.set(-8.5, 0.2, -2 + i * 1.2);
            this.env.add(cable);
        }
    }

    createArcadeMachines() {
        const machineData = [
            {
                title: "METAL RUSH",
                color: 0xff00cc,
                gameId: "car",
                url: "games/metal-rush/index.html",
                position: new THREE.Vector3(-4.2, 0, -8.1)
            },
            {
                title: "VOID BLASTER",
                color: 0x00e5ff,
                gameId: "space",
                url: "games/void-blaster/index.html",
                position: new THREE.Vector3(0, 0, -8.1)
            },
            {
                title: "TOKYO RUNNER",
                color: 0xffdd00,
                gameId: "runner",
                url: "games/tokyo-runner/index.html",
                position: new THREE.Vector3(4.2, 0, -8.1)
            }
        ];

        for (const data of machineData) {
            const arcade = new ArcadeMachine(data);
            arcade.group.position.copy(data.position);
            arcade.group.rotation.y = Math.PI;
            this.scene.add(arcade.group);
            this.arcades.push(arcade);

            const spot = new THREE.SpotLight(data.color, 160, 12, Math.PI / 5, 0.45, 1);
            spot.position.set(data.position.x, 3.6, data.position.z + 1.2);
            spot.target.position.set(data.position.x, 1.0, data.position.z);
            spot.castShadow = true;
            spot.shadow.mapSize.set(1024, 1024);

            this.scene.add(spot);
            this.scene.add(spot.target);
            this.neonLights.push(spot);
        }

        this.gltfLoader.load('assets/console_arcade.glb', (gltf) => {
            const proto = gltf.scene;
            proto.rotation.y = Math.PI;
            
            proto.updateMatrixWorld(true);
            let box = new THREE.Box3().setFromObject(proto);
            const size = box.getSize(new THREE.Vector3());
            proto.scale.multiplyScalar(2.3 / size.y);
            proto.updateMatrixWorld(true);
            box = new THREE.Box3().setFromObject(proto);
            const center = box.getCenter(new THREE.Vector3());
            proto.position.x -= center.x;
            proto.position.z -= center.z;
            proto.position.y -= box.min.y;
            proto.traverse((o) => {
                if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
            });

            for (const arcade of this.arcades) {
                arcade.group.add(proto.clone(true));
            }
        });
    }

    createHologram() {
        this.hologram = new THREE.Group();

        const holoMat = new THREE.MeshStandardMaterial({
            color: 0x00e5ff,
            emissive: 0x00e5ff,
            emissiveIntensity: 1.1,
            transparent: true,
            opacity: 0.6,
            wireframe: true
        });

        this.neonMaterials.push(holoMat);

        const core = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.9, 2),
            holoMat
        );
        this.hologram.add(core);

        const ring1 = new THREE.Mesh(
            new THREE.TorusGeometry(1.4, 0.03, 12, 64),
            holoMat
        );
        ring1.rotation.x = Math.PI / 2;
        this.hologram.add(ring1);

        const ring2 = new THREE.Mesh(
            new THREE.TorusGeometry(1.0, 0.025, 12, 64),
            holoMat
        );
        ring2.rotation.set(Math.PI / 4, 0, Math.PI / 5);
        this.hologram.add(ring2);

        this.hologram.position.set(0, 2.2, 0);
        this.env.add(this.hologram);

        const baseLight = new THREE.PointLight(0x88ffff, 3.0, 8, 2);
        baseLight.position.set(0, 0.8, 0);
        this.env.add(baseLight);
        this.neonLights.push(baseLight);
    }

    createCeilingDetails() {
        const darkMetalMaterial = new THREE.MeshStandardMaterial({
            color: 0x252a33,
            roughness: 0.55,
            metalness: 0.65
        });

        // OPTIMIZATION: Switched to Lambert for non-metallic pipes/cables
        const pipeMaterial = new THREE.MeshLambertMaterial({
            color: 0x454b55,
        });
        
        const cableMaterial = new THREE.MeshLambertMaterial({
            color: 0x080808,
        });

        /*
        * Main structural beams.
        */
        const beamPositionsZ = [-9, -4.5, 0, 4.5, 9];

        for (const z of beamPositionsZ) {
            const beam = new THREE.Mesh(
                new THREE.BoxGeometry(23, 0.22, 0.35),
                darkMetalMaterial
            );

            beam.position.set(0, 5.67, z);
            beam.castShadow = true;
            beam.receiveShadow = true;

            this.env.add(beam);
        }

        /*
        * Secondary beams running in the opposite direction.
        */
        const beamPositionsX = [-8, 0, 8];

        for (const x of beamPositionsX) {
            const beam = new THREE.Mesh(
                new THREE.BoxGeometry(0.35, 0.22, 23),
                darkMetalMaterial
            );

            beam.position.set(x, 5.62, 0);
            beam.castShadow = true;
            beam.receiveShadow = true;

            this.env.add(beam);
        }

        /*
        * Large ventilation ducts.
        */
        const ductData = [
            {
                position: new THREE.Vector3(-7.8, 5.25, 0),
                length: 18
            },
            {
                position: new THREE.Vector3(7.8, 5.25, 0),
                length: 18
            }
        ];

        for (const data of ductData) {
            const duct = new THREE.Mesh(
                new THREE.CylinderGeometry(
                    0.28,
                    0.28,
                    data.length,
                    20
                ),
                pipeMaterial
            );

            duct.rotation.x = Math.PI / 2;
            duct.position.copy(data.position);

            duct.castShadow = true;
            duct.receiveShadow = true;

            this.env.add(duct);

            /*
            * Add connector rings around the duct.
            */
            for (let i = -3; i <= 3; i++) {
                const ring = new THREE.Mesh(
                    new THREE.TorusGeometry(0.31, 0.035, 8, 24),
                    darkMetalMaterial
                );

                ring.rotation.x = Math.PI / 2;
                ring.position.set(
                    data.position.x,
                    data.position.y,
                    i * 2.5
                );

                this.env.add(ring);
            }
        }

        /*
        * Cable conduits.
        */
        const cablePositionsX = [-5.5, -4.9, 4.9, 5.5];

        for (const x of cablePositionsX) {
            const cable = new THREE.Mesh(
                new THREE.CylinderGeometry(
                    0.035,
                    0.035,
                    20,
                    10
                ),
                cableMaterial
            );

            cable.rotation.x = Math.PI / 2;
            cable.position.set(x, 5.42, 0);

            this.env.add(cable);
        }

        /*
        * Ceiling ventilation panels.
        */
        const ventPositions = [
            [-4, -7],
            [4, -7],
            [-4, 7],
            [4, 7]
        ];

        for (const [x, z] of ventPositions) {
            const ventGroup = new THREE.Group();

            const frame = new THREE.Mesh(
                new THREE.BoxGeometry(2.4, 0.12, 1.5),
                darkMetalMaterial
            );

            ventGroup.add(frame);

            for (let i = -4; i <= 4; i++) {
                const slat = new THREE.Mesh(
                    new THREE.BoxGeometry(0.12, 0.08, 1.15),
                    pipeMaterial
                );

                slat.position.set(i * 0.23, -0.08, 0);
                ventGroup.add(slat);
            }

            ventGroup.position.set(x, 5.75, z);

            this.env.add(ventGroup);
        }
    }

    createCeilingLightGrid() {
        const fixtureMaterial = new THREE.MeshStandardMaterial({
            color: 0x1a1d24,
            roughness: 0.45,
            metalness: 0.8
        });

        const lightPositions = [
            [-6.5, -7],
            [0, -7],
            [6.5, -7],

            [-6.5, 0],
            [0, 0],
            [6.5, 0],

            [-6.5, 7],
            [0, 7],
            [6.5, 7]
        ];

        for (let i = 0; i < lightPositions.length; i++) {
            const [x, z] = lightPositions[i];

            const lightGroup = new THREE.Group();

            /*
            * Metal fixture surrounding the light.
            */
            const fixture = new THREE.Mesh(
                new THREE.BoxGeometry(2.6, 0.18, 0.65),
                fixtureMaterial
            );

            fixture.castShadow = true;
            fixture.receiveShadow = true;

            lightGroup.add(fixture);

            /*
            * Visible emissive panel.
            */
            const initialColor =
                i % 3 === 0
                    ? 0x9cecff
                    : i % 3 === 1
                        ? 0xffffff
                        : 0xff9de8;

            const panelMaterial = new THREE.MeshStandardMaterial({
                color: initialColor,
                emissive: initialColor,
                emissiveIntensity: 2.2,
                roughness: 0.25,
                metalness: 0.05
            });

            this.ceilingLightMaterials.push(panelMaterial);

            const panel = new THREE.Mesh(
                new THREE.BoxGeometry(2.25, 0.06, 0.42),
                panelMaterial
            );

            panel.position.y = -0.12;
            lightGroup.add(panel);

            lightGroup.position.set(x, 5.67, z);
            this.env.add(lightGroup);

            /*
            * Downward spotlight.
            */
            const spotLight = new THREE.SpotLight(
                initialColor,
                75,
                13,
                Math.PI / 3.2,
                0.55,
                1.3
            );

            spotLight.position.set(x, 5.45, z);
            spotLight.target.position.set(x, 0, z);

            /*
            * OPTIMIZATION: Only the central light (0,0) casts shadows 
            * to drastically reduce draw calls and shadow calculations.
            */
            const centralLight = (Math.abs(x) < 0.1 && Math.abs(z) < 0.1);
            spotLight.castShadow = centralLight;    // TRY: true for all lights to see the performance impact

            if (spotLight.castShadow) {
                spotLight.shadow.mapSize.set(512, 512); // Reduced resolution
                spotLight.shadow.bias = -0.00015;
                spotLight.shadow.camera.near = 0.5;
                spotLight.shadow.camera.far = 15;
            }

            this.env.add(spotLight);
            this.env.add(spotLight.target);

            this.ceilingLights.push({
                light: spotLight,
                material: panelMaterial,
                baseIntensity: 75,
                phase: Math.random() * Math.PI * 2
            });

            this.neonLights.push(spotLight);
            this.neonMaterials.push(panelMaterial);
        }
    }

    createHangingLamps() {
        const lampBodyMaterial = new THREE.MeshStandardMaterial({
            color: 0x20242c,
            roughness: 0.4,
            metalness: 0.8
        });

        const lampPositions = [
            [-8, 4],
            [8, 4],
            [-8, -4],
            [8, -4]
        ];

        for (let i = 0; i < lampPositions.length; i++) {
            const [x, z] = lampPositions[i];

            const lampGroup = new THREE.Group();

            const cable = new THREE.Mesh(
                new THREE.CylinderGeometry(
                    0.025,
                    0.025,
                    1.2,
                    10
                ),
                new THREE.MeshStandardMaterial({
                    color: 0x080808,
                    roughness: 0.9
                })
            );

            cable.position.y = 0.6;
            lampGroup.add(cable);

            const shade = new THREE.Mesh(
                new THREE.CylinderGeometry(
                    0.18,
                    0.42,
                    0.35,
                    24,
                    1,
                    true
                ),
                lampBodyMaterial
            );

            shade.position.y = -0.1;
            lampGroup.add(shade);

            const color = i % 2 === 0
                ? 0x8eeeff
                : 0xff8ad8;

            const bulbMaterial = new THREE.MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 2.3
            });

            const bulb = new THREE.Mesh(
                new THREE.SphereGeometry(0.12, 18, 18),
                bulbMaterial
            );

            bulb.position.y = -0.23;
            lampGroup.add(bulb);

            lampGroup.position.set(x, 4.7, z);
            this.env.add(lampGroup);

            this.neonMaterials.push(bulbMaterial);
        }
    }

    createWallTechnicalPanels() {
        const panelMaterial = new THREE.MeshStandardMaterial({
            color: 0x252b35,
            roughness: 0.5,
            metalness: 0.55
        });

        const screenColors = [
            0x00e5ff,
            0xff00cc,
            0x00ff88,
            0xffcc00
        ];

        const panelPositions = [
            [-11.85, 2.3, -6, Math.PI / 2],
            [11.85, 2.3, -5, -Math.PI / 2],
            [11.85, 2.3, 6, -Math.PI / 2]
        ];

        for (let i = 0; i < panelPositions.length; i++) {
            const [x, y, z, rotationY] = panelPositions[i];

            const group = new THREE.Group();

            const frame = new THREE.Mesh(
                new THREE.BoxGeometry(2.3, 1.5, 0.18),
                panelMaterial
            );

            frame.castShadow = true;
            frame.receiveShadow = true;
            group.add(frame);

            const screenColor =
                screenColors[i % screenColors.length];

            const screenMaterial = new THREE.MeshStandardMaterial({
                color: screenColor,
                emissive: screenColor,
                emissiveIntensity: 0.8
            });

            const screen = new THREE.Mesh(
                new THREE.PlaneGeometry(1.65, 0.8),
                screenMaterial
            );

            screen.position.z = 0.101;
            group.add(screen);

            for (let buttonIndex = 0; buttonIndex < 4; buttonIndex++) {
                const button = new THREE.Mesh(
                    new THREE.BoxGeometry(0.18, 0.08, 0.04),
                    new THREE.MeshStandardMaterial({
                        color: screenColor,
                        emissive: screenColor,
                        emissiveIntensity: 1.1
                    })
                );

                button.position.set(
                    -0.45 + buttonIndex * 0.3,
                    -0.55,
                    0.12
                );

                group.add(button);
            }

            group.position.set(x, y, z);
            group.rotation.y = rotationY;

            this.env.add(group);
        }
    }

    onEnter() {
        ui.setTitle("Cyberpunk Arcade Nexus");
        ui.setControls("WASD: move | Arrow Left/Right: orbit camera | E: interact | L: lights | C: neon color | V: view | Esc: return");
        ui.clearMessage();
    }

    update(delta) {
        this.clockTime += delta;

        this.player.update(delta);
        this.robot.update(delta);

        for (const arcade of this.arcades) {
            arcade.update(this.clockTime);
        }

        this.updateHologram(delta);
        this.updateCeilingLights();
        this.updateInteractions();
        this.updateRoomControls();
    }

    updateHologram(delta) {
        this.hologram.rotation.y += delta * 0.7;
        this.hologram.rotation.x += delta * 0.18;
        this.hologram.position.y = 2.2 + Math.sin(this.clockTime * 1.8) * 0.15;
    }

    updateCeilingLights() {
        for (let i = 0; i < this.ceilingLights.length; i++) {
            const ceilingLight = this.ceilingLights[i];

            // If lights are off, stay dark and skip the pulsing math
            if (!this.isLightsOn) {
                ceilingLight.light.intensity = 0;
                ceilingLight.material.emissiveIntensity = 0;
                continue;
            }

            const pulse =
                0.96 +
                Math.sin(
                    this.clockTime * 1.7 +
                    ceilingLight.phase
                ) * 0.04;

            ceilingLight.light.intensity = ceilingLight.baseIntensity * pulse * this.lightsBrightness;

            ceilingLight.material.emissiveIntensity = 2.0 + pulse * 0.35;
        }
    }

    // --- panel control (sidebar) ---

   
    setNeonColor(hex) {
        for (const light of this.neonLights) {
            if (light.color) light.color.setHex(hex);
        }
        for (const mat of this.neonMaterials) {
            if (mat.color) mat.color.setHex(hex);
            if (mat.emissive) mat.emissive.setHex(hex);
        }
        if (this.onNeonColorChange) this.onNeonColorChange(hex);
    }

    // global lights intensity (factor: 0 = off, 1 = normal, >1 = stronger).
    setLightsBrightness(factor) {
        this.lightsBrightness = factor;
        if (!this._baseIntensities) {
            this._baseIntensities = this.neonLights.map((l) => l.intensity);
        }
        this.neonLights.forEach((light, i) => {
            light.intensity = this._baseIntensities[i] * factor;
        });
    }

    // turn-on/turn-off all lights.
    setLightsEnabled(enabled) {
        this.isLightsOn = enabled;

        this.neonLights.forEach((light, i) => {
            light.visible = enabled;
            if (enabled && this._baseIntensities) {
                light.intensity = this._baseIntensities[i] * this.lightsBrightness;
            }
        });

        // Turn off the glowing neon materials
        for (const mat of this.neonMaterials) {
            // Save the original brightness the first time
            if (mat._baseEmissiveIntensity === undefined) {
                mat._baseEmissiveIntensity = mat.emissiveIntensity;
            }
            mat.emissiveIntensity = enabled ? mat._baseEmissiveIntensity : 0;
        }

        if (this.onLightsChange) this.onLightsChange(enabled);
    }

    // Change visual: "third" | "top" | "first".
    setCameraView(mode) {
        this.player.setCameraMode(mode);
        if (this.ceiling) this.ceiling.visible = mode !== "top";
    }

    updateInteractions() {
        let closestArcade = null;
        let closestDistance = Infinity;

        for (const arcade of this.arcades) {
            const distance = this.player.position.distanceTo(arcade.group.position);

            if (distance < closestDistance) {
                closestDistance = distance;
                closestArcade = arcade;
            }
        }

        if (closestArcade && closestDistance < 2.2) {
            ui.setMessage(`Press E to play ${closestArcade.title}`);

            if (input.wasPressed("KeyE")) {
                if (closestArcade.url && this.onLaunchGame) {
                    // Launch the embedded mini-game in the full-screen overlay
                    this.onLaunchGame(closestArcade.url);
                } else {
                    this.sceneManager.switchTo(closestArcade.gameId);
                }
            }
        } else {
            ui.clearMessage();
        }
    }

    updateRoomControls() {
        if (input.wasPressed("KeyL")) {
            // Toggle the state and apply the changes
            this.setLightsEnabled(!this.isLightsOn);
        }

        if (input.wasPressed("KeyC")) {
            this.neonThemeIndex = (this.neonThemeIndex + 1) % this.neonThemes.length;
            this.setNeonColor(this.neonThemes[this.neonThemeIndex]);
        }

        if (input.wasPressed("KeyV")) {
            const mode = this.player.cycleCameraView();
            if (this.ceiling) this.ceiling.visible = mode !== "top";
            if (this.onViewChange) this.onViewChange(mode);
        }
    }
    loadAndCreateBar() {
        const barArea = new THREE.Group();
        this.scene.add(barArea);

        const WALL_X = -9;
        const BAR_Z = 4.5;

        const loader = this.gltfLoader;

        
        const prepareModel = (model, targetHeight, { alignLongestToZ = false, extraYaw = 0, floorY = 0 } = {}) => {
            if (extraYaw) model.rotation.y += extraYaw;
            model.updateMatrixWorld(true);
            let box = new THREE.Box3().setFromObject(model);
            let size = box.getSize(new THREE.Vector3());

            if (alignLongestToZ && size.x > size.z) {
                model.rotation.y += Math.PI / 2;
                model.updateMatrixWorld(true);
                box = new THREE.Box3().setFromObject(model);
                size = box.getSize(new THREE.Vector3());
            }

            const scale = targetHeight / size.y;
            model.scale.multiplyScalar(scale);
            model.updateMatrixWorld(true);

            box = new THREE.Box3().setFromObject(model);
            const center = box.getCenter(new THREE.Vector3());
            model.position.x -= center.x;
            model.position.z -= center.z;
            model.position.y += floorY - box.min.y;

            model.traverse((o) => {
                if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
            });

            return box.getSize(new THREE.Vector3());
        };

        
        const place = (model, pos) => {
            const pivot = new THREE.Group();
            pivot.add(model);
            pivot.position.copy(pos);
            barArea.add(pivot);
            return pivot;
        };

      
        loader.load('assets/bar/bar.glb', (gltf) => {
            const counter = gltf.scene;
            const size = prepareModel(counter, 1.7, { extraYaw: Math.PI / 2 });
            place(counter, new THREE.Vector3(WALL_X + size.x / 2 + 0.15, 0, BAR_Z));
        });

        
        loader.load('assets/bar/alcholDisplay.glb', (gltf) => {
            const display = gltf.scene;
            const size = prepareModel(display, 1.8, { alignLongestToZ: true });
            place(display, new THREE.Vector3(WALL_X + size.x / 2 + 0.05, 2.1, BAR_Z));
        });

        
        loader.load('assets/bar/vending_machine.glb', (gltf) => {
            const vending = gltf.scene;
            const size = prepareModel(vending, 2.2, { extraYaw: Math.PI / 2 });
            place(vending, new THREE.Vector3(WALL_X + size.x / 2 + 0.2, 0, BAR_Z - 4.0-2.0));
        });

        this.addBarLights(barArea, new THREE.Vector3(WALL_X + 2.6, 0, BAR_Z));
    }

    addBarLights(barArea, counterPos) {
        const warm = new THREE.SpotLight(0xffcf8f, 120, 10, Math.PI / 3.5, 0.5, 1.4);
        warm.position.set(counterPos.x, 3.9, counterPos.z);
        warm.target.position.set(counterPos.x, 1.1, counterPos.z);
        warm.castShadow = true;
        warm.shadow.bias = -0.002;
        warm.shadow.mapSize.set(1024, 1024);
        barArea.add(warm);
        barArea.add(warm.target);

        const accentMat = new THREE.MeshStandardMaterial({
            color: 0x00e5ff,
            emissive: 0x00e5ff,
            emissiveIntensity: 1.6
        });
        this.neonMaterials.push(accentMat);

        const accentStrip = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 0.05, 1.9),
            accentMat
        );
        accentStrip.position.set(counterPos.x - 2.1, 1.95, counterPos.z);
        barArea.add(accentStrip);

        const accentLight = new THREE.PointLight(0x00e5ff, 2.2, 6);
        accentLight.position.set(counterPos.x - 1.8, 2.0, counterPos.z);
        barArea.add(accentLight);
        this.neonLights.push(accentLight);
    }


    createLounge() {
        const lounge = new THREE.Group();
        this.scene.add(lounge);
        this.lounge = lounge;

        
        const sofaMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: this.loadRepeatedTexture("./assets/textures/lounge/texture_sofa.jpg", 1, 1, true),
            roughness: 0.85,
            metalness: 0.1
        });
        const tableMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            map: this.loadRepeatedTexture("./assets/textures/lounge/texture_table.jpg", 1, 1, true),
            roughness: 0.4,
            metalness: 0.35
        });
        this.loungeMaterials = { sofaMat, tableMat };

        const addBox = (parent, w, h, d, x, y, z, mat) => {
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            parent.add(mesh);
            return mesh;
        };

        
        const buildSofa = () => {
            const sofa = new THREE.Group();
            addBox(sofa, 2.4, 0.4, 0.95, 0, 0.45, 0, sofaMat);     
            addBox(sofa, 2.3, 0.18, 0.9, 0, 0.74, 0.02, sofaMat);  
            addBox(sofa, 2.4, 0.7, 0.2, 0, 0.85, 0.48, sofaMat);   
            addBox(sofa, 0.22, 0.5, 0.95, -1.1, 0.6, 0, sofaMat);  
            addBox(sofa, 0.22, 0.5, 0.95, 1.1, 0.6, 0, sofaMat);   
            [-1.05, 1.05].forEach((px) =>
                [-0.4, 0.4].forEach((pz) =>
                    addBox(sofa, 0.1, 0.25, 0.1, px, 0.125, pz, tableMat) 
                )
            );
            return sofa;
        };

      
        const sofaA = buildSofa();
        sofaA.position.set(5.9, 0, 6.5);
        lounge.add(sofaA);


        const sofaB = buildSofa();
        sofaB.position.set(6.5, 0, 5.9);
        sofaB.rotation.y = Math.PI / 2;
        lounge.add(sofaB);


        const table = new THREE.Group();
        table.position.set(5.0, 0, 5.0);
        lounge.add(table);
        addBox(table, 1.0, 0.1, 1.0, 0, 0.45, 0, tableMat); 
        [-0.4, 0.4].forEach((px) =>
            [-0.4, 0.4].forEach((pz) =>
                addBox(table, 0.08, 0.4, 0.08, px, 0.2, pz, tableMat) 
            )
        );
    }

    loadAndCreateBilliard() {
    // Adjustable billiard table placement parameters
    const TABLE_POS = new THREE.Vector3(7, 0, 0);
    const TABLE_YAW = Math.PI / 2;
    const TABLE_LENGTH = 2.8;

    const billiardArea = new THREE.Group();
    this.scene.add(billiardArea);

    this.gltfLoader.load('assets/billiard_pool_table.glb', (gltf) => {
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        // NB: The total bounding box of the GLB is ~3x2x50 because the cue, balls, and rack
        // are scattered far from the table. Therefore, to scale and center it,
        // we use only the table meshes (material 'Table').
        const boxOfTable = () => {
            const b = new THREE.Box3();
            let any = false;
            model.traverse(o => {
                if (o.isMesh && o.material && o.material.name === 'Table') {
                    b.expandByObject(o);
                    any = true;
                }
            });
            return any ? b : new THREE.Box3().setFromObject(model);
        };

        // Scale the longest horizontal table side to TABLE_LENGTH
        const refSize = boxOfTable().getSize(new THREE.Vector3());
        const scale = TABLE_LENGTH / Math.max(refSize.x, refSize.z);
        model.scale.setScalar(scale);
        model.updateMatrixWorld(true);

        // Re-center on the table and rest it on the floor
        const box = boxOfTable();
        const center = box.getCenter(new THREE.Vector3());
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box.min.y;

        model.traverse(o => {
            if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
        });

        const pivot = new THREE.Group();
        pivot.add(model);
        pivot.position.copy(TABLE_POS);
        pivot.rotation.y = TABLE_YAW;
        billiardArea.add(pivot);
    });

    // Hanging billiard lamp above the table
    const lampShade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.75, 0.28, 20),
        new THREE.MeshStandardMaterial({ color: 0x0d3b24, metalness: 0.5, roughness: 0.4 })
    );
    lampShade.position.set(TABLE_POS.x, 2.35, TABLE_POS.z);
    billiardArea.add(lampShade);

    const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 3.2, 6),
        new THREE.MeshStandardMaterial({ color: 0x111111 })
    );
    cable.position.set(TABLE_POS.x, 2.35 + 1.6, TABLE_POS.z);
    billiardArea.add(cable);

    const lampLight = new THREE.SpotLight(0xffe6b0, 90, 8, Math.PI / 3.2, 0.55, 1.5);
    lampLight.position.set(TABLE_POS.x, 2.3, TABLE_POS.z);
    lampLight.target.position.set(TABLE_POS.x, 0.8, TABLE_POS.z);
    lampLight.castShadow = true;
    lampLight.shadow.bias = -0.002;
    lampLight.shadow.mapSize.set(1024, 1024);
    billiardArea.add(lampLight);
    billiardArea.add(lampLight.target);

    }
    
}

