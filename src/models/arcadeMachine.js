import * as THREE from "three";

export class ArcadeMachine {
    constructor({ title, color, gameId, url = null }) {
        this.title = title;
        this.color = color;
        this.gameId = gameId;
        this.url = url; // if present, the arcade cabinet opens a game in an iframe overlay

        this.group = new THREE.Group();
        this.group.userData.gameId = gameId;
        this.group.userData.title = title;

        // The 3D model (assets/console_arcade.glb) is loaded only once
        // and cloned into this group by CyberpunkRoom.createArcadeMachines().
    }

    update() {
        // No animation: the arcade cabinet is a static .glb model.
    }
}
