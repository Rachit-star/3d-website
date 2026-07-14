'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshTransmissionMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { diveCurve, getSceneProgress } from '@/lib/splinePath';
import CreepyEyes from './CreepyEyes';

interface Scene2Props {
  scrollProgress: number;
}

const JELLYFISH_COUNT = 15;

export default function Scene2TheGate({ scrollProgress }: Scene2Props) {
  const jellyfishRef = useRef<THREE.InstancedMesh>(null);
  
  // Center is where the camera passes through the gate (between indices 3 and 4 in the curve)
  const sceneCenter = useMemo(() => {
    return diveCurve.getPoint(0.375); // Around the archway point
  }, []);

  // --- The Massive Stone Archway ---
  const archGeometry = useMemo(() => {
    const geo = new THREE.TorusGeometry(80, 15, 64, 128, Math.PI);
    geo.computeVertexNormals();
    return geo;
  }, []);
  
  const archMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#1a2a3a',
      roughness: 0.95,
    });
    
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = `
        varying vec3 vWorldPos;
        // Simple hash noise for rock displacement
        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float noise(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                         mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                         mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
      ` + shader.vertexShader;
      
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        vec3 transformed = vec3(position);
        
        // Blocky, ancient ruins displacement
        float n = noise(transformed * 0.05) * 5.0;
        n += noise(transformed * 0.2) * 1.5;
        transformed += normal * n;
        
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );
    };
    return mat;
  }, []);

  // --- Glowing Phantom Jellyfish (Refractive Glass) ---
  const jellyGeometry = useMemo(() => new THREE.SphereGeometry(3, 32, 32, 0, Math.PI * 2, 0, Math.PI / 1.5), []);
  const jellyMaterialProps = {
    backside: true,
    samples: 4,
    resolution: 256,
    transmission: 0.9, // high transmission for glass look
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    roughness: 0.2,
    thickness: 2,
    ior: 1.5,
    chromaticAberration: 0.5,
    anisotropy: 0.1,
    distortion: 0.5,
    distortionScale: 0.3,
    temporalDistortion: 0.1,
    color: '#00ffff',
  };

  const { jellyData } = useMemo(() => {
    const data = [];
    for (let i = 0; i < JELLYFISH_COUNT; i++) {
      data.push({
        position: new THREE.Vector3(
          sceneCenter.x + (Math.random() - 0.5) * 150,
          sceneCenter.y + (Math.random() - 0.5) * 100,
          sceneCenter.z + (Math.random() - 0.5) * 150
        ),
        phase: Math.random() * Math.PI * 2,
        speed: 0.2 + Math.random() * 0.3,
        scale: 1 + Math.random() * 2,
      });
    }
    return { jellyData: data };
  }, [sceneCenter]);

  // --- Giant Rusty Chains ---
  const chainGeometry = useMemo(() => new THREE.TorusGeometry(3, 1, 8, 32), []);
  const chainMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#111111',
    roughness: 0.9,
    metalness: 0.8,
  }), []);

  const chainLinks = useMemo(() => {
    const links = [];
    // Hang 3 chains from the arch
    for (let chainId = 0; chainId < 3; chainId++) {
      const xOffset = (chainId - 1) * 30; // -30, 0, 30
      const startY = sceneCenter.y + 60;
      for (let i = 0; i < 20; i++) {
        links.push({
          position: new THREE.Vector3(
            sceneCenter.x + xOffset,
            startY - i * 5,
            sceneCenter.z
          ),
          rotation: new THREE.Euler(
            (Math.random() - 0.5) * 0.1,
            i % 2 === 0 ? 0 : Math.PI / 2, // Alternating links
            (Math.random() - 0.5) * 0.1
          )
        });
      }
    }
    return links;
  }, [sceneCenter]);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    
    // Animate jellyfish pulsing and drifting
    if (jellyfishRef.current) {
      const dummy = new THREE.Object3D();
      jellyData.forEach((jelly, i) => {
        const yOffset = Math.sin(time * jelly.speed + jelly.phase) * 20;
        dummy.position.set(jelly.position.x, jelly.position.y + yOffset, jelly.position.z);
        dummy.scale.setScalar(jelly.scale);
        dummy.updateMatrix();
        jellyfishRef.current!.setMatrixAt(i, dummy.matrix);
      });
      jellyfishRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const progress = getSceneProgress(scrollProgress, 'theGate');
  if (progress === 0 && scrollProgress > 0.6) return null;

  return (
    <group>
      {/* The Colossal Archway */}
      <mesh 
        position={sceneCenter.toArray()} 
        rotation={[0, Math.PI / 4, 0]} 
        geometry={archGeometry} 
        material={archMaterial} 
      />
      
      {/* Rusty Hanging Chains */}
      {chainLinks.map((link, i) => (
        <mesh 
          key={`chain-${i}`}
          position={link.position.toArray()}
          rotation={link.rotation}
          geometry={chainGeometry}
          material={chainMaterial}
        />
      ))}
      
      {/* Refractive Guardians */}
      <instancedMesh ref={jellyfishRef} args={[jellyGeometry, undefined, JELLYFISH_COUNT]}>
        <MeshTransmissionMaterial {...jellyMaterialProps} />
      </instancedMesh>
      
      {/* Creepy Blinking Eyes in the Fog - Very rare and isolated */}
      <CreepyEyes count={4} color="#ffaa00" radiusMin={80} radiusMax={120} center={sceneCenter} />
    </group>
  );
}
