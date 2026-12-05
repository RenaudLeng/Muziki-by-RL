// Generates short loopable WAV blobs in memory for pre-production audio playback
// without relying on external media servers.
const demoWavUrlCache = new Map<string, string>();

const DEMO_SYNTH_PROFILES: Record<string, {baseFreq: number; chordFreq: number; bpm: number}> = {
  'demo-afro-sunset': {baseFreq: 220, chordFreq: 277.18, bpm: 108},
  'demo-ndombolo-pulse': {baseFreq: 246.94, chordFreq: 311.13, bpm: 122},
  'demo-amapiano-bass': {baseFreq: 196, chordFreq: 246.94, bpm: 112},
  'demo-lounge-acoustic': {baseFreq: 174.61, chordFreq: 220, bpm: 92},
};

export function getDemoAudioObjectUrl(localTrackId: string): string | null {
  const profile = DEMO_SYNTH_PROFILES[localTrackId];
  if (!profile) return null;
  const cached = demoWavUrlCache.get(localTrackId);
  if (cached) return cached;

  const sampleRate = 22050;
  const durationSec = 10;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const beatSec = 60 / profile.bpm;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const beatPos = (t % beatSec) / beatSec;
    const envelope = Math.exp(-beatPos * 4.5) * 0.65 + 0.35;
    const step = Math.floor(t / beatSec) % 4;
    const freqMult = step === 0 ? 1 : step === 1 ? 1.122 : step === 2 ? 1.25 : 1.5;
    const tone1 = Math.sin(2 * Math.PI * profile.baseFreq * freqMult * t);
    const tone2 = Math.sin(2 * Math.PI * profile.chordFreq * t) * 0.45;
    const sub = Math.sin(2 * Math.PI * (profile.baseFreq / 2) * t) * 0.35;
    const sample = Math.max(-1, Math.min(1, (tone1 + tone2 + sub) * 0.22 * envelope));
    view.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }

  const blob = new Blob([buffer], {type: 'audio/wav'});
  const url = URL.createObjectURL(blob);
  demoWavUrlCache.set(localTrackId, url);
  return url;
}
