let sharedAudioContext: AudioContext | null = null;
let sharedCompressor: DynamicsCompressorNode | null = null;
let sharedMakeupGain: GainNode | null = null;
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
 * Routes local HTMLAudioElement decks through a gentle DynamicsCompressorNode so
 * disparate MP3 loudness levels are leveled cleanly before hitting Bluetooth/bar speakers.
 * Only attaches MediaElementAudioSourceNode once the AudioContext is actively running,
 * guaranteeing playback is never silenced by an autoplay-suspended context.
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

      sharedMakeupGain = sharedAudioContext.createGain();
      sharedMakeupGain.gain.setValueAtTime(1.12, sharedAudioContext.currentTime);

      sharedCompressor.connect(sharedMakeupGain);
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
