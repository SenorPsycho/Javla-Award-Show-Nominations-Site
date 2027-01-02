// All sound is made here with Web Audio: an original darksynth track plus the show's effects.
// Browsers keep a page silent until the first click or key press, so it starts then.
const sound = (() => {
  const SAVED = "javla-sound";
  const buttons = { music: document.getElementById("musicBtn"), effects: document.getElementById("effectsBtn") };
  const NAMES = { music: "Music", effects: "Effects" };
  const on = { music: true, effects: true }; // what this person wants to hear
  const musicLevel = () => (on.music ? MUSIC : 0);
  try { Object.assign(on, JSON.parse(localStorage.getItem(SAVED))); } catch { /* start with both on */ }
  const MUSIC = 0.15, EFFECTS = 0.05; // both stay far in the background, so people can talk over them
  const effectsLevel = () => (on.effects ? EFFECTS : 0);
  let audio, master, music, musicOut, effects, hiss, synths, bassIn, echo, room;
  const STEP = 60 / 126 / 4; // one sixteenth note, in seconds

  function setUp() {
    audio = new AudioContext();
    const limiter = audio.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 8;
    limiter.ratio.value = 10;
    master = audio.createGain();
    music = audio.createGain();
    effects = audio.createGain();
    music.gain.value = 0.55;
    master.gain.value = 0.85;
    musicOut = audio.createGain(); // apart from the music's own level, which dips under loud effects
    musicOut.gain.value = musicLevel();
    effects.gain.value = effectsLevel();
    music.connect(musicOut).connect(master);
    effects.connect(master);
    master.connect(limiter).connect(audio.destination);
    hiss = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // Synths go through one volume that dips on every kick, which gives the track its pump.
    synths = audio.createGain();
    synths.connect(music);
    bassIn = audio.createWaveShaper();
    bassIn.curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 3.2));
    bassIn.oversample = "2x";
    const bassLevel = audio.createGain();
    bassLevel.gain.value = 0.38;
    bassIn.connect(bassLevel).connect(synths);
    echo = audio.createDelay(1);
    echo.delayTime.value = STEP * 3;
    const feedback = audio.createGain();
    feedback.gain.value = 0.38;
    echo.connect(feedback).connect(echo);
    echo.connect(synths);
    room = audio.createConvolver();
    const tail = audio.createBuffer(2, audio.sampleRate * 1.1, audio.sampleRate);
    for (const side of [0, 1]) {
      const wave = tail.getChannelData(side);
      for (let i = 0; i < wave.length; i++) wave[i] = (Math.random() * 2 - 1) * (1 - i / wave.length) ** 3;
    }
    room.buffer = tail;
    const wet = audio.createGain();
    wet.gain.value = 0.35;
    room.connect(wet).connect(music);
    audio.onstatechange = label;
  }
  function label() {
    for (const kind in buttons) {
      const heard = audio?.state === "running" && on[kind];
      buttons[kind].textContent = `${NAMES[kind]} ${heard ? "on" : "off"}`;
      buttons[kind].setAttribute("aria-pressed", heard);
    }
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
  function tone(out, at, { freq, to = freq, length, volume, type = "sawtooth", cutoff, cutoffTo, q = 1, attack, detune = 0 }) {
    const osc = audio.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(freq, at);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.6);
    let end = envelope(out, at, length, volume, attack);
    if (cutoff) {
      const low = audio.createBiquadFilter();
      low.type = "lowpass";
      low.Q.value = q;
      low.frequency.setValueAtTime(cutoff, at);
      if (cutoffTo) low.frequency.exponentialRampToValueAtTime(cutoffTo, at + length * 0.8);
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

  // One chip landing on another: a soft, dull clack. Kept low, because anything
  // sharp around 3 kHz hurts when dozens of them land together.
  function clack(out, at, volume) {
    const pitch = 620 + Math.random() * 330;
    noise(out, at, { length: 0.03, volume: volume * 0.5, type: "lowpass", from: 1500, to: 500 });
    tone(out, at, { freq: pitch, to: pitch * 0.8, length: 0.06, volume: volume * 0.55, type: "sine", attack: 0.003 });
    tone(out, at, { freq: pitch * 1.7, length: 0.035, volume: volume * 0.2, type: "sine", attack: 0.003 });
  }

  // ---------- Music: 24 bars in E minor, 126 beats a minute ----------
  const note = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note number to pitch
  const ROOTS = [28, 28, 31, 29, 28, 28, 24, 26]; // E E G F, E E C D
  const BASS = [0, 0, null, 0, 12, null, 0, 0, null, 0, 12, 0, null, 0, 10, 12];
  const ARP = [0, 7, 12, 15, 12, 7, 10, 12];
  // The lead, eight bars long: [bar, sixteenth, note, length in sixteenths]
  const LEAD = [
    [0, 0, 76, 6], [0, 6, 79, 2], [0, 8, 78, 4], [0, 12, 74, 4], [1, 0, 71, 10], [1, 12, 74, 4],
    [2, 0, 74, 6], [2, 6, 79, 6], [2, 12, 81, 4], [3, 0, 77, 8], [3, 8, 76, 4], [3, 12, 72, 4],
    [4, 0, 76, 6], [4, 6, 79, 2], [4, 8, 83, 8], [5, 0, 81, 6], [5, 6, 79, 6], [5, 12, 78, 4],
    [6, 0, 79, 6], [6, 6, 76, 6], [6, 12, 72, 4], [7, 0, 74, 8], [7, 8, 78, 4], [7, 12, 81, 4]
  ];
  let timer, step = 0, nextAt = 0;
  // Planned over a second ahead, so a slowed background tab doesn't stutter.
  function schedule() {
    if (nextAt < audio.currentTime) nextAt = audio.currentTime + 0.06;
    for (; nextAt < audio.currentTime + 1.3; nextAt += STEP, step++) playStep(nextAt, Math.floor(step / 16) % 24, step % 16);
  }
  function playStep(at, bar, s) {
    const root = ROOTS[bar % 8];
    const breakdown = bar >= 20; // four bars without the kick, then it slams back in
    const minor = bar % 8 === 3 || bar % 8 === 6 || bar % 8 === 2 || bar % 8 === 7 ? 4 : 3; // third of the chord

    if (!breakdown && s % 4 === 0) {
      tone(music, at, { freq: 190, to: 42, length: 0.3, volume: 0.95, type: "sine", attack: 0.001 });
      noise(music, at, { length: 0.02, volume: 0.35, type: "highpass", from: 2500 });
      synths.gain.setValueAtTime(0.25, at);
      synths.gain.linearRampToValueAtTime(1, at + STEP * 3);
    }
    if (!breakdown && s % 8 === 4) for (const out of [music, room]) {
      noise(out, at, { length: 0.2, volume: 0.55, type: "bandpass", from: 1700, to: 1300, q: 0.8 });
    }
    if (!breakdown) noise(music, at, { length: s % 4 === 2 ? 0.13 : 0.035, volume: s % 4 === 2 ? 0.2 : 0.09, type: "highpass", from: 7500 });

    if (BASS[s] !== null) {
      const freq = note(root + 12 + BASS[s]);
      // In the breakdown the bass starts muffled and opens up bar by bar.
      const open = breakdown ? 260 + (bar - 20) * 330 + s * 20 : 2100 + 700 * Math.sin((bar + s / 16) * 0.8);
      tone(bassIn, at, { freq, length: STEP * 1.25, volume: 0.3, cutoff: open, cutoffTo: 220, q: 9, attack: 0.002 });
      tone(synths, at, { freq: note(root + (root < 28 ? 12 : 0)), length: STEP * 1.1, volume: 0.22, type: "square", cutoff: 160 });
    }
    if (bar >= 4 && !breakdown && s % 2 === 0) {
      const step3 = ARP[s / 2] === 15 ? 12 + minor : ARP[s / 2];
      for (const out of [synths, echo]) tone(out, at, { freq: note(root + 36 + step3), length: 0.16, volume: 0.11, type: "square", cutoff: 2800, cutoffTo: 500, q: 4 });
    }
    if (bar >= 8 && !breakdown) for (const [b, start, n, long] of LEAD) {
      if (b !== bar % 8 || start !== s) continue;
      for (const detune of [-14, 0, 13]) tone(synths, at, { freq: note(n), length: STEP * long * 1.15, volume: 0.2, cutoff: 4600, cutoffTo: 1700, q: 3, attack: 0.012, detune });
      tone(echo, at, { freq: note(n), length: STEP * long * 0.8, volume: 0.13, cutoff: 2600 });
    }
    if (breakdown && s === 0) for (const n of [0, 7, 12, 12 + minor]) for (const detune of [-11, 11]) {
      tone(room, at, { freq: note(root + 24 + n), length: STEP * 17, volume: 0.05, cutoff: 700 + (bar - 20) * 500, attack: 0.15, detune });
      tone(synths, at, { freq: note(root + 24 + n), length: STEP * 17, volume: 0.05, cutoff: 700 + (bar - 20) * 500, attack: 0.15, detune });
    }
    // Snare roll into the drop
    if (bar === 23 && (s >= 8 || s % 2 === 0)) noise(music, at, { length: 0.1, volume: 0.14 + s * 0.025, type: "bandpass", from: 1200 + s * 90, q: 0.8 });
  }
  function duck(seconds) {
    const { gain } = music;
    const t = audio.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(0.12, t, 0.08);
    gain.setTargetAtTime(0.55, t + seconds, 0.5);
  }

  // ---------- Effects ----------
  let ticked = 0;
  let chopping = null, cheering = null, galloping = null;
  // The very first click may land before the audio is running; its sound is queued and plays as it starts.
  const effect = (play) => () => { if (audio && on.effects) play(effects, audio.currentTime + 0.005); };

  for (const kind in buttons) buttons[kind].addEventListener("click", () => {
    on[kind] = audio?.state === "running" ? !on[kind] : true;
    try { localStorage.setItem(SAVED, JSON.stringify(on)); } catch { /* remembered for this visit only */ }
    start();
    (kind === "music" ? musicOut : effects).gain.setTargetAtTime(kind === "music" ? musicLevel() : effectsLevel(), audio.currentTime, 0.02);
    label();
  });
  const firstUse = (event) => {
    if (Object.values(buttons).some((b) => b.contains(event.target))) return; // they handle themselves
    if (on.music || on.effects) start();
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
    // The wheel's pegs and the roulette ball: a quiet wooden tock. A fast wheel passes
    // dozens of pegs a second, so most are skipped rather than run into a buzz.
    tick: effect((out, t) => {
      if (t - ticked < 0.085) return;
      ticked = t;
      tone(out, t, { freq: 360, to: 230, length: 0.045, volume: 0.13, type: "sine", attack: 0.003 });
      noise(out, t, { length: 0.018, volume: 0.05, type: "lowpass", from: 1200, to: 500 });
    }),
    chip: effect((out, t) => { clack(out, t, 0.3); clack(out, t + 0.05 + Math.random() * 0.02, 0.16); }),
    // A shower of chips: thick at first, then the last few settling
    chips: (count) => effect((out, t) => {
      for (let i = 0; i < count; i++) {
        const at = t + 2.7 * Math.random() ** 1.5;
        clack(out, at, 0.08 + Math.random() * 0.14);
      }
    })(),
    siren: effect((out, t) => {
      duck(2.6);
      tone(out, t, { freq: 120, to: 34, length: 0.6, volume: 0.8, type: "sine", attack: 0.002 });
      const wail = audio.createOscillator();
      const soft = audio.createBiquadFilter();
      const level = audio.createGain();
      wail.type = "sawtooth";
      soft.type = "lowpass";
      soft.frequency.value = 1900;
      wail.frequency.setValueAtTime(620, t);
      for (let i = 0; i < 3; i++) {
        wail.frequency.linearRampToValueAtTime(1350, t + i * 0.9 + 0.4);
        wail.frequency.linearRampToValueAtTime(620, t + i * 0.9 + 0.9);
      }
      level.gain.setValueAtTime(0.0001, t);
      level.gain.linearRampToValueAtTime(0.17, t + 0.15);
      level.gain.setValueAtTime(0.17, t + 1.7);
      level.gain.linearRampToValueAtTime(0.0001, t + 2.7);
      wail.connect(soft).connect(level).connect(out);
      wail.start(t);
      wail.stop(t + 2.8);
    }),
    win: effect((out, t) => [330, 415, 494, 659].forEach((freq, i) => tone(out, t + i * 0.09, { freq, length: 0.45, volume: 0.17, type: "triangle", cutoff: 1800, attack: 0.012 }))),
    count: (go) => effect((out, t) => { // a soft drum, with a low horn on top
      tone(out, t, { freq: 110, to: 46, length: 0.4, volume: 0.6, type: "sine", attack: 0.004 });
      for (const freq of go ? [220, 330, 440] : [165]) tone(out, t, { freq, length: go ? 0.9 : 0.35, volume: go ? 0.13 : 0.22, type: "triangle", cutoff: 1100, attack: 0.02 });
    })(),
    lever: effect((out, t) => { // a ratchet, then a heavy thunk
      for (let i = 0; i < 4; i++) tone(out, t + i * 0.035, { freq: 300, to: 220, length: 0.03, volume: 0.09, type: "sine", attack: 0.003 });
      tone(out, t + 0.15, { freq: 130, to: 65, length: 0.16, volume: 0.35, type: "sine", attack: 0.004 });
      noise(out, t + 0.15, { length: 0.05, volume: 0.1, type: "lowpass", from: 900, to: 300 });
    }),
    lose: effect((out, t) => [311, 262, 208].forEach((freq, i) => tone(out, t + i * 0.16, { freq, to: freq * 0.94, length: 0.32, volume: 0.2, cutoff: 1100 }))),
    gavel: effect((out, t) => { for (const w of [0, 0.22]) { tone(out, t + w, { freq: 190, to: 70, length: 0.14, volume: 0.6, type: "triangle", attack: 0.002 }); noise(out, t + w, { length: 0.06, volume: 0.4, type: "bandpass", from: 1400, to: 700, q: 1 }); } }),
    power: effect((out, t) => { for (let i = 0; i < 9; i++) tone(out, t + i * 0.045, { freq: 330 * 1.19 ** i, length: 0.2, volume: 0.1, type: "square", cutoff: 3500 }); }),
    // Rotor blades: low, soft thumps. chopper(0) fades them out.
    chopper: (seconds) => effect((out, t) => {
      chopping?.gain.setTargetAtTime(0.0001, t, 0.15);
      chopping = null;
      if (!seconds) return;
      chopping = audio.createGain();
      chopping.gain.setValueAtTime(0.0001, t);
      chopping.gain.exponentialRampToValueAtTime(0.8, t + 0.7);
      chopping.connect(out);
      for (let at = 0; at < seconds; at += 0.095) {
        noise(chopping, t + at, { length: 0.08, volume: 0.32, type: "lowpass", from: 520, to: 120 });
        tone(chopping, t + at, { freq: 82, to: 48, length: 0.08, volume: 0.3, type: "sine", attack: 0.008 });
      }
    })(),
    // Tyres easing to a stop: low and soft
    brake: effect((out, t) => {
      noise(out, t, { length: 0.7, volume: 0.35, type: "bandpass", from: 700, to: 420, q: 5 });
      tone(out, t, { freq: 90, to: 50, length: 0.7, volume: 0.25, type: "sine", attack: 0.05 });
    }),
    // The red carpet crowd, starting after a wait. crowd(0) fades it out.
    crowd: (seconds, wait = 0) => effect((out, t) => {
      cheering?.gain.setTargetAtTime(0.0001, t, 0.3);
      cheering = null;
      if (!(seconds > wait)) return;
      cheering = audio.createGain();
      cheering.gain.setValueAtTime(0.0001, t + wait);
      cheering.gain.exponentialRampToValueAtTime(0.7, t + wait + 1.2);
      cheering.connect(out);
      for (let at = wait; at < seconds; at += 0.16) {
        noise(cheering, t + at, { length: 0.4, volume: 0.1 + Math.random() * 0.06, type: "bandpass", from: 500 + Math.random() * 500, to: 600, q: 0.7 });
        if (Math.random() < 0.6) noise(cheering, t + at, { length: 0.02, volume: 0.12, type: "lowpass", from: 1800, to: 900 }); // a camera
      }
    })(),
    engine: (seconds) => effect((out, t) => {
      for (const detune of [-9, 9]) tone(out, t + 0.25, { freq: 48, to: 210, length: seconds + 0.3, volume: 0.3, cutoff: 700, q: 3, attack: 0.5, detune });
    })(),
    crash: effect((out, t) => {
      duck(1.6);
      noise(out, t, { length: 1.5, volume: 1, type: "lowpass", from: 3500, to: 90 });
      tone(out, t, { freq: 110, to: 28, length: 0.9, volume: 0.9, type: "sine", attack: 0.002 });
      for (const [wait, from] of [[0.03, 5200], [0.12, 7400], [0.27, 6100], [0.45, 8300]]) noise(out, t + wait, { length: 0.35, volume: 0.35, type: "bandpass", from, to: from * 0.7, q: 6 });
      for (const [wait, freq] of [[0.02, 311], [0.05, 467], [0.3, 233]]) tone(out, t + wait, { freq, to: freq * 0.8, length: 0.3, volume: 0.12, type: "square", cutoff: 1800 });
    }),
    fanfare: effect((out, t) => {
      duck(2.6);
      [82.4, 82.4, 98, 110].forEach((freq, i) => tone(out, t + i * 0.17, { freq, length: 0.24, volume: 0.35, cutoff: 1600 }));
      [82.4, 164.8, 246.9, 329.6, 392].forEach((freq) => tone(out, t + 0.7, { freq, length: 2, volume: 0.15, cutoff: 2600 }));
    }),
    bell: effect((out, t) => { for (const [freq, volume] of [[392, 0.2], [588, 0.1], [784, 0.05]]) tone(out, t, { freq, length: 1.1, volume, type: "sine", attack: 0.006 }); }),
    // Hooves on grass: low thumps in threes. gallop(0) fades them out.
    gallop: (seconds) => effect((out, t) => {
      galloping?.gain.setTargetAtTime(0.0001, t, 0.2);
      galloping = null;
      if (!seconds) return;
      galloping = audio.createGain();
      galloping.gain.setValueAtTime(0.0001, t);
      galloping.gain.exponentialRampToValueAtTime(0.8, t + 0.6);
      galloping.gain.setValueAtTime(0.8, t + Math.max(0.7, seconds - 0.8));
      galloping.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(1, seconds));
      galloping.connect(out);
      for (let at = 0; at < seconds; at += 0.42) for (const beat of [0, 0.1, 0.2]) {
        tone(galloping, t + at + beat, { freq: 96 + Math.random() * 18, to: 52, length: 0.09, volume: 0.3, type: "sine", attack: 0.006 });
        noise(galloping, t + at + beat, { length: 0.05, volume: 0.12, type: "lowpass", from: 480, to: 160 });
      }
    })(),
    // A soft drum roll that slowly gets louder
    roll: (seconds) => effect((out, t) => {
      for (let at = 0; at < seconds; at += 0.075) {
        const loud = 0.05 + 0.13 * (at / seconds);
        tone(out, t + at, { freq: 128, to: 88, length: 0.11, volume: loud, type: "sine", attack: 0.006 });
        noise(out, t + at, { length: 0.05, volume: loud * 0.3, type: "lowpass", from: 700, to: 300 });
      }
    })(),
    whoosh: effect((out, t) => noise(out, t, { length: 0.9, volume: 0.35, type: "lowpass", from: 260, to: 900 })),
    moo: effect((out, t) => {
      for (const detune of [-8, 7]) {
        tone(out, t, { freq: 118, to: 158, length: 0.5, volume: 0.22, cutoff: 520, q: 3, attack: 0.12, detune });
        tone(out, t + 0.38, { freq: 158, to: 104, length: 1.1, volume: 0.24, cutoff: 640, q: 3, attack: 0.1, detune });
      }
    }),
    // Silences the music while a clip plays
    quiet: (hush) => { if (audio) musicOut.gain.setTargetAtTime(hush ? 0 : musicLevel(), audio.currentTime, 0.4); }
  };
})();
