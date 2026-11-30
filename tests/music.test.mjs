import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSync } from "esbuild";

const bundle = buildSync({
  entryPoints: ["src/game/music.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
});
const { MUSIC_PATTERNS, noteFrequency, phaseGain } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

function semitoneContour(notes) {
  const freqs = notes.filter(Boolean).map((n) => noteFrequency(n));
  const steps = [];
  for (let i = 1; i < freqs.length; i++) {
    steps.push(Math.round(12 * Math.log2(freqs[i] / freqs[i - 1])));
  }
  return steps.join(",");
}

test("note conversion handles sharps, flats, octaves, and invalid input", () => {
  assert.ok(Math.abs(noteFrequency("A4") - 440) < 0.001);
  assert.ok(Math.abs(noteFrequency("C4") - 261.626) < 0.01);
  assert.ok(Math.abs(noteFrequency("F#5") - 739.989) < 0.01);
  assert.ok(Math.abs(noteFrequency("Bb4") - noteFrequency("A#4")) < 0.001);
  assert.ok(Math.abs(noteFrequency("Eb5") - noteFrequency("D#5")) < 0.001);
  assert.ok(Math.abs(noteFrequency("A3") - 220) < 0.001);
  assert.equal(noteFrequency("H4"), 0);
  assert.equal(noteFrequency("nonsense"), 0);
});

test("each difficulty has a distinct multi-phrase chiptune composition, synth timbre, groove, and preview motif", () => {
  const modes = Object.keys(MUSIC_PATTERNS);
  assert.deepEqual(modes, ["easy", "medium", "hard"]);
  const tempos = [];
  const trackIds = new Set();
  const grooves = new Set();
  const leadWaves = new Set();
  const contours = new Set();

  for (const mode of modes) {
    const pattern = MUSIC_PATTERNS[mode];
    tempos.push(pattern.tempo);
    trackIds.add(pattern.trackId);
    grooves.add(pattern.groove);
    leadWaves.add(pattern.leadWave);
    contours.add(semitoneContour(pattern.lead));

    assert.equal(pattern.lead.length, 16);
    assert.equal(pattern.leadB.length, 16);
    assert.equal(pattern.bass.length, 16);
    assert.equal(pattern.bassB.length, 16);
    assert.equal(pattern.arp.length, 16);
    assert.equal(pattern.arpB.length, 16);
    assert.equal(pattern.harmony.length, 16);
    assert.ok(pattern.previewNotes.length >= 4);

    assert.ok(pattern.lead.filter(Boolean).length >= 8);
    assert.ok(pattern.leadB.filter(Boolean).length >= 8);
    assert.ok(pattern.bass.filter(Boolean).length >= 6);
    assert.ok(pattern.arp.filter(Boolean).length >= 8);
    assert.notDeepEqual(pattern.lead, pattern.leadB);

    for (const note of [
      ...pattern.lead,
      ...pattern.leadB,
      ...pattern.bass,
      ...pattern.bassB,
      ...pattern.arp,
      ...pattern.arpB,
      ...pattern.harmony,
      ...pattern.previewNotes,
    ]) {
      if (note) assert.ok(noteFrequency(note) > 0, `invalid note ${note}`);
    }
  }

  assert.ok(tempos[0] < tempos[1] && tempos[1] < tempos[2]);
  assert.equal(trackIds.size, 3, "each mode must have its own track ID");
  assert.equal(grooves.size, 3, "each mode must have its own percussion groove");
  assert.equal(leadWaves.size, 3, "each mode must have its own synth lead waveform");
  assert.equal(
    contours.size,
    3,
    "modes must have genuinely different melodies, not just transposed speed changes",
  );
});

test("music mixing is loudest in play, audible on the title, silent otherwise", () => {
  assert.ok(phaseGain("playing") > phaseGain("ready"));
  assert.ok(phaseGain("ready") > phaseGain("paused"));
  assert.equal(phaseGain("paused"), phaseGain("over"));
  assert.equal(phaseGain("over"), phaseGain("won"));
});
