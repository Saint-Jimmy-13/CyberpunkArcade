// CONFIG — global state.

let scene, camera, renderer, robotGroup;
let sunLight, fillLight, hemiLight;
let timeOfDay = 'day';        // 'day' | 'sunset' | 'night'
let neonBoost = 1.2;          // neon signs intensity
let obstacles = [];
let coins = [];
let props = [];               // konbini 
let roadSegments = [];
let clouds = [];
let isJumping = false;
let jumpDescending = false;   // upward or downward phase of jump
let laneTweening = false;
let robotModel = null;        // the little robot, built hierarchically from primitives (see robot.js)
let robotPhase = 0;           // run-cycle animation phase (radians)

let isPaused = false;
let neonSigns = [];

let models = {
    kid: null, oldLady: null, car: null, car2: null, konbini: null,
    building: null, building2: null, building3: null, sakura: null
};

let isGameOver  = false;
let isStarted   = false;
let score       = 0;
let coinCount   = 0;
let currentLane = 0;
let scoreDiv, coinDiv, loadingDiv, gameOverDiv, pauseDiv;

// game parameters
let speed           = 11;     // base world speed (m/s)
const LANE_WIDTH    = 4.5;
const SEG_LEN       = 120;

let clock;
let elapsed         = 0;
let safetyTime      = 1.6;    // start delay before first obstacle
let obstacleTimer   = 0;
let coinTimer       = 0;

let konbiniZone     = false;
let konbiniTimer    = 6.0;
let konbiniZoneTime = 0;
let oldLadyTimer    = 0;

let baseFloorY  = 0;          // y coordinate of the road surface (ground)

let stripeGeo, stripeMat, roadTex, sidewalkTex, roadNormalTex, sidewalkNormalTex, neonTexPool = [];
let lampHeadMat, lampPoleMat;
let frameN = 0;
const CAM_BASE_Y = 5.5;
const robotBox = new THREE.Box3();
const obstacleBox = new THREE.Box3();

const C = {
    sky:        0x9fd6f5,
    skyHorizon: 0xfce4b8,
    road:       0x3a3a3a,
    sidewalk:   0xb6b0a8,
    coinGold:   0xf5c518,
};

let loader;
let music = null;             // background music (Audio element)
