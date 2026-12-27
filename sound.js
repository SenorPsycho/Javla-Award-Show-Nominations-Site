// All sound is made here with Web Audio: an original synth loop plus the show's effects.
// Browsers keep a page silent until the first click or key press, so it starts then.
const sound = (() => {
  const button = document.getElementById("soundBtn");
  let audio, master, music, effects, hiss;
  let muted = false;

  function setUp() {
    audio = new AudioContext();
    const limiter = audio.createDynamicsCompressor();
    master = audio.createGain();
    music = audio.createGain();
    effects = audio.createGain();
    music.gain.value = 0.55;
    master.gain.value = 0.85;
    music.connect(master);
    effects.connect(master);
    master.connect(limiter).connect(audio.destination);
    hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    audio.onstatechange = label;
  }
  const playing = () => !!audio && audio.state === "running" && !muted;
  function label() {
    button.textContent = playing() ? "Sound on" : "Sound off";
    button.setAttribute("aria-pressed", playing());
    if (audio?.state === "running" && !timer) {
      nextAt = audio.currentTime + 0.06;
      timer = setInterval(schedule, 100);
      schedule();
    }
  }
  function start() {
    if (!audio) setUp();
    if (audio.state !== "running") audio.resume().then(label, () => {});
  }

  function envelope(out, at, length, volume, attack = 0.004) {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(out);
    return gain;
  }
  function tone(out, at, { freq, to = freq, length, volume, type = "sawtooth", cutoff, attack, detune = 0 }) {
    const osc = audio.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(freq, at);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.6);
    let end = envelope(out, at, length, volume, attack);
    if (cutoff) {
      const low = audio.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.setValueAtTime(cutoff, at);
      low.connect(end);
      end = low;
    }
    osc.connect(end);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }
  function noise(out, at, { length, volume, type, from, to = from, q = 1 }) {
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    source.buffer = hiss;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    source.connect(filter).connect(envelope(out, at, length, volume));
    source.start(at, Math.random());
    source.stop(at + length + 0.02);
  }

  // ---------- Music: four bars, 96 beats a minute ----------
  const STEP = 60 / 96 / 4;
  const BARS = [
    { bass: 55, chord: [220, 261.6, 329.6, 493.9] },
    { bass: 43.65, chord: [220, 261.6, 349.2, 392] },
    { bass: 65.41, chord: [196, 261.6, 329.6, 493.9] },
    { bass: 49, chord: [196, 246.9, 293.7, 440] }
  ];
  const RIFF = [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 3, 1, 2, 3, 1, 2];
  let timer, step = 0, nextAt = 0;
  // Planned over a second ahead, so a slowed background tab doesn't stutter.
  function schedule() {
    if (nextAt < audio.currentTime) nextAt = audio.currentTime + 0.06;
    for (; nextAt < audio.currentTime + 1.3; nextAt += STEP, step++) {
      const { bass, chord } = BARS[Math.floor(step / 16) % 4];
      const s = step % 16;
      if (s === 0) for (const freq of chord) for (const detune of [-7, 7])
        tone(music, nextAt, { freq, detune, length: STEP * 17, volume: 0.045, cutoff: 1100, attack: 0.25 });
      if (s % 2 === 0) tone(music, nextAt, { freq: bass * (s % 8 === 6 ? 4 : 2), length: STEP * 1.9, volume: 0.3, cutoff: 520 });
      if (s % 4 === 0) tone(music, nextAt, { freq: 150, to: 45, length: 0.28, volume: 0.75, type: "sine" });
      if (s % 8 === 4) noise(music, nextAt, { length: 0.22, volume: 0.32, type: "bandpass", from: 1900, to: 1200 });
      if (s % 4 === 2) noise(music, nextAt, { length: 0.06, volume: 0.14, type: "highpass", from: 8000 });
      tone(music, nextAt, { freq: chord[RIFF[s]] * 2, length: 0.3, volume: 0.06, type: "triangle" });
    }
  }
  function duck(seconds) {
    const { gain } = music;
    const t = audio.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(0.12, t, 0.08);
    gain.setTargetAtTime(0.55, t + seconds, 0.5);
  }

  // ---------- Effects ----------
  // The very first click may land before the audio is running; its sound is queued and plays as it starts.
  const effect = (play) => () => { if (audio && !muted) play(effects, audio.currentTime + 0.005); };

  button.addEventListener("click", () => {
    if (!audio || audio.state !== "running") { muted = false; start(); }
    else muted = !muted;
    master.gain.setTargetAtTime(muted ? 0 : 0.85, audio.currentTime, 0.02);
    label();
  });
  const firstUse = (event) => {
    if (button.contains(event.target)) return; // the button handles itself
    if (!muted) start();
    if (audio) for (const type of ["click", "keydown"]) removeEventListener(type, firstUse, true);
  };
  for (const type of ["click", "keydown"]) addEventListener(type, firstUse, true);
  label();

  return {
    blip: effect((out, t) => tone(out, t, { freq: 880, length: 0.07, volume: 0.12, type: "square" })),
    shot: effect((out, t) => {
      noise(out, t, { length: 0.24, volume: 0.8, type: "lowpass", from: 6000, to: 180 });
      tone(out, t, { freq: 130, to: 50, length: 0.16, volume: 0.6, type: "sine" });
    }),
    screech: effect((out, t) => {
      noise(out, t, { length: 1.4, volume: 1.6, type: "bandpass", from: 1500, to: 850, q: 7 });
      noise(out, t, { length: 1.2, volume: 0.9, type: "bandpass", from: 2300, to: 1300, q: 7 });
      tone(out, t, { freq: 70, to: 150, length: 1.3, volume: 0.3, cutoff: 500 });
    }),
    fanfare: effect((out, t) => {
      duck(2.6);
      [110, 110, 130.8, 146.8].forEach((freq, i) => tone(out, t + i * 0.17, { freq, length: 0.24, volume: 0.35, cutoff: 1600 }));
      [110, 220, 329.6, 440, 523.3].forEach((freq) => tone(out, t + 0.7, { freq, length: 2, volume: 0.15, cutoff: 2600 }));
    }),
    duck: effect(() => duck(6))
  };
})();
