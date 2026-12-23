/**
 * All sound is synthesised with the Web Audio API: chiptune music and
 * effects, no audio files, nothing licensed. Browsers only allow audio after
 * a user gesture, so `unlock()` is called from the first key press or tap.
 */
import { settings, saveSettings } from '../systems/settings';
import { THEMES, parseLine, type Theme } from './music';

export type SfxName =
  | 'tag' | 'cheer' | 'charged' | 'talk'
  | 'splash' | 'stroke'
  | 'thunder' | 'sting' | 'whoosh' | 'thud' | 'doubleJump' | 'kick' | 'goal'
  | 'honk' | 'rumble' | 'blizzard' | 'inhale' | 'dizzy' | 'crack' | 'beacon' | 'gong' | 'naga' | 'lantern'
  | 'jump' | 'land' | 'thud' | 'coin' | 'gem' | 'hit' | 'hurt' | 'die' | 'enemyDie'
  | 'sword' | 'hammer' | 'arrow' | 'magic' | 'chain' | 'shield' | 'smash' | 'volley' | 'nova' | 'fury'
  | 'potion' | 'key' | 'chest' | 'checkpoint' | 'gate' | 'roar' | 'slam' | 'icicle' | 'stomp'
  | 'menuMove' | 'menuSelect' | 'pause' | 'victory' | 'gameOver' | 'bossDown' | 'secret' | 'skeleton';

type ThemeName = keyof typeof THEMES;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  /** everything passes through here: closes down when your head is under water */
  private ears: BiquadFilterNode | null = null;
  /** the echo of a big room, and a repeating echo for the tune */
  private room: GainNode | null = null;
  private echo: DelayNode | null = null;
  private echoSend: GainNode | null = null;
  private roomNow = { inside: -1, under: false };
  private current: ThemeName | null = null;
  private wanted: ThemeName | null = null;
  private timer: number | null = null;
  private nextTime = 0;
  private step = 0;
  /** 1 is normal; above that the music hurries and gains a driving beat (a boss's second half) */
  private heat = 1;
  private compiled: { lead: ReturnType<typeof parseLine>; verse: ReturnType<typeof parseLine> | null; bass: ReturnType<typeof parseLine>; drums: string[]; theme: Theme } | null = null;

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  /** Create or resume the audio context. Safe to call on every input. */
  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      // a limiter on the way out, so a busy fight never crackles
      const limit = this.ctx.createDynamicsCompressor();
      limit.threshold.value = -12;
      limit.ratio.value = 6;
      this.ears = this.ctx.createBiquadFilter();
      this.ears.type = 'lowpass';
      this.ears.frequency.value = 18000;
      this.master.connect(this.ears).connect(limit).connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(this.master);
      this.buildRooms(this.ctx);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.applyVolumes();
    }
    if (this.ctx.state !== 'running') {
      // Older iPads and iPhones only unlock sound if something actually plays
      // inside the tap, so play one silent sample.
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = this.ctx.createBuffer(1, 1, 22050);
        src.connect(this.ctx.destination);
        src.start(0);
      } catch {
        /* ignore */
      }
      void this.ctx.resume().then(() => this.onRunning(), () => undefined);
    } else this.onRunning();
  }

  /** True once the browser has let sound play. */
  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  private onRunning(): void {
    if (this.ctx?.state !== 'running') return;
    if (this.wanted && this.current !== this.wanted) this.playMusic(this.wanted);
  }

  /**
   * Browsers only allow sound after the player interacts, and only for some
   * events: a finger lifting (not touching down), a click or a key press.
   * Listen for all of them, whenever sound is blocked.
   */
  installUnlockListeners(): void {
    if (typeof window === 'undefined') return;
    // iPhone/iPad: play like a music app, so the silent switch does not mute the game
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) {
      try {
        nav.audioSession.type = 'playback';
      } catch {
        /* ignore */
      }
    }
    const events = ['pointerup', 'touchend', 'click', 'keydown', 'mousedown'];
    // kept for the whole session: phones can block sound again after the
    // player switches apps, and the next tap has to unlock it again
    const handler = () => {
      if (!this.running) this.unlock();
    };
    for (const e of events) window.addEventListener(e, handler, { capture: true, passive: true });
  }

  applyVolumes(): void {
    const s = settings();
    if (!this.master || !this.musicBus || !this.sfxBus) return;
    this.master.gain.value = s.muted ? 0 : 1;
    this.musicBus.gain.value = s.music * 0.35;
    this.sfxBus.gain.value = s.sfx * 0.5;
  }

  toggleMute(): boolean {
    const muted = !settings().muted;
    saveSettings({ muted });
    this.applyVolumes();
    return muted;
  }

  /** Pause all sound (used when the tab is hidden). */
  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().then(() => this.onRunning(), () => undefined);
  }

  // ------------------------------------------------------------- rooms
  private buildRooms(ctx: AudioContext): void {
    // a stone hall, made of fading noise
    const len = Math.floor(ctx.sampleRate * 1.6);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const hall = ctx.createConvolver();
    hall.buffer = ir;
    this.room = ctx.createGain();
    this.room.gain.value = 0.05;
    this.sfxBus!.connect(this.room);
    this.musicBus!.connect(this.room);
    this.room.connect(hall).connect(this.master!);
    // the tune's own echo, a dotted beat behind it
    this.echo = ctx.createDelay(1.5);
    this.echoSend = ctx.createGain();
    this.echoSend.gain.value = 0.24;
    const again = ctx.createGain();
    again.gain.value = 0.32;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 2600;
    this.echoSend.connect(this.echo).connect(soft).connect(this.musicBus!);
    soft.connect(again).connect(this.echo);
  }

  /** Where the hero is: `inside` 0 to 1 (caves and halls ring), and whether their head is under water. */
  setRoom(inside: number, under: boolean): void {
    if (!this.ctx || !this.room || !this.ears) return;
    const near = Math.round(inside * 10) / 10;
    if (near === this.roomNow.inside && under === this.roomNow.under) return;
    this.roomNow = { inside: near, under };
    const t = this.ctx.currentTime;
    this.room.gain.setTargetAtTime(0.05 + near * 0.2, t, 0.3);
    this.ears.frequency.setTargetAtTime(under ? 620 : 18000, t, under ? 0.06 : 0.12);
  }

  // ------------------------------------------------------------- music
  playMusic(name: ThemeName | null): void {
    this.wanted = name;
    if (!this.ctx || !this.musicBus) return;
    if (this.current === name) return;
    this.stopMusic();
    if (!name) return;
    const theme = THEMES[name];
    this.compiled = {
      theme,
      lead: parseLine(theme.lead),
      verse: theme.verse ? parseLine(theme.verse) : null,
      bass: parseLine(theme.bass),
      drums: theme.drums.split(/\s+/).filter((t) => t && t !== '|'),
    };
    this.current = name;
    this.heat = 1;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  /** Push the music on: 1 is normal, 1.15 is a boss fighting for his life. */
  setHeat(h: number): void {
    this.heat = h;
  }

  stopMusic(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.current = null;
  }

  private schedule(): void {
    if (!this.ctx || !this.compiled || !this.musicBus) return;
    const c = this.compiled;
    const stepDur = 60 / c.theme.bpm / 2 / this.heat;
    const total = Math.max(c.lead.steps, c.bass.steps);
    this.echo?.delayTime.setTargetAtTime(Math.min(1.4, stepDur * 3), this.ctx.currentTime, 0.05);
    while (this.nextTime < this.ctx.currentTime + 0.12) {
      const s = this.step % total;
      const t = this.nextTime;
      const th = c.theme;
      // four times round: the tune, its second verse, a quieter pass, then everybody in
      const pass = Math.floor(this.step / total) % 4;
      const calm = pass === 2 && !th.driving && this.heat <= 1;
      const lead = pass === 1 && c.verse ? c.verse : c.lead;
      const full = pass === 3 || this.heat > 1;
      for (const e of lead.events) {
        if (e.step !== s) continue;
        if (this.echoSend) this.voice(this.echoSend, 'triangle', e.freq, t, e.len * stepDur * 0.7, 0.16, 0);
        // the last time round it is doubled an octave down
        if (full) this.voice(this.musicBus, 'triangle', e.freq / 2, t, e.len * stepDur * 0.9, 0.12, 0);
        if (th.pluck) this.pluck(this.musicBus, th.wave ?? 'triangle', e.freq, t, e.len * stepDur, th.vibrato ?? 0);
        else this.voice(this.musicBus, th.wave ?? 'square', e.freq, t, e.len * stepDur * 0.92, th.wave === 'triangle' ? 0.26 : 0.16, 0.25, undefined, th.vibrato ?? 0);
      }
      for (const e of c.bass.events) if (e.step === s) this.voice(this.musicBus, 'triangle', e.freq, t, e.len * stepDur * 0.95, 0.42, 0);
      // chords underneath, two to a bar, following the bass
      if (s % 8 === 0) {
        const b = c.bass.events.filter((e) => e.step <= s && e.step + Math.max(e.len, 8) > s).pop();
        if (b) this.pad(b.freq, t, stepDur * 8, calm ? 0.05 : 0.034);
      }
      if (c.theme.arp || full) {
        // arpeggio from the most recent bass root: root, fifth, octave, fifth
        let root = 0;
        for (const e of c.bass.events) if (e.step <= s) root = e.freq;
        if (root) {
          const mult = [2, 3, 4, 3][s % 4];
          this.voice(this.side(s % 2 ? 0.45 : -0.45), 'square', root * mult, t, stepDur * 0.5, c.theme.arp ? 0.045 : 0.028, 0.5);
        }
      }
      const d = c.drums[s % c.drums.length];
      const last = s >= total - 4 && pass === 3;
      if (last && !calm) this.noise(this.musicBus, t, 0.1, 0.1 + (s - total + 4) * 0.04, 1500, 'bandpass'); // a fill to come round on
      if (calm && s < total / 2) { /* the drums sit this half out */ }
      else if (d === 'k') this.kick(t);
      else if (d === 's') this.noise(this.musicBus, t, 0.12, 0.22, 1800, 'bandpass');
      else if (d === 'h') this.noise(this.musicBus, t, 0.04, 0.08, 7000, 'highpass');
      if (this.heat > 1) {
        if (s % 4 === 0) this.kick(t);
        this.noise(this.musicBus, t + stepDur / 2, 0.03, 0.06, 8000, 'highpass');
      }
      this.nextTime += stepDur;
      this.step++;
    }
  }

  /** Left (-1) to right (1). */
  private side(pan: number): AudioNode {
    const bus = this.musicBus!;
    if (!this.ctx || typeof this.ctx.createStereoPanner !== 'function') return bus;
    const key = pan < 0 ? 'l' : 'r';
    const have = this.sides[key];
    if (have) return have;
    const n = this.ctx.createStereoPanner();
    n.pan.value = pan;
    n.connect(bus);
    this.sides[key] = n;
    return n;
  }

  private sides: { l?: AudioNode; r?: AudioNode } = {};

  /** A soft open chord (root, fifth, octave) that swells and fades. */
  private pad(root: number, t: number, dur: number, vol: number): void {
    if (!this.ctx || !this.musicBus) return;
    const base = root < 90 ? root * 2 : root;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(1100, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(500, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.1);
    f.connect(g).connect(this.musicBus);
    for (const [mult, detune] of [[1, -6], [1.5, 5], [2, 7]] as const) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = base * mult;
      o.detune.value = detune;
      o.connect(f);
      o.start(t);
      o.stop(t + dur * 1.1 + 0.02);
    }
  }

  private kick(t: number): void {
    if (!this.ctx || !this.musicBus) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.15);
  }

  // ------------------------------------------------------------- building blocks
  /** A plucked string (koto-like): sharp attack, a bright double, then a long fade. */
  private pluck(bus: AudioNode, type: OscillatorType, freq: number, t: number, dur: number, vibrato: number): void {
    if (!this.ctx) return;
    const ring = Math.min(1.2, Math.max(0.25, dur * 1.3));
    for (const [mult, vol] of [[1, 0.3], [2, 0.08]] as const) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = mult === 1 ? type : 'sine';
      o.frequency.setValueAtTime(freq * mult, t);
      // the bend you hear when a koto string is pressed
      o.frequency.setValueAtTime(freq * mult * 1.012, t);
      o.frequency.exponentialRampToValueAtTime(freq * mult, t + 0.06);
      if (vibrato) this.wobble(o, t, ring, vibrato);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + ring + 0.02);
    }
  }

  /** Slow vibrato on an oscillator, in cents. */
  private wobble(o: OscillatorNode, t: number, dur: number, cents: number): void {
    if (!this.ctx) return;
    const lfo = this.ctx.createOscillator();
    const depth = this.ctx.createGain();
    lfo.frequency.value = 5.2;
    depth.gain.value = cents;
    lfo.connect(depth).connect(o.detune);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }

  private voice(bus: AudioNode, type: OscillatorType, freq: number, t: number, dur: number, vol: number, duty: number, slideTo?: number, vibrato = 0): void {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (vibrato) this.wobble(o, t, dur, vibrato);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    if (duty > 0) o.detune.setValueAtTime(duty * 4, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + Math.max(0.01, dur - 0.04));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noise(bus: AudioNode, t: number, dur: number, vol: number, freq: number, type: BiquadFilterType = 'lowpass'): void {
    if (!this.ctx || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.3, slideTo?: number, delay = 0): void {
    if (!this.ctx || !this.sfxBus) return;
    this.voice(this.sfxBus, type, freq, this.ctx.currentTime + delay, dur, vol, 0, slideTo);
  }

  private hiss(dur: number, vol: number, freq: number, type: BiquadFilterType = 'lowpass', delay = 0): void {
    if (!this.ctx || !this.sfxBus) return;
    this.noise(this.sfxBus, this.ctx.currentTime + delay, dur, vol, freq, type);
  }

  private arpeggio(notes: number[], each: number, type: OscillatorType = 'square', vol = 0.25): void {
    notes.forEach((f, i) => this.tone(f, each * 1.4, type, vol, undefined, i * each));
  }

  // ------------------------------------------------------------- effects
  sfx(name: SfxName): void {
    if (!this.ready) return;
    switch (name) {
      case 'thunder': this.hiss(1.6, 0.5, 300); this.hiss(0.25, 0.4, 2500, 'bandpass'); this.tone(55, 1.4, 'sawtooth', 0.18, 35); break;
      case 'sting':
        // a big heroic power chord: root, fifth, octave, then a rising major arpeggio
        for (const f of [131, 196, 262, 330]) this.tone(f, 1.2, 'sawtooth', 0.09);
        for (const f of [262, 392, 523]) this.tone(f, 1.2, 'square', 0.06);
        this.hiss(0.5, 0.25, 1500);
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'square', 0.12, undefined, 0.35 + i * 0.08));
        break;
      case 'tag': this.hiss(0.14, 0.2, 2600, 'bandpass'); this.arpeggio([523, 784, 1047], 0.035, 'square', 0.16); break;
      case 'cheer': this.arpeggio([784, 988, 1319], 0.05, 'triangle', 0.3); break;
      case 'charged': this.arpeggio([392, 523, 659, 784, 1047], 0.07, 'triangle', 0.3); break;
      case 'talk': this.tone(420 + Math.random() * 120, 0.03, 'square', 0.07); break;
      case 'whoosh': this.hiss(0.35, 0.25, 1800, 'bandpass'); break;
      case 'splash': this.hiss(0.3, 0.3, 900, 'bandpass'); break;
      case 'stroke': this.hiss(0.14, 0.14, 500, 'lowpass'); break;
      case 'honk': this.tone(330, 0.09, 'sawtooth', 0.2, 260); this.tone(300, 0.16, 'sawtooth', 0.22, 210, 0.11); break;
      case 'rumble': this.tone(48, 0.9, 'sawtooth', 0.35, 62); this.hiss(0.9, 0.4, 260); break;
      case 'blizzard': this.hiss(1.4, 0.4, 1800, 'bandpass'); this.hiss(1.4, 0.25, 5200, 'highpass'); break;
      case 'inhale': this.hiss(0.8, 0.22, 900, 'bandpass'); this.tone(180, 0.8, 'sine', 0.16, 520); break;
      case 'dizzy': for (let i = 0; i < 5; i++) this.tone(1300 + (i % 2) * 300, 0.1, 'sine', 0.14, 1500 + (i % 2) * 300, i * 0.11); break;
      case 'crack': this.hiss(0.25, 0.5, 1400); this.tone(700, 0.08, 'square', 0.16, 160); this.tone(90, 0.5, 'square', 0.35, 34, 0.06); break;
      case 'beacon': this.hiss(0.5, 0.3, 1200, 'bandpass'); this.arpeggio([392, 494, 587, 784], 0.08, 'triangle', 0.28); break;
      // a temple gong: a low note and the ones that don't quite fit it
      case 'gong': [98, 147, 233, 311].forEach((f, i) => this.tone(f, 2.6 - i * 0.45, 'sine', 0.3 - i * 0.05, f * 0.985)); this.hiss(0.1, 0.2, 1500, 'bandpass'); break;
      // something very old, and very pleased to be asked
      case 'naga': this.tone(70, 1.5, 'sawtooth', 0.22, 150); this.tone(105, 1.5, 'triangle', 0.3, 220); this.hiss(1.3, 0.25, 700, 'bandpass'); break;
      case 'lantern': this.arpeggio([659, 784, 988, 1319], 0.045, 'triangle', 0.22); break;
      case 'thud': this.tone(110, 0.16, 'square', 0.25, 45); this.hiss(0.12, 0.25, 700); break;
      // a solid boot on leather
      case 'kick': this.tone(190, 0.09, 'triangle', 0.45, 70); this.hiss(0.05, 0.3, 1400); break;
      // the crowd goes wild: a roar swelling up, and a referee's whistle
      case 'goal':
        this.hiss(0.9, 0.22, 900, 'bandpass');
        this.hiss(0.7, 0.16, 2200, 'bandpass', 0.08);
        this.tone(2400, 0.14, 'sine', 0.12, 2600, 0.05);
        this.tone(2400, 0.22, 'sine', 0.12, 2700, 0.24);
        break;
      case 'doubleJump': this.tone(520, 0.12, 'square', 0.16, 1040); this.hiss(0.1, 0.12, 5000, 'highpass'); break;
      case 'jump': this.tone(300, 0.14, 'square', 0.18, 620); break;
      case 'thud': this.tone(130, 0.16, 'sine', 0.5, 45); this.hiss(0.05, 0.3, 700); break;
      case 'land': this.hiss(0.06, 0.18, 900); break;
      case 'coin': this.tone(988, 0.06, 'square', 0.2); this.tone(1319, 0.16, 'square', 0.2, undefined, 0.06); break;
      case 'gem': this.arpeggio([1047, 1319, 1568, 2093], 0.05, 'triangle', 0.3); break;
      case 'hit': this.hiss(0.08, 0.35, 2500, 'bandpass'); this.tone(180, 0.08, 'square', 0.2, 90); break;
      case 'hurt': this.tone(440, 0.25, 'sawtooth', 0.25, 110); break;
      case 'die': this.arpeggio([523, 392, 330, 262, 196], 0.1, 'square', 0.25); break;
      case 'enemyDie': this.tone(600, 0.2, 'square', 0.2, 60); this.hiss(0.2, 0.2, 1200); break;
      case 'sword': this.hiss(0.1, 0.3, 4000, 'highpass'); this.tone(900, 0.05, 'triangle', 0.1, 400); break;
      case 'hammer': this.hiss(0.16, 0.35, 900); this.tone(120, 0.18, 'square', 0.22, 60); break;
      case 'arrow': this.tone(1400, 0.09, 'triangle', 0.2, 500); this.hiss(0.06, 0.15, 3000, 'highpass'); break;
      case 'magic': this.tone(700, 0.16, 'sine', 0.25, 1400); this.tone(1050, 0.16, 'triangle', 0.12, 2100); break;
      case 'chain': this.hiss(0.12, 0.3, 5000, 'bandpass'); this.tone(1800, 0.04, 'square', 0.08); this.tone(1500, 0.04, 'square', 0.08, undefined, 0.05); break;
      case 'shield': this.tone(220, 0.3, 'square', 0.25, 440); this.hiss(0.3, 0.25, 600); break;
      case 'smash': this.tone(90, 0.45, 'square', 0.4, 30); this.hiss(0.5, 0.45, 500); break;
      case 'volley': for (let i = 0; i < 5; i++) this.tone(1500 - i * 100, 0.07, 'triangle', 0.15, 500, i * 0.04); break;
      case 'nova': this.arpeggio([523, 659, 784, 1047, 1319], 0.05, 'sine', 0.3); this.hiss(0.5, 0.15, 6000, 'highpass'); break;
      case 'fury': for (let i = 0; i < 6; i++) this.hiss(0.08, 0.25, 4000 + i * 300, 'bandpass', i * 0.08); this.tone(150, 0.5, 'sawtooth', 0.15, 300); break;
      case 'potion': this.arpeggio([523, 659, 784, 1047], 0.07, 'sine', 0.3); break;
      case 'key': this.arpeggio([784, 988, 1175, 1568], 0.06, 'square', 0.22); break;
      case 'chest': this.arpeggio([392, 523, 659, 784, 1047], 0.06, 'square', 0.22); break;
      case 'checkpoint': this.arpeggio([523, 784, 1047], 0.09, 'square', 0.22); break;
      case 'gate': this.tone(80, 0.6, 'sawtooth', 0.2, 120); this.hiss(0.6, 0.2, 700); break;
      case 'roar': this.tone(110, 0.9, 'sawtooth', 0.35, 60); this.hiss(0.9, 0.35, 500); break;
      case 'slam': this.tone(70, 0.4, 'square', 0.4, 30); this.hiss(0.4, 0.5, 400); break;
      case 'icicle': this.tone(2200, 0.12, 'triangle', 0.15, 1200); this.hiss(0.12, 0.2, 6000, 'highpass'); break;
      case 'stomp': this.tone(200, 0.1, 'square', 0.25, 500); break;
      case 'skeleton': this.tone(500, 0.04, 'square', 0.12); this.tone(420, 0.04, 'square', 0.12, undefined, 0.06); break;
      case 'menuMove': this.tone(660, 0.05, 'square', 0.15); break;
      case 'menuSelect': this.tone(660, 0.06, 'square', 0.2); this.tone(990, 0.12, 'square', 0.2, undefined, 0.06); break;
      case 'pause': this.tone(440, 0.08, 'square', 0.15); this.tone(330, 0.1, 'square', 0.15, undefined, 0.08); break;
      case 'secret': this.arpeggio([784, 740, 622, 440, 415, 659, 831, 1047], 0.07, 'square', 0.2); break;
      case 'bossDown': this.arpeggio([196, 233, 262, 311, 392, 466, 523], 0.09, 'square', 0.3); this.hiss(1, 0.3, 800); break;
      case 'victory':
        this.arpeggio([523, 659, 784, 1047], 0.12, 'square', 0.25);
        this.tone(784, 0.18, 'square', 0.25, undefined, 0.6);
        this.tone(1047, 0.6, 'square', 0.25, undefined, 0.78);
        break;
      case 'gameOver': this.arpeggio([392, 370, 349, 330], 0.25, 'triangle', 0.3); break;
    }
  }
}

export const audio = new AudioEngine();
