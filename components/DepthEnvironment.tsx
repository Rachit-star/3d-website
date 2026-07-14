'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { depthConfigs } from '@/lib/depthConfig';
import { SCENE_BOUNDARIES } from '@/lib/splinePath';

interface DepthEnvironmentProps {
  scrollProgress: number;
}

export default function DepthEnvironment({ scrollProgress }: DepthEnvironmentProps) {
  const { scene } = useThree();
  const ambientLightRef = useRef<THREE.AmbientLight>(null);
  const dirLightRef = useRef<THREE.DirectionalLight>(null);

  // Parse hex colors for lerping
  const parsedConfigs = useMemo(() => {
    return depthConfigs.map((config) => ({
      ...config,
      ambientColor: new THREE.Color(config.ambientColor),
      directionalColor: new THREE.Color(config.directionalColor),
      fogColor: new THREE.Color(config.fogColor),
    }));
  }, []);

  // Initialize scene fog
  useMemo(() => {
    scene.fog = new THREE.Fog('#ffffff', 10, 100);
  }, [scene]);

  useFrame(() => {
    // Determine which transition segment we are in based on scroll progress
    let segmentIndex = 0;
    let localProgress = 0;

    if (scrollProgress <= SCENE_BOUNDARIES.theGate.start) {
      segmentIndex = 0;
      localProgress = scrollProgress / SCENE_BOUNDARIES.theGate.start;
    } else if (scrollProgress <= SCENE_BOUNDARIES.abyssalDescent.start) {
      segmentIndex = 1;
      localProgress = (scrollProgress - SCENE_BOUNDARIES.theGate.start) / 
                      (SCENE_BOUNDARIES.abyssalDescent.start - SCENE_BOUNDARIES.theGate.start);
    } else if (scrollProgress <= SCENE_BOUNDARIES.theHive.start) {
      segmentIndex = 2;
      localProgress = (scrollProgress - SCENE_BOUNDARIES.abyssalDescent.start) / 
                      (SCENE_BOUNDARIES.theHive.start - SCENE_BOUNDARIES.abyssalDescent.start);
    } else {
      segmentIndex = 3; // The bottom
      localProgress = 1;
    }

    const currentConfig = parsedConfigs[segmentIndex];
    const nextConfig = parsedConfigs[Math.min(segmentIndex + 1, parsedConfigs.length - 1)];

    // Smoothly interpolate between the depth configurations
    if (ambientLightRef.current) {
      ambientLightRef.current.color.copy(currentConfig.ambientColor).lerp(nextConfig.ambientColor, localProgress);
      ambientLightRef.current.intensity = THREE.MathUtils.lerp(
        currentConfig.ambientIntensity,
        nextConfig.ambientIntensity,
        localProgress
      );
    }

    if (dirLightRef.current) {
      dirLightRef.current.color.copy(currentConfig.directionalColor).lerp(nextConfig.directionalColor, localProgress);
      dirLightRef.current.intensity = THREE.MathUtils.lerp(
        currentConfig.directionalIntensity,
        nextConfig.directionalIntensity,
        localProgress
      );
    }

    if (scene.fog) {
      (scene.fog as THREE.Fog).color.copy(currentConfig.fogColor).lerp(nextConfig.fogColor, localProgress);
      (scene.fog as THREE.Fog).near = THREE.MathUtils.lerp(
        currentConfig.fogNear,
        nextConfig.fogNear,
        localProgress
      );
      (scene.fog as THREE.Fog).far = THREE.MathUtils.lerp(
        currentConfig.fogFar,
        nextConfig.fogFar,
        localProgress
      );
    }
  });

  return (
    <>
      <ambientLight ref={ambientLightRef} intensity={1} />
      <directionalLight
        ref={dirLightRef}
        position={[0, 1, 0]} // Always shines down from the surface
        intensity={1}
        castShadow={false}
      />
    </>
  );
}
