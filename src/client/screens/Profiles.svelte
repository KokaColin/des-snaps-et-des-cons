<script lang="ts">
  // Profils des membres : liste des 7 (niveau, XP) puis fiche détaillée. Réservé aux membres.
  import { isMemberName } from '../../shared/config';
  import { format } from '../../shared/fraction';
  import type { ProfileResponse, ProfilesResponse } from '../../shared/protocol';
  import type { MemberProfile, ProfileSummary } from '../../shared/stats';
  import BadgeIcon from '../components/BadgeIcon.svelte';
  import ScoredMeme from '../components/ScoredMeme.svelte';
  import { api } from '../lib/api';
  import { errorMessage } from '../lib/errors';
  import { go } from '../lib/router.svelte';
  import { session } from '../lib/session.svelte';
  import { asMemeResult, dateLabel, sameName } from '../lib/shown-meme';

  let { name = null }: { name?: string | null } = $props();

  let list = $state<ProfileSummary[] | null>(null);
  let profile = $state<MemberProfile | null>(null);
  let err = $state<string | null>(null);

  $effect(() => {
    if (session.loaded && !session.member) go(`/connexion?suite=${encodeURIComponent(location.pathname)}`, true);
  });

  $effect(() => {
    if (!session.member) return;
    const wanted = name;
    err = null;
    if (wanted === null) {
      api<ProfilesResponse>('/api/profils')
        .then((r) => (list = r.profiles))
        .catch((e) => (err = errorMessage(e)));
    } else if (!isMemberName(wanted)) {
      err = 'Ce membre n’existe pas.';
    } else {
      profile = null;
      api<ProfileResponse>(`/api/profils/${encodeURIComponent(wanted)}`)
        .then((r) => {
          if (name === wanted) profile = r.profile;
        })
        .catch((e) => (err = errorMessage(e)));
    }
  });

  const pct = (l: { current: number; needed: number }) => Math.round((100 * l.current) / l.needed);

  const BADGES = [
    { key: 'goofy', label: 'goofy ass gwero' },
    { key: 'broke', label: 'broke ass gwero' },
    { key: 'shame', label: 'shame ass gwero' },
  ] as const;
</script>

<main class="screen">
  <div class="head">
    {#if name}
      <button class="link back" onclick={() => go('/profils')}>← Profils</button>
    {:else}
      <button class="link back" onclick={() => go('/')}>← Accueil</button>
    {/if}
    <h1 class="punk title">{name ? name.toUpperCase() : 'PROFILS'}</h1>
  </div>

  {#if err}
    <p class="error" role="alert">{err}</p>
  {:else if name === null}
    {#if !list}
      <p class="hint center">Chargement…</p>
    {:else}
      <ul class="members">
        {#each list as p, i (p.member)}
          <li>
            <button class="member" style:transform="rotate({i % 2 === 0 ? -0.6 : 0.6}deg)" onclick={() => go(`/profils/${p.member}`)}>
              <span class="lvl">N{p.level.level}</span>
              <span class="mid">
                <strong>{p.member}{#if p.member === session.member}&nbsp;<small>(toi)</small>{/if}</strong>
                <span class="bar" aria-hidden="true"><span style:width="{pct(p.level)}%"></span></span>
              </span>
              <span class="mini">{p.games} partie{p.games > 1 ? 's' : ''}<br />{p.wins} victoire{p.wins > 1 ? 's' : ''}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  {:else if !profile}
    <p class="hint center">Chargement…</p>
  {:else}
    <section class="level">
      <span class="big-lvl">NIVEAU {profile.level.level}</span>
      <span class="bar wide" aria-hidden="true"><span style:width="{pct(profile.level)}%"></span></span>
      <span class="hint">{profile.xp} XP · encore {profile.level.needed - profile.level.current} XP pour le niveau {profile.level.level + 1}</span>
    </section>

    <dl class="stats">
      <div><dt>Parties</dt><dd>{profile.games}</dd></div>
      <div><dt>Victoires</dt><dd>{profile.wins}</dd></div>
      <div><dt>Moyenne reçue</dt><dd>{profile.averageReceived ? format(profile.averageReceived) : '—'}</dd></div>
      <div><dt>22 reçus</dt><dd>{profile.twentyTwoReceived}</dd></div>
      <div><dt>22 donnés</dt><dd>{profile.twentyTwoGiven}</dd></div>
      <div><dt>Légendaires</dt><dd>{profile.legendary.length}</dd></div>
    </dl>

    <section class="badges">
      {#each BADGES as b (b.key)}
        <div class="badge" class:none={profile.badges[b.key] === 0}>
          <BadgeIcon kind={b.key} size={26} />
          <span class="bn">{b.label}</span>
          <span class="times">× {profile.badges[b.key]}</span>
        </div>
      {/each}
    </section>

    {#if profile.games === 0}
      <p class="none">Pas encore de partie terminée.</p>
    {:else}
      {#if profile.legendary.length > 0}
        <h2 class="punk sub">LÉGENDAIRES</h2>
        <div class="memes">
          {#each profile.legendary as m, i (`${m.gameCode}-${m.endedAt}-${m.round}-${m.authorName}-${i}`)}
            <ScoredMeme meme={asMemeResult(m)} nameOf={sameName} tilt={i % 2 === 0 ? -1.2 : 1.2} caption={dateLabel(m.endedAt)} download />
          {/each}
        </div>
      {/if}
      <h2 class="punk sub">MEILLEURS MEMES</h2>
      <div class="memes">
        {#each profile.best as m, i (`${m.gameCode}-${m.endedAt}-${m.round}-${m.authorName}-${i}`)}
          <ScoredMeme
            meme={asMemeResult(m)}
            nameOf={sameName}
            rank={i + 1}
            top={i === 0}
            tilt={i % 2 === 0 ? -1.2 : 1.2}
            caption="{dateLabel(m.endedAt)} · manche {m.round}"
            download
          />
        {/each}
      </div>
    {/if}
  {/if}
</main>

<style>
  .head {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    margin-bottom: 8px;
  }
  .back {
    align-self: flex-start;
    padding-left: 0;
  }
  .title {
    font-size: 42px;
  }
  .center {
    text-align: center;
  }
  .members {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .member {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    border: 0;
    background: var(--paper);
    color: var(--ink);
    box-shadow: 4px 4px 0 #000;
    text-align: left;
    cursor: pointer;
  }
  .member:active {
    transform: translate(2px, 2px) !important;
    box-shadow: 2px 2px 0 #000;
  }
  .lvl {
    flex: none;
    width: 48px;
    padding: 2px 0;
    background: var(--ink);
    color: var(--yellow);
    font-family: var(--bangers);
    font-size: 24px;
    letter-spacing: 1px;
    text-align: center;
    transform: rotate(-4deg);
  }
  .mid {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .mid strong {
    font-weight: 900;
    font-size: 18px;
  }
  .mid small {
    font-weight: 600;
    font-size: 12px;
    color: #4a453c;
  }
  .bar {
    display: block;
    height: 8px;
    background: rgba(23, 22, 27, 0.18);
  }
  .bar > span {
    display: block;
    height: 100%;
    background: var(--pink);
  }
  .bar.wide {
    width: 100%;
    height: 12px;
    background: var(--band);
  }
  .bar.wide > span {
    background: linear-gradient(90deg, var(--yellow), var(--pink));
  }
  .mini {
    flex: none;
    font-weight: 700;
    font-size: 12px;
    text-align: right;
    color: #4a453c;
  }
  .level {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .big-lvl {
    align-self: flex-start;
    font-family: var(--bangers);
    font-size: 34px;
    letter-spacing: 1.5px;
    line-height: 1;
    color: var(--yellow);
    transform: skew(-8deg) rotate(-2deg);
  }
  .stats {
    margin: 8px 0 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .stats div {
    padding: 8px;
    background: var(--band);
    display: flex;
    flex-direction: column-reverse;
    gap: 2px;
  }
  .stats dt {
    font-weight: 700;
    font-size: 12px;
    color: var(--text-3);
  }
  .stats dd {
    margin: 0;
    font-family: var(--bangers);
    font-size: 30px;
    letter-spacing: 1px;
    line-height: 1;
  }
  .badges {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 6px;
  }
  .badge {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .badge.none {
    opacity: 0.4;
  }
  .bn {
    flex: 1;
    font-family: var(--bangers);
    font-size: 20px;
    letter-spacing: 1px;
  }
  .times {
    font-family: var(--bangers);
    font-size: 22px;
    color: var(--yellow);
  }
  .sub {
    margin-top: 18px;
    font-size: 30px;
  }
  .memes {
    display: flex;
    flex-direction: column;
    gap: 40px;
    padding-top: 26px;
  }
  .none {
    margin: 10px 0 0;
    text-align: center;
    font-family: var(--bangers);
    font-size: 22px;
    letter-spacing: 1px;
    color: var(--text-2);
  }
</style>
