'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { diveCurve, getSceneProgress, SCENE_BOUNDARIES } from '@/lib/splinePath';
import CreepyEyes from './CreepyEyes';

interface Scene3Props {
  scrollProgress: number;
}

const STALACTITE_COUNT = 60;
const WISP_COUNT = 200;

export default function Scene3AbyssalDescent({ scrollProgress }: Scene3Props) {
  const wispRef = useRef<THREE.InstancedMesh>(null);
  
  // Center of the descent segment
  const sceneCenter = useMemo(() => {
    return diveCurve.getPoint(0.625);
  }, []);

  // --- Massive Skeletal Ribcage (A dead Leviathan) ---
  const boneGeometry = useMemo(() => {
    // Cut a torus in half and taper the ends slightly to look like massive ribs
    const geo = new THREE.TorusGeometry(60, 6, 16, 64, Math.PI); // Reduced radius so they are closer to camera
    // Add displacement
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // jagged bone decay
      const noise = Math.sin(x * 0.5) * Math.cos(y * 0.5) * 2.0;
      pos.setX(i, x + noise);
      pos.setY(i, y + noise);
      pos.setZ(i, z + noise);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);
  
  const boneMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#99aa99', // Pale, sickly green/white bone color
      emissive: '#112211', // Slight eerie bioluminescent decay
      roughness: 0.8,
      transparent: true,
      depthWrite: true, // Keep depth writing so solid bones occlude properly
    });
    
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = `
        varying vec3 vWorldPos;
      ` + shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );
      
      shader.fragmentShader = `
        varying vec3 vWorldPos;
      ` + shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        #include <dithering_fragment>
        float distToCam = distance(cameraPosition, vWorldPos);
        // The ultimate surprise: Stay completely invisible until 100 units away, then rapidly materialize from the shadows!
        float alpha = 1.0 - smoothstep(60.0, 100.0, distToCam);
        gl_FragColor = vec4(gl_FragColor.rgb, gl_FragColor.a * alpha);
        `
      );
    };
    return mat;
  }, []);

  const { ribData } = useMemo(() => {
    const data = [];
    const numRibs = 70; // Massively increased ribs to fill the long empty gap
    for (let i = 0; i < numRibs; i++) {
      const t = i / numRibs; // 0 to 1 along the curve
      // Map to the middle segment of the dive curve (Scene 3)
      const sceneStart = SCENE_BOUNDARIES.abyssalDescent.start;
      const sceneEnd = SCENE_BOUNDARIES.abyssalDescent.end;
      const curveT = sceneStart + t * (sceneEnd - sceneStart);
      
      const pos = diveCurve.getPoint(curveT);
      const tangent = diveCurve.getTangent(curveT);
      
      // We want the ribs to arch OVER the path.
      // The curve goes roughly down (-Y). Tangent is mostly [0, -1, 0].
      // We rotate the torus so its arch spans across X/Z
      const rotation = new THREE.Euler(
        Math.PI / 2, // lay flat
        0, 
        Math.atan2(tangent.x, tangent.z) + (i % 2 === 0 ? 0.2 : -0.2) // twist slightly
      );
      
      data.push({
        position: pos,
        rotation: rotation,
        scale: 1.0 - Math.abs(t - 0.5) * 0.8 // biggest in the middle of the scene
      });
    }
    return { ribData: data };
  }, []);

  // --- Floating Bone Fragments ---
  const fragmentCount = 400; // Increased to fill empty space
  const fragmentGeometry = useMemo(() => new THREE.CylinderGeometry(0.5, 1, 8, 5), []);
  const fragmentsRef = useRef<THREE.InstancedMesh>(null);
  
  const fragmentData = useMemo(() => {
    const data = [];
    for (let i = 0; i < fragmentCount; i++) {
      // Scatter randomly around the center
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * 80;
      const yOffset = (Math.random() - 0.5) * 1200; // Massively increased vertical spread to cover the long gap
      
      data.push({
        position: new THREE.Vector3(
          sceneCenter.x + Math.cos(angle) * radius,
          sceneCenter.y + yOffset,
          sceneCenter.z + Math.sin(angle) * radius
        ),
        rotation: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI),
        scale: 0.5 + Math.random() * 1.5,
        speed: 0.1 + Math.random() * 0.5
      });
    }
    return data;
  }, [sceneCenter]);

  // --- Glowing Ethereal Wisps (The Guiding Trail) ---
  const wispGeometry = useMemo(() => new THREE.SphereGeometry(1.5, 32, 32), []);
  const wispMaterial = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      color: '#ff88ff', // Ethereal magenta/pink glow
      transparent: true,
      opacity: 0.9,
    });
    
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      
      shader.vertexShader = `
        uniform float uTime;
        // Simple 3D noise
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
        // Fast, chaotic noise displacement to look like a ball of energy
        float n = noise(transformed * 5.0 + uTime * 3.0) * 0.5;
        transformed += normal * n;
        `
      );
      mat.userData.shader = shader;
    };
    return mat;
  }, []);

  const { wispOffsets } = useMemo(() => {
    const data = [];
    for (let i = 0; i < WISP_COUNT; i++) {
      data.push(new THREE.Vector3(Math.random() * 10, Math.random() * 10, (Math.random() - 0.5) * 200));
    }
    return { wispOffsets: data };
  }, []);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    
    if (wispMaterial.userData.shader) {
      wispMaterial.userData.shader.uniforms.uTime.value = state.clock.elapsedTime;
    }

    // Animate the wisps swirling tightly around the path
    if (wispRef.current) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < WISP_COUNT; i++) {
        const offset = wispOffsets[i];
        
        // They circle the path based on time
        const angle = time * 0.5 + offset.x;
        const radius = 10 + Math.sin(time * 0.2 + offset.y) * 5;
        
        // Find position along the curve based on their z offset
        // Wisp z offset determines their relative position along the scene segment
        const t = THREE.MathUtils.clamp(0.5 + (offset.z / 200), 0, 1);
        const sceneStart = SCENE_BOUNDARIES.abyssalDescent.start;
        const sceneEnd = SCENE_BOUNDARIES.abyssalDescent.end;
        const curveT = sceneStart + t * (sceneEnd - sceneStart);
        
        const pathPos = diveCurve.getPoint(curveT);
        
        dummy.position.set(
          pathPos.x + Math.cos(angle) * radius,
          pathPos.y + Math.sin(time * 0.5 + offset.x) * 10,
          pathPos.z + Math.sin(angle) * radius
        );
        
        // Face movement direction
        dummy.rotation.y = angle;
        dummy.updateMatrix();
        wispRef.current.setMatrixAt(i, dummy.matrix);
      }
      wispRef.current.instanceMatrix.needsUpdate = true;
    }
    
    // Animate floating bone fragments
    if (fragmentsRef.current) {
      const dummy = new THREE.Object3D();
      fragmentData.forEach((frag, i) => {
        // Slow tumble and float
        dummy.position.copy(frag.position);
        dummy.position.y += Math.sin(time * frag.speed) * 5;
        dummy.rotation.x = frag.rotation.x + time * frag.speed * 0.2;
        dummy.rotation.y = frag.rotation.y + time * frag.speed * 0.3;
        dummy.rotation.z = frag.rotation.z;
        dummy.scale.setScalar(frag.scale);
        dummy.updateMatrix();
        fragmentsRef.current!.setMatrixAt(i, dummy.matrix);
      });
      fragmentsRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  const progress = getSceneProgress(scrollProgress, 'abyssalDescent');
  // Mount much earlier (0.2 instead of 0.4) so the ribs emerge smoothly from the fog!
  if (progress === 0 && (scrollProgress < 0.2 || scrollProgress > 0.8)) return null;

  return (
    <group>
      {/* Leviathan Ribcage */}
      {ribData.map((b, i) => (
        <mesh 
          key={i} 
          position={b.position.toArray()} 
          rotation={b.rotation} 
          scale={b.scale}
          geometry={boneGeometry} 
          material={boneMaterial} 
        />
      ))}
      
      {/* Floating Bone Fragments */}
      <instancedMesh ref={fragmentsRef} args={[fragmentGeometry, boneMaterial, fragmentCount]} />
      
      {/* Floating Wisp Lights */}
      <instancedMesh ref={wispRef} args={[wispGeometry, undefined, WISP_COUNT]}>
        <primitive object={wispMaterial} attach="material" />
      </instancedMesh>
      
      {/* Creepy Blinking Eyes in the Fog - Very rare and isolated */}
      <CreepyEyes count={5} color="#ff0000" radiusMin={80} radiusMax={120} center={sceneCenter} />
      
      {/* Ambient glow from the wisps to light the bones heavily */}
      <pointLight position={sceneCenter.toArray()} color="#aaffaa" intensity={15} distance={300} decay={1.5} />
    </group>
  );
}
