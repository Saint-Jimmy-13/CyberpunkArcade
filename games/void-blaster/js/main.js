import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Input } from './Input.js';
import { Player } from './Player.js';

class Game {
    constructor() {
        this.initDOM();
        this.initThree();
        
        this.input = new Input();
        this.loader = new GLTFLoader();
        this.player = new Player(this.scene, this.loader);
        
        this.state = "START"; 
        this.score = 0;
        this.difficulty = { speed: 1, spawnRate: 1 };
        
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.enemies = [];
        this.particles = [];

        this.enemyTimer = 0;
        this.lastShotTime = 0;

        // Shared geometries/materials for particles and enemy lasers
        this.particleGeo = new THREE.BoxGeometry(0.25, 0.25, 0.25);
        this.enemyLaserGeo = new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8);
        this.enemyLaserGeo.rotateX(Math.PI / 2);
        this.enemyLaserMat = new THREE.MeshBasicMaterial({ color: 0xff1111 });

        // Background music (played on start, which is a user gesture)
        this.music = new Audio('voidblaster.mp3');
        this.music.loop = true;
        this.music.volume = 0.4;
        
        this.loadEnemyPrototype();
        this.clock = new THREE.Clock();
        this.animate();
    }

    initDOM() {
        this.ui = {
            start: document.getElementById('start-screen'),
            hud: document.getElementById('hud'),
            end: document.getElementById('end-screen'),
            scoreVal: document.getElementById('score-val'),
            finalScore: document.getElementById('final-score'),
            shieldVal: document.getElementById('shield-val')
        };

        document.getElementById('btn-easy').onclick = () => this.startGame(0.6, 2.0);
        document.getElementById('btn-medium').onclick = () => this.startGame(1.0, 1.5);
        document.getElementById('btn-hard').onclick = () => this.startGame(1.4, 0.8);
        document.getElementById('btn-restart').onclick = () => {
            this.ui.end.classList.add('hidden');
            this.ui.start.classList.remove('hidden');
        };

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && window.parent !== window) {
                window.parent.postMessage({ type: 'arcade:close' }, window.location.origin);
            }
        });
    }

    initThree() {
        this.scene = new THREE.Scene();

        // Deep space background with exponential fog for a smoother fade
        this.scene.background = new THREE.Color(0x030308);
        this.scene.fog = new THREE.FogExp2(0x030308, 0.015);
        
        this.camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 12, 12);
        this.camera.lookAt(0, 0, 0);

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        document.body.appendChild(this.renderer.domElement);

        // Hemisphere light (Subtle dark blue sky, almost black ground)
        const hemiLight = new THREE.HemisphereLight(0x224488, 0x000022, 0.4);
        this.scene.add(hemiLight);

        // Key light (Main illumination from above, simulating a distant star)
        const keyLight = new THREE.DirectionalLight(0xe0ffff, 1.2);
        keyLight.position.set(10, 20, 10);
        this.scene.add(keyLight);

        // Rim light (Subtle neon pink from behind to separate the ship from the background)
        const rimLight = new THREE.DirectionalLight(0xff00cc, 1.0);
        rimLight.position.set(-10, -5, -10);
        this.scene.add(rimLight);

        // Generate the Starfield
        this.createStars();

        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }

    createStars() {
        const starGeo = new THREE.BufferGeometry();
        const starCount = 2500;
        const posArray = new Float32Array(starCount * 3);
        
        for(let i = 0; i < starCount * 3; i++) {
            posArray[i] = (Math.random() - 0.5) * 200; // Spread stars across a wide area
        }
        
        starGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
        const starMat = new THREE.PointsMaterial({ 
            color: 0xffffff, 
            size: 0.15, 
            transparent: true, 
            opacity: 0.8 
        });
        
        this.stars = new THREE.Points(starGeo, starMat);
        this.scene.add(this.stars);
    }

    loadEnemyPrototype() {
        // --- ASTEROID PROTOTYPE ---
        // Fallback wireframe shape
        this.asteroidProto = new THREE.Mesh(
            new THREE.IcosahedronGeometry(0.6, 0),
            new THREE.MeshStandardMaterial({ color: 0xaa5500, wireframe: true })
        );

        this.loader.load('assets/models/stylized_asteroid_1K.glb', (gltf) => {
            this.asteroidProto = gltf.scene;
            this.asteroidProto.scale.set(0.8, 0.8, 0.8);
            // Ensure materials look correct in space
            this.asteroidProto.traverse((child) => {
                if (child.isMesh) child.castShadow = true;
            });
        });

        // --- FIGHTER PROTOTYPE ---
        // Fallback cone shape
        const fighterGeo = new THREE.ConeGeometry(0.8, 2.0, 4);
        fighterGeo.rotateX(Math.PI / 2);
        fighterGeo.rotateZ(Math.PI / 4);
        this.fighterProto = new THREE.Mesh(
            fighterGeo,
            new THREE.MeshStandardMaterial({ color: 0xff0044, wireframe: true })
        );

        this.loader.load('assets/models/enemy_ship_1K.glb', (gltf) => {
            this.fighterProto = gltf.scene;
            this.fighterProto.scale.set(2.0, 2.0, 2.0);

            this.fighterProto.rotation.y = Math.PI;

            this.fighterProto.traverse((child) => {
                if (child.isMesh) child.castShadow = true;
            });
        });
    }

    spawnExplosion(position, colorHex) {
        const particleCount = 8 + Math.floor(Math.random() * 6);

        for (let i = 0; i < particleCount; i++) {
            const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true });
            const particle = new THREE.Mesh(this.particleGeo, mat);
            particle.position.copy(position);

            // Random velocity in all directions
            particle.userData = {
                velocity: new THREE.Vector3(
                    (Math.random() - 0.5) * 15,
                    (Math.random() - 0.5) * 15,
                    (Math.random() - 0.5) * 15
                ),
                life: 1.0   // 1 second lifespan
            };

            this.scene.add(particle);
            this.particles.push(particle);
        }
    }

    spawnEnemyProjectile(position) {
        const projectile = new THREE.Mesh(this.enemyLaserGeo, this.enemyLaserMat);
        projectile.position.copy(position);
        projectile.position.z += 1.5;   // Spawn slightly in front of the enemy

        this.scene.add(projectile);
        this.enemyProjectiles.push(projectile);
    }

    startGame(speed, spawnRate) {
        this.difficulty = { speed, spawnRate };
        this.score = 0;
        this.ui.scoreVal.innerText = this.score;

        // Shield system setup
        this.shields = 3;
        this.ui.shieldVal.innerText = "🟩 🟩 🟩";
        this.lastHitTime = 0;   // For Invulnerability Frames
        this.shakeTime = 0; // For Screen Shake

        this.player.reset();
        
        // Clean up previous game state
        this.enemies.forEach(e => this.scene.remove(e));
        this.projectiles.forEach(p => this.scene.remove(p));
        this.enemyProjectiles.forEach(p => this.scene.remove(p));
        this.particles.forEach(p => {
            this.scene.remove(p);
            if (p.material) p.material.dispose();
        });

        this.enemies = [];
        this.projectiles = [];
        this.enemyProjectiles = [];
        this.particles = [];
        
        this.ui.start.classList.add('hidden');
        this.ui.hud.classList.remove('hidden');
        this.state = "PLAYING";

        this.music.currentTime = 0;
        this.music.play().catch(() => {});
    }

    takeDamage() {
        const time = this.clock.getElapsedTime();

        // I-FRAMES: Ignore hits if we were just hit less than 1.5 seconds ago
        if (time - this.lastHitTime < 1.5) return;

        this.lastHitTime = time;
        this.shields--;

        // Update the UI
        let shieldUI = "";
        for (let i = 0; i < this.shields; i++) shieldUI += "🟩 ";
        for (let i = this.shields; i < 3; i++) shieldUI += "🟥 ";
        this.ui.shieldVal.innerText = shieldUI;

        // Visual feedback: Spark explosion and Screen Shake
        this.spawnExplosion(this.player.group.position, 0x00ffff);
        this.shakeTime = 0.3;   // Shake the screen for 0.3 seconds

        if (this.shields <= 0) {
            this.gameOver();
        }
    }

    gameOver() {
        this.state = "GAMEOVER";
        this.music.pause();

        // Trigger a huge explosion on the player
        this.spawnExplosion(this.player.group.position, 0x00ffff);
        this.player.group.position.set(0, -100, 0); // Hide player offscreen

        this.ui.hud.classList.add('hidden');
        this.ui.end.classList.remove('hidden');
        this.ui.finalScore.innerText = this.score;
    }

    spawnEnemy() {
        // 40% chance to spawn a Fighter instead of an Asteroid
        const isFighter = Math.random() > 0.6;

        if (isFighter) {
            const enemy = this.fighterProto.clone(true);

            const startX = THREE.MathUtils.randFloatSpread(20);
            enemy.position.set(startX, 0, -40);

            // Add custom fighter logic
            enemy.userData = {
                type: 'fighter',
                startX: startX,
                lastShot: this.clock.getElapsedTime(),
                timeOffset: Math.random() * Math.PI * 2 // Randomize sine wave start
            };

            this.scene.add(enemy);
            this.enemies.push(enemy);
        } else {
            // Standard asteroid spawn
            const enemy = this.asteroidProto.clone(true);

            enemy.position.set(THREE.MathUtils.randFloatSpread(20), 0, -40);    // Spawn slightly further back
            enemy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);  // Random starting rotations
            enemy.userData = { type: 'asteroid' };

            this.scene.add(enemy);
            this.enemies.push(enemy);
        }
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        const delta = Math.min(this.clock.getDelta(), 0.1);
        const time = this.clock.getElapsedTime();

        // Screen Shake Logic
        if (this.shakeTime > 0) {
            this.shakeTime -= delta;
            this.camera.position.x = (Math.random() - 0.5) * 0.6;   // Shake X
            this.camera.position.y = 12 + (Math.random() - 0.5) * 0.6;  // Shake Y
        } else {
            this.camera.position.x = 0;
            this.camera.position.y = 12;
        }

        if (this.state === "PLAYING") {
            this.player.update(delta, this.input);

            // Animate stars moving towards the camera
            if (this.stars) {
                const positions = this.stars.geometry.attributes.position.array;
                for(let i = 2; i < positions.length; i += 3) {
                    positions[i] += (15 * delta * this.difficulty.speed); 
                    if (positions[i] > 20) {
                        positions[i] = -80; // Reset star far behind the camera
                    }
                }
                this.stars.geometry.attributes.position.needsUpdate = true;
            }

            // Player Shooting
            if (this.input.isDown("Space") && time - this.lastShotTime > 0.15) {
                this.projectiles.push(this.player.shoot());
                this.lastShotTime = time;
            }

            // Move Player Projectiles
            for (let i = this.projectiles.length - 1; i >= 0; i--) {
                const p = this.projectiles[i];
                p.position.z -= 40 * delta;
                if (p.position.z < -50) {
                    this.scene.remove(p);
                    this.projectiles.splice(i, 1);
                }
            }

            // Move Enemy Projectiles
            for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
                const p = this.enemyProjectiles[i];
                p.position.z += 25 * delta * this.difficulty.speed;

                // Check hit against player
                if (p.position.distanceTo(this.player.group.position) < this.player.hitboxRadius) {
                    this.scene.remove(p);
                    this.enemyProjectiles.splice(i, 1);
                    this.takeDamage();
                    continue;   // Skip further checks for this projectile
                }

                if (p.position.z > 15){
                    this.scene.remove(p);
                    this.enemyProjectiles.splice(i, 1);
                }
            }

            // Update Particles
            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.userData.life -= delta * 1.5; // Controls how fast they fade

                if (p.userData.life <= 0) {
                    this.scene.remove(p);
                    if (p.material) p.material.dispose();
                    this.particles.splice(i, 1);
                } else {
                    // Apply velocity
                    p.position.addScaledVector(p.userData.velocity, delta);
                    // Add slight rotation and scale down as they die
                    p.rotation.x += delta * 5;
                    p.rotation.y += delta * 5;
                    p.scale.setScalar(p.userData.life);
                    p.material.opacity = p.userData.life;
                }
            }

            // Spawn Enemies
            this.enemyTimer += delta;
            const currentSpawnRate = Math.max(0.2, this.difficulty.spawnRate - (this.score * 0.005));
            if (this.enemyTimer > currentSpawnRate) {
                this.spawnEnemy();
                this.enemyTimer = 0;
            }

            // Move Enemies & Collisions
            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const enemy = this.enemies[i];

                if (enemy.userData.type === 'fighter') {
                    // Fighter movement: Sine wave sweeping across the X axis
                    enemy.position.z += (18 * this.difficulty.speed) * delta;
                    enemy.position.x = enemy.userData.startX + Math.sin(time * 2 + enemy.userData.timeOffset) * 6;

                    // Tilt the fighter slightly based on its movement direction
                    enemy.rotation.z = Math.cos(time * 2 + enemy.userData.timeOffset) * -0.5;

                    // Fighter shooting logic
                    if (time - enemy.userData.lastShot > (1.2 / this.difficulty.speed)) {
                        this.spawnEnemyProjectile(enemy.position);
                        enemy.userData.lastShot = time;
                    }
                } else {
                    // Standard Asteroid movement
                    enemy.position.z += (15 * this.difficulty.speed) * delta;
                    enemy.rotation.x += delta * 0.5;
                    enemy.rotation.y += delta * 0.5;
                }
                
                let hit = false;

                // Check Player Lasers hitting Enemy
                for (let j = this.projectiles.length - 1; j >= 0; j--) {
                    if (enemy.position.distanceTo(this.projectiles[j].position) < 2.0) {
                        // Explosion color matches enemy type
                        const explosionColor = enemy.userData.type === 'fighter' ? 0xff0044 : 0xaa5500;
                        this.spawnExplosion(enemy.position, explosionColor);

                        this.scene.remove(enemy);
                        this.enemies.splice(i, 1);
                        this.scene.remove(this.projectiles[j]);
                        this.projectiles.splice(j, 1);

                        this.score += (enemy.userData.type === 'fighter' ? 250 : 100) * this.difficulty.speed;
                        this.ui.scoreVal.innerText = Math.floor(this.score);
                        hit = true;
                        break;
                    }
                }

                // Enemy crashing into Player
                if (!hit && enemy.position.distanceTo(this.player.group.position) < 1.8) {
                    this.spawnExplosion(enemy.position, 0xffaa00);
                    this.scene.remove(enemy);
                    this.enemies.splice(i, 1);
                    this.takeDamage();
                } else if (!hit && enemy.position.z > 15) {
                    this.scene.remove(enemy);
                    this.enemies.splice(i, 1);
                }
            }
        }

        this.renderer.render(this.scene, this.camera);
    }
}

new Game();
