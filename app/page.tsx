'use client';

import dynamic from 'next/dynamic';
import { Suspense, useState, useEffect, useCallback, useRef } from 'react';
import Overlay from '@/components/ui/Overlay';
import Preloader from '@/components/ui/Preloader';
import { AudioEngine } from '@/lib/audioEngine';

const Experience = dynamic(() => import('@/components/Experience'), { ssr: false });

export default function Home() {
  const [loaded, setLoaded] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [blackout, setBlackout] = useState(false);
  const rafRef = useRef<number>(0);

  // Use requestAnimationFrame-throttled scroll tracking for smoothness
  // Prevent browser scroll restoration and force top on load
  useEffect(() => {
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
    }
    // We only reset to top on initial mount
    window.scrollTo(0, 0);
  }, []);

  const handleScroll = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? scrollTop / docHeight : 0;
      setScrollProgress(Math.min(Math.max(progress, 0), 1));
    });
  }, []);

  // Automated Cinematic Dive while loading
  const [autoDiveProgress, setAutoDiveProgress] = useState(0);
  
  useEffect(() => {
    if (loaded) return;
    
    let start = Date.now();
    let animFrame: number;
    const duration = 3000; // 3 second cinematic drop
    const targetProgress = 0.04; // Dive to 4% depth automatically
    
    const animateDive = () => {
      const elapsed = Date.now() - start;
      const p = Math.min(elapsed / duration, 1.0);
      
      // Smooth ease-out
      const easeP = p * (2 - p);
      
      setAutoDiveProgress(easeP * targetProgress);
      
      if (p < 1.0) {
        animFrame = requestAnimationFrame(animateDive);
      }
    };
    
    animFrame = requestAnimationFrame(animateDive);
    return () => cancelAnimationFrame(animFrame);
  }, [loaded]);

  // Mouse tracking for look-around parallax
  const handleMouseMove = useCallback((e: MouseEvent) => {
    const x = (e.clientX / window.innerWidth) * 2 - 1;  // -1 to 1
    const y = (e.clientY / window.innerHeight) * 2 - 1; // -1 to 1
    setMousePosition({ x, y });
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('mousemove', handleMouseMove);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [handleScroll, handleMouseMove]);

  const handleLoaded = useCallback(() => {
    setTimeout(() => setLoaded(true), 500);
  }, []);

  // Wait until user clicks "Commence Dive" before giving them manual control
  const effectiveProgress = Math.max(scrollProgress, autoDiveProgress);

  // Dynamically update the procedural audio engine based on current depth!
  useEffect(() => {
    if (!blackout) {
      AudioEngine.update(effectiveProgress);
      // Trigger the horror ending if they push past the bottom boundary!
      if (effectiveProgress > 0.98) {
        setBlackout(true);
        AudioEngine.triggerBlackout();
        document.body.style.overflow = 'hidden'; // Lock them in the blackout
      }
    }
  }, [effectiveProgress, blackout]);

  return (
    <>
      <Preloader loaded={loaded} />
      
      {/* Glitch UI that completely overtakes the screen on blackout */}
      {blackout && (
        <div className="blackout-overlay">
          <div className="terminal-glitch">
            <p>CRITICAL HULL INTEGRITY FAILURE</p>
            <p>BIOLOGICAL MASS DETECTED INSIDE BATHYSPHERE</p>
            <p className="blinking">SIGNAL LOST.</p>
          </div>
          <button className="reboot-btn" onClick={() => window.location.reload()}>
            REBOOT SYSTEM
          </button>
        </div>
      )}

      {/* Hide the entire scroll container during blackout */}
      <div id="scroll-container" style={{ display: blackout ? 'none' : 'block' }}>
        <div className="canvas-wrapper">
          <Suspense fallback={null}>
            <Experience
              scrollProgress={effectiveProgress}
              mousePosition={mousePosition}
              onLoaded={handleLoaded}
            />
          </Suspense>
        </div>
        <Overlay scrollProgress={effectiveProgress} />
      </div>
    </>
  );
}
