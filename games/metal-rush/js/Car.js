// ============================================================
// Car.js
//
//   root (Group)                     posizione/heading nel mondo
//   └── body (Group)                 rollio e beccheggio in curva/frenata
//       ├── chassis (Mesh)           carrozzeria con texture MetalPlates003
//       │                            (color + normal + roughness + metalness)
//       ├── cabin, nose, spoiler…    dettagli
//       ├── steerPivotL / steerPivotR (Group)   STERZO: rotazione Y
//       │    └── spinL / spinR (Group)          ROTOLAMENTO: rotazione X
//       │         └── tire + rim (Mesh)
//       ├── rearSpinL / rearSpinR (Group)       rotolamento ruote posteriori
//       ├── headlightL/R (SpotLight)            fari accendibili (tasto H)
//       └── tailL/R (Mesh emissiva)             stop che si illuminano in frenata
//
// ============================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';

export class Car {
  constructor(metalTextures) {
    this.root = new THREE.Group();
    this.root.name = 'CarRoot';

    this.speed = 0; 
    this.heading = 0;
    this.steerAngle = 0;
    this.braking = false;

    this._buildBody(metalTextures);
    this._buildWheels();
    this._buildLights();
  }

  _buildBody(tex) {
    this.body = new THREE.Group();
    this.body.name = 'Body';
    this.root.add(this.body);

    // -> quattro "tipi" colore, normal, roughness, metalness
    this.bodyMaterial = new THREE.MeshStandardMaterial({
      map: tex.color,
      normalMap: tex.normal,
      roughnessMap: tex.roughness,
      metalnessMap: tex.metalness,
      metalness: 1.0,
      roughness: 1.0,
      envMapIntensity: 1.2,
    });

    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x15161a, metalness: 0.85, roughness: 0.35,
    });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x0e1b26, metalness: 1.0, roughness: 0.08, envMapIntensity: 1.6,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 4.2), this.bodyMaterial);
    chassis.position.y = 0.62;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.body.add(chassis);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.9), this.bodyMaterial);
    nose.position.set(0, 0.52, -2.35);
    nose.castShadow = true;
    this.body.add(nose);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.5, 1.9), glass);
    cabin.position.set(0, 1.12, 0.25);
    cabin.castShadow = true;
    this.body.add(cabin);

    const spoiler = new THREE.Group();
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.5), darkMetal);
    wing.position.y = 0.42;
    wing.castShadow = true;
    const supL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.3), darkMetal);
    supL.position.set(-0.7, 0.2, 0);
    const supR = supL.clone();
    supR.position.x = 0.7;
    spoiler.add(wing, supL, supR);
    spoiler.position.set(0, 0.9, 1.95);
    this.body.add(spoiler);
    this.spoiler = spoiler;
  }

  _makeWheel() {
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x131313, roughness: 0.95 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcfd2d6, metalness: 0.9, roughness: 0.25 });

    const spin = new THREE.Group();

    const r = CONFIG.car.wheelRadius;
    const tireGeo = new THREE.CylinderGeometry(r, r, 0.32, 24);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spin.add(tire);

    for (let i = 0; i < 5; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, r * 1.5), rimMat);
      spoke.rotation.x = (i / 5) * Math.PI * 2;
      spin.add(spoke);
    }
    return spin;
  }

  _buildWheels() {
    const r = CONFIG.car.wheelRadius;
    const halfBase = CONFIG.car.wheelBase / 2;
    const trackHalf = 0.98;

    this.steerPivotL = new THREE.Group();
    this.steerPivotL.position.set(-trackHalf, r, -halfBase);
    this.spinFL = this._makeWheel();
    this.steerPivotL.add(this.spinFL);

    this.steerPivotR = new THREE.Group();
    this.steerPivotR.position.set(trackHalf, r, -halfBase);
    this.spinFR = this._makeWheel();
    this.steerPivotR.add(this.spinFR);

    this.spinRL = this._makeWheel();
    this.spinRL.position.set(-trackHalf, r, halfBase);
    this.spinRR = this._makeWheel();
    this.spinRR.position.set(trackHalf, r, halfBase);

    this.body.add(this.steerPivotL, this.steerPivotR, this.spinRL, this.spinRR);
  }

  _buildLights() {
    // Fari anteriori: mesh emissiva + SpotLight vera
    this.headlights = [];
    this.headlightBulbs = [];
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: 0,
    });

    for (const side of [-1, 1]) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), bulbMat.clone());
      bulb.position.set(side * 0.62, 0.6, -2.78);
      this.body.add(bulb);
      this.headlightBulbs.push(bulb);

      const spot = new THREE.SpotLight(0xfff3d6, 0, 90, Math.PI / 7, 0.45, 1.2);
      spot.position.copy(bulb.position);
      spot.castShadow = false; // (per performance: le ombre le fa il sole/luna)
      const target = new THREE.Object3D();
      target.position.set(side * 0.62, 0.2, -14);
      this.body.add(target);
      spot.target = target;
      this.body.add(spot);
      this.headlights.push(spot);
    }

    this.taillights = [];
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.14, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff2211, emissiveIntensity: 0.25 })
      );
      tail.position.set(side * 0.62, 0.68, 2.13);
      this.body.add(tail);
      this.taillights.push(tail);
    }

    this.headlightsOn = false;
  }

  setHeadlights(on) {
    this.headlightsOn = on;
    for (const spot of this.headlights) spot.intensity = on ? 260 : 0;
    for (const bulb of this.headlightBulbs) bulb.material.emissiveIntensity = on ? 2.5 : 0;
  }

  // ------------------------------------------------------------
  // FISICA modello "bicicletta" semplificato
  //  input = { throttle: -1..1, steer: -1..1, handbrake: bool }
  // ------------------------------------------------------------

  update(dt, input, diff) {
    const P = CONFIG.physics;

    let force = 0;
    this.braking = false;
    if (input.throttle > 0) {
      force = diff.accel * input.throttle;
    } else if (input.throttle < 0) {
      if (this.speed > 0.5) { force = -P.brakeForce; this.braking = true; }
      else force = -diff.accel * 0.6;
    }
    if (input.handbrake && Math.abs(this.speed) > 0.5) {
      force -= Math.sign(this.speed) * P.brakeForce * 0.8;
      this.braking = true;
    }

    force -= P.dragCoeff * this.speed * Math.abs(this.speed) * 0.05;
    force -= P.rollingCoeff * this.speed * 0.05;

    this.speed += force * dt;
    this.speed = THREE.MathUtils.clamp(this.speed, -P.reverseMaxSpeed, diff.maxSpeed);
    if (input.throttle === 0 && !input.handbrake && Math.abs(this.speed) < 0.15) this.speed = 0;

    
    const targetSteer = input.steer * diff.steerMax;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 8);

    const grip = input.handbrake ? diff.grip * P.handbrakeGripFactor : diff.grip;

    if (Math.abs(this.speed) > 0.05) {
      const turnRate = (this.speed / CONFIG.car.wheelBase) * Math.tan(this.steerAngle) * grip;
      this.heading += turnRate * dt;
    }

    // heading 0 => la macchina guarda -z
    const forward = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    this.root.position.addScaledVector(forward, this.speed * dt);
    this.root.rotation.y = this.heading;

    // 1) sterzo: ruota i pivot anteriori
    this.steerPivotL.rotation.y = this.steerAngle;
    this.steerPivotR.rotation.y = this.steerAngle;

    // 2) rotolamento: ruota i gruppi "spin" (figli dei pivot!)
    const spinDelta = (this.speed / CONFIG.car.wheelRadius) * dt;
    for (const w of [this.spinFL, this.spinFR, this.spinRL, this.spinRR]) {
      w.rotation.x += spinDelta;
    }

    // 3) rollio in curva e beccheggio in frenata/accelerazione (sul body)
    const targetRoll = -this.steerAngle * (this.speed / 30) * 0.35;
    const targetPitch = this.braking ? -0.03 : (input.throttle > 0 ? 0.02 : 0);
    this.body.rotation.z += (targetRoll - this.body.rotation.z) * Math.min(1, dt * 6);
    this.body.rotation.x += (targetPitch - this.body.rotation.x) * Math.min(1, dt * 6);

    // 4) luci di stop
    for (const t of this.taillights) {
      t.material.emissiveIntensity = this.braking ? 4.0 : (this.headlightsOn ? 1.2 : 0.25);
    }
  }

  reset(spawn, headingDeg) {
    this.root.position.set(spawn.x, 0, spawn.z);
    this.heading = THREE.MathUtils.degToRad(headingDeg);
    this.root.rotation.y = this.heading;
    this.speed = 0;
    this.steerAngle = 0;
    this.body.rotation.set(0, 0, 0);
  }

  get speedKmh() {
    return Math.abs(Math.round(this.speed * 3.6));
  }
}
