import type { Mode, Phase } from "./engine";
import { ArcadeMusic, MUSIC_PATTERNS, noteFrequency } from "./music";
import { playNoise, playVoice } from "./synth";

export class ArcadeAudio {
  enabled = true;
  musicEnabled = true;
  private context: AudioContext | null = null;
  private music = new ArcadeMusic();
  private reverb: ConvolverNode | null = null;

  unlock() {
    if (!this.enabled && !this.musicEnabled) return;
    try {
      this.context ??= new AudioContext({ latencyHint: "interactive" });
      if (this.context.state === "suspended")
        void this.context.resume().catch(() => {});
      if (this.musicEnabled) this.music.start(this.context);
    } catch {
      /* Sound is optional when Web Audio is unavailable. */
    }
  }

  setSfxEnabled(value: boolean) {
    this.enabled = value;
    if (!this.enabled && !this.musicEnabled) this.music.stop();
  }

  setMusicEnabled(value: boolean) {
    this.musicEnabled = value;
    this.music.setEnabled(value);
    if (value && this.context) this.music.start(this.context);
  }

  setMode(mode: Mode) {
    this.music.setMode(mode, false);
  }

  /**
   * Switches the active soundtrack to `mode` from bar 1 and plays a mode-specific
   * musical preview flourish matching that mode's key, scale, and synth voice.
   */
  selectMode(mode: Mode) {
    this.unlock();
    this.music.setMode(mode, true);
    const ctx = this.context;
    if (!ctx || (!this.enabled && !this.musicEnabled) || ctx.state !== "running")
      return;

    const pattern = MUSIC_PATTERNS[mode];
    const spacing = mode === "easy" ? 0.068 : mode === "medium" ? 0.056 : 0.048;
    const noteLength = mode === "easy" ? 0.16 : mode === "medium" ? 0.12 : 0.13;

    pattern.previewNotes.forEach((noteName, index) => {
      const freq = noteFrequency(noteName);
      if (!freq) return;
      playVoice(ctx, {
        send: this.reverbSend(ctx),
        frequency: freq,
        duration: noteLength,
        at: index * spacing,
        type: pattern.leadWave,
        volume: mode === "easy" ? 0.045 : 0.032,
        cutoffHz: pattern.leadCutoffHz,
      });
      if (pattern.leadSubWave) {
        playVoice(ctx, {
          frequency: freq / 2,
          duration: noteLength * 0.9,
          at: index * spacing,
          type: pattern.leadSubWave,
          volume: 0.02,
          cutoffHz: pattern.leadCutoffHz * 0.8,
        });
      }
    });

    // Anchor the preview motif with the mode's root bass note.
    const bassRoot = pattern.bass[0];
    if (bassRoot) {
      playVoice(ctx, {
        frequency: noteFrequency(bassRoot),
        duration: 0.24,
        type: pattern.bassWave,
        volume: 0.045,
        cutoffHz: 1100,
      });
    }
  }

  setPhase(phase: Phase) {
    this.music.setPhase(phase);
  }

  setSuspended(hidden: boolean) {
    if (hidden) {
      this.music.stop();
      if (this.context && this.context.state === "running") {
        void this.context.suspend().catch(() => {});
      }
      return;
    }
    if (!this.enabled && !this.musicEnabled) return;
    if (this.context) {
      if (this.context.state === "suspended") {
        void this.context.resume().catch(() => {});
      }
      if (this.musicEnabled) this.music.start(this.context);
    }
  }

  /** A short, bright chime for rewards; used by the shop and achievements. */
  coin() {
    const ctx = this.context;
    if (!ctx || !this.enabled || ctx.state !== "running") return;
    [1046.5, 1318.5, 1568].forEach((freq, i) =>
      playVoice(ctx, {
        send: this.reverbSend(ctx),
        frequency: freq,
        duration: 0.13,
        at: i * 0.055,
        type: "triangle",
        volume: 0.045,
        cutoffHz: 5200,
      }),
    );
  }

  /** Warmer two-note flourish for unlocks and level-ups. */
  fanfare() {
    const ctx = this.context;
    if (!ctx || !this.enabled || ctx.state !== "running") return;
    [
      [523.25, 0],
      [659.25, 0.09],
      [783.99, 0.18],
      [1046.5, 0.27],
    ].forEach(([freq, at]) => {
      playVoice(ctx, {
        send: this.reverbSend(ctx),
        frequency: freq,
        duration: 0.42,
        at,
        type: "triangle",
        volume: 0.05,
        cutoffHz: 4200,
        detuneCents: 6,
      });
      playVoice(ctx, {
        frequency: freq / 2,
        duration: 0.36,
        at,
        type: "sine",
        volume: 0.03,
        cutoffHz: 1600,
      });
    });
  }

  play(
    event:
      | "start"
      | "eat"
      | "gold"
      | "wall"
      | "graceEnd"
      | "over"
      | "pause"
      | "resume"
      | "select"
      | "won",
  ) {
    const ctx = this.context;
    if (!ctx || !this.enabled || ctx.state !== "running") return;
    const send = this.reverbSend(ctx);
    switch (event) {
      case "start":
      case "resume":
        [392, 523.25, 659.25].forEach((freq, i) =>
          playVoice(ctx, { send,
            frequency: freq,
            duration: 0.16,
            at: i * 0.05,
            type: "triangle",
            volume: 0.05,
            cutoffHz: 3600,
            detuneCents: 5,
          }),
        );
        break;
      case "eat":
        playVoice(ctx, {
          frequency: 880,
          duration: 0.07,
          type: "triangle",
          volume: 0.055,
          cutoffHz: 4600,
        });
        playVoice(ctx, { send,
          frequency: 1318.5,
          duration: 0.13,
          at: 0.045,
          type: "sine",
          volume: 0.05,
          cutoffHz: 5600,
        });
        break;
      case "gold":
      case "won":
        [659.25, 830.6, 987.77, 1318.5].forEach((freq, i) => {
          playVoice(ctx, { send,
            frequency: freq,
            duration: 0.32,
            at: i * 0.06,
            type: "triangle",
            volume: 0.05,
            cutoffHz: 5000,
          });
          playVoice(ctx, {
            frequency: freq * 2,
            duration: 0.16,
            at: i * 0.06,
            type: "sine",
            volume: 0.016,
            cutoffHz: 7000,
          });
        });
        break;
      case "wall":
        playNoise(ctx, {
          duration: 0.16,
          volume: 0.05,
          cutoffHz: 1800,
          endCutoffHz: 220,
        });
        playVoice(ctx, {
          frequency: 196,
          duration: 0.15,
          type: "square",
          volume: 0.03,
          cutoffHz: 900,
          endCutoffHz: 90,
        });
        break;
      case "graceEnd":
        break;
      case "over":
        [392, 329.63, 261.63, 196].forEach((freq, i) =>
          playVoice(ctx, { send,
            frequency: freq,
            duration: 0.3,
            at: i * 0.12,
            type: "triangle",
            volume: 0.05,
            cutoffHz: 2400,
            endCutoffHz: 700,
          }),
        );
        break;
      case "pause":
        playVoice(ctx, {
          frequency: 440,
          duration: 0.1,
          type: "triangle",
          volume: 0.05,
          cutoffHz: 2600,
        });
        playVoice(ctx, {
          frequency: 330,
          duration: 0.13,
          at: 0.07,
          type: "triangle",
          volume: 0.05,
          cutoffHz: 2200,
        });
        break;
      case "select":
        playVoice(ctx, {
          frequency: 660,
          duration: 0.05,
          type: "triangle",
          volume: 0.035,
          cutoffHz: 4200,
        });
        break;
    }
  }

  dispose() {
    this.music.dispose();
    if (this.context) void this.context.close().catch(() => {});
    this.context = null;
    this.reverb = null;
  }

  /**
   * A tiny procedurally generated impulse response, so echoes cost nothing and
   * no audio files need to ship. Returns null if the node cannot be built.
   */
  private reverbSend(ctx: AudioContext): AudioNode | null {
    if (this.reverb) return this.reverb;
    try {
      const length = Math.floor(ctx.sampleRate * 0.9);
      const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i++) {
          const decay = Math.pow(1 - i / length, 2.6);
          data[i] = (Math.random() * 2 - 1) * decay * 0.55;
        }
      }
      const convolver = ctx.createConvolver();
      convolver.buffer = impulse;
      const wet = ctx.createGain();
      wet.gain.value = 0.16;
      convolver.connect(wet);
      wet.connect(ctx.destination);
      this.reverb = convolver;
      return convolver;
    } catch {
      return null;
    }
  }
}
