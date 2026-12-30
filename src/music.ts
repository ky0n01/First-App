import * as Phaser from 'phaser';
import { playNote } from './sounds';

/** Eighth notes per minute, so twice the beats per minute. */
const STEPS_PER_MINUTE = 280;
const STEP = 60 / STEPS_PER_MINUTE;
const MELODY_VOLUME = 0.035;
const BASS_VOLUME = 0.1;
/** Notes are queued this many seconds early so uneven frames don't disturb the rhythm. */
const LOOKAHEAD = 0.2;

// One line per bar, one entry per step. A dot is a rest.
const MELODY = parseTune(`
  E5 .  G5 E5 C5 .  D5 E5
  A4 .  C5 E5 .  D5 C5 .
  F5 .  A5 F5 C5 .  F5 .
  D5 .  B4 D5 G5 .  .  .
  E5 .  G5 C6 .  G5 E5 .
  C5 E5 A5 .  G5 .  E5 .
  F5 E5 D5 .  A4 .  C5 .
  B4 .  D5 .  G4 .  .  .
`);
const BASS = parseTune(`
  C3 .  G3 .  C3 .  G3 .
  A2 .  E3 .  A2 .  E3 .
  F2 .  C3 .  F2 .  C3 .
  G2 .  D3 .  G2 .  D3 .
  C3 .  G3 .  C3 .  G3 .
  A2 .  E3 .  A2 .  E3 .
  F2 .  C3 .  F2 .  C3 .
  G2 .  D3 .  G2 .  B2 .
`);

/** Turns note names such as A4 into pitches in Hz. Rests become null. */
function parseTune(tune: string): (number | null)[] {
  const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return tune
    .trim()
    .split(/\s+/)
    .map((name) => {
      if (name === '.') return null;
      const fromA4 = semitones[name[0]] - 9 + (Number(name[1]) - 4) * 12;
      return 440 * 2 ** (fromA4 / 12);
    });
}

/** The looping background tune. Call update every frame while it should play. */
export class Music {
  private context?: AudioContext;
  private output?: GainNode;
  private step = 0;
  private nextTime = 0;

  constructor(scene: Phaser.Scene) {
    const manager = scene.sound;
    // Without Web Audio the game simply runs silently.
    if (!(manager instanceof Phaser.Sound.WebAudioSoundManager)) return;
    this.context = manager.context;
    this.output = this.context.createGain();
    // The manager's output, so Phaser's mute and volume settings apply.
    this.output.connect(manager.destination);
  }

  update(): void {
    const { context, output } = this;
    if (!context || !output) return;

    // After a long pause, carry on from now rather than rushing through missed notes.
    this.nextTime = Math.max(this.nextTime, context.currentTime);
    while (this.nextTime < context.currentTime + LOOKAHEAD) {
      const melody = MELODY[this.step];
      const bass = BASS[this.step];
      if (melody !== null) {
        playNote(
          context,
          output,
          { wave: 'square', from: melody, length: STEP * 1.5, volume: MELODY_VOLUME },
          this.nextTime,
        );
      }
      if (bass !== null) {
        playNote(
          context,
          output,
          { wave: 'triangle', from: bass, length: STEP * 1.8, volume: BASS_VOLUME },
          this.nextTime,
        );
      }
      this.step = (this.step + 1) % MELODY.length;
      this.nextTime += STEP;
    }
  }

  /** Ends the tune for good. Make a new Music to play it again. */
  stop(): void {
    const { context, output } = this;
    if (!context || !output) return;
    this.output = undefined;
    output.gain.setTargetAtTime(0, context.currentTime, 0.015);
    // Disconnecting also silences notes that are already queued.
    setTimeout(() => output.disconnect(), 100);
  }
}
