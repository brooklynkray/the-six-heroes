/**
 * The lines between friends. They meet on a live message channel, swap
 * addresses there, and then every pair of games opens a direct line: the
 * shortest way there is, and nobody in the middle. Where a network will not
 * allow that (some mobile and work networks), the same messages go through the
 * meeting place instead: slower and fewer, but you can still play.
 */
import { RealtimeClient, type RealtimeChannel } from '@supabase/realtime-js';
import { ICE, REALTIME } from './config';
import { isId } from './wire';

/** A direct line that has said nothing for this long is not trusted. */
const DIRECT_QUIET_MS = 3200;
/** Movement through the meeting place: no more often than this. */
const FAR_EVERY_MS = 140;
const MAX_MESSAGE = 40_000;

interface Line {
  pc: RTCPeerConnection;
  gen: number;
  born: number;
  heard: number;
  /** loses messages rather than wait for them: movement */
  fast: RTCDataChannel | null;
  /** never loses one: everything else */
  sure: RTCDataChannel | null;
}

export type Way = 'direct' | 'server' | 'gone';

export class Mesh {
  up = false;
  private client: RealtimeClient;
  private ch!: RealtimeChannel;
  private closed = false;
  private retry = 0;
  private timer = 0;
  private lines = new Map<string, Line>();
  private tries = new Map<string, number>();
  private present = new Set<string>();
  private heard = new Map<string, number>();
  private pings = new Map<string, number>();
  private wanted: string[] = [];
  private farAt = new Map<string, number>();

  /** `direct` false: never open direct lines (to test the slow way round). */
  constructor(readonly code: string, readonly me: string, private onMessage: (from: string, kind: string, body: unknown) => void, private onUp: () => void, private direct = true) {
    this.client = new RealtimeClient(REALTIME.url, { params: { apikey: REALTIME.key }, worker: false });
    this.open();
    this.timer = window.setInterval(() => this.tick(), 1000);
    addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
  }

  private readonly wake = (): void => {
    if (this.closed || document.hidden) return;
    if (this.up) this.onUp();
    else this.reopen(0);
  };

  private reopen(ms: number): void {
    clearTimeout(this.retry);
    this.retry = window.setTimeout(() => {
      if (this.closed || this.up) return;
      void this.client.removeChannel(this.ch).finally(() => { if (!this.closed) this.open(); });
    }, ms);
  }

  private open(): void {
    const ch = this.client.channel(`six-heroes:${this.code}`, { config: { broadcast: { self: false }, presence: { key: this.me } } });
    this.ch = ch;
    ch.on('broadcast', { event: 'm' }, ({ payload: p }: { payload?: Record<string, unknown> }) => {
      if (!p || !isId(p.from) || p.from === this.me || typeof p.k !== 'string') return;
      if (Array.isArray(p.to) && !p.to.includes(this.me)) return;
      this.receive(p.from, p.k, p.b);
    });
    ch.on('presence', { event: 'sync' }, () => { this.present = new Set(Object.keys(ch.presenceState())); });
    ch.subscribe((s) => {
      if (ch !== this.ch || this.closed) return;
      this.up = s === 'SUBSCRIBED';
      if (this.up) {
        void ch.track({});
        this.onUp();
      } else this.reopen(2000 + Math.random() * 1500);
    });
  }

  private receive(from: string, kind: string, body: unknown): void {
    const now = performance.now();
    this.heard.set(from, now);
    if (kind === 'sig') void this.signal(from, body as { to?: string; type?: string; gen?: number; sdp?: string });
    else if (kind === 'ping') this.sendTo(from, 'pong', body);
    else if (kind === 'pong') {
      if (typeof body !== 'number') return;
      const ms = now - body;
      if (ms >= 0 && ms < 60_000) this.pings.set(from, ms);
    } else this.onMessage(from, kind, body);
  }

  /** ms since anything at all came from them. */
  quietFor(id: string): number {
    return performance.now() - (this.heard.get(id) ?? -Infinity);
  }

  isPresent(id: string): boolean {
    return this.present.has(id);
  }

  way(id: string): Way {
    return this.live(id) ? 'direct' : this.up && this.quietFor(id) < 8000 ? 'server' : 'gone';
  }

  /** There and back, in ms, or null when not known. */
  ping(id: string): number | null {
    return this.live(id) ? this.pings.get(id) ?? null : null;
  }

  private live(id: string): Line | null {
    const l = this.lines.get(id);
    return l && l.sure?.readyState === 'open' && l.fast?.readyState === 'open' && performance.now() - l.heard < DIRECT_QUIET_MS ? l : null;
  }

  /** Who to hold a line to: everybody else in the party. */
  want(ids: string[]): void {
    this.wanted = ids;
    for (const id of [...this.lines.keys()]) if (!ids.includes(id)) this.drop(id);
  }

  // ------------------------------------------------------------------ sending
  private put(l: Line, kind: string, body: unknown, fast: boolean): boolean {
    const c = fast ? l.fast! : l.sure!;
    if (fast && c.bufferedAmount > 20_000) return true; // it is behind already: skip this one
    try {
      c.send(JSON.stringify([kind, body]));
      return true;
    } catch {
      return false;
    }
  }

  private sendTo(id: string, kind: string, body: unknown): void {
    const l = this.live(id);
    if (l) this.put(l, kind, body, false);
  }

  /** To everybody in the party, each by the best way there is. */
  send(kind: string, body: unknown, fast = false): void {
    const far = this.wanted.filter((id) => {
      const l = this.live(id);
      return !(l && this.put(l, kind, body, fast));
    });
    if (!far.length) return;
    if (fast) {
      const now = performance.now();
      if (now - (this.farAt.get(kind) ?? 0) < FAR_EVERY_MS) return;
      this.farAt.set(kind, now);
    }
    this.cast(kind, body, far);
  }

  /** Through the meeting place, to anybody there. */
  cast(kind: string, body: unknown, to?: string[]): void {
    if (this.up && !this.closed) void this.ch.send({ type: 'broadcast', event: 'm', payload: { from: this.me, k: kind, b: body, ...(to && { to }) } });
  }

  // ------------------------------------------------------------------ direct lines
  private tick(): void {
    const now = performance.now();
    for (const l of this.lines.values()) if (l.sure?.readyState === 'open') this.put(l, 'ping', now, false);
    if (!this.direct || !this.up || typeof RTCPeerConnection === 'undefined') return;
    for (const id of this.wanted) {
      // one of each pair makes the call, and it is always the same one
      if (this.me > id || this.live(id) || this.quietFor(id) > 6000) continue;
      const l = this.lines.get(id);
      const n = this.tries.get(id) ?? 0;
      if (l && now - l.born < (n < 3 ? 9000 : 30_000)) continue;
      this.tries.set(id, n + 1);
      void this.call(id);
    }
  }

  private line(id: string, gen: number): Line {
    this.drop(id);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const l: Line = { pc, gen, born: performance.now(), heard: 0, fast: null, sure: null };
    this.lines.set(id, l);
    return l;
  }

  private adopt(id: string, l: Line, c: RTCDataChannel): void {
    if (c.label === 'fast') l.fast = c;
    else l.sure = c;
    c.onopen = () => {
      l.heard = performance.now();
      this.tries.delete(id);
    };
    c.onmessage = (e) => {
      if (this.lines.get(id) !== l || typeof e.data !== 'string' || e.data.length > MAX_MESSAGE) return;
      l.heard = performance.now();
      try {
        const m = JSON.parse(e.data) as unknown;
        if (Array.isArray(m) && typeof m[0] === 'string' && m[0] !== 'sig') this.receive(id, m[0], m[1]);
      } catch {
        /* not one of ours */
      }
    };
  }

  private async call(id: string): Promise<void> {
    const l = this.line(id, Math.floor(Math.random() * 1e9));
    this.adopt(id, l, l.pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }));
    this.adopt(id, l, l.pc.createDataChannel('sure'));
    try {
      await l.pc.setLocalDescription(await l.pc.createOffer());
      await this.gathered(l.pc);
      if (this.lines.get(id) === l) this.cast('sig', { type: 'offer', gen: l.gen, sdp: l.pc.localDescription!.sdp }, [id]);
    } catch {
      /* tried again in a moment */
    }
  }

  private async signal(from: string, m: { type?: string; gen?: number; sdp?: string }): Promise<void> {
    if (!this.direct || !m || typeof m.sdp !== 'string' || m.sdp.length > 20_000 || typeof m.gen !== 'number' || !this.wanted.includes(from) || typeof RTCPeerConnection === 'undefined') return;
    try {
      if (m.type === 'offer' && from < this.me) {
        const l = this.line(from, m.gen);
        l.pc.ondatachannel = (e) => this.adopt(from, l, e.channel);
        await l.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        await l.pc.setLocalDescription(await l.pc.createAnswer());
        await this.gathered(l.pc);
        if (this.lines.get(from) === l) this.cast('sig', { type: 'answer', gen: l.gen, sdp: l.pc.localDescription!.sdp }, [from]);
      } else if (m.type === 'answer') {
        const l = this.lines.get(from);
        if (l && l.gen === m.gen && l.pc.signalingState === 'have-local-offer') await l.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
      }
    } catch {
      /* tried again in a moment */
    }
  }

  /** Wait until the browser knows its own addresses, but not for ever. */
  private gathered(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((done) => {
      const t = setTimeout(done, 1800);
      pc.addEventListener('icegatheringstatechange', () => {
        if (pc.iceGatheringState !== 'complete') return;
        clearTimeout(t);
        done();
      });
    });
  }

  private drop(id: string): void {
    const l = this.lines.get(id);
    this.lines.delete(id);
    this.pings.delete(id);
    if (l) {
      l.pc.ondatachannel = null;
      l.pc.close();
    }
  }

  close(): void {
    this.closed = true;
    clearInterval(this.timer);
    clearTimeout(this.retry);
    removeEventListener('online', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
    // let a last goodbye leave before the door shuts
    setTimeout(() => {
      for (const id of [...this.lines.keys()]) this.drop(id);
      void this.client.removeChannel(this.ch).finally(() => this.client.disconnect());
    }, 250);
  }
}
