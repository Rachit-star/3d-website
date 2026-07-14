'use client';

import { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MeshTransmissionMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { diveCurve, getSceneProgress } from '@/lib/splinePath';
import CreepyEyes from './CreepyEyes';

interface Scene4Props {
  scrollProgress: number;
}

const EGG_COUNT = 15;
const SWARM_COUNT = 3000;

const swarmVertShader = `
  uniform float uTime;
  attribute float aSpeed;
  attribute vec3 aOffset;
  
  varying float vOpacity;
  
  // Organic noise for squirming motion
  vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
  float snoise(vec2 v){
    const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
    vec2 i  = floor(v + dot(v, C.yy) );
    vec2 x0 = v -   i + dot(i, C.xx);
    vec2 i1; i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m = m*m; m = m*m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
    vec3 g;
    g.x  = a0.x  * x0.x  + h.x  * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }
  
  void main() {
    vec3 pos = position;
    
    // Aggressive swarming behavior around the eggs
    float angle = uTime * aSpeed * 2.0 + aOffset.x * 10.0;
    float radius = 30.0 + abs(aOffset.z) * 150.0;
    
    float x = cos(angle) * radius;
    float z = sin(angle) * radius;
    float y = aOffset.y + sin(uTime * aSpeed * 5.0 + aOffset.z) * 40.0;
    
    // Add jittery, squirming noise to the swarm
    float jitter = snoise(vec2(uTime * 3.0 * aSpeed, aOffset.x)) * 10.0;
    
    pos += vec3(x + jitter, y + jitter, z);
    
    // Angry pulsing red/orange glow
    vOpacity = 0.5 + 0.5 * sin(uTime * 10.0 * aSpeed + aOffset.y * 10.0);
    
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    
    gl_PointSize = (15.0 * aSpeed) / -mvPosition.z;
  }
`;

const swarmFragShader = `
  uniform vec3 uColor;
  varying float vOpacity;
  
  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    
    float alpha = pow(1.0 - dist * 2.0, 2.0) * vOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export default function Scene4TheHive({ scrollProgress }: Scene4Props) {
  const swarmRef = useRef<THREE.Points>(null);
  const eggsRef = useRef<THREE.InstancedMesh>(null);
  
  // Center of The Hive is roughly 0.7 on the dive curve
  const sceneCenter = useMemo(() => {
    return diveCurve.getPoint(0.7);
  }, []);

  // --- The Biological Hive "Eggs" ---
  const eggGeometry = useMemo(() => new THREE.SphereGeometry(1, 32, 32), []);
  
  const eggMaterialProps = {
    color: '#330000',
    transmission: 0.9,
    opacity: 1.0,
    metalness: 0.2,
    roughness: 0.1,
    ior: 1.5,
    thickness: 15,
    attenuationColor: '#ff0000',
    attenuationDistance: 5,
  };

  const { eggData } = useMemo(() => {
    const data = [];
    for (let i = 0; i < EGG_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 20 + Math.random() * 80;
      data.push({
        position: new THREE.Vector3(
          sceneCenter.x + Math.cos(angle) * radius,
          sceneCenter.y + (Math.random() - 0.5) * 150,
          sceneCenter.z + Math.sin(angle) * radius
        ),
        scale: 15 + Math.random() * 20,
        speed: 0.5 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return { eggData: data };
  }, [sceneCenter]);

  // --- The Swarm of Predators ---
  const { swarmPositions, swarmSpeeds, swarmOffsets } = useMemo(() => {
    const pos = new Float32Array(SWARM_COUNT * 3);
    const s = new Float32Array(SWARM_COUNT);
    const off = new Float32Array(SWARM_COUNT);
    
    for (let i = 0; i < SWARM_COUNT; i++) {
      pos[i * 3] = sceneCenter.x;
      pos[i * 3 + 1] = sceneCenter.y;
      pos[i * 3 + 2] = sceneCenter.z;
      
      s[i] = 1.0 + Math.random() * 3.0;
      
      off[i] = Math.random() * 1000.0;
    }
    return { swarmPositions: pos, swarmSpeeds: s, swarmOffsets: off };
  }, [sceneCenter]);

  const swarmUniforms = useMemo(() => ({
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#ff3300') },
  }), []);

  const fract = (n: number) => n - Math.floor(n);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    if (swarmRef.current) {
      (swarmRef.current.material as THREE.ShaderMaterial).uniforms.uTime.value = time;
    }
    
    if (eggsRef.current) {
      const dummy = new THREE.Object3D();
      eggData.forEach((egg, i) => {
        const t = time * 1.5 + egg.phase;
        let beat = Math.pow(Math.sin(t * Math.PI), 8.0) * 0.15;
        beat += Math.pow(Math.sin((t - 0.15) * Math.PI), 8.0) * 0.15;
        beat = Math.max(0, beat) * (1.0 - THREE.MathUtils.smoothstep(fract(t), 0.4, 0.5));
        
        dummy.position.copy(egg.position);
        dummy.position.y += Math.sin(time * egg.speed + egg.phase) * 2;
        dummy.scale.setScalar(egg.scale * (1.0 + beat));
        dummy.updateMatrix();
        eggsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      eggsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const progress = getSceneProgress(scrollProgress, 'theHive');
  // Mount much earlier (0.4 instead of 0.6) so it emerges from the fog
  if (progress === 0 && (scrollProgress < 0.4 || scrollProgress > 0.9)) return null;

  return (
    <group>
      {/* Intense Ambient Glow from the Hive */}
      <pointLight position={[sceneCenter.x, sceneCenter.y - 50, sceneCenter.z]} color="#ff1100" intensity={8} distance={600} decay={2} />
      
      {/* Massive Glowing Sentient Eye */}
      <group scale={[8, 8, 8]}>
        <CreepyEyes count={1} color="#ff3300" radiusMin={5} radiusMax={10} center={new THREE.Vector3(sceneCenter.x/8, (sceneCenter.y - 80)/8, (sceneCenter.z - 100)/8)} />
      </group>
      
      {/* The Swarming Biological Particles */}
      <points ref={swarmRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[swarmPositions, 3]} />
          <bufferAttribute attach="attributes-aSpeed" args={[swarmSpeeds, 1]} />
          <bufferAttribute attach="attributes-aOffset" args={[swarmOffsets, 1]} />
        </bufferGeometry>
        <shaderMaterial
          vertexShader={swarmVertShader}
          fragmentShader={swarmFragShader}
          uniforms={swarmUniforms}
          transparent={true}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* The Pulsing Organic Sacks (Eggs) */}
      <instancedMesh ref={eggsRef} args={[eggGeometry, undefined, EGG_COUNT]}>
        <MeshTransmissionMaterial {...eggMaterialProps} />
      </instancedMesh>
      
      {/* Fleshy Hive Floor */}
      <mesh position={[sceneCenter.x, sceneCenter.y - 150, sceneCenter.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1000, 1000, 64, 64]} />
        <meshStandardMaterial color="#220000" roughness={0.7} bumpScale={2.0} />
      </mesh>
    </group>
  );
}
