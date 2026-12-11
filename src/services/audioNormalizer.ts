import {SpotlightKind} from '../types/miziki';

let sharedAudioContext: AudioContext | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let sharedAnalyser: AnalyserNode | null = null;
let sharedMakeupGain: GainNode | null = null;
let frequencyDataBuffer: Uint8Array<ArrayBuffer> | null = null;
const attachedAudioElements = new WeakSet<HTMLAudioElement>();

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

export async function ensureAudioNormalizerActive(): Promise<boolean> {
  if (!sharedAudioContext) return false;
  if (sharedAudioContext.state === 'running') return true;
  if (sharedAudioContext.state === 'closed') return false;
  try {
    await sharedAudioContext.resume();
    return (sharedAudioContext.state as AudioContextState) === 'running';
  } catch {
    return false;
  }
}

/**
 * Routes local HTMLAudioElement decks through a gentle DynamicsCompressorNode +
 * AnalyserNode so disparate MP3 loudness levels are leveled cleanly and visualizers
 * react to real-time bass & frequency energy.
 */
export async function tryAttachAudioNormalizer(
  elements: Array<HTMLAudioElement | null | undefined>
): Promise<boolean> {
  const validElements = elements.filter((el): el is HTMLAudioElement => Boolean(el));
  if (validElements.length === 0) return false;

  const Ctor = getAudioContextCtor();
  if (!Ctor) return false;

  try {
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new Ctor();
      sharedCompressor = sharedAudioContext.createDynamicsCompressor();
      sharedCompressor.threshold.setValueAtTime(-18, sharedAudioContext.currentTime);
      sharedCompressor.knee.setValueAtTime(18, sharedAudioContext.currentTime);
      sharedCompressor.ratio.setValueAtTime(4, sharedAudioContext.currentTime);
      sharedCompressor.attack.setValueAtTime(0.003, sharedAudioContext.currentTime);
      sharedCompressor.release.setValueAtTime(0.25, sharedAudioContext.currentTime);

      sharedAnalyser = sharedAudioContext.createAnalyser();
      sharedAnalyser.fftSize = 128;
      sharedAnalyser.smoothingTimeConstant = 0.72;
      frequencyDataBuffer = new Uint8Array(new ArrayBuffer(sharedAnalyser.frequencyBinCount));

      sharedMakeupGain = sharedAudioContext.createGain();
      sharedMakeupGain.gain.setValueAtTime(1.12, sharedAudioContext.currentTime);

      sharedCompressor.connect(sharedAnalyser);
      sharedAnalyser.connect(sharedMakeupGain);
      sharedMakeupGain.connect(sharedAudioContext.destination);
    }

    if (sharedAudioContext.state !== 'running') {
      await sharedAudioContext.resume().catch(() => {});
    }

    if (sharedAudioContext.state !== 'running' || !sharedCompressor) {
      return false;
    }

    for (const el of validElements) {
      if (attachedAudioElements.has(el)) continue;
      const source = sharedAudioContext.createMediaElementSource(el);
      source.connect(sharedCompressor);
      attachedAudioElements.add(el);
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Samples live FFT spectrum data into `barCount` normalized values (0..1).
 * Returns `null` when no active audio stream is feeding the analyzer.
 */
export function getAudioFrequencyLevels(barCount: number): number[] | null {
  if (
    !sharedAnalyser ||
    !sharedAudioContext ||
    sharedAudioContext.state !== 'running' ||
    !frequencyDataBuffer ||
    barCount <= 0
  ) {
    return null;
  }

  sharedAnalyser.getByteFrequencyData(frequencyDataBuffer);
  const usableBins = Math.min(frequencyDataBuffer.length, 48);
  let totalEnergy = 0;
  for (let i = 0; i < usableBins; i++) {
    totalEnergy += frequencyDataBuffer[i];
  }
  const avg = totalEnergy / (usableBins * 255);
  if (avg < 0.015) return null;

  const levels = new Array<number>(barCount);
  for (let i = 0; i < barCount; i++) {
    const startRatio = i / barCount;
    const endRatio = (i + 1) / barCount;
    const startIdx = Math.floor(Math.pow(startRatio, 1.35) * usableBins);
    const endIdx = Math.max(startIdx + 1, Math.floor(Math.pow(endRatio, 1.35) * usableBins));
    let sum = 0;
    for (let j = startIdx; j < endIdx && j < usableBins; j++) {
      sum += frequencyDataBuffer[j];
    }
    const bandAvg = sum / (Math.max(1, endIdx - startIdx) * 255);
    levels[i] = Math.min(1, Math.max(0.16, bandAvg * 1.35));
  }
  return levels;
}

/**
 * Returns real-time low-frequency bass energy (0..1) when audio is actively flowing.
 */
export function getAudioBassEnergy(): number {
  if (
    !sharedAnalyser ||
    !sharedAudioContext ||
    sharedAudioContext.state !== 'running' ||
    !frequencyDataBuffer
  ) {
    return 0;
  }
  sharedAnalyser.getByteFrequencyData(frequencyDataBuffer);
  let sum = 0;
  const bassBins = Math.min(6, frequencyDataBuffer.length);
  for (let i = 0; i < bassBins; i++) {
    sum += frequencyDataBuffer[i];
  }
  return Math.min(1, sum / (bassBins * 255));
}

/**
 * Plays a warm celebratory chime when a Spotlight event appears on TV.
 */
export function playSpotlightChime(kind: SpotlightKind): void {
  try {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    const ctx = new Ctor();
    const now = ctx.currentTime;
    const notes =
      kind === 'birthday'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'vip'
        ? [440, 554.37, 659.25, 880]
        : kind === 'happy_hour'
        ? [587.33, 739.99, 880]
        : [523.25, 659.25, 783.99];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const start = now + idx * 0.11;
      const duration = idx === notes.length - 1 ? 0.55 : 0.22;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.085, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Ignore autoplay/AudioContext restrictions
  }
}
