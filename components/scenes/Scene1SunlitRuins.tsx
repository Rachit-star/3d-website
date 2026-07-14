'use client';

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { diveCurve, getSceneProgress } from '@/lib/splinePath';

interface Scene1Props {
  scrollProgress: number;
}

const FISH_COUNT = 300;
const PILLAR_COUNT = 12;

export default function Scene1SunlitRuins({ scrollProgress }: Scene1Props) {
  const fishRef = useRef<THREE.InstancedMesh>(null);
  
  // The center of this scene is halfway down the first section of the curve
  const sceneCenter = useMemo(() => {
    return diveCurve.getPoint(0.125);
  }, []);

  // --- Giant Ancient Pillars with Weathered Stone & Caustics Shader ---
  const pillarGeometry = useMemo(() => {
    const geo = new THREE.CylinderGeometry(8, 12, 150, 32, 64);
    geo.computeVertexNormals();
    return geo;
  }, []);
  
  const pillarMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#304a5e',
      roughness: 0.9,
      metalness: 0.1,
    });
    
    // Inject custom shader logic for realistic weathering and caustics without breaking the fog
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      
      shader.vertexShader = `
        uniform float uTime;
        varying vec3 vWorldPos;
        
        // Simplex 3D Noise
        vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
        vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
        float snoise(vec3 v){ 
          const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
          const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i  = floor(v + dot(v, C.yyy) );
          vec3 x0 = v - i + dot(i, C.xxx) ;
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min( g.xyz, l.zxy );
          vec3 i2 = max( g.xyz, l.zxy );
          vec3 x1 = x0 - i1 + 1.0 * C.xxx;
          vec3 x2 = x0 - i2 + 2.0 * C.xxx;
          vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
          i = mod(i, 289.0 ); 
          vec4 p = permute( permute( permute( 
                     i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                   + i.y + vec4(0.0, i1.y, i2.y, 1.0 )) 
                   + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
          float n_ = 1.0/7.0; 
          vec3  ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z *ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_ );
          vec4 x = x_ *ns.x + ns.yyyy;
          vec4 y = y_ *ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4( x.xy, y.xy );
          vec4 b1 = vec4( x.zw, y.zw );
          vec4 s0 = floor(b0)*2.0 + 1.0;
          vec4 s1 = floor(b1)*2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
          vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
          vec3 p0 = vec3(a0.xy,h.x);
          vec3 p1 = vec3(a0.zw,h.y);
          vec3 p2 = vec3(a1.xy,h.z);
          vec3 p3 = vec3(a1.zw,h.w);
          vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
          p0 *= norm.x;
          p1 *= norm.y;
          p2 *= norm.z;
          p3 *= norm.w;
          vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
          m = m * m;
          return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), 
                                        dot(p2,x2), dot(p3,x3) ) );
        }
      ` + shader.vertexShader;
      
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        vec3 transformed = vec3(position);
        
        // Massive jagged erosion on the pillars
        float noiseVal = snoise(transformed * 0.1) * 2.0;
        noiseVal += snoise(transformed * 0.5) * 0.5;
        
        transformed += normal * noiseVal;
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `
      );
      
      shader.fragmentShader = `
        uniform float uTime;
        varying vec3 vWorldPos;
        
        // Water caustic noise function
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
      ` + shader.fragmentShader;
      
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        
        // Project animated water caustics onto the rock surface
        vec2 uvCaustics = vWorldPos.xz * 0.05;
        float c1 = noise(uvCaustics + uTime * 0.3);
        float c2 = noise(uvCaustics * 1.5 - uTime * 0.2 + 3.0);
        float caustic = pow((c1 + c2) / 2.0, 3.0) * 2.0;
        
        // Fade caustics out as depth increases
        float depthFade = clamp((vWorldPos.y + 150.0) / 150.0, 0.0, 1.0);
        
        diffuseColor.rgb += vec3(0.2, 0.8, 1.0) * caustic * depthFade;
        `
      );
      
      mat.userData.shader = shader;
    };
    return mat;
  }, []);

  const pillarData = useMemo(() => {
    const data = [];
    for (let i = 0; i < PILLAR_COUNT; i++) {
      // Distribute pillars perfectly along the camera's path in the first 20% of the dive
      const t = 0.02 + (i / PILLAR_COUNT) * 0.18; 
      const pt = diveCurve.getPoint(t);
      const tangent = diveCurve.getTangent(t);
      
      // Calculate a vector exactly to the left/right of the path
      const up = new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
      
      // Alternate left and right side of the camera path
      const sideOffset = i % 2 === 0 ? 1 : -1;
      const radius = 60 + Math.random() * 20; // Safe distance from path!
      
      // Position is exactly perpendicular to the flight path
      const pos = pt.clone().add(right.multiplyScalar(sideOffset * radius));
      pos.y += (Math.random() - 0.5) * 40; // Slight vertical variation
      
      data.push({
        position: pos,
        rotation: new THREE.Euler((Math.random() - 0.5) * 0.1, Math.random() * Math.PI, (Math.random() - 0.5) * 0.1),
      });
    }
    return data;
  }, []);

  // --- Schooling Fish ---
  const fishGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(-0.5, 0.2);
    shape.lineTo(-2, 0);
    shape.lineTo(-0.5, -0.2);
    shape.lineTo(0, 0);
    const extrudeSettings = { depth: 0.1, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.05, bevelThickness: 0.05 };
    return new THREE.ExtrudeGeometry(shape, extrudeSettings);
  }, []);

  const { fishPositions, fishPhases, fishSpeeds } = useMemo(() => {
    const pos = [];
    const p = new Float32Array(FISH_COUNT);
    const s = new Float32Array(FISH_COUNT);
    for (let i = 0; i < FISH_COUNT; i++) {
      pos.push(new THREE.Vector3(
        sceneCenter.x + (Math.random() - 0.5) * 80,
        sceneCenter.y + (Math.random() - 0.5) * 80,
        sceneCenter.z + (Math.random() - 0.5) * 80
      ));
      p[i] = Math.random() * Math.PI * 2;
      s[i] = 0.5 + Math.random() * 1.5;
    }
    return { fishPositions: pos, fishPhases: p, fishSpeeds: s };
  }, [sceneCenter]);

  // --- Broken Ancient Bridges ---
  const bridgeGeometry = useMemo(() => {
    // Cut a torus in half for a broken arch bridge
    const geo = new THREE.TorusGeometry(30, 6, 16, 64, Math.PI);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const bridgeData = useMemo(() => {
    const data = [];
    for (let i = 0; i < 4; i++) {
      // Distribute arches perfectly along the camera's descent path
      const t = 0.05 + (i / 4) * 0.12;
      const pt = diveCurve.getPoint(t);
      const tangent = diveCurve.getTangent(t);
      
      const dummy = new THREE.Object3D();
      dummy.position.copy(pt);
      
      // Align the Torus so its hole perfectly faces the flight path!
      dummy.lookAt(pt.clone().add(tangent));
      
      // Tilt it slightly so it looks ruined, and push it down a bit so we don't hit the top
      dummy.rotateZ((Math.random() - 0.5) * 0.4);
      dummy.translateY(-10); 
      
      data.push({
        position: dummy.position.clone(),
        quaternion: dummy.quaternion.clone(),
      });
    }
    return data;
  }, []);

  useFrame((state) => {
    const time = state.clock.elapsedTime;
    
    // Update pillar custom shader time for caustics
    if (pillarMaterial.userData.shader) {
      pillarMaterial.userData.shader.uniforms.uTime.value = time;
    }
    
    // Animate fish schools
    if (fishRef.current) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < FISH_COUNT; i++) {
        const speed = fishSpeeds[i];
        const phase = fishPhases[i];
        const basePos = fishPositions[i];
        
        // Swirling motion
        const angle = time * speed * 0.2 + phase;
        const radius = 10;
        
        dummy.position.set(
          basePos.x + Math.cos(angle) * radius,
          basePos.y + Math.sin(time * speed * 0.5 + phase) * 5,
          basePos.z + Math.sin(angle) * radius
        );
        
        // Face direction of travel
        dummy.rotation.y = -angle + Math.PI / 2;
        // Tail waggle via scale/rotation would be ideal, but we keep it simple
        dummy.rotation.z = Math.sin(time * speed * 5 + phase) * 0.2;
        
        dummy.updateMatrix();
        fishRef.current.setMatrixAt(i, dummy.matrix);
      }
      fishRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  // Only render if we are near this scene
  const progress = getSceneProgress(scrollProgress, 'sunlitRuins');
  if (progress === 0 && scrollProgress > 0.5) return null;

  return (
    <group>
      {/* Plankton / Debris */}
      <Sparkles 
        position={sceneCenter.toArray()} 
        count={200} 
        scale={100} 
        size={2} 
        speed={0.4} 
        opacity={0.3} 
        color="#ffffff" 
      />
      
      {/* Ancient Pillars */}
      {pillarData.map((p, i) => (
        <mesh 
          key={`pillar-${i}`} 
          position={p.position.toArray()} 
          rotation={p.rotation} 
          geometry={pillarGeometry} 
          material={pillarMaterial} 
        />
      ))}

      {/* Broken Bridges */}
      {bridgeData.map((b, i) => (
        <mesh 
          key={`bridge-${i}`} 
          position={b.position.toArray()} 
          quaternion={b.quaternion}
          geometry={bridgeGeometry} 
          material={pillarMaterial} // Share the same weathered caustic material!
        />
      ))}
      
      {/* Fish Swarm */}
      <instancedMesh ref={fishRef} args={[fishGeometry, undefined, FISH_COUNT]}>
        <meshStandardMaterial color="#88ccff" metalness={0.8} roughness={0.2} />
      </instancedMesh>
    </group>
  );
}
