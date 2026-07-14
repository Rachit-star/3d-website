import * as THREE from 'three';

// The new cinematic curve weaving through the ancient city ruins
export const DIVE_PATH_POINTS = [
  // Scene 1: The Sunlit Ruins (Dive from surface down into the chasm)
  new THREE.Vector3(0, 10, 0),
  new THREE.Vector3(0, -50, -50),
  new THREE.Vector3(50, -150, -100), // Sweeping past massive pillars

  // Scene 2: The Guardian's Gate (Twilight Zone)
  new THREE.Vector3(100, -300, -200), // Approaching the archway
  new THREE.Vector3(50, -450, -300),  // Passing through the gate

  // Scene 3: The Abyssal Descent (Jagged stalactites)
  new THREE.Vector3(-50, -650, -350), // Weaving left
  new THREE.Vector3(-150, -900, -200), // Weaving sharply right through narrow rocks

  // Scene 4: The Hive
  new THREE.Vector3(-50, -1300, 0),
  new THREE.Vector3(0, -1600, 100),

  // Scene 5: The Maw (The absolute bottom)
  new THREE.Vector3(50, -2000, 50),
  new THREE.Vector3(0, -2500, 0),
];

export const diveCurve = new THREE.CatmullRomCurve3(DIVE_PATH_POINTS, false, 'catmullrom', 0.4);

// Scene boundaries as scroll percentages (0-1)
export const SCENE_BOUNDARIES = {
  sunlitRuins:    { start: 0.0, end: 0.2 },
  theGate:        { start: 0.2, end: 0.4 },
  abyssalDescent: { start: 0.4, end: 0.6 },
  theHive:        { start: 0.6, end: 0.8 },
  theMaw:         { start: 0.8, end: 1.0 },
};

export function getCurrentScene(progress: number): string {
  for (const [name, bounds] of Object.entries(SCENE_BOUNDARIES)) {
    if (progress >= bounds.start && progress <= bounds.end) return name;
  }
  return 'theMaw';
}

export function getSceneProgress(progress: number, sceneName: keyof typeof SCENE_BOUNDARIES): number {
  const bounds = SCENE_BOUNDARIES[sceneName];
  if (progress < bounds.start) return 0;
  if (progress > bounds.end) return 1;
  return (progress - bounds.start) / (bounds.end - bounds.start);
}
