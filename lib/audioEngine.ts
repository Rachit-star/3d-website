'use client';

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private initialized = false;

  // Master output
  private masterGain: GainNode | null = null;

  // Nodes for Drone
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;

  // Nodes for Noise (Current/Rumble)
  private noiseBuffer: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;

  // Nodes for Hive Screech
  private screechOsc1: OscillatorNode | null = null;
  private screechOsc2: OscillatorNode | null = null;
  private screechGain: GainNode | null = null;

  // Sonar/Heartbeat state
  private lastSonarTime = 0;
  private lastHeartbeatTime = 0;
  private currentProgress = 0;
  private isBlackout = false;

  public async init() {
    if (this.initialized) return;
    
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) {
      console.warn('Web Audio API not supported in this browser.');
      return;
    }

    this.ctx = new AudioContextClass();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    // Smooth global volume
    this.masterGain.gain.value = 0;
    this.masterGain.gain.linearRampToValueAtTime(0.8, this.ctx.currentTime + 3);

    this.setupDrone();
    this.setupNoise();
    this.setupHiveScreech();
    
    this.initialized = true;

    // Start scheduling loops
    this.scheduleEvents();
  }

  private setupDrone() {
    if (!this.ctx || !this.masterGain) return;
    
    this.droneOsc = this.ctx.createOscillator();
    this.droneOsc.type = 'triangle';
    this.droneOsc.frequency.value = 45; // Deep sub-bass

    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 200;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.5;

    this.droneOsc.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);

    this.droneOsc.start();
  }

  private setupNoise() {
    if (!this.ctx || !this.masterGain) return;
    
    // Generate 2 seconds of white noise
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.noiseBuffer = this.ctx.createBufferSource();
    this.noiseBuffer.buffer = buffer;
    this.noiseBuffer.loop = true;

    this.noiseFilter = this.ctx.createBiquadFilter();
    this.noiseFilter.type = 'lowpass';
    this.noiseFilter.frequency.value = 1000;
    // Add resonance to the noise to make it sound like rushing water
    this.noiseFilter.Q.value = 5;

    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.1;

    this.noiseBuffer.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.masterGain);

    this.noiseBuffer.start();
  }

  private setupHiveScreech() {
    if (!this.ctx || !this.masterGain) return;

    this.screechOsc1 = this.ctx.createOscillator();
    this.screechOsc2 = this.ctx.createOscillator();
    this.screechOsc1.type = 'sawtooth';
    this.screechOsc2.type = 'sawtooth';
    
    // Highly discordant frequencies
    this.screechOsc1.frequency.value = 320;
    this.screechOsc2.frequency.value = 325; // Beat frequency

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0; // Starts completely silent

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    filter.Q.value = 2;

    this.screechOsc1.connect(filter);
    this.screechOsc2.connect(filter);
    filter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);

    this.screechOsc1.start();
    this.screechOsc2.start();
  }

  private createDelayNetwork(input: AudioNode) {
    if (!this.ctx || !this.masterGain) return;
    
    const delay = this.ctx.createDelay();
    delay.delayTime.value = 0.75; // Large cavern echo
    
    const feedback = this.ctx.createGain();
    feedback.gain.value = 0.6;
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2000;

    input.connect(delay);
    delay.connect(feedback);
    feedback.connect(filter);
    filter.connect(delay);
    delay.connect(this.masterGain);
  }

  private triggerSonarPing() {
    if (!this.ctx || !this.masterGain) return;
    
    // Don't ping if we are in the deep horror zones
    if (this.currentProgress > 0.6) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    // Starting frequency is lower the deeper you are
    const startFreq = 800 - (this.currentProgress * 500); 
    osc.frequency.setValueAtTime(startFreq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.5, this.ctx.currentTime + 1.5);

    // Sharp attack, long release
    gain.gain.setValueAtTime(0, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.4, this.ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.5);

    osc.connect(gain);
    gain.connect(this.masterGain);
    
    // Add massive echo
    this.createDelayNetwork(gain);

    osc.start();
    osc.stop(this.ctx.currentTime + 2);
  }

  private triggerHeartbeat() {
    if (!this.ctx || !this.masterGain) return;
    
    // Only happens at the very bottom
    if (this.currentProgress < 0.8) return;

    const t = this.ctx.currentTime;
    
    // Beat 1
    this.playThump(t);
    // Beat 2
    this.playThump(t + 0.3);
  }

  private playThump(time: number) {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'sine';
    // Deep thump
    osc.frequency.setValueAtTime(60, time);
    osc.frequency.exponentialRampToValueAtTime(20, time + 0.5);

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(1.0, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 1);
  }

  private scheduleEvents = () => {
    if (!this.ctx || this.isBlackout) return;
    
    const now = this.ctx.currentTime;
    
    // Sonar every 8 seconds
    if (now - this.lastSonarTime > 8) {
      this.triggerSonarPing();
      this.lastSonarTime = now;
    }

    // Heartbeat every 2 seconds
    if (now - this.lastHeartbeatTime > 2) {
      this.triggerHeartbeat();
      this.lastHeartbeatTime = now;
    }

    requestAnimationFrame(this.scheduleEvents);
  }

  public update(progress: number) {
    this.currentProgress = progress;
    if (!this.ctx || !this.initialized) return;

    const t = this.ctx.currentTime;

    // --- Drone updates ---
    if (this.droneGain && this.droneFilter) {
      // Volume increases massively with depth
      const droneVol = 0.5 + progress * 1.5; 
      this.droneGain.gain.setTargetAtTime(droneVol, t, 0.1);
      
      // Filter opens up to let more terrifying low-mids through at depth
      const droneFreq = 100 + progress * 400;
      this.droneFilter.frequency.setTargetAtTime(droneFreq, t, 0.1);
    }

    // --- Noise (Water) updates ---
    if (this.noiseGain && this.noiseFilter) {
      // Noise becomes louder and more muffled at depth
      const noiseVol = 0.05 + progress * 0.2;
      this.noiseGain.gain.setTargetAtTime(noiseVol, t, 0.1);

      // Crushing water pressure lowers the filter cutoff
      const noiseFreq = Math.max(200, 1500 - progress * 1300);
      this.noiseFilter.frequency.setTargetAtTime(noiseFreq, t, 0.1);
      
      // Sweeping resonance based on depth to simulate passing currents
      const res = 5 + Math.sin(Date.now() * 0.001) * 3;
      this.noiseFilter.Q.setTargetAtTime(res, t, 0.1);
    }

    // --- Hive Screech updates ---
    if (this.screechGain && this.screechOsc1 && this.screechOsc2) {
      if (progress > 0.6) {
        // Fade in rapidly as we enter the hive
        const hiveIntensity = Math.min((progress - 0.6) / 0.1, 1.0);
        this.screechGain.gain.setTargetAtTime(hiveIntensity * 0.15, t, 0.1);
        
        // Detune oscillates wildly to sound organic and painful
        const detune = Math.sin(Date.now() * 0.005) * 20 * hiveIntensity;
        this.screechOsc1.detune.setTargetAtTime(detune, t, 0.1);
        this.screechOsc2.detune.setTargetAtTime(-detune, t, 0.1);
      } else {
        this.screechGain.gain.setTargetAtTime(0, t, 0.1);
      }
    }
  }

  public triggerBlackout() {
    if (!this.ctx || this.isBlackout || !this.masterGain) return;
    this.isBlackout = true;

    const t = this.ctx.currentTime;
    
    // 1. Instantly kill all ambient sounds
    this.masterGain.gain.cancelScheduledValues(t);
    this.masterGain.gain.setValueAtTime(0, t);

    // 2. Play Glass Shatter (High impact noise)
    const shatterBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const data = shatterBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      // Exponential decay on the noise to simulate shattering impact
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.1));
    }
    const shatterSource = this.ctx.createBufferSource();
    shatterSource.buffer = shatterBuffer;
    
    const shatterFilter = this.ctx.createBiquadFilter();
    shatterFilter.type = 'highpass';
    shatterFilter.frequency.value = 2000;
    shatterFilter.Q.value = 5;

    const shatterGain = this.ctx.createGain();
    shatterGain.gain.value = 2.0;

    shatterSource.connect(shatterFilter);
    shatterFilter.connect(shatterGain);
    shatterGain.connect(this.ctx.destination); // Bypass masterGain!
    
    shatterSource.start(t);

    // 3. Start Tinnitus Ringing
    const tinnitusOsc = this.ctx.createOscillator();
    tinnitusOsc.type = 'sine';
    tinnitusOsc.frequency.value = 6500; // Earpiercing high pitch

    const tinnitusGain = this.ctx.createGain();
    tinnitusGain.gain.setValueAtTime(0, t);
    // Fade in right after shatter
    tinnitusGain.gain.linearRampToValueAtTime(0.1, t + 0.1);

    tinnitusOsc.connect(tinnitusGain);
    tinnitusGain.connect(this.ctx.destination); // Bypass masterGain!
    
    tinnitusOsc.start(t);
  }
}

// Export a singleton instance
export const AudioEngine = new ProceduralAudioEngine();
