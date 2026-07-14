'use client';

import { useRef, useMemo, useState, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface CreepyEyeProps {
  position: THREE.Vector3;
  color: string;
  cycleOffset: number; // Shared between the pair
}

const eyeVertShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const eyeFragShader = `
  uniform vec3 uColor;
  uniform float uOpen;
  varying vec2 vUv;

  void main() {
    // Center UVs from -1 to 1
    vec2 uv = vUv * 2.0 - 1.0;
    
    // Animate the eye opening (squish the Y axis)
    // When uOpen is 0, the eye is flat. When 1, it's fully open.
    uv.y /= max(uOpen, 0.001);

    // Eye outline (Almond shape)
    // equation for almond: x^2 + (y * 1.5)^2 < 1
    float d = dot(uv * vec2(1.0, 1.5), uv * vec2(1.0, 1.5));
    float mask = 1.0 - smoothstep(0.8, 1.0, d);
    
    if (mask <= 0.0) discard; // Don't render outside the eye
    
    // Dark sclera (like the anime image)
    vec3 scleraColor = vec3(0.02, 0.02, 0.02);
    
    // Distance from center for the iris
    float r = length(uv);
    
    // Glowing Iris Ring
    // Inner edge at 0.15, outer edge at 0.35
    float irisRing = smoothstep(0.1, 0.15, r) * (1.0 - smoothstep(0.3, 0.4, r));
    
    // Add some intense glow to the ring
    float glow = (1.0 - smoothstep(0.0, 0.6, abs(r - 0.22))) * 2.0;
    
    // Combine
    vec3 eyeColor = mix(scleraColor, uColor * 2.0, irisRing);
    eyeColor += uColor * glow * irisRing;
    
    // Edge darkening for the eyelid shadow
    eyeColor *= (1.0 - smoothstep(0.5, 1.0, d));
    
    // Output
    gl_FragColor = vec4(eyeColor * 3.0, mask * uOpen);
  }
`;

function EyeInstance({ position, color, cycleOffset }: CreepyEyeProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const { camera } = useThree();
  const worldPos = useRef(new THREE.Vector3());

  const uniforms = useMemo(() => ({
    uColor: { value: new THREE.Color(color) },
    uOpen: { value: 0.0 },
  }), [color]);

  useFrame((state) => {
    if (!meshRef.current || !materialRef.current) return;
    
    // We no longer use lookAt here. The parent EyePair group handles perfect billboarding.
    
    // Update world position for distance check
    meshRef.current.getWorldPosition(worldPos.current);
    const distToCamera = camera.position.distanceTo(worldPos.current);
    
    // Smooth cinematic blinking (cycles every 12 seconds)
    const cycle = (state.clock.elapsedTime + cycleOffset) % 12.0;
    
    let openState = 0;
    
    // Proximity trigger: if the user gets within 60 units, the eyes snap open and stare!
    if (distToCamera < 60.0) {
      openState = 1.0;
    } else {
      // Normal blinking cycle
      if (cycle > 10.0) {
        if (cycle < 10.5) {
          openState = (cycle - 10.0) / 0.5;
        } else if (cycle < 11.2) {
          openState = 1.0;
        } else {
          openState = 1.0 - ((cycle - 11.2) / 0.8);
        }
      }
    }
    
    // Apply smoothing to avoid any sudden frame snaps
    materialRef.current.uniforms.uOpen.value = THREE.MathUtils.lerp(
      materialRef.current.uniforms.uOpen.value, 
      openState, 
      0.1
    );
  });

  return (
    <mesh ref={meshRef} position={position}>
      <planeGeometry args={[15, 15]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={eyeVertShader}
        fragmentShader={eyeFragShader}
        uniforms={uniforms}
        transparent={true}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        // No fog so it pierces the darkness!
        fog={false} 
      />
    </mesh>
  );
}

interface CreepyEyesProps {
  count: number;
  color: string;
  radiusMin: number;
  radiusMax: number;
  center: THREE.Vector3;
}

interface EyePairProps {
  position: THREE.Vector3;
  color: string;
  cycleOffset: number;
  eyeSpacing: number;
}

function EyePair({ position, color, cycleOffset, eyeSpacing }: EyePairProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();

  useFrame(() => {
    if (groupRef.current) {
      // Perfect billboarding: completely immune to Gimbal lock or flipping when the camera flies past!
      groupRef.current.quaternion.copy(camera.quaternion);
    }
  });

  return (
    <group ref={groupRef} position={position}>
      <EyeInstance position={new THREE.Vector3(-eyeSpacing / 2, 0, 0)} color={color} cycleOffset={cycleOffset} />
      <EyeInstance position={new THREE.Vector3(eyeSpacing / 2, 0, 0)} color={color} cycleOffset={cycleOffset} />
    </group>
  );
}

export default function CreepyEyes({ count, color, radiusMin, radiusMax, center }: CreepyEyesProps) {
  const eyePairs = useMemo(() => {
    const pairs = [];
    for (let i = 0; i < count; i++) {
      // Place them in a cylinder around the center
      const angle = Math.random() * Math.PI * 2;
      const radius = radiusMin + Math.random() * (radiusMax - radiusMin);
      
      const x = center.x + Math.cos(angle) * radius;
      const y = center.y + (Math.random() - 0.5) * 200; // Vertical spread
      const z = center.z + Math.sin(angle) * radius;
      
      const delay = Math.random() * 10;
      
      // We spawn a pair (left and right eye) close together
      const eyeSpacing = 8.0;
      // Share the EXACT SAME cycle offset so the eyes blink perfectly in sync!
      const sharedCycleOffset = Math.random() * 100;
      
      pairs.push(
        <EyePair 
          key={i} 
          position={new THREE.Vector3(x, y, z)} 
          color={color} 
          cycleOffset={sharedCycleOffset} 
          eyeSpacing={eyeSpacing} 
        />
      );
    }
    return pairs;
  }, [count, color, radiusMin, radiusMax, center]);

  return <>{eyePairs}</>;
}
