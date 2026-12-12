# Cyberpunk Arcade

A 3D cyberpunk-styled arcade room built with Three.js, featuring three playable mini-games embedded inside interactive arcade cabinets.

**Live demo:** https://saint-jimmy-13.github.io/CyberpunkArcade/

---

## Overview

Explore a neon-lit 3D arcade room using `WASD`, orbit the camera with the arrow keys, and walk up to any arcade cabinet to play by pressing `E`. The room includes:

- Three interactive arcade cabinets, each launching a different 3D mini-game
- A bar area with a drinks display and vending machine
- A lounge corner with sofas and a coffee table
- A billiard table with overhead lighting
- An animated patrolling robot waiter
- A floating central hologram and a dynamic neon-lighting system

A slide-out sidebar on the right (`CONTROLS`) provides real-time controls for the room:

- **Light color** (7 presets + custom color picker)
- **Light intensity** (0–150%)
- **Lights** on/off toggle
- **Music** mute/unmute toggle
- **Camera view** — Third person, Top-down, or First person

Interacting with an arcade cabinet opens the game full-screen in an overlay; clicking `← ARCADE` or pressing `Esc` returns to the room. Background music pauses automatically while a game is open and resumes when you return.

## Games

Three self-contained 3D mini-games are included under `games/`:

- **METAL RUSH** — Checkpoint time-trial racing game with Day / Sunset / Night difficulty atmospheres, time-bonus clocks, headlights, and multiple camera modes.
- **VOID BLASTER** — Top-down 3D space shooter with three difficulty levels, shields, enemy fighters, asteroids, explosions, and screen shake.
- **TOKYO RUNNER** — Endless runner set along a Japanese street with Day / Sunset / Night atmospheres, procedural neon signs, traffic, pedestrians, and collectible coins.

Each game folder is independent and can also be played directly by serving `games/<name>/index.html`.

## Controls

**In the arcade room:**

- `WASD` — Move
- `Arrow Left / Right` — Orbit camera
- `E` — Interact with the nearest arcade cabinet
- `L` — Toggle neon lights on/off
- `C` — Cycle neon color preset
- `V` — Cycle camera view (third-person / top-down / first-person)
- `Esc` — Exit the active game and return to the arcade room

Per-game controls are shown on each game's start screen.

## Running Locally

Because the project uses ES modules and loads `.glb`/`.gltf` 3D assets via `fetch`, it must be served over HTTP rather than opened directly with `file://`.

Using Python:

```bash
python3 -m http.server 8000
```

Or with Node.js:

```bash
npx serve .
```

Then open `http://localhost:8000` in your browser.

## Tech Stack

- **Three.js** (r160 for the arcade room, Metal Rush, and Void Blaster; r128 for Tokyo Runner)
- **GLTFLoader & DRACOLoader** for compressed `.glb` / `.gltf` 3D models
- **TWEEN.js** for smooth transitions (lane changes, jumps, camera intros, and pickups)
- Vanilla HTML5, CSS3, and ES Modules (no build step required — ready for static hosting / GitHub Pages)

## Project Structure

```text
CyberpunkArcade/
├── index.html                  # Arcade room entry point
├── src/                        # Arcade room source (ES modules)
│   ├── main.js                 # Renderer bootstrap, audio, and render loop
│   ├── cyberpunkRoom.js        # Scene, lighting, cabinets, bar, lounge, billiard
│   ├── controlPanel.js         # Right-side controls sidebar
│   ├── gameOverlay.js          # Full-screen iframe overlay for mini-games
│   ├── playerController.js     # WASD movement, camera orbit, and view modes
│   ├── sceneManager.js         # Scene lifecycle manager
│   ├── input.js                # Keyboard input helper
│   ├── ui.js                   # HUD text helper
│   └── models/                 # ArcadeMachine, HumanoidCharacter, RobotWaiter
├── assets/                     # Arcade room 3D models, textures, audio, and favicon
│   ├── audio/                  # Background room music
│   ├── bar/                    # Bar counter, drinks display, vending machine
│   └── textures/               # PBR floor, wall, metal, and lounge textures
├── games/
│   ├── metal-rush/             # 3D checkpoint racing game
│   ├── tokyo-runner/           # 3D Japanese street endless runner
│   └── void-blaster/           # 3D top-down space shooter
└── doc/
    └── Technical_Doc.pdf       # Project technical documentation
```

## Credits & Third-Party Assets

- **Metal Rush** 3D circuit (*Race track-Mushroom City* by Pasha) and clock (*Low Poly_Clock* by NorTEEN_X) are licensed under CC-BY-4.0 (see `games/metal-rush/models/license.txt` and `games/metal-rush/models/circuit/license.txt`).
- PBR textures from [ambientCG](https://ambientcg.com) (CC0 1.0).

## License

This project's source code is licensed under the [MIT License](LICENSE). Third-party 3D models and textures retain their respective licenses listed above.

## Authors

- Christian Pizzuti
- Viola Licata
- Valerio Solina
