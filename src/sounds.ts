import * as Phaser from 'phaser';

interface Note {
  wave: OscillatorType;
  /** Pitch in Hz. */
  from: number;
  /** Pitch to slide to by the end of the note. Defaults to a steady pitch. */
  to?: number;
  /** Seconds after the sound is triggered. */
  at?: number;
  /** Length in seconds. */
  length: number;
  /** 0 to 1. */
  volume: number;
}

/** Synthesized placeholder effects. Replace with loaded audio when you have real sounds. */
const SOUNDS = {
  jump: [{ wave: 'square', from: 260, to: 620, length: 0.16, volume: 0.1 }],
  coin: [
    { wave: 'square', from: 988, length: 0.07, volume: 0.09 },
    { wave: 'square', from: 1319, at: 0.07, length: 0.25, volume: 0.09 },
  ],
  power: [
    // Rising steps while the player charges up, then a chord at the 0.9 s burst.
    { wave: 'square', from: 196, to: 294, length: 0.3, volume: 0.08 },
    { wave: 'square', from: 294, to: 440, at: 0.3, length: 0.3, volume: 0.08 },
    { wave: 'square', from: 440, to: 880, at: 0.6, length: 0.3, volume: 0.08 },
    { wave: 'sawtooth', from: 220, to: 40, at: 0.9, length: 0.5, volume: 0.14 },
    { wave: 'square', from: 523, at: 0.9, length: 0.6, volume: 0.06 },
    { wave: 'square', from: 659, at: 0.9, length: 0.6, volume: 0.06 },
    { wave: 'square', from: 1047, at: 0.9, length: 0.6, volume: 0.06 },
  ],
  fire: [{ wave: 'square', from: 900, to: 240, length: 0.1, volume: 0.08 }],
  burn: [{ wave: 'sawtooth', from: 340, to: 60, length: 0.2, volume: 0.12 }],
  stomp: [{ wave: 'triangle', from: 420, to: 70, length: 0.16, volume: 0.4 }],
  die: [
    { wave: 'square', from: 520, to: 390, length: 0.14, volume: 0.1 },
    { wave: 'square', from: 390, to: 90, at: 0.16, length: 0.55, volume: 0.1 },
  ],
  gameover: [
    { wave: 'triangle', from: 392, length: 0.25, volume: 0.3 },
    { wave: 'triangle', from: 330, at: 0.25, length: 0.25, volume: 0.3 },
    { wave: 'triangle', from: 262, at: 0.5, length: 0.25, volume: 0.3 },
    { wave: 'triangle', from: 196, at: 0.75, length: 0.7, volume: 0.3 },
  ],
  win: [
    { wave: 'square', from: 523, length: 0.13, volume: 0.09 },
    { wave: 'square', from: 659, at: 0.13, length: 0.13, volume: 0.09 },
    { wave: 'square', from: 784, at: 0.26, length: 0.13, volume: 0.09 },
    { wave: 'square', from: 1047, at: 0.39, length: 0.6, volume: 0.09 },
  ],
} satisfies Record<string, Note[]>;

export function playSound(scene: Phaser.Scene, name: keyof typeof SOUNDS): void {
  const manager = scene.sound;
  // Without Web Audio the game simply runs silently.
  if (!(manager instanceof Phaser.Sound.WebAudioSoundManager)) return;

  const { context, destination } = manager;
  const notes: Note[] = SOUNDS[name];
  for (const note of notes) {
    // The manager's output, so Phaser's mute and volume settings apply.
    playNote(context, destination, note, context.currentTime + (note.at ?? 0));
  }
}

/** Plays one note at the given audio clock time, ignoring the note's own `at`. */
export function playNote(
  context: AudioContext,
  destination: AudioNode,
  { wave, from, to = from, length, volume }: Note,
  start: number,
): void {
  const end = start + length;

  const osc = context.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, end);

  // Quick fade in and a decay to near silence, which avoids clicks.
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain).connect(destination);
  osc.start(start);
  osc.stop(end);
}
