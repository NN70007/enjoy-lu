// DRAKKAR BASTON — règles du jeu (arbitre). Tourne soit dans le serveur Node (multijoueur),
// soit directement dans la page (partie solo contre les robots, sans serveur).
const NAMES = ['Ragnar', 'Olaf', 'Bjorn', 'Astrid', 'Sigrid', 'Harald', 'Freya', 'Ivar', 'Gunnar', 'Helga', 'Leif', 'Ingrid', 'Knut', 'Thora', 'Erik', 'Ulf', 'Solveig', 'Rollo', 'Hilda', 'Sven'];
const BOT_NAMES = ['Moustache', 'xX_Thor_Xx', 'BjornLeBG', 'Ragnar2012', 'PetitViking', 'LokiTV', 'HacheMan', 'Sven_Pro', 'OlafLeFou', 'Freya_GG', 'IvarSansOs', 'GunnarYT', 'Brutus59', 'ErikLeRouge', 'Tata_Helga', 'DarkOdin', 'Pagaie2Feu', 'KrakenSlayer', 'MamieViking', 'NoobMaster'];
const BOT_HP = [70, 100, 135];
const MAX_CREW = 6, MAX_BOATS = 4;
const SPOTS = 8;
const HEAD_FX = ['bump', 'bump', 'black', 'tooth', 'tooth', 'tooth', 'nose', 'horn'];

// io.send(id, obj) : envoie un message à un participant ; io.log(texte) : journal (facultatif)
export function createGame(io) {
  const log = io.log || (() => {});
  const all = new Map(); // id -> {id, name, spot, spec, lastHit}
  const settings = { crew: 1, bots: true, level: 1, gore: true, boats: 2, coop: false };
  let phase = 'hall', roster = [], owners = [0, 0], sides = [0, 1], crewSize = 1, winner = -1, countEnd = 0, timer = null, tally = {}, matchNo = 0;
  let tbl = null, ttimer = null, nextMode = 'boats', votes = {}, env = 0, arc = false;

  const humans = () => [...all.values()].filter(p => !p.spec).sort((a, b) => a.id - b.id);
  function pubState() {
    return {
      t: 'state', phase, settings, crewSize, winner, matchNo,
      countMs: phase === 'vote' ? Math.max(0, countEnd - Date.now()) : 0,
      votes: phase === 'vote' ? { boats: Object.values(votes).filter(x => x === 'boats').length, table: Object.values(votes).filter(x => x === 'table').length } : null,
      pv: tallyParams(),
      players: humans().map(p => ({ id: p.id, name: p.name, spot: p.spot, look: p.look, lv: p.lv })),
      env,
      roster, owners, sides, tally, nextMode, arc,
      tbl: tbl && { round: tbl.round, stage: tbl.stage, turn: tbl.turn, ms: Math.max(0, tbl.deadline - Date.now()), winner: tbl.winner || null, nb: tbl.buttons.length, deal: tbl.deal, used: tbl.buttons.map(b => b.used ? 1 : 0), seats: tbl.seats.map(s => ({ id: s.id, name: s.name, human: s.human, pid: s.pid, look: s.look, alive: s.alive, shield: s.shield })) },
    };
  }
  function broadcast(obj, exceptId) { for (const p of all.values()) if (p.id !== exceptId) io.send(p.id, obj); }
  function pushState() { broadcast(pubState()); }
  function computeOwners() {
    const hs = humans(); const host = hs.length ? hs[0].id : 0;
    for (let t = 0; t < sides.length; t++) {
      const h = roster.find(v => v.team === t && v.human && all.has(v.pid));
      owners[t] = h ? h.pid : host;
    }
  }
  // Vote : le premier qui choisit un jeu lance un minuteur de 20 secondes ; chacun vote sur son propre menu ; la majorité l'emporte.
  const pv = {}; // vote des réglages par joueur : { crew, bots }
  function voteParam(id, m) {
    if (phase !== 'hall' && phase !== 'vote') return;
    const o = pv[id] || (pv[id] = {});
    if (m.crew) o.crew = Math.max(1, Math.min(5, m.crew | 0));
    if (typeof m.bots === 'boolean') o.bots = m.bots;
    pushState();
  }
  function tallyParams() {
    const crew = [0, 0, 0, 0, 0], bots = [0, 0];
    for (const p of humans()) { const o = pv[p.id]; if (!o) continue; if (o.crew) crew[o.crew - 1]++; if (o.bots === true) bots[0]++; else if (o.bots === false) bots[1]++; }
    return { crew, bots };
  }
  function applyParams() {
    const t = tallyParams(), hs = humans().length;
    let best = 0; t.crew.forEach((n, i) => { if (n > t.crew[best]) best = i; });
    if (t.crew[best] > 0) settings.crew = best + 1; else settings.crew = Math.max(1, Math.min(5, settings.crew));
    if (t.bots[0] + t.bots[1] > 0) settings.bots = t.bots[0] >= t.bots[1];
    // 8 joueurs à 2 par drakkar = 4 drakkars ; 4 joueurs seuls = 4 drakkars ; jamais moins de 2
    settings.boats = Math.max(2, Math.min(MAX_BOATS, Math.ceil(hs / settings.crew))); settings.coop = false;
  }
  function vote(id, mode) {
    mode = 'boats'; // le tir à l'arc est retiré : il ne reste que les drakkars
    if (phase === 'hall') { phase = 'vote'; votes = {}; countEnd = Date.now() + 20000; clearTimeout(timer); timer = setTimeout(endVote, 20000); }
    if (phase !== 'vote') return;
    votes[id] = mode;
    const hs = humans();
    if (hs.every(p => votes[p.id]) && countEnd - Date.now() > 3000) { countEnd = Date.now() + 3000; clearTimeout(timer); timer = setTimeout(endVote, 3000); } // tout le monde a voté : on n'attend pas
    pushState();
  }
  function endVote() {
    timer = null; if (phase !== 'vote') return;
    const ids = new Set(humans().map(p => p.id)); let b = 0, t = 0;
    for (const k of Object.keys(votes)) if (ids.has(+k)) { if (votes[k] === 'table') t++; else b++; }
    nextMode = t > b ? 'table' : (b > t ? 'boats' : (t === 0 ? 'boats' : (Math.random() < 0.5 ? 'table' : 'boats')));
    applyParams();
    // « table » dans le vote veut maintenant dire TIR À L'ARC : deux camps face à face, de 1 contre 1 à 5 contre 5
    arc = nextMode === 'table'; if (arc) { settings.boats = 2; settings.coop = false; }
    startMatch();
  }
  function startMatch() {
    timer = null;
    const hs = humans();
    if (!hs.length) { phase = 'hall'; return; }
    env = Math.floor(Math.random() * 3); // décor : jour, coucher de soleil ou nuit d'orage
    // Plusieurs drakkars (2 à 4). « Chacun pour soi » : chaque drakkar est un camp, les joueurs sont répartis.
    // « Ensemble » : tous les joueurs dans le même camp, contre des drakkars entièrement robots.
    let N = Math.max(2, Math.min(MAX_BOATS, settings.boats | 0)); const teams = []; owners = []; sides = [];
    if (settings.coop) {
      const hb = Math.max(1, Math.ceil(hs.length / MAX_CREW)); N = Math.max(N, hb + 1);
      for (let i = 0; i < N; i++) { teams.push([]); sides.push(i < hb ? 0 : 1); }
      hs.forEach((p, i) => teams[Math.min(hb - 1, Math.floor(i / MAX_CREW))].push(p));
    } else {
      for (let i = 0; i < N; i++) { teams.push([]); sides.push(i); }
      hs.forEach((p, i) => teams[i % N].push(p));
    }
    for (let i = 0; i < N; i++) owners.push(0);
    const n = Math.max(1, Math.min(settings.crew, Math.floor(12 / N)), ...teams.map(x => x.length));
    crewSize = n; roster = [];
    let b = Math.floor(Math.random() * BOT_NAMES.length);
    for (let t = 0; t < N; t++) {
      let seat = 0;
      for (const p of teams[t]) roster.push({ id: 'p' + p.id, team: t, seat: seat++, human: true, pid: p.id, name: p.name, look: p.look, hp: 100, max: 100, alive: true, armor: 4, helm: true });
      const wantBots = settings.bots ? n : (teams[t].length ? 0 : Math.max(1, Math.min(n, 2)));
      while (seat < wantBots) {
        const hp = BOT_HP[settings.level] || 100;
        roster.push({ id: 'b' + t + '_' + seat, team: t, seat, human: false, pid: 0, name: BOT_NAMES[b++ % BOT_NAMES.length], hp, max: hp, alive: true, armor: 4, helm: true });
        seat++;
      }
    }
    tally = {}; winner = -1; matchNo++; phase = 'match';
    clearTimeout(evTimer); if (!arc) evTimer = setTimeout(seaEvent, 20000 + Math.random() * 12000);
    computeOwners(); pushState();
  }
  function toHall() { timer = null; clearTimeout(ttimer); ttimer = null; tbl = null; phase = 'hall'; roster = []; winner = -1; pushState(); }

  // ------------------------------------------------------------ la table aux boutons rouges
  // Chacun est assis sur une chaise au-dessus de l'eau. Chacun son tour, on appuie sur UN bouton, n'importe où sur la table.
  // La plupart ne font rien ; quelques-uns donnent un bouclier, lancent la foudre sur un autre, ou ouvrent la trappe.
  const seatOf = (id) => tbl.seats.find(s => s.id === id);
  function deal() {
    const n = tbl.seats.length * 6, outs = [];
    const traps = Math.max(2, Math.round(n * 0.15)), shields = Math.max(1, Math.round(n * 0.09)), zaps = Math.max(1, Math.round(n * 0.1));
    for (let i = 0; i < n; i++) outs.push(i < traps ? 'fall' : (i < traps + shields ? 'shield' : (i < traps + shields + zaps ? 'zap' : 'none')));
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [outs[i], outs[j]] = [outs[j], outs[i]]; }
    tbl.buttons = outs.map(out => ({ out, used: false })); tbl.deal = (tbl.deal || 0) + 1;
  }
  function startTable() {
    timer = null;
    const hs = humans().slice(0, 8);
    if (!hs.length) { phase = 'hall'; return; }
    const seats = hs.map(p => ({ id: 'p' + p.id, name: p.name, human: true, pid: p.id, look: p.look, alive: true, shield: false }));
    env = Math.floor(Math.random() * 3);
    const want = Math.min(8, settings.bots ? Math.max(4, seats.length) : Math.max(2, seats.length));
    let b = Math.floor(Math.random() * BOT_NAMES.length), k = 0;
    while (seats.length < want) seats.push({ id: 't' + (k++), name: BOT_NAMES[b++ % BOT_NAMES.length], human: false, pid: 0, alive: true, shield: false });
    for (let i = seats.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    tbl = { round: 0, seats, buttons: [], deal: 0, turn: null, ti: -1, deadline: 0, stage: 'turn', winner: null };
    deal();
    roster = []; winner = -1; tally = {}; matchNo++; phase = 'table';
    nextTurn();
  }
  function nextTurn() {
    if (phase !== 'table' || !tbl) return;
    if (tbl.seats.filter(s => s.alive).length <= 1) { endTable(); return; }
    const left = tbl.buttons.filter(x => !x.used);
    if (left.length < tbl.buttons.length * 0.3 || !left.some(x => x.out === 'fall')) deal(); // on remet des boutons neufs
    do { tbl.ti = (tbl.ti + 1) % tbl.seats.length; } while (!tbl.seats[tbl.ti].alive);
    const s = tbl.seats[tbl.ti];
    tbl.round++; tbl.turn = s.id; tbl.stage = 'turn'; tbl.deadline = Date.now() + 12000;
    const r = tbl.round, auto = () => { if (phase === 'table' && tbl && tbl.round === r && tbl.stage === 'turn') { const free = tbl.buttons.map((x, i) => x.used ? -1 : i).filter(i => i >= 0); press(s, free[Math.floor(Math.random() * free.length)]); } };
    clearTimeout(ttimer); ttimer = setTimeout(auto, s.human ? 12000 : 1500 + Math.random() * 2000);
    pushState();
  }
  function press(s, bi) {
    if (!tbl || tbl.stage !== 'turn' || tbl.turn !== s.id) return;
    const btn = tbl.buttons[bi]; if (!btn || btn.used) return;
    btn.used = true; tbl.stage = 'reveal'; clearTimeout(ttimer);
    const alive = tbl.seats.filter(x => x.alive); let target = null; const falling = [], fell = [], saved = [];
    if (btn.out === 'shield') s.shield = true;
    else if (btn.out === 'zap') { const others = alive.filter(x => x.id !== s.id); if (others.length) { target = others[Math.floor(Math.random() * others.length)].id; falling.push(target); } }
    else if (btn.out === 'fall') falling.push(s.id);
    for (const id of falling) { const x = seatOf(id); if (x.shield) { x.shield = false; saved.push(id); } else { x.alive = false; fell.push(id); } }
    broadcast({ t: 'tres', seat: s.id, b: bi, out: btn.out, target, fell, saved });
    pushState();
    ttimer = setTimeout(nextTurn, btn.out === 'none' ? 2300 : (fell.length ? 5200 : 3800));
  }
  function endTable() {
    if (phase !== 'table' || !tbl) return;
    clearTimeout(ttimer);
    const w = tbl.seats.find(s => s.alive);
    tbl.winner = w ? w.id : null; tbl.stage = 'end';
    phase = 'tend'; pushState();
    clearTimeout(timer); timer = setTimeout(toHall, 12000);
  }
  // Événements en cours de partie : brouillard, kraken, nuée de mouettes. Tirés au sort toutes les 25 à 40 secondes.
  let evTimer = null, kr = null;
  // un joueur touché par un objet lancé le déclare lui-même (c'est lui qui sait s'il a paré)
  function selfHit(p, m) {
    if (phase !== 'match') return; const v = roster.find(x => x.pid === p.id && x.human); if (!v || !v.alive) return;
    const now = Date.now(); if (v.lastSelf && now - v.lastSelf < 250) return; v.lastSelf = now;
    const dmg = Math.max(3, Math.min(arc ? 70 : 30, Number(m.dmg) || 8)); v.hp = Math.max(0, v.hp - dmg);
    broadcast({ t: 'dmg', id: v.id, hp: Math.max(0, v.hp), fx: 'bump', part: 'h', by: 'obj', dir: Array.isArray(m.dir) ? m.dir.slice(0, 3) : [0, 0, 1] });
    if (v.hp <= 0) { v.alive = false; broadcast({ t: 'fall', id: v.id, by: 'obj' }); checkEnd(); }
  }
  function seaEvent() { if (typeof process !== 'undefined' && process.env && process.env.DRAKKAR_SANS_EVENEMENTS) return; // pour filmer sans brouillard
    evTimer = null; if (phase !== 'match') return;
    const no = matchNo, alive = roster.filter(v => v.alive), r = Math.random();
    if (r < 0.34) broadcast({ t: 'ev', k: 'fog', dur: 16 });
    else if (r < 0.72 && alive.length) {
      const v = alive[Math.floor(Math.random() * alive.length)];
      broadcast({ t: 'ev', k: 'kraken', id: v.id, team: v.team }); const mine = kr = { off: false };
      setTimeout(() => { // le tentacule s'abat 2,4 s après être sorti de l'eau
        if (phase !== 'match' || matchNo !== no || !v.alive || mine.off) return;
        v.hp = Math.max(1, v.hp - 14); v.stun = Date.now() + 1500; // le kraken assomme mais ne tue pas
        broadcast({ t: 'dmg', id: v.id, hp: v.hp, fx: 'bump', part: 'h', by: 'kraken', dir: [0, -1, 0] });
      }, 2400);
    } else {
      const ids = alive.sort(() => Math.random() - 0.5).slice(0, Math.min(3, alive.length)).map(v => v.id);
      broadcast({ t: 'ev', k: 'gulls', ids });
    }
    evTimer = setTimeout(seaEvent, 25000 + Math.random() * 15000);
  }
  function checkEnd() {
    if (phase !== 'match') return;
    const left = new Set(); for (const v of roster) if (v.alive) left.add(sides[v.team]);
    if (left.size > 1) return;
    winner = left.size ? [...left][0] : -1; // le camp gagnant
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
    if (att.stun && now < att.stun) return; // un viking déséquilibré ne peut pas frapper
    let dmg = Math.max(1, Math.min(40, Number(m.dmg) || 0));
    const part = m.part === 'h' ? 'h' : (m.part === 'l' ? 'l' : (m.part === 'c' ? 'c' : 'b'));
    let fx;
    if (part === 'c') { fx = 'bump'; dmg = Math.max(3, Math.min(arc ? 70 : 30, dmg)); } // un objet lancé en pleine figure (poulet, poisson, tomate, hache)
    else if (part === 'l') { // aux jambes : peu de dégâts mais ça déséquilibre ; un viking déjà mal en point est fauché
      fx = 'leg'; v.stun = now + 1800; dmg = v.hp / v.max < 0.3 ? v.hp : dmg * 0.45;
    } else if (part === 'b') { // au corps : l'armure encaisse et saute pièce par pièce, ensuite ça fait mal
      if (v.armor > 0) { v.armor--; fx = 'armor'; dmg *= 0.3; } else { fx = 'blood'; dmg *= 0.8; }
    } else if (v.helm && Math.random() < 0.55) { v.helm = false; fx = 'helm'; dmg *= 0.5; } // le casque s'envole
    else {
      fx = pickFx(v, part);
      if (fx === 'horn' && !v.helm) fx = 'bump';
    }
    if (att.hulk > now) dmg *= 2; if (v.hulk > now) dmg *= 0.5; // un géant tape deux fois plus fort et encaisse deux fois mieux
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
        case 'look': if (Array.isArray(m.l)) { p.look = [0, 1, 2, 3].map(i => Math.max(0, Math.min(30, m.l[i] | 0))); p.lv = Math.max(1, Math.min(99, m.lv | 0)); if (phase === 'hall' || phase === 'vote') pushState(); } break;
        case 'p': broadcast({ t: 'p', id, a: m.a, par: m.par }, id); break;
        case 'b': if (owners[m.team] === id) broadcast({ t: 'b', team: m.team, s: m.s }, id); break;
        case 'bots': if (owners[m.team] === id) broadcast({ t: 'bots', team: m.team, a: m.a }, id); break;
        case 'st': { const o = owners[m.team]; if (o && o !== id) io.send(o, { t: 'st', team: m.team, f: m.f, w: m.w }); break; }
        case 'hit': onHit(p, m); break;
        case 'set':
          if (phase !== 'hall') break;
          if (m.k === 'crew') settings.crew = Math.max(1, Math.min(MAX_CREW, settings.crew + (m.v > 0 ? 1 : -1)));
          else if (m.k === 'bots') settings.bots = !settings.bots;
          else if (m.k === 'boats') settings.boats = Math.max(2, Math.min(MAX_BOATS, (settings.boats | 0) + (m.v > 0 ? 1 : -1)));
          else if (m.k === 'coop') settings.coop = !settings.coop;
          else if (m.k === 'level') settings.level = (settings.level + 1) % 3;
          pushState();
          break;
        case 'press': if (phase === 'table' && tbl) { const s = seatOf('p' + id); if (s && s.alive) press(s, m.b | 0); } break;
        case 'go': case 'vote': if (m.mode) vote(id, m.mode); else voteParam(id, m); break;
        case 'hitme': selfHit(p, m); break;
        case 'sp': { // attaque spéciale déclenchée par un geste des bras
          if (phase !== 'match') break; const me = roster.find(x => x.pid === p.id && x.human), now = Date.now(); if (!me || !me.alive) break;
          if (p.spT && now - p.spT < 18000) break; p.spT = now;
          if (m.k === 'hulk') { me.hulk = now + 9000; broadcast({ t: 'ev', k: 'hulk', id: me.id, dur: 9 }); }
          else if (m.k === 'bolt') {
            const tm = m.team | 0; if (!(tm >= 0 && tm < sides.length) || sides[tm] === sides[me.team]) break;
            broadcast({ t: 'ev', k: 'bolt', team: tm, by: me.id });
            for (const v of roster) if (v.team === tm && v.alive) { v.hp -= 16; v.stun = now + 1500; broadcast({ t: 'dmg', id: v.id, hp: Math.max(0, v.hp), fx: 'bump', part: 'h', by: 'bolt', dir: [0, -1, 0] }); if (v.hp <= 0) { v.alive = false; broadcast({ t: 'fall', id: v.id, by: me.id }); } }
            checkEnd();
          } else if (m.k === 'fire') broadcast({ t: 'ev', k: 'fire', id: me.id });
          break;
        }
        case 'kr': if (kr && !kr.off && phase === 'match') { kr.off = true; broadcast({ t: 'ev', k: 'krhit' }); } break;
        case 'name': { const n = String(m.n || '').replace(/[^\p{L}\p{N} _\-]/gu, '').slice(0, 14).trim(); if (n) { p.name = n; pushState(); } break; }
        case 'fx': { const vec = (q) => Array.isArray(q) && q.length === 3 && q.every(n => typeof n === 'number' && Math.abs(n) < 500) ? q : undefined; broadcast({ t: 'fx', from: id, k: String(m.k || '').slice(0, 12), id: m.id, team: m.team, h: m.h | 0, w: typeof m.w === 'number' ? Math.min(1.5, Math.max(0.3, m.w)) : undefined, p: vec(m.p), v: vec(m.v) }, id); break; } // effets sans conséquence sur les règles (tambour, fiente de mouette)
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
      delete votes[id];
      if (!humans().length) { clearTimeout(timer); clearTimeout(ttimer); timer = null; ttimer = null; tbl = null; phase = 'hall'; roster = []; pushState(); return; }
      if (phase === 'table' && tbl) {
        const s = seatOf('p' + id);
        if (s && s.alive) { s.alive = false; broadcast({ t: 'tres', seat: s.id, b: -1, out: 'gone', target: null, fell: [s.id], saved: [] }); if (tbl.turn === s.id && tbl.stage === 'turn') { clearTimeout(ttimer); tbl.stage = 'reveal'; ttimer = setTimeout(nextTurn, 2500); } else if (tbl.seats.filter(x => x.alive).length <= 1 && tbl.stage === 'turn') { clearTimeout(ttimer); tbl.stage = 'reveal'; ttimer = setTimeout(nextTurn, 2500); } }
      }
      if (phase === 'match' || phase === 'end') computeOwners();
      pushState(); checkEnd();
    },
  };
}
