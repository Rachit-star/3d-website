import * as THREE from 'three';

export interface Boid {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  acceleration: THREE.Vector3;
}

const _separationVec = new THREE.Vector3();
const _alignmentVec = new THREE.Vector3();
const _cohesionVec = new THREE.Vector3();
const _steer = new THREE.Vector3();
const _diff = new THREE.Vector3();

export const BOID_DEFAULTS = {
  maxSpeed: 2.0,
  maxForce: 0.04,
  separationDist: 2.5,
  alignmentDist: 5.0,
  cohesionDist: 5.0,
  separationWeight: 2.5,
  alignmentWeight: 1.0,
  cohesionWeight: 1.0,
  avoidWeight: 4.0,
  avoidRadius: 12.0,
  vortexWeight: 0.8,
  vortexRadius: 30.0,
  boundRadius: 40.0,
  boundForce: 0.1,
};

export function createBoid(center: THREE.Vector3, spread: number): Boid {
  return {
    position: new THREE.Vector3(
      center.x + (Math.random() - 0.5) * spread,
      center.y + (Math.random() - 0.5) * spread,
      center.z + (Math.random() - 0.5) * spread
    ),
    velocity: new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 0.5,
      (Math.random() - 0.5) * 2
    ),
    acceleration: new THREE.Vector3(),
  };
}

export function updateBoids(
  boids: Boid[],
  cameraPos: THREE.Vector3,
  center: THREE.Vector3,
  delta: number,
  config = BOID_DEFAULTS
): void {
  const dt = Math.min(delta, 0.05); // cap delta

  for (let i = 0; i < boids.length; i++) {
    const boid = boids[i];
    // We skip the inner O(N^2) loop (separation, alignment, cohesion) because with 6,000 fish,
    // 36 million calculations per frame kills performance. The massive vortex pull 
    // completely dominates their movement anyway, so local boid rules aren't needed!
    boid.acceleration.set(0, 0, 0);

    // Avoid camera (the diver)
    const cameraDist = boid.position.distanceTo(cameraPos);
    if (cameraDist < config.avoidRadius) {
      _steer.subVectors(boid.position, cameraPos);
      _steer.normalize().multiplyScalar(config.maxSpeed);
      _steer.sub(boid.velocity);
      _steer.clampLength(0, config.maxForce * 3);
      const avoidStrength = 1 - (cameraDist / config.avoidRadius);
      boid.acceleration.addScaledVector(_steer, config.avoidWeight * avoidStrength);
    }

    // Vortex behavior — orbit rapidly forming a massive hollow cylinder (Genshin style)
    const toCenter = new THREE.Vector3(center.x - boid.position.x, 0, center.z - boid.position.z);
    const distToAxis = toCenter.length();
    
    // 1. Extreme Tangential force (spin fast around the center)
    const tangent = new THREE.Vector3(-toCenter.z, 0, toCenter.x).normalize();
    tangent.multiplyScalar(config.maxSpeed);
    tangent.sub(boid.velocity);
    tangent.clampLength(0, config.maxForce * 2);
    boid.acceleration.addScaledVector(tangent, config.vortexWeight);

    // 2. Strict radial pull to form a dense "crust" wall of fish
    // If outside radius, diff is positive (pull in). If inside, diff is negative (push out).
    const diff = distToAxis - config.vortexRadius;
    const radialPull = toCenter.normalize().multiplyScalar(diff * 0.5);
    radialPull.clampLength(0, config.maxForce * 2);
    boid.acceleration.addScaledVector(radialPull, config.vortexWeight * 0.8);
    
    // 3. Gentle vertical undulation for organic movement
    boid.acceleration.y += Math.sin(boid.position.x * 0.1 + boid.position.z * 0.1) * 0.05;

    // Soft boundary — steer back toward center axis if too far out horizontally
    if (distToAxis > config.boundRadius) {
      const pushDir = new THREE.Vector3(center.x - boid.position.x, 0, center.z - boid.position.z).normalize();
      pushDir.multiplyScalar(config.maxSpeed);
      pushDir.sub(boid.velocity);
      pushDir.clampLength(0, config.maxForce);
      boid.acceleration.addScaledVector(pushDir, config.boundForce * (distToAxis / config.boundRadius));
    }

    // Vertical soft boundary (keep them from flying infinitely up or down)
    const yDist = Math.abs(boid.position.y - center.y);
    if (yDist > 80) { // Tall tornado height (160 total)
      const pullY = center.y > boid.position.y ? 1 : -1;
      boid.acceleration.y += pullY * config.boundForce * (yDist / 80);
    }

    // Integrate
    boid.velocity.addScaledVector(boid.acceleration, dt * 60);
    boid.velocity.clampLength(0, config.maxSpeed);
    boid.position.addScaledVector(boid.velocity, dt * 60);
  }
}
