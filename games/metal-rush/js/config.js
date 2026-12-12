// ============================================================
// CONFIG 
// ============================================================

export const CONFIG = {

  // ---------- Percorsi asset ----------
  paths: {
    circuit: 'models/circuit/scene.gltf',
    clock: 'models/low_poly_clock.glb',
    metalPlates: {
      color:     'textures/ChristmasTreeOrnament019_1K-JPG/ChristmasTreeOrnament019_1K-JPG_Color.jpg',
      normal:    'textures/ChristmasTreeOrnament019_1K-JPG/ChristmasTreeOrnament019_1K-JPG_NormalGL.jpg',
      roughness: 'textures/ChristmasTreeOrnament019_1K-JPG/ChristmasTreeOrnament019_1K-JPG_Roughness.jpg',
      metalness: 'textures/ChristmasTreeOrnament019_1K-JPG/ChristmasTreeOrnament019_1K-JPG_Metalness.jpg',
    },
  },

  // ---------- Terreno (ovale, come la pista) ----------
  // texture = MODALITÀ DI APPLICAZIONE, modificabile a piacere:
  //   wrapS/wrapT: 'repeat' | 'clamp' | 'mirror'

  ground: {
    // 'texture''color' 'gradient'
    style: 'gradient',
    color: 0x4a5d3a,
    gradient: {
      innerColor: 0x759aab,
      outerColor: 0x0b1e4a,
      radiusX: 210*1.3,         
      radiusZ: 150*1.3,
      innerStop: 0.45,
      resolution: 2048,
    },
    // forma: 'oval' o 'square' 
    shape: 'square',
    squareSize: 4000,
    radiusX: 210,
    radiusZ: 150,
    texture: {
      wrapS: 'repeat', wrapT: 'repeat',
      repeatX: 60, repeatY: 42,
      offsetX: 0, offsetY: 0,
      rotation: 0,
      anisotropy: 8,
    },
  },

  // ---------- Circuito ----------
  track: {
    targetSize: 600, 
    yOffset: -24.3,
  },

  // ---------- Macchina ----------
  car: {
    scale: 1.0,
    wheelRadius: 0.42,
    wheelBase: 2.6,
    spawn: { x: 60, z: -7.4 },
    spawnHeadingDeg: -90,
    texture: {
      wrapS: 'repeat', wrapT: 'repeat',
      repeatX: 1, repeatY: 1,
      offsetX: 0, offsetY: 0,
      rotation: 0,
      anisotropy: 4,
    },
  },

  checkpoints: [
    //{"x":137.6,"z":6.8},{"x":77.6,"z":41.5},{"x":39.3,"z":-28.7},{"x":-41.9,"z":-52.4},{"x":-43.1,"z":1.6},{"x":60,"z":-7.4}
    {"x":136.8,"z":6.4},{"x":42.6,"z":40.2},{"x":36.5,"z":-51.1},{"x":-56,"z":-52.3},{"x":-33.6,"z":1.4},{"x":136.8,"z":6.4},{"x":42.6,"z":40.2},{"x":36.5,"z":-51.1},{"x":-56,"z":-52.3},{"x":-33.6,"z":1.4},{"x":69.3,"z":-7.1}
  ],
  clocks: [
    //{"x":155.6,"z":25},{"x":40.2,"z":21.3},{"x":-80.6,"z":-34.5}
    {"x":94.1,"z":41.5},{"x":-9.8,"z":-52.4},{"x":-40.3,"z":-9.3}
  ],

  checkpoint: {
    radius: 6,
    beaconHeight: 26,
  },

  clock: {
    bonusSeconds: 5,
    pickupRadius: 5,
    height: 3.2,
    hoverY: 1.6,
    lightIntensity: 10,
    lightDistance: 11,
  },

  difficulties: {
    easy:   { label: 'Easy',    timeLimit: 90, atmosphere: 'day',     maxSpeed: 20, accel: 12, grip: 0.96, steerMax: 0.30 },
    medium: { label: 'Medium',  timeLimit: 70, atmosphere: 'sunset',  maxSpeed: 20, accel: 12, grip: 0.96, steerMax: 0.30 },
    hard:   { label: 'Hard',    timeLimit: 55,  atmosphere: 'night',  maxSpeed: 20, accel: 12, grip: 0.96, steerMax: 0.30 },
  },

  // ---------- Fisica semplificata ----------
  physics: {
    brakeForce: 20,
    reverseMaxSpeed: 6,
    dragCoeff: 0.35,
    rollingCoeff: 1.6,
    handbrakeGripFactor: 0.35,
    offTrackSlowdown: 0.985,
    // --- appoggio sulla pista (fix ponti/sottopassi) ---
    stepUp: 1.6,        // il raycast parte da qui sopra la macchina: superfici più in
                        // alto di così (es. l'impalcato di un ponte) vengono ignorate
    maxDrop: 30,        // oltre questo dislivello sotto la macchina = fuori pista
    // --- collisione con i muri ---
    wallProbeDistance: 2.6,   // distanza di rilevamento davanti ai paraurti
    wallBounce: 0.28,         // quanta velocità "rimbalza" nell'urto
    wallMaxNormalY: 0.55,     // |normale.y| sotto questa soglia = è un muro, non una rampa
  },

  // ---------- Grafica ----------
  graphics: {
    shadowMapSize: 2048,
    envMapSize: 256,
    envMapEveryNFrames: 3,
  },

  // ---------- Atmosfere (giorno / tramonto / notte) ----------
  atmospheres: {
    day:    { sunIntensity: 2.4,  sunColor: 0xfff3e0, ambient: 0.35, hemi: 0.55, sky: 0xbfd6e8, sunPos: [120, 220, 80],  headlights: false },
    sunset: { sunIntensity: 1.7,  sunColor: 0xff8748, ambient: 0.22, hemi: 0.30, sky: 0xe09a63, sunPos: [260, 55, 30],   headlights: false },
    night:  { sunIntensity: 0.15, sunColor: 0xa9c2ff, ambient: 0.08, hemi: 0.10, sky: 0x0a0d18, sunPos: [120, 220, 80],  headlights: true },
  },
};
