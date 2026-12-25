import type { Sound } from "./meet-kuro-showcase";

const sounds: Record<Sound, [number, number, number, OscillatorType | "noise"]> = {
  glitch: [2200,420,0.12,"noise"], chirp: [620,1240,0.16,"sine"],
  "paper-fold": [800,3200,0.24,"noise"], "channel-zap": [580,80,0.12,"triangle"],
  "clay-boing": [130,440,0.28,"sine"], "sketch-draw": [1800,3400,0.32,"noise"],
  "noir-click": [800,130,0.065,"triangle"], "finale-chime": [660,990,0.5,"sine"],
};

export function createShowcaseSfxEngine() {
  let context: AudioContext | undefined;
  let bus: GainNode | undefined;
  let muted = false;
  function unlock() {
    if (typeof AudioContext === "undefined") return;
    if (!context) {
      context = new AudioContext();
      bus = context.createGain();
      bus.gain.value = muted ? 0 : 0.09;
      bus.connect(context.destination);
    }
    if (context.state === "suspended") void context.resume().catch(() => {});
    return context;
  }
  function play(sound: Sound, reducedMotion: boolean) {
    if (!context || context.state !== "running" || !bus || muted || reducedMotion) return;
    const [start, end, duration, type] = sounds[sound];
    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(0.6,now+0.012);
    gain.gain.exponentialRampToValueAtTime(0.001,now+duration);
    gain.connect(bus);
    if (type === "noise") {
      const noise = context.createBufferSource();
      const buffer = context.createBuffer(1, Math.ceil(context.sampleRate*duration),context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
      noise.buffer = buffer;
      const band = context.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.setValueAtTime(start, now);
      band.frequency.exponentialRampToValueAtTime(end, now+duration);
      noise.connect(band).connect(gain);
      noise.start();
    } else {
      const tone = context.createOscillator();
      tone.type = type;
      tone.frequency.setValueAtTime(start, now);
      tone.frequency.exponentialRampToValueAtTime(end,now+duration);
      tone.connect(gain);
      tone.start();
      tone.stop(now+duration);
    }
  }
  return { unlock, play, setMuted(value: boolean) {
    muted = value;
    if (bus) bus.gain.value = muted ? 0 : 0.09;
  }, dispose() {
    bus?.disconnect();
    if (context) void context.close().catch(() => {});
    context = undefined;
    bus = undefined;
  } };
}
