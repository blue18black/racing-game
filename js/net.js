// 部屋の通信。部屋を作った人(ホスト)のブラウザへ、ほかの人が直接つなぐ(WebRTC)。
// 最初の引き合わせだけ、PeerJS の無料の中継所を使う。届くことが大事な sure と、新しさが大事な fast の2本を使い分ける。
const PREFIX = 'polygonkart-1-', SILENT = 14000;               // この時間だけ音沙汰がなければ、切れたとみなす
const RATE = 150, BURST = 600, TOO_BIG = 8192, UNKNOWN = 15000;                          // 1人から受け取る数(1秒あたりと、ためられる分)、細切れの1つの大きさ、名乗らない相手を待つ時間
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }] };

let loading = null;
/** 通信の部品は、オンラインを選んだときだけ読み込む */
const library = () => (loading ||= new Promise((ok, ng) => {
  const s = document.createElement('script');
  s.src = 'js/vendor/peerjs.min.js';
  s.onload = () => ok(window.peerjs.Peer);
  s.onerror = () => { loading = null; s.remove(); ng(new Error('offline')); };
  document.head.append(s);
}));

const open = async (id) => {
  const Peer = await library();
  return new Promise((ok, ng) => {
    const peer = new Peer(id, { config: ICE, debug: 0 }), timer = setTimeout(() => { peer.destroy(); ng(new Error('offline')); }, 12000);
    peer.once('open', () => { clearTimeout(timer); ok(peer); });
    peer.once('error', (e) => { clearTimeout(timer); peer.destroy(); ng(new Error(e.type === 'unavailable-id' ? 'taken' : 'offline')); });
  });
};

/** 遅れたら捨ててよいものを送る線。つながった線の中に、もう1本通す(別につなぐと、引き合わせの手間が2倍になる) */
function lane(c) {
  const d = c.peerConnection.createDataChannel('fast', { negotiated: true, id: 20, ordered: false, maxRetransmits: 0 });
  d.binaryType = 'arraybuffer';
  return { dataChannel: d, get open() { return d.readyState === 'open'; }, send: (v) => d.send(v), close: () => d.close() };
}

export class Link {
  /** on = { message(id, データ), fast(id, ArrayBuffer), left(id), closed() }。id はホストから見た相手の番号。相手がホストなら 0 */
  constructor(peer, host, on) {
    this.peer = peer; this.isHost = host; this.on = on;
    this.others = new Map();                                     // id → { sure, fast, heard }
    this.byPeer = new Map(); this.count = 0;
    this.offset = 0; this.rtt = 0; this.samples = [];
    this.timer = setInterval(() => this._beat(), 1000);
    this.bye = () => this.close();
    addEventListener('pagehide', this.bye);
    // 引き合わせの中継所との線は、切れてもつなぎ直す。始まっている対戦には影響しない
    peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
    peer.on('error', () => {});
  }

  static async host(on) {
    for (let i = 0; ; i++) {
      const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      try {
        const link = new Link(await open(PREFIX + code), true, on);
        link.code = code;
        link.peer.on('connection', (c) => link._accept(c));
        return link;
      } catch (e) { if (e.message !== 'taken' || i > 4) throw e; }
    }
  }

  static async join(code, on) {
    const peer = await open(undefined), to = PREFIX + code;
    const link = new Link(peer, false, on), o = { heard: performance.now() };
    link.code = code;
    try {
      o.sure = await new Promise((ok, ng) => {
        const tries = [], timers = [];
        let done = false, asked = false;
        const end = (c, error) => {
          if (done) return;
          done = true; timers.forEach(clearTimeout);
          for (const t of tries) if (t !== c) try { t.close(); } catch { /* 開いていない */ }
          if (c) ok(c); else ng(new Error(error));
        };
        // 一度に何人も入ると、引き合わせの返事が届かないことがある。つながるまで、少しずらしてやり直す
        const knock = () => { const c = peer.connect(to, { label: 'sure', reliable: true, serialization: 'json' }); if (!c) return; tries.push(c); c.on('open', () => end(c)); c.on('error', () => {}); };
        const ask = () => { if (asked || done) return; asked = true; Link.exists(code).then((found) => { asked = false; if (found === false) end(null, 'nobody'); }); };
        knock();
        for (const ms of [4500, 9500, 15000]) timers.push(setTimeout(knock, ms + Math.random() * 1200));
        timers.push(setTimeout(ask, 3000), setTimeout(() => end(null, 'blocked'), 24000));
        peer.on('error', (e) => { if (e.type === 'peer-unavailable') ask(); });          // 混んでいるだけでも出ることがあるので、本当に部屋がないかを聞き直す
      });
      o.fast = lane(o.sure);
    } catch (e) { link.close(); throw e; }
    o.heard = performance.now();
    link.others.set(0, o);
    link._listen(0, o);
    for (let i = 0; i < 6; i++) setTimeout(() => link._ping(), i * 120);
    return link;
  }

  /** その番号の部屋が今あるか。true=ある false=ない null=分からない。確かめるだけで、部屋には入らない */
  static exists(code) {
    return new Promise((done) => {
      const peers = [], timers = [];
      const end = (v) => { timers.forEach(clearTimeout); peers.forEach((p) => p.destroy()); peers.closed = true; done(v); };
      const ask = async () => {
        let peer; try { peer = await open(undefined); } catch { return; }
        if (peers.closed) { peer.destroy(); return; }
        peers.push(peer);
        peer.on('error', (e) => { if (e.type === 'peer-unavailable') end(false); });
        const c = peer.connect(PREFIX + code, { label: 'ask', reliable: true, serialization: 'json' });
        c.on('open', () => end(true)); c.on('error', () => {});
      };
      for (const ms of [0, 3500, 7500, 12000]) timers.push(setTimeout(ask, ms));       // 中継所は、部屋がなくても返事をしないことがある。返事がなければ聞き直す
      timers.push(setTimeout(() => end(null), 18000));
    });
  }

  _accept(c) {
    const now = performance.now();
    this.knocks = (this.knocks || []).filter((t) => now - t < 10000);
    if (this.knocks.push(now) > 80) { c.close(); return; }          // 短い間に続けて押しかけてきたら、受け付けない
    if (c.label !== 'sure') { c.on('open', () => setTimeout(() => c.close(), c.label === 'ask' ? 500 : UNKNOWN)); c.on('error', () => {}); return; }          // 部屋があるかを確かめに来ただけ。席は使わない
    let id = this.byPeer.get(c.peer), o = this.others.get(id);
    if (!o) {
      if (this.others.size >= 12) { c.close(); return; }          // いたずらで大量につながれないようにする
      id = ++this.count; o = { heard: performance.now() }; this.others.set(id, o); this.byPeer.set(c.peer, id);
      const mine = id;
      setTimeout(() => { if (!this.others.get(mine)?.known) this._gone(mine); }, UNKNOWN);          // つないだまま名乗らない相手に、席をふさがせない
    }
    if (o.sure?.open) { c.close(); return; }                      // 1人につき、線は1本だけ
    const old = o.sure;
    o.sure = c;                                                   // つながらずにやり直してきたら、新しいほうを使う
    try { old?.close(); } catch { /* 開いていない */ }
    c.on('open', () => { if (o.sure !== c || this.closed) return; o.fast = lane(c); this._listen(id, o); });
    c.on('close', () => { if (o.sure === c) this._gone(id); });
    c.on('error', () => {});
  }

  _listen(id, o) {
    const hear = (use) => (d) => {
      o.heard = performance.now();
      if (!this._room(id, o)) return;
      try { use(d); } catch (e) { console.warn('届いたデータを読めませんでした', e); }                        // 1つ壊れていても、ゲームは止めない
    };
    const fast = hear((d) => this._fast(id, d));
    o.fast.dataChannel.onmessage = (e) => fast(e.data);
    o.sure.on('data', hear((d) => { if (d && typeof d === 'object' && !Array.isArray(d)) this.on.message(id, d); }));
    if (!this.isHost) o.sure.on('close', () => this._gone(id));
  }

  /** 送りすぎていないか。ふつうに遊ぶと1秒に40くらい。続けて大量に送ってくる相手とは、線を切る */
  _room(id, o) {
    const now = performance.now();
    o.left = Math.min(BURST, (o.left ?? BURST) + ((now - (o.at ?? now)) / 1000) * RATE); o.at = now;
    if (o.left >= 1) { o.left--; return true; }
    if ((o.over = (o.over || 0) + 1) > 2000) this._gone(id);
    return false;
  }
  /** 名乗った相手として認める */
  admit(id) { const o = this.others.get(id); if (o) o.known = true; }

  _fast(id, d) {
    if ((d?.byteLength ?? d?.length ?? 0) > TOO_BIG) return;
    if (typeof d !== 'string') { if (d instanceof ArrayBuffer) this.on.fast(id, d); else if (ArrayBuffer.isView(d)) this.on.fast(id, d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)); return; }
    // 時計合わせ。c=送った時刻、h=ホストの時刻
    let m; try { m = JSON.parse(d); } catch { return; }
    if (!Number.isFinite(m?.c)) return;
    if (this.isHost) { const o = this.others.get(id); if (o) { o.rtt = Math.min(500, Math.max(0, Number(m.r) || 0)); this._raw(o, JSON.stringify({ c: m.c, h: performance.now() })); } return; }
    const now = performance.now(), rtt = now - m.c;
    if (!(rtt >= 0) || !Number.isFinite(m.h)) return;
    this.samples.push({ rtt, offset: m.h + rtt / 2 - now });
    if (this.samples.length > 16) this.samples.shift();
    const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));      // 一番早く返ってきたときの値が、一番正しい
    this.offset = best.offset; this.rtt = this.samples.reduce((a, s) => a + s.rtt, 0) / this.samples.length;
  }

  _ping() { const o = this.others.get(0); if (o) this._raw(o, JSON.stringify({ c: performance.now(), r: Math.round(this.rtt) })); }
  /** 前に送った分がまだ出ていないときは、送らずに捨てる。ためると、遅れた位置ばかりが届くようになる */
  _raw(o, d) { const c = o.fast; if (c?.open && (c.dataChannel?.bufferedAmount || 0) < 3000) try { c.send(d); } catch { /* 閉じる途中 */ } }

  _beat() {
    if (!this.isHost) this._ping(); 
    const now = performance.now(), late = now - (this.beatAt || now) > 4000;       // 自分が止まっていた直後は、相手のせいにしない
    this.beatAt = now;
    for (const [id, o] of [...this.others]) { if (late) o.heard = now; if (now - o.heard > SILENT) this._gone(id); }
  }

  _gone(id) {
    const o = this.others.get(id);
    if (!o || this.closed) return;
    this.others.delete(id);
    for (const [k, v] of this.byPeer) if (v === id) this.byPeer.delete(k);
    for (const c of [o.sure, o.fast]) try { c?.close(); } catch { /* もう閉じている */ }
    if (this.isHost) this.on.left(id); else { this.close(); this.on.closed(); }
  }
  drop(id) { this._gone(id); }

  /** ホストの時計での、今の時刻(ミリ秒) */
  now() { return performance.now() + this.offset; }
  /** 確実に届ける。to を省くと全員へ */
  send(data, to) { for (const [id, o] of this.others) if ((to === undefined || to === id) && o.sure?.open) try { o.sure.send(data); } catch { /* 閉じる途中 */ } }
  /** 遅れたら捨ててよいもの */
  sendFast(buffer) { for (const o of this.others.values()) this._raw(o, buffer); }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.timer);
    removeEventListener('pagehide', this.bye);
    for (const o of this.others.values()) for (const c of [o.sure, o.fast]) try { c?.close(); } catch { /* もう閉じている */ }
    try { this.peer.destroy(); } catch { /* もう閉じている */ }
  }
}
