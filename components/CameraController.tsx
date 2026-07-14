'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { diveCurve } from '@/lib/splinePath';

interface CameraControllerProps {
  scrollProgress: number;
  mousePosition: { x: number; y: number };
}

const _position = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _currentPos = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();

export default function CameraController({ scrollProgress, mousePosition }: CameraControllerProps) {
  const { camera } = useThree();
  const smoothProgress = useRef(0);
  const initialized = useRef(false);

  useFrame((_, delta) => {
    // Smooth the scroll progress for buttery camera motion
    const lerpSpeed = Math.min(delta * 2.5, 1);
    smoothProgress.current = THREE.MathUtils.lerp(
      smoothProgress.current,
      scrollProgress,
      lerpSpeed
    );

    const t = Math.max(0, smoothProgress.current);
    
    // Stop forward movement at 0.95 (Hit the Wall)
    const clampedT = Math.min(t, 0.95);

    // Sample position from the main dive curve
    diveCurve.getPoint(clampedT, _position);
    
    // Dynamically look slightly ahead on the curve to naturally follow the winding path
    const lookAheadT = Math.min(0.96, clampedT + 0.03); // Look 3% ahead
    diveCurve.getPoint(lookAheadT, _lookAt);
    // Add a slight downward tilt so we are always looking into the depths
    _lookAt.y -= 10;
    
    // GUARANTEE the camera stares directly at the Eye Wall in the final sequence
    if (clampedT > 0.85) {
      // The eye wall is placed at 0.99, and offset down by 1000 units
      const finalLookAt = diveCurve.getPoint(0.99);
      finalLookAt.y -= 1000;
      // Lerp from the normal look target to the Eye exactly
      const focusFactor = Math.min((clampedT - 0.85) / 0.1, 1.0); // 0 to 1
      _lookAt.lerp(finalLookAt, focusFactor);
    }

    // The "Hit an Invisible Wall" Recoil Effect
    if (t > 0.95) {
      // 0 to 1 representing the final 5% of scroll
      const impact = (t - 0.95) / 0.05;
      
      // Push the camera violently upwards/backwards (max 100 units)
      // This gives the feeling of hitting something solid in the dark and retracting
      const recoilDist = Math.sin(impact * Math.PI * 0.5) * 100; 
      _position.y += recoilDist;
      
      // Intense screen shake depending on how hard they push into the wall
      const shake = Math.pow(impact, 2.0) * 4.0; 
      _position.x += (Math.random() - 0.5) * shake;
      _position.z += (Math.random() - 0.5) * shake;
    }

    if (!initialized.current) {
      // First frame — snap to position
      camera.position.copy(_position);
      _currentPos.copy(_position);
      _currentLookAt.copy(_lookAt);
      camera.lookAt(_lookAt);
      initialized.current = true;
      return;
    }

    // Smooth camera position
    _currentPos.lerp(_position, lerpSpeed);
    camera.position.copy(_currentPos);

    // Smooth look-at
    _currentLookAt.lerp(_lookAt, lerpSpeed * 0.8);
    camera.lookAt(_currentLookAt);

    // Add subtle bank/roll into turns based on the curve tangent
    const tangent = diveCurve.getTangent(t);
    // Cross product of UP and tangent gives us the left/right turning direction
    const turnVector = new THREE.Vector3(0, 1, 0).cross(tangent);
    const bankAngle = turnVector.x * 0.2; // Bank up to 20% based on horizontal turn
    camera.rotation.z += bankAngle;

    // Slight sway in deeper scenes for immersion
    const time = Date.now() * 0.0003;
    const swayAmount = Math.min(t * 0.015, 0.01);
    camera.rotation.z += Math.sin(time) * swayAmount;
    camera.rotation.x += Math.cos(time * 0.7) * swayAmount * 0.5;

    // Apply mouse parallax to camera rotation and position (subtle swimming feel)
    // Dampen the mouse effect to make it feel smooth and heavy
    camera.rotation.y += mousePosition.x * 0.1;
    camera.rotation.x -= mousePosition.y * 0.1;

    // Subtle positional shift based on mouse to feel like moving
    camera.position.x += mousePosition.x * 2.0;
    camera.position.y += mousePosition.y * 1.5;
  });

  return null;
}
