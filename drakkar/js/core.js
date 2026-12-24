// DRAKKAR BASTON — règles du jeu (arbitre). Tourne soit dans le serveur Node (multijoueur),
// soit directement dans la page (partie solo contre les robots, sans serveur).
const NAMES = ['Ragnar', 'Olaf', 'Bjorn', 'Astrid', 'Sigrid', 'Harald', 'Freya', 'Ivar', 'Gunnar', 'Helga', 'Leif', 'Ingrid', 'Knut', 'Thora', 'Erik', 'Ulf', 'Solveig', 'Rollo', 'Hilda', 'Sven'];
const BOT_NAMES = ['Robot Grognon', 'Robot Moustachu', 'Robot Puant', 'Robot Bigleux', 'Robot Pataud', 'Robot Braillard', 'Robot Chauve', 'Robot Teigneux', 'Robot Glouton', 'Robot Ronchon', 'Robot Bavard', 'Robot Frileux'];
const BOT_HP = [70, 100, 135];
const MAX_CREW = 6;
const SPOTS = 8;
const HEAD_FX = ['bump', 'bump', 'black', 'tooth', 'tooth', 'tooth', 'nose', 'horn'];

// io.send(id, obj) : envoie un message à un participant ; io.log(texte) : journal (facultatif)
export function createGame(io) {
  const log = io.log || (() => {});
  const all = new Map(); // id -> {id, name, spot, spec, lastHit}
  const settings = { crew: 1, bots: true, level: 1, gore: true };
  let phase = 'hall', roster = [], owners = [0, 0], crewSize = 1, winner = -1, countEnd = 0, timer = null, tally = {}, matchNo = 0;
  let tbl = null, ttimer = null, nextMode = 'boats';

  const humans = () => [...all.values()].filter(p => !p.spec).sort((a, b) => a.id - b.id);
  function pubState() {
    return {
      t: 'state', phase, settings, crewSize, winner, matchNo,
      countMs: phase === 'count' ? Math.max(0, countEnd - Date.now()) : 0,
      players: humans().map(p => ({ id: p.id, name: p.name, spot: p.spot })),
      roster, owners, tally, nextMode,
      tbl: tbl && { round: tbl.round, stage: tbl.stage, ms: Math.max(0, tbl.deadline - Date.now()), winner: tbl.winner || null, seats: tbl.seats.map(s => ({ id: s.id, name: s.name, human: s.human, pid: s.pid, alive: s.alive, shield: s.shield, pressed: s.pressed })) },
    };
  }
  function broadcast(obj, exceptId) { for (const p of all.values()) if (p.id !== exceptId) io.send(p.id, obj); }
  function pushState() { broadcast(pubState()); }
  function computeOwners() {
    const hs = humans(); const host = hs.length ? hs[0].id : 0;
    for (let t = 0; t < 2; t++) {
      const h = roster.find(v => v.team === t && v.human && all.has(v.pid));
      owners[t] = h ? h.pid : host;
    }
  }
  function startMatch() {
    timer = null;
    const hs = humans();
    if (!hs.length) { phase = 'hall'; return; }
    const teams = [[], []];
    hs.forEach((p, i) => teams[i % 2].push(p));
    const n = Math.max(1, settings.crew, teams[0].length, teams[1].length);
    crewSize = n; roster = [];
    let b = Math.floor(Math.random() * BOT_NAMES.length);
    for (let t = 0; t < 2; t++) {
      let seat = 0;
      for (const p of teams[t]) roster.push({ id: 'p' + p.id, team: t, seat: seat++, human: true, pid: p.id, name: p.name, hp: 100, max: 100, alive: true, armor: 4, helm: true });
      const wantBots = settings.bots ? n : (teams[t].length ? 0 : 1);
      while (seat < wantBots) {
        const hp = BOT_HP[settings.level] || 100;
        roster.push({ id: 'b' + t + '_' + seat, team: t, seat, human: false, pid: 0, name: BOT_NAMES[b++ % BOT_NAMES.length], hp, max: hp, alive: true, armor: 4, helm: true });
        seat++;
      }
    }
    tally = {}; winner = -1; matchNo++; phase = 'match';
    computeOwners(); pushState();
  }
  function toHall() { timer = null; clearTimeout(ttimer); ttimer = null; tbl = null; phase = 'hall'; roster = []; winner = -1; pushState(); }

  // ------------------------------------------------------------ la table aux boutons rouges
  // Chacun est assis sur une chaise au-dessus de l'eau. À chaque manche, on appuie sur un de ses boutons :
  // rien, un bouclier (annule une chute), la foudre (fait tomber un autre joueur) ou la trappe. Le dernier assis gagne.
  const seatOf = (id) => tbl.seats.find(s => s.id === id);
  function startTable() {
    timer = null;
    const hs = humans().slice(0, 8);
    if (!hs.length) { phase = 'hall'; return; }
    const seats = hs.map(p => ({ id: 'p' + p.id, name: p.name, human: true, pid: p.id, alive: true, shield: false, pressed: false, b: -1 }));
    const want = Math.min(8, settings.bots ? Math.max(4, seats.length) : Math.max(2, seats.length));
    let b = Math.floor(Math.random() * BOT_NAMES.length), k = 0;
    while (seats.length < want) seats.push({ id: 't' + (k++), name: BOT_NAMES[b++ % BOT_NAMES.length], human: false, pid: 0, alive: true, shield: false, pressed: false, b: -1 });
    for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    tbl = { round: 0, seats, deadline: 0, stage: 'pick', winner: null };
    roster = []; winner = -1; tally = {}; matchNo++; phase = 'table';
    nextRound();
  }
  function nextRound() {
    if (phase !== 'table' || !tbl) return;
    tbl.round++; tbl.stage = 'pick'; tbl.deadline = Date.now() + 9000;
    for (const s of tbl.seats) { s.pressed = false; s.b = -1; }
    const r = tbl.round;
    for (const s of tbl.seats) if (s.alive && !s.human) setTimeout(() => { if (phase === 'table' && tbl && tbl.round === r && tbl.stage === 'pick' && s.alive && !s.pressed) press(s, Math.floor(Math.random() * 3)); }, 1300 + Math.random() * 5200);
    clearTimeout(ttimer); ttimer = setTimeout(resolveRound, 9000);
    pushState();
  }
  function press(s, b) {
    s.pressed = true; s.b = Math.max(0, Math.min(2, b | 0));
    broadcast({ t: 'tpress', id: s.id, b: s.b });
    if (tbl.seats.every(x => !x.alive || x.pressed)) { clearTimeout(ttimer); ttimer = setTimeout(resolveRound, 1000); }
  }
  function resolveRound() {
    if (phase !== 'table' || !tbl || tbl.stage !== 'pick') return;
    tbl.stage = 'reveal';
    const alive = tbl.seats.filter(s => s.alive);
    const pFall = Math.min(0.55, 0.2 + tbl.round * 0.05);
    const res = [];
    for (const s of alive) {
      if (!s.pressed) { s.pressed = true; s.b = Math.floor(Math.random() * 3); }
      const r = Math.random();
      res.push({ id: s.id, b: s.b, out: r < pFall ? 'fall' : (r < pFall + 0.16 ? 'shield' : (r < pFall + 0.36 ? 'zap' : 'none')), target: null });
    }
    for (const r of res) if (r.out === 'shield') seatOf(r.id).shield = true;
    const falling = new Set();
    for (const r of res) if (r.out === 'zap') { const others = alive.filter(s => s.id !== r.id); if (others.length) { r.target = others[Math.floor(Math.random() * others.length)].id; falling.add(r.target); } }
    for (const r of res) if (r.out === 'fall') falling.add(r.id);
    const fell = [], saved = [];
    for (const id of falling) { const s = seatOf(id); if (s.shield) { s.shield = false; saved.push(id); } else { s.alive = false; fell.push(id); } }
    let revived = false;
    if (!tbl.seats.some(s => s.alive)) { revived = true; for (const id of fell) seatOf(id).alive = true; } // tous tombés ensemble : mort subite, on rejoue
    broadcast({ t: 'tres', round: tbl.round, res, fell, saved, revived });
    pushState();
    const left = tbl.seats.filter(s => s.alive).length;
    clearTimeout(ttimer);
    ttimer = setTimeout(left <= 1 ? endTable : nextRound, revived ? 7500 : 6000);
  }
  function endTable() {
    if (phase !== 'table' || !tbl) return;
    const w = tbl.seats.find(s => s.alive);
    tbl.winner = w ? w.id : null; tbl.stage = 'end';
    phase = 'tend'; pushState();
    clearTimeout(timer); timer = setTimeout(toHall, 12000);
  }
  function checkEnd() {
    if (phase !== 'match') return;
    const alive = [0, 0];
    for (const v of roster) if (v.alive) alive[v.team]++;
    if (alive[0] > 0 && alive[1] > 0) return;
    winner = alive[0] > 0 ? 0 : (alive[1] > 0 ? 1 : -1);
    phase = 'end'; pushState();
    clearTimeout(timer); timer = setTimeout(toHall, 11000);
  }
  function pickFx(v, part) {
    if (part !== 'h') return 'blood';
    const frac = v.hp / v.max, pool = HEAD_FX.slice();
    if (frac < 0.65) pool.push('eye', 'eye', 'tooth');
    if (frac < 0.35) pool.push('eye', 'eye', 'horn');
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function onHit(p, m) {
    if (phase !== 'match' || p.spec) return;
    const now = Date.now();
    if (now - (p.lastHit || 0) < 120) return;
    p.lastHit = now;
    const v = roster.find(x => x.id === m.id);
    if (!v || !v.alive) return;
    const att = roster.find(x => x.id === (m.by || 'p' + p.id));
    if (!att || !att.alive || att.team === v.team) return;
    if (att.human ? att.pid !== p.id : owners[att.team] !== p.id) return;
    let dmg = Math.max(1, Math.min(40, Number(m.dmg) || 0));
    const part = m.part === 'h' ? 'h' : 'b';
    let fx;
    if (part === 'b') { // au corps : l'armure encaisse et saute pièce par pièce, ensuite ça fait mal
      if (v.armor > 0) { v.armor--; fx = 'armor'; dmg *= 0.3; } else { fx = 'blood'; dmg *= 0.8; }
    } else if (v.helm && Math.random() < 0.55) { v.helm = false; fx = 'helm'; dmg *= 0.5; } // le casque s'envole
    else {
      fx = settings.gore ? pickFx(v, part) : (Math.random() < 0.5 ? 'bump' : 'black');
      if (fx === 'horn' && !v.helm) fx = 'bump';
    }
    dmg = Math.max(1, Math.round(dmg));
    v.hp = Math.max(0, v.hp - dmg);
    const tl = tally[att.name] || (tally[att.name] = { teeth: 0, eyes: 0, kills: 0 });
    if (fx === 'tooth') tl.teeth++;
    if (fx === 'eye') tl.eyes++;
    broadcast({ t: 'dmg', id: v.id, hp: v.hp, fx, part, by: att.id, dir: m.dir || [0, 0, 0] });
    if (v.hp <= 0) { v.alive = false; tl.kills++; broadcast({ t: 'fall', id: v.id, by: att.id }); checkEnd(); }
  }
  function freeSpot() {
    const used = new Set(humans().map(p => p.spot));
    for (let i = 0; i < SPOTS; i++) if (!used.has(i)) return i;
    return humans().length % SPOTS;
  }
  function freeName(id) {
    const used = new Set(humans().map(p => p.name));
    const free = NAMES.filter(n => !used.has(n));
    return free.length ? free[Math.floor(Math.random() * free.length)] : 'Viking ' + id;
  }

  return {
    count: () => humans().length,
    join(id, opts = {}) {
      const spec = !!opts.spec;
      const p = { id, spec, name: spec ? 'Caméra' : freeName(id), spot: spec ? -1 : freeSpot(), lastHit: 0 };
      all.set(id, p);
      io.send(id, { t: 'welcome', id, name: p.name, spec });
      if (!spec && (phase === 'match' || phase === 'end')) computeOwners();
      pushState();
      log('  + ' + p.name + ' est entre (' + humans().length + ' viking' + (humans().length > 1 ? 's' : '') + ')');
    },
    message(id, m) {
      const p = all.get(id); if (!p || !m) return;
      if (p.spec && m.t !== 'ping') return; // la caméra regarde, elle n'agit pas
      switch (m.t) {
        case 'p': broadcast({ t: 'p', id, a: m.a, par: m.par }, id); break;
        case 'b': if (owners[m.team] === id) broadcast({ t: 'b', team: m.team, s: m.s }, id); break;
        case 'bots': if (owners[m.team] === id) broadcast({ t: 'bots', team: m.team, a: m.a }, id); break;
        case 'st': { const o = owners[m.team]; if (o && o !== id) io.send(o, { t: 'st', team: m.team, f: m.f, w: m.w }); break; }
        case 'hit': onHit(p, m); break;
        case 'set':
          if (phase !== 'hall') break;
          if (m.k === 'crew') settings.crew = Math.max(1, Math.min(MAX_CREW, settings.crew + (m.v > 0 ? 1 : -1)));
          else if (m.k === 'bots') settings.bots = !settings.bots;
          else if (m.k === 'level') settings.level = (settings.level + 1) % 3;
          else if (m.k === 'gore') settings.gore = !settings.gore;
          pushState();
          break;
        case 'press': if (phase === 'table' && tbl && tbl.stage === 'pick') { const s = seatOf('p' + id); if (s && s.alive && !s.pressed) press(s, m.b); } break;
        case 'go':
          if (phase === 'hall') { nextMode = m.mode === 'table' ? 'table' : 'boats'; phase = 'count'; countEnd = Date.now() + 5000; clearTimeout(timer); timer = setTimeout(nextMode === 'table' ? startTable : startMatch, 5000); pushState(); }
          else if (phase === 'count') { clearTimeout(timer); timer = null; phase = 'hall'; pushState(); }
          break;
        case 'rtc': if (all.has(m.to)) io.send(m.to, { t: 'rtc', from: id, d: m.d }); break;
        case 'ping': io.send(id, { t: 'pong', n: m.n }); break;
      }
    },
    leave(id) {
      const p = all.get(id); if (!p) return;
      all.delete(id);
      log('  - ' + p.name + ' est parti');
      if (p.spec) return;
      const v = roster.find(x => x.pid === id && x.human);
      if (v && v.alive && phase === 'match') { v.alive = false; broadcast({ t: 'fall', id: v.id, by: '' }); }
      if (!humans().length) { clearTimeout(timer); clearTimeout(ttimer); timer = null; ttimer = null; tbl = null; phase = 'hall'; roster = []; pushState(); return; }
      if (phase === 'table' && tbl) {
        const s = seatOf('p' + id);
        if (s && s.alive) { s.alive = false; broadcast({ t: 'tres', round: tbl.round, res: [], fell: [s.id], saved: [], revived: false }); if (tbl.seats.filter(x => x.alive).length <= 1 && tbl.stage === 'pick') { clearTimeout(ttimer); ttimer = setTimeout(endTable, 2500); tbl.stage = 'reveal'; } }
      }
      if (phase === 'match' || phase === 'end') computeOwners();
      pushState(); checkEnd();
    },
  };
}
