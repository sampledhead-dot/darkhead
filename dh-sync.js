/* DarkHead — sincronía: reloj MIDI (mandar y seguir) y Ableton Link.
 *  · MIDI: Web MIDI donde lo hay (Chrome, Edge, los programas de Mac y Windows) y window.SHSync en la app de Android.
 *  · Link: implementación propia del protocolo (UDP en el grupo 224.76.78.75:20808); la red la ponen los programas de escritorio (shDesktop.udp) y la
 *    app de Android (SHSync). En una página web normal no se puede.
 * Horas: todo en milisegundos de performance.now(). Las reglas del reloj MIDI salen de la guía de GEN-1, de Bruno. */
(function (G) {
  'use strict';
  const DH = G.DH = G.DH || {}, pnow = () => performance.now(), b64 = u => { let s = ''; for (const v of u) s += String.fromCharCode(v); return btoa(s); }, unb = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const NAT = () => G.SHSync || null;
  /* ---- hora de Android ↔ performance.now() ---- */
  let natOff = null; const natCal = () => { const N = NAT(); let best = 1e9; for (let i = 0; i < 12; i++) { const a = pnow(), n = N.now(), b = pnow(); if (b - a < best) { best = b - a; natOff = (a + b) / 2 - n; } } return natOff; }, fromNat = t => t + (natOff == null ? natCal() : natOff), toNat = t => t - (natOff == null ? natCal() : natOff);
  const EV = {}; G.__shSyncEv = (type, a, b, t) => { const f = EV[type]; if (f) f(a, b, t ? fromNat(t) : pnow()); };

  /* ---------------- puertos MIDI ---------------- */
  const MP = DH.midiPorts = {
    ok: () => !!(NAT() || (typeof navigator !== 'undefined' && navigator.requestMIDIAccess)), acc: null, cb: null, onports: null, opened: new Set(),
    async init() { if (NAT()) { natCal(); setInterval(natCal, 30000); EV.midi = (k, d, t) => MP.cb && MP.cb(unb(d), t, k); EV.ports = () => MP.onports && MP.onports(); return this.list(); }
      if (!this.acc) { this.acc = await navigator.requestMIDIAccess(); this.acc.onstatechange = () => { this.hook(); if (this.onports) this.onports(); }; } this.hook(); return this.list(); },
    list() { if (NAT()) { try { return JSON.parse(NAT().midiList()); } catch (e) { return { in: [], out: [] }; } } const L = m => m ? [...m.values()].map(p => ({ id: p.id, name: p.name || 'MIDI' })) : []; return { in: L(this.acc && this.acc.inputs), out: L(this.acc && this.acc.outputs) }; },
    hook() { if (NAT()) { for (const p of this.list().in) if (!this.opened.has(p.id)) { this.opened.add(p.id); NAT().midiIn(p.id); } return; } if (this.acc) this.acc.inputs.forEach(i => { i.onmidimessage = e => { if (this.cb) this.cb(e.data, e.timeStamp || pnow(), i.id); }; }); },
    send(id, bytes, t) { if (NAT()) { if (!this.opened.has('o' + id)) { this.opened.add('o' + id); NAT().midiOut(id); } NAT().midiSend(id, b64(bytes), toNat(t || pnow())); return; } const o = this.acc && this.acc.outputs.get(id); if (o) try { o.send(bytes, t || 0); } catch (e) {} }
  };

  /* ---------------- seguir un reloj MIDI ---------------- */
  DH.ClockIn = class {   // H: {start(beat, t), stop(), steer(beat, t, bpm), base()}
    constructor(H) { this.H = H; this.reset(); this.off = 5; this.jit = []; }
    reset() { this.dt = 0; this.last = 0; this.k = -1; this.pos = 0; this.run = false; this.arm = false; this.n = 0; this.avg = 0; }
    bpm() { return this.dt > 0 ? 2500 / this.dt : 0; }
    msg(d, t) {
      const s = d[0];
      if (s === 0xF8) {
        const p = this.last ? t - this.last : 0; this.last = t;
        if (p > 0 && p < 3) { /* dos en el mismo paquete: vale la duración anterior */ } else if (p > 150 || !this.dt) { this.dt = p > 0 && p < 150 ? p : this.dt || 2500 / this.H.base(); this.n = 0; } else { this.jit.push(p - this.dt); if (this.jit.length > 48) this.jit.shift(); this.dt = (3 * this.dt + p) / 4; this.n++; }
        this.avg = this.avg && Math.abs(this.avg - this.dt) < this.dt * 0.03 ? this.avg + (this.dt - this.avg) / Math.min(48, this.n + 1) : this.dt;   // media larga: el tempo que se enseña y con el que se estiran los loops
        if (this.arm) { this.arm = false; this.run = true; this.k = 0; this.H.start(this.pos, t + this.off, 2500 / this.dt); } else if (this.run) { this.k++; this.est = this.est == null || p > 150 ? t : this.est + this.dt; const e = t - this.est; this.est += e * 0.25; if (this.k % 3 === 0) this.H.steer(this.pos + this.k / 24, this.est + this.off, 2500 / this.avg); } if (this.k === 0) this.est = t;
      } else if (s === 0xFA) { this.pos = 0; this.arm = true; this.run = false; this.H.ready(); } else if (s === 0xFB) { this.arm = true; this.run = false; this.H.ready(); } else if (s === 0xFC) { if (this.run) this.pos += (this.k + 1) / 24; this.run = this.arm = false; this.H.stop(); } else if (s === 0xF2) this.pos = (d[1] | d[2] << 7) / 4;
    }
    check(t) { if (this.run && this.last && t - this.last > 300) { this.run = false; this.H.stop('Se ha perdido el reloj MIDI'); } }
    jitter() { if (this.jit.length < 6) return 0; const m = this.jit.reduce((a, b) => a + b, 0) / this.jit.length; return Math.sqrt(this.jit.reduce((a, b) => a + (b - m) ** 2, 0) / this.jit.length); }
  };
  /* ---------------- mandar reloj MIDI ---------------- */
  DH.ClockOut = class {   // time(beat) → performance.now() en que debe oírse esa negra
    constructor(send) { this.send = send; this.k = null; }
    start(beat, t) { this.k = Math.ceil(beat * 24 - 1e-6); const sp = Math.round(beat * 4); if (beat > 0.001) this.send([0xF2, sp & 127, sp >> 7 & 127], t - 4); this.send([beat > 0.001 ? 0xFB : 0xFA], t - 2); }
    upTo(beat, time) { if (this.k == null) return; while (this.k / 24 < beat - 1e-9) { this.send([0xF8], time(this.k / 24)); this.k++; } }
    stop() { if (this.k == null) return; this.k = null; this.send([0xFC], pnow()); }
  };

  /* ---------------- Ableton Link ---------------- */
  const GRP = '224.76.78.75', PORT = 20808, DISC = [0x5F, 0x61, 0x73, 0x64, 0x70, 0x5F, 0x76, 1], MEAS = [0x5F, 0x6C, 0x69, 0x6E, 0x6B, 0x5F, 0x76, 1];   // «_asdp_v»1 y «_link_v»1
  const K = s => s.split('').reduce((a, c) => a * 256 + c.charCodeAt(0), 0), hex = u => [...u].map(v => v.toString(16).padStart(2, '0')).join('');
  const i64 = v => { const u = new Uint8Array(8); new DataView(u.buffer).setBigInt64(0, BigInt(Math.round(v))); return u; }, entry = (k, ...parts) => { const n = parts.reduce((a, p) => a + p.length, 0), u = new Uint8Array(8 + n), d = new DataView(u.buffer); d.setUint32(0, K(k)); d.setUint32(4, n); let o = 8; for (const p of parts) { u.set(p, o); o += p.length; } return u; }, cat = l => { const u = new Uint8Array(l.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of l) { u.set(p, o); o += p.length; } return u; };
  const parse = (u, at) => { const d = new DataView(u.buffer, u.byteOffset, u.byteLength), o = {}; while (at + 8 <= u.length) { const k = d.getUint32(at), n = d.getUint32(at + 4); at += 8; if (at + n > u.length) break; const s = String.fromCharCode(k >>> 24, k >> 16 & 255, k >> 8 & 255, k & 255), v = u.subarray(at, at + n), D = new DataView(u.buffer, u.byteOffset + at, n), q = i => Number(D.getBigInt64(i)); if (s === 'tmln' && n >= 24) o.tl = { mpb: q(0), bo: q(8), to: q(16) }; else if (s === 'sess') o.sess = v.slice(); else if (s === 'stst' && n >= 17) o.ss = { on: !!v[0], beat: q(1), t: q(9) }; else if (s === 'mep4') o.ep = { ip: [...v.slice(0, 4)].join('.'), port: D.getUint16(4) }; else if (s === '__ht') o.ht = q(0); else if (s === '__gt') o.gt = q(0); else if (s === '_pgt') o.pgt = q(0); at += n; } return o; };
  const same = (a, b) => a && b && hex(a) === hex(b);
  DH.Link = class {   // net: {open(cb) → [{ip, port}], send(from, host, port, u8), close(), now()}; horas de net en ms. cb({host, port, mine, data, t})
    constructor(net) {
      this.net = net; this.id = crypto.getRandomValues(new Uint8Array(8)); this.id[0] = this.id[0] % 93 + 33; this.peers = new Map(); this.sess = this.id.slice(); this.mpb = 500000; this.x = 0; this.tl = { mpb: 500000, bo: 0, to: 0 }; this.ss = { on: false, beat: 0, t: 0 }; this.useSS = false; this.meas = null; this.known = new Map(); this.cb = {}; this.on = false;
    }
    us() { return this.net.now() * 1000; } ghost(h) { return h + this.x; } host(g) { return g - this.x; }
    async open() { this.x = -this.us(); this.eps = await this.net.open(m => { try { this.recv(m); } catch (e) { console.warn('[DarkHead] link', e); } }); if (!this.eps.length) throw new Error('no hay red local'); this.on = true; this.alive(); this.tm = setInterval(() => this.alive(), 250); }
    close() { if (!this.on) return; this.on = false; clearInterval(this.tm); this.msg(3, false); setTimeout(() => this.net.close(), 60); this.peers.clear(); this.stopMeas(); }
    state(ep) { return [entry('tmln', i64(this.tl.mpb), i64(this.tl.bo), i64(this.tl.to)), entry('sess', this.sess), entry('stst', Uint8Array.of(this.ss.on ? 1 : 0), i64(this.ss.beat), i64(this.ss.t)), entry('mep4', Uint8Array.from(ep.ip.split('.').map(Number)), Uint8Array.of(ep.port >> 8, ep.port & 255))]; }
    msg(type, st, to) { for (const e of this.eps || []) { if (to && to.mine && to.mine !== e.ip) continue; const u = cat([Uint8Array.from(DISC), Uint8Array.of(type, type === 3 ? 0 : 5, 0, 0), this.id].concat(st ? this.state(e) : [])); this.net.send(e.ip, to ? to.host : GRP, to ? to.port : PORT, u); } }
    alive() { if (!this.on) return; const now = pnow(); for (const [k, p] of this.peers) if (now > p.dead) { this.peers.delete(k); this.changed(); } this.msg(1, true); }
    changed() { const s = [...this.peers.values()].filter(p => same(p.sess, this.sess)).length; if (s !== this.count) { this.count = s; if (this.cb.peers) this.cb.peers(s); } if (!s && !same(this.sess, this.id) && ![...this.peers.values()].length) { this.sess = this.id.slice(); } }
    recv(m) {
      const u = m.data; if (u.length < 9) return; if (DISC.every((v, i) => u[i] === v)) {
        const type = u[8], ttl = u[9], id = u.slice(12, 20), k = hex(id); if (k === hex(this.id)) return; if (type === 3) { this.peers.delete(k); this.changed(); return; }
        const o = parse(u, 20); if (!o.tl || !o.sess) return; const P = this.peers.get(k) || {}; Object.assign(P, { dead: pnow() + ttl * 1000 + 250, sess: o.sess, tl: o.tl, ss: o.ss, ep: o.ep || P.ep, mine: m.mine || (this.eps.find(e => o.ep && e.ip.split('.').slice(0, 3).join('.') === o.ep.ip.split('.').slice(0, 3).join('.')) || this.eps[0]).ip }); this.peers.set(k, P); if (type === 1) this.msg(2, true, { host: m.host, port: m.port, mine: P.mine });
        if (same(o.sess, this.sess)) { if (o.tl.bo > this.tl.bo) this.setTl(o.tl); if (o.ss && o.ss.t > this.ss.t) { this.ss = o.ss; if (this.useSS && this.cb.startStop) this.cb.startStop(o.ss.on, this.host(o.ss.t) / 1000); } this.changed(); } else { const kn = this.known.get(hex(o.sess)); if (!kn || kn.again && pnow() > kn.again) this.measure(o.sess, P); this.changed(); }
      } else if (MEAS.every((v, i) => u[i] === v)) {
        if (u[8] === 1) {   // nos miden: la hora de la sesión, al momento
          if (u.length > 80) return; const at = (m.t * 1000 + this.us()) / 2, r = cat([Uint8Array.from(MEAS), Uint8Array.of(2), entry('sess', this.sess), entry('__gt', i64(this.ghost(at + 100))), u.slice(9)]); this.net.send(m.mine || '', m.host, m.port, r);
        } else if (u[8] === 2) this.pong(parse(u, 9), m.t * 1000);
      }
    }
    setTl(tl) { const b = this.tl; this.tl = tl; this.mpb = tl.mpb; if (Math.abs(b.mpb - tl.mpb) > 1 && this.cb.tempo) this.cb.tempo(6e7 / tl.mpb); }
    /* medir la hora de otra sesión: 100 muestras y la mediana */
    measure(sess, P) { if (this.meas || !P.ep) return; const M = this.meas = { sess, P, d: [], n: 0, pg: 0, t: 0 }; this.ping(); M.tm = setInterval(() => { if (pnow() - M.t > 50) { if (++M.miss > 8 || M.d.length > 100) this.endMeas(); else this.ping(); } }, 25); M.miss = 0; }
    ping() { const M = this.meas; if (!M) return; M.t = pnow(); const parts = [Uint8Array.from(MEAS), Uint8Array.of(1), entry('__ht', i64(this.us()))]; if (M.pg) parts.push(entry('_pgt', i64(M.pg))); this.net.send(M.P.mine, M.P.ep.ip, M.P.ep.port, cat(parts)); }
    pong(o, now) { const M = this.meas; if (!M || !same(o.sess, M.sess) || o.gt == null || o.ht == null) return; M.miss = 0; M.d.push(o.gt - (now + o.ht) / 2); if (o.pgt) M.d.push((o.gt + o.pgt) / 2 - o.ht); M.pg = o.gt; if (M.d.length > 100) this.endMeas(); else this.ping(); }
    stopMeas() { if (this.meas) clearInterval(this.meas.tm); this.meas = null; }
    endMeas() {
      const M = this.meas; this.stopMeas(); if (!M) return; const k = hex(M.sess); if (M.d.length < 20) { this.known.set(k, { again: pnow() + 2000 }); return; } M.d.sort((a, b) => a - b); const x = M.d[M.d.length >> 1]; this.known.set(k, { x, again: pnow() + 30000 });
      // gana la sesión que lleva más tiempo en marcha; si van casi a la par, la de identificador menor
      const h = this.us(), g0 = this.ghost(h), g1 = h + x, d = g1 - g0; if (same(M.sess, this.sess)) { this.x = x; return; } if (d > 500000 || (Math.abs(d) < 500000 && hex(M.sess) < hex(this.sess))) { this.sess = M.sess; this.x = x; let tl = M.P.tl, ss = M.P.ss; for (const p of this.peers.values()) if (same(p.sess, M.sess)) { if (p.tl.bo > tl.bo) tl = p.tl; if (p.ss && (!ss || p.ss.t > ss.t)) ss = p.ss; } this.tl = Object.assign({}, tl); this.mpb = tl.mpb; if (ss) this.ss = ss; this.alive(); if (this.cb.tempo) this.cb.tempo(6e7 / tl.mpb); if (this.cb.joined) this.cb.joined(); } this.changed();
    }
    /* negra de la sesión a la hora t (ms de net) y al revés: la negra 0 es el uno de todos */
    gb(g) { return this.tl.bo / 1e6 + (g - this.tl.to) / this.tl.mpb; } beatAt(t) { return this.gb(this.ghost(t * 1000)); } timeOf(beat) { return this.host(this.tl.to + (beat - this.tl.bo / 1e6) * this.tl.mpb) / 1000; } bpm() { return 6e7 / this.tl.mpb; }
    setTempo(bpm) { const mpb = Math.round(6e7 / bpm); if (Math.abs(mpb - this.tl.mpb) < 2) return; const g = this.ghost(this.us()), o = this.tl, b = Math.round(this.gb(g) * 1e6), bo = Math.max(b, o.bo + 1); this.tl = { mpb, bo, to: Math.round(g + (bo - b) / 1e6 * mpb) }; this.mpb = mpb; this.alive(); }
    setPlaying(on, t) { const g = this.ghost(t * 1000); this.ss = { on, beat: Math.round(this.gb(g) * 1e6), t: Math.round(Math.max(g, this.ss.t + 1)) }; this.alive(); }
  };
  /* red para Link en cada sitio */
  DH.linkNet = () => {
    if (NAT()) return { open: async cb => { natCal(); EV.udp = (a, d, t) => { const [host, port, mine] = a.split(':'); cb({ host, port: +port, mine, data: unb(d), t }); }; EV.error = m => console.warn('[DarkHead]', m); return JSON.parse(NAT().udpOpen()); }, send: (from, host, port, u) => NAT().udpSend(from, host, port, b64(u)), close: () => NAT().udpClose(), now: pnow };
    const D = G.shDesktop && G.shDesktop.udp; if (!D) return null; let off = 0; const cal = async () => { let best = 1e9, o = off; for (let i = 0; i < 15; i++) { const a = pnow(), n = await D.now(), b = pnow(); if (b - a < best) { best = b - a; o = (a + b) / 2 - n; } } off = o; }; let tm = 0;
    return { open: async cb => { await cal(); tm = setInterval(cal, 20000); return D.open(m => cb({ host: m.host, port: m.port, mine: m.mine, data: m.data instanceof Uint8Array ? m.data : new Uint8Array(m.data), t: m.t + off })); }, send: (from, host, port, u) => D.send(from, host, port, u), close: () => { clearInterval(tm); return D.close(); }, now: pnow };
  };
})(typeof window !== 'undefined' ? window : globalThis);
