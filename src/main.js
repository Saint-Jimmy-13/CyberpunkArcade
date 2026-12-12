import * as THREE from "three";

import { input } from "./input.js";
import { ui } from "./ui.js";
import { controlPanel } from "./controlPanel.js";
import { gameOverlay } from "./gameOverlay.js";
import { SceneManager } from "./sceneManager.js";

import { CyberpunkRoom } from "./cyberpunkRoom.js";

const renderer = new THREE.WebGLRenderer({
    antialias: false,   // Disabled for better FPS
    powerPreference: "high-performance" // Forces the system to use the dedicated GPU if present
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.55;

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

document.body.appendChild(renderer.domElement);

input.init();
ui.init();

const sceneManager = new SceneManager(renderer);

const room = new CyberpunkRoom(sceneManager);
controlPanel.init(room);


// Background music for the arcade room.
const roomMusic = new Audio("./assets/audio/room_music.mp3");
roomMusic.loop = true;
roomMusic.volume = 0.35;

const muteToggleBtn = document.getElementById("muteToggle");
if (muteToggleBtn) {
    let isRoomMuted = false;

    muteToggleBtn.addEventListener("click", () => {
        isRoomMuted = !isRoomMuted;
        roomMusic.muted = isRoomMuted;
        muteToggleBtn.textContent = isRoomMuted ? "UNMUTE" : "MUTE";
        muteToggleBtn.classList.toggle("off", isRoomMuted);
    });
}

gameOverlay.init();
room.onLaunchGame = (url) => gameOverlay.open(url);

const startRoomMusic = () => {
    roomMusic.play().catch(() => {});
    window.removeEventListener("pointerdown", startRoomMusic);
    window.removeEventListener("keydown", startRoomMusic);
};
window.addEventListener("pointerdown", startRoomMusic);
window.addEventListener("keydown", startRoomMusic);

// Pause the room music while a game runs inside the overlay.
const _overlayOpen = gameOverlay.open.bind(gameOverlay);
const _overlayClose = gameOverlay.close.bind(gameOverlay);
gameOverlay.open = (url) => { roomMusic.pause(); _overlayOpen(url); };
gameOverlay.close = () => { _overlayClose(); roomMusic.play().catch(() => {}); };

sceneManager.register("room", room);
sceneManager.switchTo("room");

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    // Cap delta time to 0.1 seconds max to prevent huge jumps when returning from inactive tabs
    const delta = Math.min(clock.getDelta(), 0.1);

    if (!gameOverlay.isOpen) {
        sceneManager.update(delta);

        renderer.render(
            sceneManager.currentScene,
            sceneManager.currentCamera
        );
    }

    input.endFrame();
}

animate();
  

window.addEventListener("resize", () => {
    renderer.setSize(window.innerWidth, window.innerHeight);

    for (const sceneName in sceneManager.scenes) {
        const camera = sceneManager.scenes[sceneName].camera;

        if (camera && camera.isPerspectiveCamera) {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
        }
    }
});
