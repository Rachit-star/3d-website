'use client';

import { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const PARTICLE_COUNT = 3000;

interface FloatingParticulatesProps {
  scrollProgress: number;
}

export default function FloatingParticulates({ scrollProgress }: FloatingParticulatesProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { camera } = useThree();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Initialize particles around a 0,0,0 center. We will attach this mesh to the camera.
  const particles = useMemo(() => {
    return Array.from({ length: PARTICLE_COUNT }, () => ({
      position: new THREE.Vector3(
        (Math.random() - 0.5) * 150,
        (Math.random() - 0.5) * 150,
        (Math.random() - 0.5) * 150
      ),
      speed: 0.05 + Math.random() * 0.1, // Very slow
      size: 0.01 + Math.random() * 0.03, // Tiny plankton size
    }));
  }, []);

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    const verticalSpeed = delta * 1.5;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i];
      p.position.y += verticalSpeed * p.speed;
      
      // Gentle horizontal sway
      p.position.x += Math.sin(state.clock.elapsedTime * 0.5 + i) * delta * 0.2;

      // Wrap around
      if (p.position.y > 25) {
        p.position.y -= 50;
        p.position.x = (Math.random() - 0.5) * 50;
        p.position.z = (Math.random() - 0.5) * 50;
      }

      dummy.position.copy(p.position);
      dummy.scale.setScalar(p.size);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    
    // Copy camera position and rotation so it stays fixed to camera view
    meshRef.current.position.copy(state.camera.position);
    meshRef.current.quaternion.copy(state.camera.quaternion);
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 4, 4]} />
      <meshBasicMaterial color="#a0e0ff" transparent opacity={0.15} blending={THREE.AdditiveBlending} depthWrite={false} />
    </instancedMesh>
  );
}
