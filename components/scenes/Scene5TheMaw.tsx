import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { diveCurve, getSceneProgress } from '@/lib/splinePath';

interface Scene5Props {
  scrollProgress: number;
}

export default function Scene5TheMaw({ scrollProgress }: Scene5Props) {
  const meshRef = useRef<THREE.Mesh>(null);
  
  // The exact point where the massive eye is located
  // We place it at 0.99 so it's perfectly at the end of the curve
  const wallPosition = useMemo(() => {
    return diveCurve.getPoint(0.99);
  }, []);

  // A massive 1500x1500 plane placed at a safe 1000 unit distance
  // This ensures it perfectly fills the screen without clipping through the far plane (2000)
  const eyeWallGeometry = useMemo(() => new THREE.PlaneGeometry(1500, 1500, 64, 64), []);
  
  const eyeWallMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpen: { value: 0 }, // 0 = closed wall, 1 = fully open eye
      },
      vertexShader: `
        uniform float uTime;
        uniform float uOpen;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        
        // Simplex noise for fleshy displacement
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
          vUv = uv;
          vec3 pos = position;
          
          // The wall breathes slightly when closed, but smooths out when the eye opens
          float noise = snoise(pos.xy * 0.02 + uTime * 0.5);
          float displacement = noise * 10.0 * (1.0 - uOpen); 
          pos.z += displacement;
          
          vWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpen;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        
        // --- NOISE FUNCTIONS ---
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for(int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.0;
            a *= 0.5;
          }
          return v;
        }
        // -----------------------
        
        void main() {
          vec2 uv = (vUv - 0.5) * 1.5 + 0.5;
          
          // Distance from center for radial fading to prevent hard square geometry edges
          float distFromCenter = length(vUv - 0.5);
          float globalAlpha = 1.0 - smoothstep(0.4, 0.5, distFromCenter); 
          if (globalAlpha <= 0.01) discard; // Optimization
          
          // Confine eye width to avoid infinite horizontal bars
          float eyeWidth = 0.8; 
          float normX = (uv.x - (1.0 - eyeWidth)/2.0) / eyeWidth; 
          
          // Eyelid basic shape
          float almondShape = 0.0;
          if (normX > 0.0 && normX < 1.0) {
            almondShape = pow(sin(normX * 3.14159), 0.6); 
          }
          
          // Add organic fleshiness to the eyelid edge
          float fleshNoise = (fbm(uv * 10.0 + uTime * 0.2) - 0.5) * 0.15;
          float threshold = max(0.0, almondShape * 0.35 * uOpen + fleshNoise * uOpen);
          
          float yDist = abs(uv.y - 0.5);
          
          if (yDist > threshold) {
            // ==========================================
            // WE ARE OUTSIDE THE EYE (Solid Body / Eyelids)
            // ==========================================
            
            // The creature's body is solid pitch black leathery skin
            // This blends seamlessly with the pitch black environment.
            float n = fbm(uv * 15.0);
            vec3 skinColor = vec3(0.01, 0.0, 0.0) * n; // Basically pitch black
            
            // Only the immediate torn edge of the eyelid is raw, glowing red flesh
            float edgeDist = yDist - threshold;
            
            // FIX: Prevent the torn flesh from extending infinitely to the left and right!
            // Fade the tear out at the corners of the eye (normX = 0 and normX = 1)
            float horizontalFade = smoothstep(-0.05, 0.05, normX) * (1.0 - smoothstep(0.95, 1.05, normX));
            
            float edgeGlow = smoothstep(0.04, 0.0, edgeDist) * uOpen * horizontalFade; // Tight edge, contained
            
            // Add noisy, biological detail to the torn bloody rim
            float bloodNoise = fbm(uv * 30.0 - uTime * 0.5);
            vec3 bloodyEdge = vec3(0.8, 0.0, 0.0) * bloodNoise;
            
            skinColor = mix(skinColor, bloodyEdge, edgeGlow);
            
            gl_FragColor = vec4(skinColor, globalAlpha); // Restore alpha to prevent square clipping
            
          } else {
            // ==========================================
            // WE ARE INSIDE THE EYE (Sclera / Iris / Pupil)
            // ==========================================
            vec2 centerUv = uv - vec2(0.5, 0.5);
            
            // Polar coordinates
            float angle = atan(centerUv.y, centerUv.x);
            float r = length(centerUv);
            
            // Sclera (Bloodshot)
            float veinNoise = fbm(vec2(angle * 4.0, r * 15.0));
            vec3 scleraColor = mix(vec3(0.5, 0.05, 0.05), vec3(0.05, 0.0, 0.0), smoothstep(0.0, 0.4, r));
            scleraColor += vec3(0.3, 0.0, 0.0) * veinNoise;
            
            // Pupil & Iris (Reptilian vertical slit)
            vec2 pupilUv = vec2(centerUv.x * 2.5, centerUv.y);
            float pr = length(pupilUv);
            
            float irisRadius = 0.28;
            float irisThickness = 0.12;
            
            // Jagged, chaotic outer edge of the Iris
            float irisOuter = irisRadius + (fbm(vec2(angle * 8.0, uTime * 0.2)) - 0.5) * 0.08;
            
            if (pr < irisOuter) {
               // --- IN THE IRIS ---
               float irisInner = irisOuter - irisThickness;
               
               // Jagged inner edge of the Pupil
               float pupilNoise = (fbm(vec2(angle * 12.0, uTime * 0.8)) - 0.5) * 0.04;
               irisInner += pupilNoise;
               
               if (pr < irisInner) {
                 // --- IN THE PUPIL ---
                 // True bottomless void
                 scleraColor = vec3(0.0);
               } else {
                 // --- IN THE MAGMA IRIS ---
                 float irisNorm = (pr - irisInner) / irisThickness; // 0 (inner) to 1 (outer)
                 
                 // Infernal swirling magma
                 float magma = fbm(vec2(angle * 6.0 + uTime * 0.2, pr * 15.0 - uTime * 1.5));
                 vec3 color1 = vec3(1.0, 0.0, 0.0); // Deep blood red
                 vec3 color2 = vec3(1.0, 0.6, 0.0); // Piercing orange
                 vec3 irisColor = mix(color1, color2, magma);
                 
                 // Intense glow near the pupil slit
                 irisColor += vec3(1.0, 0.9, 0.4) * smoothstep(0.3, 0.0, irisNorm);
                 
                 scleraColor = irisColor;
               }
            }
            
            // Subtle wet reflection (cornea) over the whole eye
            float highlight = smoothstep(0.12, 0.0, length(centerUv - vec2(-0.05, 0.05)));
            scleraColor += vec3(1.0) * highlight * 0.3 * uOpen;
            
            // Sharp shadow cast by the thick eyelids onto the eyeball
            float socketShadow = smoothstep(0.0, 0.08, threshold - yDist);
            scleraColor *= socketShadow;
            
            gl_FragColor = vec4(scleraColor, globalAlpha);
          }
        }
      `,
      transparent: true, // Crucial to prevent hard square boundaries
      side: THREE.DoubleSide
    });
  }, []);

  useFrame((state) => {
    if (meshRef.current) {
      const mat = meshRef.current.material as THREE.ShaderMaterial;
      mat.uniforms.uTime.value = state.clock.elapsedTime;
      
      // Calculate how "open" the eye is based on scrollProgress
      let openState = 0;
      // Start opening at 0.85 and FULLY OPEN by 0.95 (when they hit the wall)
      // If it's not fully open by 0.95, the glowing iris ring is hidden behind the eyelids!
      if (scrollProgress > 0.85) {
        openState = (scrollProgress - 0.85) / 0.10;
        openState = Math.max(0, Math.min(openState, 1.0));
        
        const impact = Math.max(0, (scrollProgress - 0.98) / 0.02);
        const jitter = Math.sin(state.clock.elapsedTime * 50) * impact * 0.05;
        openState -= jitter;
      }
      
      mat.uniforms.uOpen.value = THREE.MathUtils.lerp(mat.uniforms.uOpen.value, openState, 0.1);
      
      // Ensure the eye perfectly stares down the camera, regardless of orientation
      if (meshRef.current) {
        meshRef.current.lookAt(state.camera.position);
      }
    }
  });

  // Mount much earlier (0.6 instead of 0.8) so it emerges smoothly from the fog!
  if (scrollProgress < 0.6) return null;

  return (
    <group>
      {/* The massive eye wall sitting deep below the camera's hit point */}
      <mesh 
        ref={meshRef} 
        geometry={eyeWallGeometry} 
        material={eyeWallMaterial} 
        position={[wallPosition.x, wallPosition.y - 1000, wallPosition.z]} 
      />
      
      {/* Terrifying ambient red light that turns on as it opens */}
      <pointLight 
        position={[wallPosition.x, wallPosition.y - 950, wallPosition.z]} 
        color="#ff0000" 
        intensity={scrollProgress > 0.85 ? 15 : 0} 
        distance={2000} 
      />
    </group>
  );
}
