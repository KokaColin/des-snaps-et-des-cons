/**
 * Mesure des écritures du Durable Object d'une partie (serveur LOCAL, `npm run dev:worker`).
 * Lit le compteur `writes` de GET /api/rooms/<code> avant et après chaque scénario.
 *
 *   node scripts/measure-writes.mjs [partie|salon|tout]
 *
 * - partie : partie complète à 7 (4 membres + 3 invités), trafic réaliste de brouillons
 *            (CHATTY=1), sans Fauto pour que deux mesures soient comparables.
 * - salon  : 3 membres connectés au salon sans rien faire pendant 60 s (pings toutes les 2 s,
 *            comme les téléphones).
 * Ne vise jamais le site en ligne.
 */
import { spawn } from 'node:child_process';

const BASE = 'http://localhost:8787';
const which = process.argv[2] ?? 'tout';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login(member) {
  const res = await fetch(`${BASE}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: BASE },
    body: JSON.stringify({ member, password: 'essai-local-1', create: true }),
  });
  if (!res.ok) throw new Error(`connexion ${member} : ${res.status}`);
  return res.headers.get('set-cookie').split(';')[0];
}

async function writesOf(code) {
  const info = await fetch(`${BASE}/api/rooms/${code}`).then((r) => r.json());
  return info.writes ?? null;
}

function delta(before, after) {
  // Le compteur vit en mémoire : si l'objet a redémarré entre les deux lectures, la mesure est faussée.
  if (before?.since !== after?.since) return { erreur: 'objet redémarré pendant la mesure (compteur remis à zéro) : relancer ce scénario' };
  const out = {};
  for (const k of ['draft', 'phase', 'presence', 'alarm', 'other']) out[k] = (after?.[k] ?? 0) - (before?.[k] ?? 0);
  out.total = Object.values(out).reduce((a, b) => a + b, 0);
  return out;
}

async function currentCode() {
  return (await fetch(`${BASE}/api/rooms/current`).then((r) => r.json())).code;
}

async function scenarioPartie() {
  const cookie = await login('Trystan');
  // Le salon (créé ou rouvert) existe avant de lire le compteur.
  const { code } = await fetch(`${BASE}/api/rooms`, {
    method: 'POST',
    headers: { Cookie: cookie, Origin: BASE, 'Content-Type': 'application/json' },
    body: '{}',
  }).then((r) => r.json());
  const before = await writesOf(code);
  const t0 = Date.now();
  const ok = await new Promise((resolve) => {
    const child = spawn(process.execPath, ['scripts/bots.mjs', 'auto', 'Trystan,Raffael,Maxe,Gasdard', 'Paul,Lea,Zoe'], {
      env: { ...process.env, CHATTY: '1', NOFAUTO: '1' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('exit', (c) => {
      console.log(out.split('\n').filter((l) => /CLASSEMENT|STATS/.test(l)).join('\n'));
      resolve(c === 0);
    });
  });
  const after = await writesOf(code);
  return { scénario: 'partie à 7', ok, minutes: +((Date.now() - t0) / 60000).toFixed(1), écritures: delta(before, after) };
}

async function scenarioSalon() {
  const members = ['Caulin', 'Tibaud', 'Gaslard'];
  const cookies = await Promise.all(members.map(login));
  const { code } = await fetch(`${BASE}/api/rooms`, {
    method: 'POST',
    headers: { Cookie: cookies[0], Origin: BASE, 'Content-Type': 'application/json' },
    body: '{}',
  }).then((r) => r.json());
  const sockets = [];
  for (const cookie of cookies) {
    const ws = new WebSocket(`ws://localhost:8787/ws/${code}`, { headers: { Cookie: cookie } });
    await new Promise((r) => (ws.onopen = r));
    ws.send(JSON.stringify({ t: 'hello' }));
    const timer = setInterval(() => ws.readyState === 1 && ws.send('ping'), 2000);
    sockets.push({ ws, timer });
    await sleep(300);
  }
  await sleep(2000); // arrivées terminées
  const before = await writesOf(code);
  await sleep(60_000);
  const after = await writesOf(code);
  for (const s of sockets) {
    clearInterval(s.timer);
    s.ws.close();
  }
  return { scénario: 'salon inactif 60 s, 3 connectés', écritures: delta(before, after) };
}

const results = [];
if (which === 'partie' || which === 'tout') results.push(await scenarioPartie());
if (which === 'salon' || which === 'tout') {
  await sleep(1000);
  results.push(await scenarioSalon());
}
console.log(JSON.stringify(results, null, 2));
console.log('salon actuel :', await currentCode());
process.exit(0);
