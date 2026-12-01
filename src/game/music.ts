import type { Mode, Phase } from "./engine";
import { playVoice } from "./synth";

type Note = string | null;

export type TrackId = "meadow" | "neon" | "overdrive";
export type GrooveStyle = "meadow" | "funk" | "boss";

export type MusicPattern = {
  trackId: TrackId;
  tempo: number;
  leadWave: OscillatorType;
  leadSubWave?: OscillatorType;
  leadDetuneCents?: number;
  leadCutoffHz: number;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  groove: GrooveStyle;
  previewNotes: readonly string[];
  lead: readonly Note[];
  leadB: readonly Note[];
  bass: readonly Note[];
  bassB: readonly Note[];
  arp: readonly Note[];
  arpB: readonly Note[];
  harmony: readonly Note[];
};

const SEMITONES: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

export function noteFrequency(note: string, transpose = 0) {
  const match = /^([A-G](?:#|b)?)(-?\d)$/.exec(note);
  if (!match) return 0;
  const semitone = SEMITONES[match[1]];
  if (semitone === undefined) return 0;
  const octave = Number.parseInt(match[2], 10);
  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69 + transpose) / 12);
}

export function phaseGain(phase: Phase) {
  switch (phase) {
    case "playing":
      return 0.19;
    case "ready":
      return 0.115;
    default:
      return 0.0001;
  }
}

/**
 * Three distinct original chiptune compositions — each mode has its own key,
 * scale, harmonic progression, synth timbre, bass groove, counter-melody, and
 * drum kit rather than merely speeding up the same pattern.
 */
export const MUSIC_PATTERNS: Record<Mode, MusicPattern> = {
  easy: {
    trackId: "meadow",
    tempo: 110,
    leadWave: "triangle",
    leadSubWave: "sine",
    leadDetuneCents: 4,
    leadCutoffHz: 2300,
    bassWave: "triangle",
    arpWave: "sine",
    groove: "meadow",
    previewNotes: ["C5", "E5", "G5", "B5", "D6"],
    // Warm C-major / F-Lydian pastoral melody (C -> Am)
    lead: [
      "E5", "G5", "A5", null, "G5", "E5", "C5", "D5",
      "E5", null, "C5", "A4", "C5", "D5", "E5", null,
    ],
    // Answering phrase (Fmaj7 -> G6)
    leadB: [
      "F5", "A5", "C6", null, "B5", "G5", "E5", null,
      "D5", "E5", "G5", "A5", "G5", null, "D5", null,
    ],
    bass: [
      "C3", null, "G2", null, "C3", null, "E3", null,
      "A2", null, "E2", null, "A2", "B2", "C3", null,
    ],
    bassB: [
      "F2", null, "C3", null, "F2", "G2", "A2", null,
      "G2", null, "D3", null, "G2", "A2", "B2", null,
    ],
    arp: [
      "C5", "E5", "G5", "B5", "G5", "E5", "C5", "E5",
      "A4", "C5", "E5", "G5", "E5", "C5", "A4", "C5",
    ],
    arpB: [
      "F4", "A4", "C5", "E5", "C5", "A4", "F4", "A4",
      "G4", "B4", "D5", "E5", "D5", "B4", "G4", "B4",
    ],
    harmony: [
      "C5", null, "E5", null, "C5", null, "G4", null,
      "A4", null, "E4", null, "A4", null, "C5", null,
    ],
  },
  medium: {
    trackId: "neon",
    tempo: 126,
    leadWave: "sawtooth",
    leadSubWave: "triangle",
    leadDetuneCents: 6,
    leadCutoffHz: 2650,
    bassWave: "triangle",
    arpWave: "triangle",
    groove: "funk",
    previewNotes: ["D5", "F5", "G5", "A5", "B5", "D6"],
    // Syncopated D-Dorian 16-bit synth-funk hook (Dm7 -> G9)
    lead: [
      "D5", null, "F5", "G5", null, "A5", "C6", "A5",
      "B5", null, "G5", "F5", "D5", "F5", "G5", null,
    ],
    // Dorian funk turnaround (Dm9 -> Cmaj7 -> A7)
    leadB: [
      "A5", null, "C6", "D6", null, "C6", "A5", "G5",
      "F5", "G5", "A5", null, "G5", "F5", "E5", null,
    ],
    bass: [
      "D2", "D3", null, "D2", "F2", null, "G2", "G#2",
      "A2", null, "G2", "G3", null, "G2", "A2", "C3",
    ],
    bassB: [
      "D2", "D3", null, "F2", "G2", null, "A2", "D3",
      "C2", "C3", null, "B2", "A2", null, "E2", "A2",
    ],
    arp: [
      "F4", "A4", null, "C5", "F4", "A4", "C5", null,
      "G4", "B4", null, "D5", "G4", "B4", "D5", "F5",
    ],
    arpB: [
      "F4", "A4", "C5", null, "E4", "G4", "B4", null,
      "E4", "G4", "C5", null, "C#4", "E4", "G4", "A4",
    ],
    harmony: [
      "A4", null, null, "Bb4", null, "F5", null, "E5",
      "D5", null, null, "B4", null, "A4", "B4", null,
    ],
  },
  hard: {
    trackId: "overdrive",
    tempo: 148,
    leadWave: "square",
    leadSubWave: "sawtooth",
    leadDetuneCents: 8,
    leadCutoffHz: 3400,
    bassWave: "sawtooth",
    arpWave: "square",
    groove: "boss",
    previewNotes: ["E5", "G5", "B5", "D#6", "E6"],
    // Dramatic E-Harmonic-Minor cyber boss theme (Em -> Cmaj7 -> B7)
    lead: [
      "E5", "G5", "B5", "E6", "D#6", "B5", "G5", "F#5",
      "G5", "A5", "B5", null, "C6", "B5", "A5", "G5",
    ],
    // Climactic neo-classical ascent (Am -> F#dim7 -> B7)
    leadB: [
      "A5", "C6", "E6", null, "D#6", "C6", "B5", "A5",
      "G5", "B5", "E6", "F#6", "D#6", null, "B5", null,
    ],
    bass: [
      "E2", "E3", "E2", "E3", "G2", "G3", "F#2", "F#3",
      "E2", "E3", "C2", "C3", "B1", "B2", "D#2", "B2",
    ],
    bassB: [
      "A1", "A2", "A1", "A2", "C2", "C3", "A1", "A2",
      "B1", "B2", "F#2", "B2", "D#2", "B2", "F#2", "D#2",
    ],
    arp: [
      "E5", "G5", "B5", "G5", "E5", "B5", "G5", "E5",
      "C5", "E5", "G5", "E5", "D#5", "F#5", "B5", "F#5",
    ],
    arpB: [
      "A4", "C5", "E5", "A5", "E5", "C5", "A4", "C5",
      "B4", "D#5", "F#5", "B5", "F#5", "D#5", "B4", "D#5",
    ],
    harmony: [
      "B4", null, "E5", "G5", "F#5", null, "E5", "D#5",
      "E5", null, "G5", null, "A5", "G5", "F#5", "D#5",
    ],
  },
};

/**
 * Look-ahead Web Audio chiptune synthesizer & sequencer.
 * Generates three distinct multi-voice soundtracks locally from oscillators,
 * resonant filters, and shaped noise with zero external audio files or network
 * requests.
 */
export class ArcadeMusic {
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private reverb: ConvolverNode | null = null;
  private master: DynamicsCompressorNode | null = null;
  private timer: number | null = null;
  private enabled = true;
  private mode: Mode = "easy";
  private phase: Phase = "ready";
  private step = 0;
  private nextTime = 0;
  private previewUntil = 0;

  start(context: AudioContext) {
    if (!this.enabled) return;
    this.context = context;
    if (!this.gain) {
      this.gain = context.createGain();
      this.gain.gain.value = 0;
      // A gentle bus compressor keeps the percussion from clipping the mix
      // when the volume ramps up on level transitions.
      this.master = context.createDynamicsCompressor();
      this.master.threshold.value = -18;
      this.master.knee.value = 22;
      this.master.ratio.value = 3.2;
      this.master.attack.value = 0.006;
      this.master.release.value = 0.22;
      this.gain.connect(this.master);
      this.master.connect(context.destination);
      this.reverb = this.buildReverb(context);
    }
    if (this.timer === null) {
      this.applyGain();
      this.nextTime = context.currentTime + 0.05;
      this.timer = window.setInterval(() => this.schedule(), 25);
    }
  }

  setEnabled(value: boolean) {
    this.enabled = value;
    if (!value) {
      this.stop();
      return;
    }
    if (this.context) this.start(this.context);
  }

  setMode(mode: Mode, preview = false) {
    const changed = this.mode !== mode;
    this.mode = mode;
    if (changed || preview) {
      // Restart cleanly at bar 1 beat 1 so the player immediately hears the
      // selected mode's melody, harmony, timbre, and groove.
      this.step = 0;
      if (this.context) {
        if (preview) {
          this.previewUntil = this.context.currentTime + 2.8;
        }
        this.nextTime = Math.min(
          Math.max(this.nextTime, this.context.currentTime + 0.03),
          this.context.currentTime + 0.06,
        );
        this.applyGain();
      }
    }
  }

  setPhase(phase: Phase) {
    this.phase = phase;
    this.applyGain();
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    if (this.gain && this.context) {
      const now = this.context.currentTime;
      this.gain.gain.cancelScheduledValues(now);
      this.gain.gain.setTargetAtTime(0.0001, now, 0.025);
    }
  }

  dispose() {
    this.stop();
    this.gain?.disconnect();
    this.reverb?.disconnect();
    this.master?.disconnect();
    this.gain = null;
    this.reverb = null;
    this.master = null;
    this.context = null;
    this.noise = null;
  }

  /** Small procedural room so the soundtrack breathes without audio files. */
  private buildReverb(context: AudioContext): ConvolverNode | null {
    try {
      const seconds = 1.5;
      const length = Math.floor(context.sampleRate * seconds);
      const impulse = context.createBuffer(2, length, context.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i++) {
          const decay = Math.pow(1 - i / length, 2.2);
          data[i] = (Math.random() * 2 - 1) * decay * 0.6;
        }
      }
      const convolver = context.createConvolver();
      convolver.buffer = impulse;
      const wet = context.createGain();
      wet.gain.value = 0.13;
      convolver.connect(wet);
      if (this.gain) wet.connect(this.gain);
      return convolver;
    } catch {
      return null;
    }
  }

  private applyGain() {
    if (!this.gain || !this.context) return;
    const now = this.context.currentTime;
    let target = this.enabled ? phaseGain(this.phase) : 0.0001;
    if (
      this.enabled &&
      this.phase === "ready" &&
      this.previewUntil > now
    ) {
      target = 0.145;
    }
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setTargetAtTime(target, now, 0.055);
  }

  private schedule() {
    const context = this.context;
    const gain = this.gain;
    if (
      !context ||
      !gain ||
      !this.enabled ||
      context.state !== "running" ||
      this.phase === "paused" ||
      this.phase === "over" ||
      this.phase === "won"
    )
      return;
    if (
      this.phase === "ready" &&
      this.previewUntil > 0 &&
      context.currentTime >= this.previewUntil
    ) {
      this.previewUntil = 0;
      this.applyGain();
    }
    // Avoid a burst of catch-up notes after a pause or suspended tab.
    if (this.nextTime < context.currentTime - 0.2)
      this.nextTime = context.currentTime + 0.03;
    const pattern = MUSIC_PATTERNS[this.mode];
    const stepDuration = 60 / pattern.tempo / 4;
    while (this.nextTime < context.currentTime + 0.14) {
      this.scheduleStep(
        context,
        gain,
        pattern,
        this.step,
        this.nextTime,
        stepDuration,
      );
      this.nextTime += stepDuration;
      this.step = (this.step + 1) % 64;
    }
  }

  private scheduleStep(
    context: AudioContext,
    gain: GainNode,
    pattern: MusicPattern,
    step: number,
    at: number,
    duration: number,
  ) {
    const index = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const usePhraseB = bar === 1 || bar === 3;
    const isPlaying = this.phase === "playing";
    const filterScale = isPlaying ? 1 : 0.72;

    const lead = (usePhraseB ? pattern.leadB : pattern.lead)[index];
    const bass = (usePhraseB ? pattern.bassB : pattern.bass)[index];
    const arp = (usePhraseB ? pattern.arpB : pattern.arp)[index];
    const harmony = pattern.harmony[index];

    if (lead) {
      const freq = noteFrequency(lead);
      const leadDuration =
        pattern.groove === "meadow"
          ? duration * 0.95
          : pattern.groove === "funk"
            ? duration * 0.76
            : duration * 0.84;
      this.voice(
        context,
        gain,
        at,
        leadDuration,
        freq,
        pattern.leadWave,
        isPlaying ? 0.145 : 0.13,
        pattern.leadCutoffHz * filterScale,
        pattern.groove === "funk" ? pattern.leadCutoffHz * 0.36 : undefined,
      );
      if (pattern.leadSubWave) {
        this.voice(
          context,
          gain,
          at,
          leadDuration * 0.9,
          freq,
          pattern.leadSubWave,
          isPlaying ? 0.055 : 0.045,
          pattern.leadCutoffHz * filterScale,
          undefined,
          pattern.leadDetuneCents ?? 0,
        );
      }
    }

    if (bass) {
      const bassFreq = noteFrequency(bass);
      const bassDuration =
        pattern.groove === "boss"
          ? duration * 0.9
          : pattern.groove === "funk"
            ? duration * 1.15
            : duration * 1.75;
      this.voice(
        context,
        gain,
        at,
        bassDuration,
        bassFreq,
        pattern.bassWave,
        pattern.groove === "boss" ? 0.105 : 0.135,
        pattern.groove === "boss" ? 950 : 1200,
      );
    }

    if (harmony) {
      this.voice(
        context,
        gain,
        at,
        duration * 1.1,
        noteFrequency(harmony),
        "triangle",
        isPlaying ? 0.055 : 0.04,
        1800 * filterScale,
      );
    }

    if (arp) {
      const arpOctave = pattern.groove === "meadow" ? 1 : 1;
      this.voice(
        context,
        gain,
        at,
        duration * 0.52,
        noteFrequency(arp) * arpOctave,
        pattern.arpWave,
        isPlaying ? 0.048 : 0.032,
        2400 * filterScale,
      );
    }

    this.schedulePercussion(context, gain, pattern.groove, index, at, isPlaying);
  }

  /**
   * Thin adapter so the arrangement code reads like the score: every note goes
   * through the shared voice, which adds detune, ADSR, and a touch of room.
   */
  private voice(
    context: AudioContext,
    _output: GainNode,
    at: number,
    duration: number,
    frequency: number,
    type: OscillatorType,
    volume: number,
    cutoffHz: number,
    endCutoffHz?: number,
    detuneCents = 0,
  ) {
    playVoice(context, {
      dry: this.gain,
      send: this.reverb,
      frequency,
      duration,
      at: Math.max(0, at - context.currentTime),
      type,
      volume,
      cutoffHz,
      endCutoffHz,
      detuneCents,
    });
  }

  private schedulePercussion(
    context: AudioContext,
    gain: GainNode,
    groove: GrooveStyle,
    index: number,
    at: number,
    isPlaying: boolean,
  ) {
    if (!isPlaying) {
      // Subtle characterful pulse on the title screen so each mode's rhythm
      // signature is audible when previewing Easy / Medium / Hard.
      if (groove === "meadow" && (index === 4 || index === 12)) {
        this.noiseHit(context, gain, at, 0.03, 0.014, "bandpass", 2400);
      } else if (groove === "funk" && index % 4 === 2) {
        this.noiseHit(context, gain, at, 0.04, 0.018, "highpass", 5800);
      } else if (groove === "boss" && index % 2 === 0) {
        this.noiseHit(context, gain, at, 0.025, 0.016, "highpass", 6600);
      }
      return;
    }

    if (groove === "meadow") {
      if (index === 0 || index === 10) {
        this.drumKick(context, gain, at, 112, 46, 0.105);
      }
      if (index === 4 || index === 12) {
        this.noiseHit(context, gain, at, 0.065, 0.038, "bandpass", 2100);
      }
      if (index % 4 === 2) {
        this.noiseHit(context, gain, at, 0.03, 0.018, "highpass", 6400);
      }
      return;
    }

    if (groove === "funk") {
      if (index === 0 || index === 6 || index === 10) {
        this.drumKick(context, gain, at, 138, 44, 0.125);
      }
      if (index === 4 || index === 12) {
        this.noiseHit(context, gain, at, 0.09, 0.058, "bandpass", 1750);
      } else if (index === 7 || index === 15) {
        this.noiseHit(context, gain, at, 0.04, 0.022, "bandpass", 2200);
      }
      if (index % 2 === 0) {
        this.noiseHit(
          context,
          gain,
          at,
          index % 4 === 2 ? 0.055 : 0.028,
          index % 4 === 2 ? 0.028 : 0.018,
          "highpass",
          5900,
        );
      }
      return;
    }

    // "boss" overdrive groove
    if (index === 0 || index === 3 || index === 8 || index === 10) {
      this.drumKick(context, gain, at, 150, 42, 0.135);
    }
    if (index === 4 || index === 12) {
      this.noiseHit(context, gain, at, 0.095, 0.065, "bandpass", 1650);
    }
    this.noiseHit(
      context,
      gain,
      at,
      index % 2 === 0 ? 0.032 : 0.02,
      index % 2 === 0 ? 0.025 : 0.014,
      "highpass",
      6800,
    );
  }

  private drumKick(
    context: AudioContext,
    output: GainNode,
    at: number,
    startFreq: number,
    endFreq: number,
    volume: number,
  ) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(startFreq, at);
    oscillator.frequency.exponentialRampToValueAtTime(endFreq, at + 0.11);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + 0.006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    oscillator.connect(envelope);
    envelope.connect(output);
    oscillator.start(at);
    oscillator.stop(at + 0.14);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
  }

  private noiseHit(
    context: AudioContext,
    output: GainNode,
    at: number,
    duration: number,
    volume: number,
    filterType: BiquadFilterType,
    frequency: number,
  ) {
    if (!this.noise) {
      const length = Math.ceil(context.sampleRate * 0.12);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i++)
        samples[i] = (Math.random() * 2 - 1) * (1 - i / length);
      this.noise = buffer;
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = this.noise;
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, at);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(output);
    source.start(at);
    source.stop(at + duration + 0.01);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      envelope.disconnect();
    };
  }
}
