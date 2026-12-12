import * as THREE from "three";

export class RobotWaiter {
    constructor() {
        this.group = new THREE.Group();
        this.time = 0;

        // Patrol bounds near the bar area
        this.startZ = 0;
        this.endZ = 5.5;
        this.speed = 1.2;
        this.direction = 1; // 1 for right, -1 for left
        
        this.build();
    }

    build() {
        const metalMat = new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.9, roughness: 0.2 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
        const accentMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.0 });

        // 1. Pelvis/Legs base
        this.pelvis = new THREE.Group();
        this.pelvis.position.set(0, 0.8, 0);
        this.group.add(this.pelvis);

        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.8, 12), metalMat);
        leg.position.set(0, -0.4, 0);
        this.pelvis.add(leg);

        // 2. Torso
        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.4, 4, 12), darkMat);
        torso.position.set(0, 0.5, 0);
        this.pelvis.add(torso);

        // Neon Trim
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.26), accentMat);
        trim.position.set(0, 0.5, 0);
        this.pelvis.add(trim);

        // 3. Head
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), metalMat);
        head.position.set(0, 1.0, 0);
        this.pelvis.add(head);

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.24), accentMat);
        visor.position.set(0, 1.0, 0.12);
        this.pelvis.add(visor);

        // 4. Arms
        this.leftArm = this.createArm(darkMat, -0.3);
        this.rightArm = this.createArm(darkMat, 0.3);

        // Tray
        const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.05, 16), metalMat);
        tray.position.set(0.3, 0.3, 0);
        this.rightArm.add(tray);
    }

    createArm(mat, x) {
        const pivot = new THREE.Group();
        pivot.position.set(x, 0.6, 0);
        this.pelvis.add(pivot);

        // Shoulder Joint
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), mat);
        pivot.add(shoulder);

        // Arm
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.4, 4, 8), mat);
        arm.position.set(0, -0.25, 0);
        pivot.add(arm);

        return pivot;
    }

    update(delta) {
        this.time += delta;

        // Movement: Patrol the bar area
        this.group.position.z +=  this.speed * this.direction * delta;

        // FIXED: Boundary check with snapping to prevent the robot from overshooting and getting stuck
        if (this.group.position.z > this.endZ) {
            this.group.position.z = this.endZ;
            this.direction = -1;
            this.group.rotation.y = Math.PI;    // Face backward
        } else if (this.group.position.z < this.startZ) {
            this.group.position.z = this.startZ;
            this.direction = 1;
            this.group.rotation.y = 0;  // Face forward
        }

        // Animation
        const swing = Math.sin(this.time * 3) * 0.4;
        this.leftArm.rotation.x = swing;
        this.rightArm.rotation.x = -swing;
        this.pelvis.position.y = 0.8 + Math.abs(Math.sin(this.time * 6)) * 0.03;
    }
}
