import * as THREE from "three";
import { input } from "./input.js";
import { HumanoidCharacter } from "./models/humanoid.js";

export class PlayerController {
    constructor(camera) {
        this.camera = camera;

        this.character = new HumanoidCharacter();
        this.root = this.character.group;
        
        this.root.position.set(0, 0, 6);
        this.moveSpeed = 4.5;
        this.turnSmoothness = 0.15;
        this.roomHalfWidth = 7.0;
        this.roomHalfDepth = 7.0;

        this.cameraYaw = 0;
        this.cameraDistance = 3.6;
        this.cameraHeight = 1.9;

        // Visual: "third" (third person), "top" (from above), "first" (first person).
        this.cameraMode = "third";

        this.targetRotationY = Math.PI;
        this.root.rotation.y = Math.PI;
    }

    update(delta) {
        if (input.isDown("ArrowLeft")) {
            this.cameraYaw += delta * 1.8;
        }

        if (input.isDown("ArrowRight")) {
            this.cameraYaw -= delta * 1.8;
        }

        let forward;

        if (this.cameraMode === "third") {
            const cameraToPlayer = new THREE.Vector3().subVectors(this.root.position, this.camera.position);
            cameraToPlayer.y = 0;
            
            if (cameraToPlayer.lengthSq() < 0.0001) {
                cameraToPlayer.set(0, 0, -1);
            } else {
                cameraToPlayer.normalize();
            }
            forward = cameraToPlayer.clone();
        } else {
            // First-person and top-down need to rely on the mathematical yaw, 
            // because the camera is directly inside/above the player.
            forward = new THREE.Vector3(
                -Math.sin(this.cameraYaw),
                0,
                -Math.cos(this.cameraYaw)
            );
        }

        const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

        const movement = new THREE.Vector3();

        if (input.isDown("KeyW")) movement.add(forward);
        if (input.isDown("KeyS")) movement.sub(forward);
        if (input.isDown("KeyD")) movement.add(right);
        if (input.isDown("KeyA")) movement.sub(right);

        const isMoving = movement.lengthSq() > 0.0001;

        if (isMoving) {
            movement.normalize();
            this.root.position.addScaledVector(movement, this.moveSpeed * delta);

            this.targetRotationY = Math.atan2(movement.x, movement.z);
            
            let angleDiff = this.targetRotationY - this.root.rotation.y;
            
            // Normalize the angle difference to always be between -180 and 180 degrees
            while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            
            // Apply the smoothed turn
            this.root.rotation.y += angleDiff * this.turnSmoothness;
        }

        this.root.position.x = THREE.MathUtils.clamp(
            this.root.position.x,
            -this.roomHalfWidth,
            this.roomHalfWidth
        );

        this.root.position.z = THREE.MathUtils.clamp(
            this.root.position.z,
            -this.roomHalfDepth,
            this.roomHalfDepth
        );

        this.character.update(delta, isMoving, this.moveSpeed);

        this.updateCamera(delta);
    }

    updateCamera(delta) {
        const root = this.root.position;

        // first person: camera positioned at the character's head, looking in the direction of the cameraYaw.
        if (this.cameraMode === "first") {
            this.root.visible = false;
            this.camera.position.set(root.x, root.y + 1.7, root.z);
            this.camera.lookAt(
                root.x - Math.sin(this.cameraYaw),
                root.y + 1.55,
                root.z - Math.cos(this.cameraYaw)
            );
            return;
        }

        this.root.visible = true;

        // from above: camera very high, looking straight down at the character.
        if (this.cameraMode === "top") {
            this.camera.position.set(root.x, root.y + 12, root.z + 0.01);
            this.camera.lookAt(root.x, root.y, root.z);
            return;
        }

        // third person (default): camera orbiting behind the character.
        const offset = new THREE.Vector3(
            Math.sin(this.cameraYaw) * this.cameraDistance,
            this.cameraHeight,
            Math.cos(this.cameraYaw) * this.cameraDistance
        );

        const desiredCameraPosition = root.clone().add(offset);

        // Framerate-independent lerp: ensures the camera catches up at a consistent real-time speed
        const lerpFactor = 1 - Math.exp(-8 * delta); // Adjust the multiplier (8) to control the speed of catching up
        this.camera.position.lerp(desiredCameraPosition, lerpFactor);

        const lookTarget = root.clone();
        lookTarget.y += 1.4;

        this.camera.lookAt(lookTarget);
    }

    setCameraMode(mode) {
        this.cameraMode = mode;
    }

    cycleCameraView() {
        const order = ["third", "top", "first"];
        const next = (order.indexOf(this.cameraMode) + 1) % order.length;
        this.cameraMode = order[next];
        return this.cameraMode;
    }

    get position() {
        return this.root.position;
    }
}
