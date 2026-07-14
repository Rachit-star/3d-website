'use client';

import { useState, useEffect } from 'react';
import { AudioEngine } from '@/lib/audioEngine';

interface PreloaderProps {
  loaded: boolean;
}

const LORE_MESSAGES = [
  "Pressurizing bathysphere hull...",
  "Calibrating sonar arrays...",
  "Checking life support systems...",
  "Descending past the twilight zone...",
  "Warning: Uncharted biological anomalies detected...",
  "Neural link established.",
];

export default function Preloader({ loaded }: PreloaderProps) {
  const [messageIndex, setMessageIndex] = useState(0);
  const [started, setStarted] = useState(false);

  // Rotate lore messages while loading
  useEffect(() => {
    if (loaded) return;
    
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % (LORE_MESSAGES.length - 1));
    }, 2500); // Change message every 2.5 seconds
    
    return () => clearInterval(interval);
  }, [loaded]);

  // When finally loaded, set the message to the final "Ready" message
  useEffect(() => {
    if (loaded) {
      setMessageIndex(LORE_MESSAGES.length - 1);
    }
  }, [loaded]);

  // Lock scrolling until the dive actually starts
  useEffect(() => {
    if (!started) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    }
    return () => { 
      document.body.style.overflow = ''; 
      document.documentElement.style.overflow = '';
    };
  }, [started]);

  return (
    <div className={`preloader-container ${started ? 'started' : ''}`}>
      {/* We removed the solid black shutters so the 3D scene IS the loader! */}
      
      {/* Content wrapper fades out when the user clicks Commence Dive */}
      <div className={`preloader-content ${started ? 'fade-out' : ''}`}>
        <div className="title">Descent</div>
        
        {!loaded ? (
          <>
            <div className="sonar-wrapper">
              <div className="sonar-ring ring-1"></div>
              <div className="sonar-ring ring-2"></div>
              <div className="sonar-ring ring-3"></div>
            </div>
            <div className="progress-bar">
              <div className="progress-fill pulsing" style={{ width: '60%' }} />
            </div>
            <div className="status type-effect">
              {LORE_MESSAGES[messageIndex]}
            </div>
          </>
        ) : (
          <>
            <div className="status system-ready">
              {LORE_MESSAGES[LORE_MESSAGES.length - 1]}
            </div>
            <button className="start-dive-btn" onClick={() => {
              setStarted(true);
              AudioEngine.init();
            }}>
              Scroll to Dive Deeper
            </button>
          </>
        )}
      </div>
    </div>
  );
}
