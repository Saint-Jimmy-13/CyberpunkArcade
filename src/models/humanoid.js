import * as THREE from "three";

export class HumanoidCharacter {
    constructor() {
        this.group = new THREE.Group();
        this.time = 0;

        this.leftArm = null;
        this.rightArm = null;
        this.leftForeArm = null;
        this.rightForeArm = null;
        this.leftLeg = null;
        this.rightLeg = null;
        this.leftShin = null;
        this.rightShin = null;
        this.torso = null;
        this.head = null;

        this.build();
    }

    build() {
        const skinMat = new THREE.MeshStandardMaterial({
            color: 0xd7b49e,
            roughness: 0.9,
            metalness: 0.0
        });

        const jacketMat = new THREE.MeshStandardMaterial({
            color: 0x1d2330,
            roughness: 0.65,
            metalness: 0.15
        });

        const pantsMat = new THREE.MeshStandardMaterial({
            color: 0x0d1118,
            roughness: 0.8,
            metalness: 0.05
        });

        const accentMat = new THREE.MeshStandardMaterial({
            color: 0x00e5ff,
            emissive: 0x00e5ff,
            emissiveIntensity: 0.35,
            roughness: 0.35,
            metalness: 0.25
        });

        const shoesMat = new THREE.MeshStandardMaterial({
            color: 0x0a0a0a,
            roughness: 0.9,
            metalness: 0.05
        });

        const pelvis = new THREE.Group();
        pelvis.position.set(0, 1.1, 0);
        this.group.add(pelvis);
        this.pelvis = pelvis;

        const torso = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.28, 0.75, 8, 16),
            jacketMat
        );
        torso.position.set(0, 0.55, 0);
        pelvis.add(torso);
        this.torso = torso;

        const chestLight = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.08, 0.03),
            accentMat
        );
        chestLight.position.set(0, 0.73, 0.27);
        pelvis.add(chestLight);

        const neck = new THREE.Mesh(
            new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12),
            skinMat
        );
        neck.position.set(0, 1.05, 0);
        pelvis.add(neck);

        const head = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 24, 24),
            skinMat
        );
        head.position.set(0, 1.27, 0);
        pelvis.add(head);
        this.head = head;

        const hair = new THREE.Mesh(
            new THREE.SphereGeometry(0.225, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.55),
            new THREE.MeshStandardMaterial({
                color: 0x121212,
                roughness: 0.85
            })
        );
        hair.position.copy(head.position);
        pelvis.add(hair);

        const leftArmPivot = new THREE.Group();
        leftArmPivot.position.set(-0.42, 0.92, 0);
        pelvis.add(leftArmPivot);
        this.leftArm = leftArmPivot;

        const leftUpperArm = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.08, 0.45, 6, 12),
            jacketMat
        );
        leftUpperArm.position.set(0, -0.23, 0);
        leftArmPivot.add(leftUpperArm);

        const leftForeArmPivot = new THREE.Group();
        leftForeArmPivot.position.set(0, -0.45, 0);
        leftArmPivot.add(leftForeArmPivot);
        this.leftForeArm = leftForeArmPivot;

        const leftForeArm = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.07, 0.38, 6, 12),
            skinMat
        );
        leftForeArm.position.set(0, -0.2, 0);
        leftForeArmPivot.add(leftForeArm);

        const rightArmPivot = new THREE.Group();
        rightArmPivot.position.set(0.42, 0.92, 0);
        pelvis.add(rightArmPivot);
        this.rightArm = rightArmPivot;

        const rightUpperArm = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.08, 0.45, 6, 12),
            jacketMat
        );
        rightUpperArm.position.set(0, -0.23, 0);
        rightArmPivot.add(rightUpperArm);

        const rightForeArmPivot = new THREE.Group();
        rightForeArmPivot.position.set(0, -0.45, 0);
        rightArmPivot.add(rightForeArmPivot);
        this.rightForeArm = rightForeArmPivot;

        const rightForeArm = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.07, 0.38, 6, 12),
            skinMat
        );
        rightForeArm.position.set(0, -0.2, 0);
        rightForeArmPivot.add(rightForeArm);

        const leftLegPivot = new THREE.Group();
        leftLegPivot.position.set(-0.18, 0.05, 0);
        pelvis.add(leftLegPivot);
        this.leftLeg = leftLegPivot;

        const leftThigh = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.11, 0.55, 6, 14),
            pantsMat
        );
        leftThigh.position.set(0, -0.28, 0);
        leftLegPivot.add(leftThigh);

        const leftShinPivot = new THREE.Group();
        leftShinPivot.position.set(0, -0.55, 0);
        leftLegPivot.add(leftShinPivot);
        this.leftShin = leftShinPivot;

        const leftShin = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.09, 0.5, 6, 12),
            pantsMat
        );
        leftShin.position.set(0, -0.26, 0);
        leftShinPivot.add(leftShin);

        const leftFoot = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.08, 0.34),
            shoesMat
        );
        leftFoot.position.set(0, -0.55, 0.08);
        leftShinPivot.add(leftFoot);

        const rightLegPivot = new THREE.Group();
        rightLegPivot.position.set(0.18, 0.05, 0);
        pelvis.add(rightLegPivot);
        this.rightLeg = rightLegPivot;

        const rightThigh = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.11, 0.55, 6, 14),
            pantsMat
        );
        rightThigh.position.set(0, -0.28, 0);
        rightLegPivot.add(rightThigh);

        const rightShinPivot = new THREE.Group();
        rightShinPivot.position.set(0, -0.55, 0);
        rightLegPivot.add(rightShinPivot);
        this.rightShin = rightShinPivot;

        const rightShin = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.09, 0.5, 6, 12),
            pantsMat
        );
        rightShin.position.set(0, -0.26, 0);
        rightShinPivot.add(rightShin);

        const rightFoot = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.08, 0.34),
            shoesMat
        );
        rightFoot.position.set(0, -0.55, 0.08);
        rightShinPivot.add(rightFoot);

        this.group.traverse((obj) => {
            if (obj.isMesh) {
                obj.castShadow = true;
                obj.receiveShadow = true;
            }
        });
    }

    update(delta, isMoving, moveSpeedFactor = 1.0) {
        this.time += delta * (isMoving ? (8.0 + moveSpeedFactor * 2.0) : 2.0);

        if (isMoving) {
            const swing = Math.sin(this.time) * 0.75;
            const swing2 = Math.sin(this.time + Math.PI) * 0.75;

            this.leftArm.rotation.x = swing;
            this.rightArm.rotation.x = swing2;

            this.leftForeArm.rotation.x = 0.15 + Math.max(0, swing2) * 0.25;
            this.rightForeArm.rotation.x = 0.15 + Math.max(0, swing) * 0.25;

            this.leftLeg.rotation.x = swing2;
            this.rightLeg.rotation.x = swing;

            this.leftShin.rotation.x = Math.max(0, -swing2) * 0.9;
            this.rightShin.rotation.x = Math.max(0, -swing) * 0.9;

            this.pelvis.position.y = 1.1 + Math.abs(Math.sin(this.time * 2.0)) * 0.05;
            this.torso.rotation.z = Math.sin(this.time) * 0.06;
            this.head.rotation.y = Math.sin(this.time * 0.5) * 0.08;
        } else {
            this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, 0.08, 0.1);
            this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, 0.08, 0.1);

            this.leftForeArm.rotation.x = THREE.MathUtils.lerp(this.leftForeArm.rotation.x, 0.1, 0.1);
            this.rightForeArm.rotation.x = THREE.MathUtils.lerp(this.rightForeArm.rotation.x, 0.1, 0.1);

            this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, 0.1);
            this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, 0.1);

            this.leftShin.rotation.x = THREE.MathUtils.lerp(this.leftShin.rotation.x, 0, 0.1);
            this.rightShin.rotation.x = THREE.MathUtils.lerp(this.rightShin.rotation.x, 0, 0.1);

            // Smoothly settle the pelvis to exactly 1.1 when stopping
            this.pelvis.position.y = THREE.MathUtils.lerp(this.pelvis.position.y, 1.1, 0.15);
            this.torso.rotation.z = Math.sin(this.time * 0.8) * 0.02;
            this.head.rotation.y = Math.sin(this.time * 0.4) * 0.03;
        }
    }
}
