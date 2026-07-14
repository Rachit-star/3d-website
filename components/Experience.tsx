'use client';

import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import CameraController from './CameraController';
import DepthEnvironment from './DepthEnvironment';
import FloatingParticulates from './FloatingParticulates';
import PostProcessingEffects from './PostProcessing';

import Scene1SunlitRuins from './scenes/Scene1SunlitRuins';
import Scene2TheGate from './scenes/Scene2TheGate';
import Scene3AbyssalDescent from './scenes/Scene3AbyssalDescent';
import Scene4TheHive from './scenes/Scene4TheHive';
import Scene5TheMaw from './scenes/Scene5TheMaw';

interface ExperienceProps {
  scrollProgress: number;
  mousePosition: { x: number; y: number };
  onLoaded: () => void;
}

export default function Experience({ scrollProgress, mousePosition, onLoaded }: ExperienceProps) {
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    if (!hasLoadedRef.current) {
      const timer = setTimeout(() => {
        hasLoadedRef.current = true;
        onLoaded();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [onLoaded]);

  return (
    <Canvas
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
      }}
      dpr={[1, 1.5]}
      camera={{ fov: 65, near: 0.1, far: 3000 }}
      style={{ background: '#010508' }}
    >
      <CameraController scrollProgress={scrollProgress} mousePosition={mousePosition} />
      <DepthEnvironment scrollProgress={scrollProgress} />
      <FloatingParticulates scrollProgress={scrollProgress} />

      <Scene1SunlitRuins scrollProgress={scrollProgress} />
      <Scene2TheGate scrollProgress={scrollProgress} />
      <Scene3AbyssalDescent scrollProgress={scrollProgress} />
      <Scene4TheHive scrollProgress={scrollProgress} />
      <Scene5TheMaw scrollProgress={scrollProgress} />
      
      <PostProcessingEffects scrollProgress={scrollProgress} />
    </Canvas>
  );
}
