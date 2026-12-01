/**
 * Shared synth voice: an optional detuned pair of oscillators through a
 * lowpass with an ADSR envelope and a reverb send. Every soundtrack note and
 * every interface sound is built from this one voice, which is what keeps the
 * arcade mix coherent instead of a pile of blips.
 */
export function playVoice(
  ctx: AudioContext,
  options: {
    frequency: number;
    duration: number;
    at?: number;
    type?: OscillatorType;
    volume?: number;
    cutoffHz?: number;
    endCutoffHz?: number;
    detuneCents?: number;
    attack?: number;
    release?: number;
    vibratoHz?: number;
    vibratoCents?: number;
    /** Dry output; defaults to the audio context destination. */
    dry?: AudioNode | null;
    /** Optional reverb/wet send. */
    send?: AudioNode | null;
  },
) {
  const {
    frequency,
    duration,
    at = 0,
    type = "triangle",
    volume = 0.06,
    cutoffHz = 3200,
    endCutoffHz,
    detuneCents = 0,
    attack = 0.008,
    release,
    vibratoHz,
    vibratoCents,
  } = options;
  if (!Number.isFinite(frequency) || frequency <= 0 || duration <= 0) return;
  const time = ctx.currentTime + at;
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoffHz, time);
  if (endCutoffHz && endCutoffHz > 40)
    filter.frequency.exponentialRampToValueAtTime(
      endCutoffHz,
      time + Math.max(0.04, duration * 0.85),
    );
  const tail = release ?? duration * 0.35;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(volume, time + attack);
  gain.gain.setValueAtTime(volume, time + Math.max(attack, duration - tail));
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration + tail);

  const oscillators: OscillatorNode[] = [];
  const makeOsc = (detune: number) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, time);
    if (detune) osc.detune.setValueAtTime(detune, time);
    if (vibratoHz && vibratoCents) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = vibratoHz;
      depth.gain.value = vibratoCents;
      lfo.connect(depth);
      depth.connect(osc.detune);
      lfo.start(time);
      lfo.stop(time + duration + tail + 0.02);
      lfo.onended = () => {
        lfo.disconnect();
        depth.disconnect();
      };
    }
    osc.connect(filter);
    osc.start(time);
    osc.stop(time + duration + tail + 0.02);
    oscillators.push(osc);
    return osc;
  };
  makeOsc(0);
  if (detuneCents) makeOsc(detuneCents);

  filter.connect(gain);
  if (options.dry !== null) gain.connect(options.dry ?? ctx.destination);

  const last = oscillators[oscillators.length - 1];
  last.onended = () => {
    for (const osc of oscillators) osc.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}

/** Filtered noise burst used for percussive texture (hats, hits, whooshes). */
export function playNoise(
  ctx: AudioContext,
  options: {
    duration: number;
    at?: number;
    volume?: number;
    type?: BiquadFilterType;
    cutoffHz?: number;
    endCutoffHz?: number;
    buffer?: AudioBuffer | null;
    dry?: AudioNode | null;
    send?: AudioNode | null;
  },
) {
  const {
    duration,
    at = 0,
    volume = 0.04,
    type = "highpass",
    cutoffHz = 6200,
    endCutoffHz,
    buffer,
  } = options;
  const time = ctx.currentTime + at;
  const source = ctx.createBufferSource();
  if (buffer) {
    source.buffer = buffer;
  } else {
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const data = ctx.createBuffer(1, frames, ctx.sampleRate);
    const channel = data.getChannelData(0);
    for (let i = 0; i < frames; i++)
      channel[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    source.buffer = data;
  }
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(cutoffHz, time);
  if (endCutoffHz && endCutoffHz > 40)
    filter.frequency.exponentialRampToValueAtTime(endCutoffHz, time + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(volume, time + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  source.connect(filter);
  filter.connect(gain);
  if (options.dry !== null) gain.connect(options.dry ?? ctx.destination);
  if (options.send) gain.connect(options.send);
  source.start(time);
  source.stop(time + duration + 0.02);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}
