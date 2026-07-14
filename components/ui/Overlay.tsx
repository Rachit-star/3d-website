'use client';

import { useMemo } from 'react';
import { SCENE_BOUNDARIES, getSceneProgress } from '@/lib/splinePath';

interface OverlayProps {
  scrollProgress: number;
}

interface TextBlock {
  scene: keyof typeof SCENE_BOUNDARIES;
  title?: string;
  subtitle?: string;
  position?: 'center' | 'top-left' | 'bottom' | 'bottom-left';
  fadeRange: [number, number]; // [fadeIn, fadeOut] within scene progress
}

const textBlocks: TextBlock[] = [
  // Scene 1: Sunlit Ruins
  {
    scene: 'sunlitRuins',
    title: 'LOG 04',
    subtitle: 'THE ARCHITECTURE IS... NOT HUMAN. WE ARE DESCENDING FURTHER.',
    position: 'bottom-left',
    fadeRange: [0.1, 0.8], // 0.0 to 0.2
  },
  // Scene 2: The Gate
  {
    scene: 'theGate',
    title: 'LOG 12',
    subtitle: 'WE JUST PASSED THE GATE. THE CREATURES HERE... THEY\'RE WATCHING US.',
    position: 'center',
    fadeRange: [0.1, 0.8], // 0.2 to 0.4
  },
  // Scene 3: Abyssal Descent
  {
    scene: 'abyssalDescent',
    title: 'LOG 25',
    subtitle: 'RADAR IS FAILING. WE ARE DESCENDING INTO A GRAVEYARD. SO MANY BONES...',
    position: 'center',
    fadeRange: [0.1, 0.8], // 0.4 to 0.6
  },
  // Scene 4: The Hive
  {
    scene: 'theHive',
    title: 'LOG 40',
    subtitle: 'THE HIVE... IT ISN\'T JUST A BREEDING GROUND.',
    position: 'center',
    fadeRange: [0.1, 0.8], // 0.6 to 0.8
  },
  // Scene 5: The Maw
  {
    scene: 'theMaw',
    title: 'LOG 61',
    subtitle: 'THE TRENCH HAS A BOTTOM. SOMETHING IS BLOCKING OUR DESCENT.',
    position: 'center',
    fadeRange: [0.1, 0.4], // 0.82 to 0.88
  },
  {
    scene: 'theMaw',
    title: 'WARNING',
    subtitle: 'IMPACT DETECTED. COLLISION WITH UNKNOWN MASS.',
    position: 'bottom',
    fadeRange: [0.6, 0.75], // 0.92 to 0.95
  },
  {
    scene: 'theMaw',
    title: 'LOG 62',
    subtitle: 'IT\'S OPENING... MY GOD, IT\'S LOOKING RIGHT AT US.',
    position: 'top-left',
    fadeRange: [0.85, 0.98], // 0.97 to 0.996
  }
];

export default function Overlay({ scrollProgress }: OverlayProps) {
  const activeTexts = useMemo(() => {
    return textBlocks.map((block) => {
      // Safely check if scene exists in boundaries (TypeScript catch)
      const sceneProgress = SCENE_BOUNDARIES[block.scene as keyof typeof SCENE_BOUNDARIES] 
        ? getSceneProgress(scrollProgress, block.scene) 
        : 0;
        
      const [fadeIn, fadeOut] = block.fadeRange;

      let opacity = 0;
      if (sceneProgress >= fadeIn && sceneProgress <= fadeOut) {
        // Fade in at start, fade out at end
        const fadeInDuration = 0.15;
        const fadeOutDuration = 0.15;
        if (sceneProgress < fadeIn + fadeInDuration) {
          opacity = (sceneProgress - fadeIn) / fadeInDuration;
        } else if (sceneProgress > fadeOut - fadeOutDuration) {
          opacity = (fadeOut - sceneProgress) / fadeOutDuration;
        } else {
          opacity = 1;
        }
      }

      return { ...block, opacity: Math.max(0, Math.min(1, opacity)) };
    });
  }, [scrollProgress]);

  // Final Glitch Out at the absolute bottom
  const mawProgress = getSceneProgress(scrollProgress, 'theMaw');
  const creditsOpacity = mawProgress > 0.98
    ? Math.min((mawProgress - 0.98) / 0.02, 1) // Fades in exactly at 0.996 scrollProgress
    : 0;

  // Scroll indicator visibility
  const showScrollIndicator = scrollProgress < 0.05;

  // Depth gauge calculation (exponential mapping)
  const depthMeters = useMemo(() => {
    const p = scrollProgress;
    if (p < 0.25) return Math.round((p / 0.25) * 200);
    if (p < 0.50) return Math.round(200 + ((p - 0.25) / 0.25) * 800);
    if (p < 0.75) return Math.round(1000 + ((p - 0.50) / 0.25) * 3000);
    return Math.round(4000 + ((p - 0.75) / 0.25) * 7000);
  }, [scrollProgress]);

  return (
    <>
      {/* Scene text overlays */}
      {activeTexts.map((text, i) => (
        text.opacity > 0.01 && (
          <div
            key={i}
            className="subtitle-overlay"
            style={{ opacity: text.opacity }}
          >
            {text.title && (
              <div className="overlay-text title">{text.title}</div>
            )}
            {text.subtitle && (
              <div className="overlay-text subtitle">{text.subtitle}</div>
            )}
          </div>
        )
      ))}

      {/* Scroll indicator */}
      <div className={`scroll-indicator ${showScrollIndicator ? '' : 'hidden'}`}>
        <div className="arrow" />
        <div className="label">Scroll to dive</div>
      </div>

      {/* Depth gauge */}
      {scrollProgress > 0.08 && (
        <div className="depth-gauge" style={{ opacity: Math.min((scrollProgress - 0.08) / 0.05, 0.7) }}>
          <div className="track">
            <div className="fill" style={{ height: `${scrollProgress * 100}%` }} />
          </div>
          <div className="label">{depthMeters}m</div>
        </div>
      )}

      {/* Final Glitch Out & Title Card */}
      {creditsOpacity > 0.01 && (
        <div className="overlay" style={{ opacity: creditsOpacity }}>
          <div className="credits-container">
            <h1 className="title" style={{ color: 'red', animation: 'glitch 0.2s infinite', textShadow: '0 0 20px red' }}>
              CRITICAL HULL FAILURE
            </h1>
            <p className="subtitle" style={{ color: 'red', letterSpacing: '0.5em', marginTop: '1rem' }}>
              SIGNAL LOST
            </p>
          </div>
        </div>
      )}
    </>
  );
}
