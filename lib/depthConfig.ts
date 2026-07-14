export const depthConfigs = [
  // Scene 1: Sunlit Ruins
  {
    ambientColor: '#2a5a7a',
    ambientIntensity: 0.8,
    directionalColor: '#88ccff',
    directionalIntensity: 1.5,
    fogColor: '#0c243a',
    fogNear: 20,
    fogFar: 250,
  },
  // Scene 2: The Guardian's Gate
  {
    ambientColor: '#0f2c4c',
    ambientIntensity: 0.5,
    directionalColor: '#4488cc',
    directionalIntensity: 0.8,
    fogColor: '#051221',
    fogNear: 15,
    fogFar: 150,
  },
  // Scene 3: Abyssal Descent
  {
    ambientColor: '#05101a',
    ambientIntensity: 0.2,
    directionalColor: '#113355',
    directionalIntensity: 0.3,
    fogColor: '#02060b',
    fogNear: 10,
    fogFar: 100,
  },
  // Scene 4: The Abyssal Hive (Horror Biological)
  {
    ambientColor: '#030101', // Pitch black with a slight red/flesh tint
    ambientIntensity: 0.1,
    directionalColor: '#110000',
    directionalIntensity: 0.05,
    fogColor: '#020000', // Very dark blood red fog
    fogNear: 10,
    fogFar: 500, // Massive fog distance to see the huge eyes
  },
  // Scene 5: The Maw (Absolute Bottom)
  {
    ambientColor: '#000000', 
    ambientIntensity: 0.0,
    directionalColor: '#000000',
    directionalIntensity: 0.0,
    fogColor: '#000000', // Pitch black
    fogNear: 5,
    fogFar: 100, // Claustrophobic inside the throat
  }
];

export function getDepthConfig(progress: number) {
  const numScenes = depthConfigs.length;
  const segment = 1 / (numScenes - 1);
  
  const index = Math.min(Math.floor(progress / segment), numScenes - 2);
  const t = (progress - index * segment) / segment;

  const current = depthConfigs[index];
  const next = depthConfigs[index + 1];
  
  // Custom lerp function for hex colors
  const lerpColor = (c1: string, c2: string, alpha: number) => {
    const c1RGB = [
      parseInt(c1.slice(1, 3), 16),
      parseInt(c1.slice(3, 5), 16),
      parseInt(c1.slice(5, 7), 16),
    ];
    const c2RGB = [
      parseInt(c2.slice(1, 3), 16),
      parseInt(c2.slice(3, 5), 16),
      parseInt(c2.slice(5, 7), 16),
    ];
    
    const res = c1RGB.map((c, i) => Math.round(c + (c2RGB[i] - c) * alpha));
    return `#${res.map(c => c.toString(16).padStart(2, '0')).join('')}`;
  };

  return {
    ambientColor: lerpColor(current.ambientColor, next.ambientColor, t),
    ambientIntensity: current.ambientIntensity + (next.ambientIntensity - current.ambientIntensity) * t,
    directionalColor: lerpColor(current.directionalColor, next.directionalColor, t),
    directionalIntensity: current.directionalIntensity + (next.directionalIntensity - current.directionalIntensity) * t,
    fogColor: lerpColor(current.fogColor, next.fogColor, t),
    fogNear: current.fogNear + (next.fogNear - current.fogNear) * t,
    fogFar: current.fogFar + (next.fogFar - current.fogFar) * t,
  };
}
