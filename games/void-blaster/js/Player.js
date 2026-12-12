import * as THREE from 'three';

export class Player {
    constructor(scene, loader) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);
        this.hitboxRadius = 1.8;

        // Shared projectile geometry & material to avoid per-shot GPU allocations
        this.laserGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.0, 8);
        this.laserGeo.rotateX(Math.PI / 2);
        this.laserMat = new THREE.MeshBasicMaterial({ color: 0x00ffcc });
        
        // Fallback model
        const geo = new THREE.ConeGeometry(0.6, 2, 4);
        geo.rotateX(-Math.PI / 2);
        geo.rotateZ(Math.PI / 4);
        const mat = new THREE.MeshStandardMaterial({ color: 0x00ffff, wireframe: true });
        this.model = new THREE.Mesh(geo, mat);
        this.group.add(this.model);

        // Load actual model
        loader.load('assets/models/space_fighter_1K.glb', (gltf) => {
            const ship = gltf.scene;
            ship.scale.set(0.025, 0.025, 0.025);
            ship.rotation.y = Math.PI;

            // Hide baked shadows without destroying the PBR materials
            ship.traverse((child) => {
                if (child.isMesh) {
                    // Hide the baked shadow/ground plane
                    if (child.name.toLowerCase().includes('plane') || child.name.toLowerCase().includes('shadow')) {
                        child.visible = false; 
                    } 
                    // Prevent pure metallic parts from turning pitch black in the void of space
                    else if (child.material) {
                        child.material.envMapIntensity = 0; // Disable missing environment reflections
                        if (child.material.metalness > 0.5) {
                            child.material.metalness = 0.5; 
                        }
                    }
                }
            });

            this.group.remove(this.model);
            this.group.add(ship);
            this.model = ship;

            // Add a cool neon engine glow to the back of the ship
            const engineGlow = new THREE.PointLight(0x00e5ff, 2, 8);
            engineGlow.position.set(0, 0, 1.8);
            this.group.add(engineGlow);
        });
    }

    reset() {
        this.group.position.set(0, 0, 5);
        this.model.rotation.z = 0;
    }

    update(delta, input) {
        const speed = 12 * delta;
        if (input.isDown("KeyW")) this.group.position.z -= speed;
        if (input.isDown("KeyS")) this.group.position.z += speed;
        if (input.isDown("KeyA")) this.group.position.x -= speed;
        if (input.isDown("KeyD")) this.group.position.x += speed;

        this.group.position.x = THREE.MathUtils.clamp(this.group.position.x, -12, 12);
        this.group.position.z = THREE.MathUtils.clamp(this.group.position.z, -8, 8);

        // Banking effect
        const targetBank = input.isDown("KeyA") ? 0.5 : input.isDown("KeyD") ? -0.5 : 0;
        this.model.rotation.z = THREE.MathUtils.lerp(this.model.rotation.z, targetBank, 0.1);
    }

    shoot() {
        const projectile = new THREE.Mesh(this.laserGeo, this.laserMat);
        projectile.position.copy(this.group.position);
        projectile.position.z -= 1.5;
        this.scene.add(projectile);
        return projectile;
    }
}
