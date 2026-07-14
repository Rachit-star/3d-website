'use client';

import { EffectComposer, Bloom, Vignette, ChromaticAberration, Noise, DepthOfField } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useMemo } from 'react';
import * as THREE from 'three';

interface PostProcessingProps {
  scrollProgress: number;
}

export default function PostProcessingEffects({ scrollProgress }: PostProcessingProps) {
  // Cinematic Bloom: Intensely bright for emissive materials
  const bloomIntensity = useMemo(() => {
    if (scrollProgress < 0.25) return 2.0; // Sunlit ruins (bright sun)
    if (scrollProgress < 0.50) return 2.5; // The Gate (glowing jellyfish)
    if (scrollProgress < 0.75) return 3.0; // Abyss (intense glowing wisps)
    return 4.0; // The Lost City (blinding bioluminescence)
  }, [scrollProgress]);

  // Very subtle constant vignette
  const vignetteOffset = 0.5;
  const vignetteDarkness = 0.4;

  // Chromatic aberration spikes during rapid descent
  const chromaticOffset = useMemo(() => {
    const spike = Math.sin(scrollProgress * Math.PI * 4) * 0.001;
    return new THREE.Vector2(spike + 0.0005, spike + 0.0005);
  }, [scrollProgress]);

  return (
    <EffectComposer multisampling={0}>
      {/* Dynamic Depth of Field for massive scale */}
      <DepthOfField 
        focusDistance={0.02} 
        focalLength={0.05} 
        bokehScale={4.0} 
        height={480} 
      />
      
      {/* Blinding, cinematic bloom */}
      <Bloom
        luminanceThreshold={0.1} // Low threshold so emissives pop instantly
        luminanceSmoothing={0.9} // Very smooth, massive glow aura
        intensity={bloomIntensity}
        mipmapBlur // High quality blurring
      />
      
      <Vignette
        offset={vignetteOffset}
        darkness={vignetteDarkness}
        blendFunction={BlendFunction.NORMAL}
      />
      
      <ChromaticAberration
        offset={chromaticOffset}
        blendFunction={BlendFunction.NORMAL}
        radialModulation={false}
        modulationOffset={0.0}
      />
      
      <Noise
        opacity={0.04}
        blendFunction={BlendFunction.OVERLAY}
      />
    </EffectComposer>
  );
}
