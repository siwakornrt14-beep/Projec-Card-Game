import { Howl } from 'howler';

export type SoundName =
  | 'card-play'
  | 'spell-cast'
  | 'card-draw'
  | 'card-flip'
  | 'deck-square-up'
  | 'card-hover'
  | 'card-invalid-drop'
  | 'not-enough-mana'
  | 'turn-timer-tick'
  | 'menu-click'
  | 'attack'
  | 'damage'
  | 'quiz-start'
  | 'quiz-correct'
  | 'quiz-wrong'
  | 'turn-start'
  | 'victory'
  | 'defeat';

const SOUND_FILES: Partial<Record<SoundName, string>> = {
  'card-play': '/sounds/card-flip-1.wav',
  'spell-cast': '/sounds/card-flip-1.wav',
  'card-draw': '/sounds/card-draw-1.wav',
  'card-flip': '/sounds/card-flip-1.wav',
  'turn-start': '/sounds/card-draw-1.wav',
  'deck-square-up': '/sounds/deck-square-up.wav',
  'card-hover': '/sounds/card-hover.wav',
  'card-invalid-drop': '/sounds/card-invalid-drop.wav',
  'not-enough-mana': '/sounds/not-enough-mana.wav',
  'turn-timer-tick': '/sounds/turn-timer-tick.wav',
  'menu-click': '/sounds/menu-click.wav',
};

const SOUND_VOLUMES: Partial<Record<SoundName, number>> = {
  'card-hover': 0.35,
  'turn-timer-tick': 0.55,
};

const SOUND_COOLDOWNS_MS: Partial<Record<SoundName, number>> = {
  'card-hover': 100,
};

const howlCache: Record<string, Howl> = {};
const missingSrcs = new Set<string>();
const lastPlayedAt: Partial<Record<SoundName, number>> = {};
let muted = false;

export function setSoundMuted(isMuted: boolean) {
  muted = isMuted;
}

export function isSoundMuted(): boolean {
  return muted;
}

function playFallbackTone(name: SoundName) {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.close().catch(() => {});
      return;
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    const freqMap: Partial<Record<SoundName, [number, number, OscillatorType]>> = {
      'card-play': [330, 0.12, 'triangle'],
      'spell-cast': [520, 0.22, 'sine'],
      'attack': [180, 0.14, 'sawtooth'],
      'damage': [120, 0.2, 'square'],
      'quiz-start': [660, 0.18, 'sine'],
      'quiz-correct': [880, 0.25, 'triangle'],
      'quiz-wrong': [160, 0.3, 'sawtooth'],
      'turn-start': [440, 0.15, 'sine'],
      'victory': [784, 0.4, 'triangle'],
      'defeat': [140, 0.45, 'sawtooth'],
    };
    const [freq, dur, type] = freqMap[name] ?? [400, 0.1, 'sine'];
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.start(now);
    osc.stop(now + dur);
  } catch {
    // Ignore audio context errors
  }
}

export function playSound(name: SoundName) {
  if (typeof window === 'undefined' || muted) return;

  const cooldown = SOUND_COOLDOWNS_MS[name];
  if (cooldown) {
    const now = Date.now();
    if (now - (lastPlayedAt[name] ?? 0) < cooldown) return;
    lastPlayedAt[name] = now;
  }

  const src = SOUND_FILES[name];
  if (!src || missingSrcs.has(src)) {
    playFallbackTone(name);
    return;
  }

  try {
    let howl = howlCache[src];
    if (!howl) {
      howl = new Howl({
        src: [src],
        volume: SOUND_VOLUMES[name] ?? 0.6,
        onloaderror: () => {
          missingSrcs.add(src);
          playFallbackTone(name);
        },
        onplayerror: () => {
          playFallbackTone(name);
        },
      });
      howlCache[src] = howl;
    } else {
      howl.volume(SOUND_VOLUMES[name] ?? 0.6);
    }
    howl.play();
  } catch {
    // Ignore autoplay/headless audio errors cleanly
  }
}
