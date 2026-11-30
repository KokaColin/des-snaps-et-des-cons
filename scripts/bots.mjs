import fs from 'node:fs';
/**
 * Joueurs simulés pour jouer des parties complètes contre le serveur LOCAL (`npm run dev:worker`).
 * Ne vise jamais le site en ligne : les comptes de test sont créés avec un mot de passe local.
 *
 * Usage :
 *   node scripts/bots.mjs auto <membres,…> [invités,…]        crée (ou rejoint) la partie et joue seule
 *   node scripts/bots.mjs join <CODE> <membres,…> [invités,…]  rejoint une partie (l'orga est dans le navigateur)
 * Exemple : node scripts/bots.mjs auto Trystan,Raffael,Maxe Paul
 *
 * Options (variables d'environnement) :
 *   NOFAUTO=1        les détenteurs de Fauto ne la jouent pas
 *   GENEROUS=all     tout le monde met 22 (memes légendaires)
 *   LAZY=<nom>       ce joueur bouge le curseur (17) sans jamais valider
 *   TOKENS=<fichier> enregistre les jetons d'appareil (pour simuler un retour)
 *   CHATTY=1         trafic réaliste : ~15 brouillons de texte par meme (toutes les 0,6 s)
 *                    et 3 positions du curseur avant chaque vote
 * Code de sortie 0 si la partie arrive à la fin, 1 sinon ; les erreurs reçues sont listées (STATS).
 */
const BASE = 'http://localhost:8787';
const [mode, ...rest] = process.argv.slice(2);
const code0 = mode === 'join' ? rest.shift() : null;
const members = (rest[0] ?? '').split(',').filter(Boolean);
const guests = (rest[1] ?? '').split(',').filter(Boolean);
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login(member) {
  const res = await fetch(`${BASE}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify({ member, password: 'essai-local-1', create: true }),
  });
  if (!res.ok) throw new Error(`login ${member} ${res.status}`);
  return res.headers.get('set-cookie').split(';')[0];
}

const stats = { drafts: 0, rerolls: 0, submits: 0, votes: 0, fautoSent: 0, errors: [] };

function bot(label, code, { cookie = null, name = null, host = false, generous = false, reroller = false }) {
  const b = { label, view: null, busy: new Set() };
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:8787/ws/${code}`, { headers: cookie ? { Cookie: cookie } : {} });
    const send = (action) => ws.send(JSON.stringify({ t: 'action', action }));
    const once = (key, fn, delay = 200) => {
      if (b.busy.has(key)) return;
      b.busy.add(key);
      setTimeout(fn, delay + Math.random() * 300);
    };
    ws.onopen = () => {
      ws.send(JSON.stringify(name ? { t: 'hello', name } : { t: 'hello' }));
      setInterval(() => ws.readyState === 1 && ws.send('ping'), 2000);
    };
    ws.onmessage = (e) => {
      if (e.data === 'pong') return;
      const m = JSON.parse(e.data);
      if (m.t === 'error') stats.errors.push(`${label}: ${m.error}`);
      if (m.t === 'welcome' && m.token && process.env.TOKENS) { let t = {}; try { t = JSON.parse(fs.readFileSync(process.env.TOKENS, 'utf8')); } catch {} t[label] = m.token; fs.writeFileSync(process.env.TOKENS, JSON.stringify(t)); }
      if (m.t === 'bye') log(label, 'bye', m.reason);
      if (m.t !== 'view') return;
      const v = (b.view = m.view);
      resolve(b);
      const me = v.players.find((p) => p.id === v.me);
      const r = v.round;
      if (v.phase === 'lobby') {
        if (!host && !me.ready) once(`ready-${v.players.length}`, () => send({ type: 'ready', ready: true }));
        if (host && v.lobby.blockers.length === 0) once('start', () => send({ type: 'start' }), 500);
      }
      if (v.phase === 'creation' && !v.creation.submitted) {
        once(`create-${r}`, async () => {
          if (reroller && !v.creation.assignment.rerolled && !v.creation.assignment.imposedBy) {
            send({ type: 'reroll' });
            stats.rerolls++;
          }
          const layers = [
            { text: `${label} manche ${r}`, x: 0.5, y: 0.1, size: 0.09, style: 'classic', color: 'white' },
            { text: 'en bandeau snap', x: 0.5, y: 0.8, size: 0.09, style: 'snap', color: 'yellow' },
          ];
          const typing = process.env.CHATTY ? 15 : 1;
          for (let i = 1; i <= typing; i++) {
            const partial = layers.map((l) => ({ ...l, text: l.text.slice(0, Math.ceil((l.text.length * i) / typing)) }));
            send({ type: 'draft', layers: partial });
            stats.drafts++;
            await sleep(process.env.CHATTY ? 600 : 500);
          }
          send({ type: 'submit', layers });
          stats.submits++;
        });
      }
      if (v.phase === 'vote' && !v.vote.isMine && v.vote.myNote === null) {
        once(`vote-${r}-${v.vote.index}`, () => {
          if (label === process.env.LAZY) {
            // Joueur qui bouge le curseur mais ne valide jamais : sa note doit compter quand même.
            send({ type: 'voteDraft', index: v.vote.index, note: 17 });
            stats.drafts17 = (stats.drafts17 ?? 0) + 1;
            return;
          }
          const note = generous ? 22 : 5 + Math.floor(Math.random() * 17);
          const slide = async () => {
            if (process.env.CHATTY) {
              for (const n of [11 + 3, note - 2, note]) {
                send({ type: 'voteDraft', index: v.vote.index, note: Math.max(0, Math.min(22, n)) });
                stats.voteDrafts = (stats.voteDrafts ?? 0) + 1;
                await sleep(300);
              }
            }
            send({ type: 'vote', index: v.vote.index, note });
            stats.votes++;
          };
          void slide();
        });
      }
      const mine = v.fauto?.mine;
      if (v.phase === 'results' && v.fauto.windowOpen && mine && !process.env.NOFAUTO) {
        if (mine.status === 'ready' && (mine.lockedUntilRound === null || mine.lockedUntilRound <= r) && !v.fauto.libraryEmpty) {
          once(`fauto-activate-${r}`, () => send({ type: 'gadget', gadget: 'fauto', op: 'activate' }), 800);
        }
        if (mine.status === 'activated') once(`fauto-spin-${r}`, () => send({ type: 'gadget', gadget: 'fauto', op: 'spin' }), 500);
        if (mine.status === 'spun' && mine.offer.length && mine.targets.length) {
          once(`fauto-send-${r}`, () => {
            send({ type: 'gadget', gadget: 'fauto', op: 'send', photoId: mine.offer[0], targetId: mine.targets[0] });
            stats.fautoSent++;
            log(label, 'envoie une Fauto à', v.players.find((p) => p.id === mine.targets[0])?.name);
          }, 500);
        }
      }
    };
  });
}

let code = code0;
const cookies = await Promise.all(members.map(login));
if (mode === 'auto') {
  const res = await fetch(`${BASE}/api/rooms`, { method: 'POST', headers: { Cookie: cookies[0], Origin: BASE, 'Content-Type': 'application/json' }, body: '{}' });
  code = (await res.json()).code;
}
log('partie', code);
const bots = [];
for (const [i, m] of members.entries()) {
  bots.push(await bot(m, code, { cookie: cookies[i], host: mode === 'auto' && i === 0, generous: i === 1 || process.env.GENEROUS === 'all', reroller: i === 2 }));
  await sleep(150);
}
for (const g of guests) {
  bots.push(await bot(g, code, { name: g, generous: process.env.GENEROUS === 'all' }));
  await sleep(150);
}

let lastPhase = '';
const started = Date.now();
while (Date.now() - started < 15 * 60_000) {
  const v = bots[0].view;
  const key = `${v.phase} r${v.round}`;
  if (key !== lastPhase) {
    lastPhase = key;
    log('→', key, v.deadline ? `(${Math.round((v.deadline - v.serverNow) / 1000)} s)` : '');
  }
  if (bots.every((b) => b.view.phase === 'final')) break;
  if (v.phase === 'aborted') break;
  await sleep(250);
}
const v = bots[0].view;
if (v.phase === 'final') {
  const nameOf = (id) => v.players.find((p) => p.id === id)?.name;
  log('CLASSEMENT', v.final.results.standings.map((s) => `#${s.rank} ${nameOf(s.playerId)} ${(s.total.n / s.total.d).toFixed(1)}`).join(' | '));
  log('BADGES', JSON.stringify(Object.fromEntries(Object.entries(v.final.results.badges).map(([k, ids]) => [k, ids.map(nameOf)]))));
  const memes = v.final.rounds.flatMap((r) => r.memes);
  if (process.env.LAZY) { const lazyId = v.players.find((p) => p.name === process.env.LAZY)?.id; log('NOTES DU PARESSEUX', memes.map((m) => m.votes[lazyId]).filter((n) => n !== undefined).join(',')); }
  log('MEMES', memes.length, 'dont légendaires', memes.filter((m) => m.legendary).length, '· Fauto jouées', memes.filter((m) => m.imposedBy).length);
}
log('STATS', JSON.stringify(stats));
process.exit(v.phase === 'final' ? 0 : 1);
