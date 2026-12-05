// Synthesized sound only — WebAudio oscillators, no audio files. Everything
// is guarded: in a headless run, or before the first gesture, sound is silent
// and the game plays on.
export function createAudio() {
  let context = null;
  let thrustNodes = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function unlock() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function blip(frequency, seconds, type, gainValue, slideTo) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  function setThrust(on) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      if (on && thrustNodes === null) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(52, ctx.currentTime);
        gain.gain.setValueAtTime(0.045, ctx.currentTime);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        thrustNodes = { osc, gain };
      } else if (!on && thrustNodes !== null) {
        thrustNodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        const nodes = thrustNodes;
        thrustNodes = null;
        window.setTimeout(() => { try { nodes.osc.stop(); } catch { /* already stopped */ } }, 300);
      }
    } catch {
      thrustNodes = null;
    }
  }

  return {
    unlock,
    scanPing() { blip(880, 0.5, 'sine', 0.08, 1760); },
    discovery() { blip(523, 0.18, 'triangle', 0.1); window.setTimeout(() => blip(784, 0.3, 'triangle', 0.1), 140); },
    // The Wanderer's signal: three high pings climbing, nothing else in the
    // game sounds like it, so the pilot knows a ninth world just opened.
    signal() {
      blip(1046, 0.22, 'sine', 0.09);
      window.setTimeout(() => blip(1318, 0.22, 'sine', 0.09), 130);
      window.setTimeout(() => blip(1568, 0.4, 'sine', 0.09), 260);
    },
    // A cracked fuel pod: a short low blip, quieter than a discovery.
    pod() { blip(392, 0.12, 'sine', 0.07, 523); },
    alarm() { blip(196, 0.35, 'square', 0.05, 147); },
    click() { blip(660, 0.07, 'sine', 0.06); },
    setThrust,
  };
}
