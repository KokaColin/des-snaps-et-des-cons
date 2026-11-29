<script lang="ts">
  // Galerie légendaire : tous les memes notés 22 par tout le monde (au moins 2 notes). Membres seulement.
  import type { GalleryResponse } from '../../shared/protocol';
  import type { ShownMeme } from '../../shared/stats';
  import ScoredMeme from '../components/ScoredMeme.svelte';
  import { api } from '../lib/api';
  import { errorMessage } from '../lib/errors';
  import { go } from '../lib/router.svelte';
  import { session } from '../lib/session.svelte';
  import { asMemeResult, dateLabel, sameName, voterLabel } from '../lib/shown-meme';

  let memes = $state<ShownMeme[] | null>(null);
  let err = $state<string | null>(null);

  $effect(() => {
    if (session.loaded && !session.member) go('/connexion?suite=/legendaires', true);
  });

  $effect(() => {
    if (!session.member) return;
    api<GalleryResponse>('/api/legendaires')
      .then((r) => (memes = r.memes))
      .catch((e) => (err = errorMessage(e)));
  });
</script>

<main class="screen">
  <div class="head">
    <button class="link back" onclick={() => go('/')}>← Accueil</button>
    <h1 class="punk title">LÉGENDAIRES <small>{memes ? memes.length : ''}</small></h1>
    <p class="hint">Les memes qui ont pris 22 de tout le monde.</p>
  </div>

  {#if err}
    <p class="error" role="alert">{err}</p>
  {:else if !memes}
    <p class="hint center">Chargement…</p>
  {:else if memes.length === 0}
    <p class="none">Aucun meme légendaire pour l'instant. Qui sera le premier ?</p>
  {:else}
    <div class="memes">
      {#each memes as m, i (`${m.gameCode}-${m.endedAt}-${m.round}-${m.authorName}-${i}`)}
        <div class="entry">
          <ScoredMeme meme={asMemeResult(m)} nameOf={sameName} top tilt={i % 2 === 0 ? -1.2 : 1.2} caption={dateLabel(m.endedAt)} voters={false} download />
          <p class="voters">22 de {m.votes.map(voterLabel).join(', ')}</p>
        </div>
      {/each}
    </div>
  {/if}
</main>

<style>
  .head {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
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
  .memes {
    display: flex;
    flex-direction: column;
    gap: 40px;
    padding-top: 30px;
  }
  .entry {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .voters {
    margin: 0;
    font-weight: 700;
    font-size: 13px;
    color: var(--text-2);
  }
  .none {
    margin: 24px 0 0;
    text-align: center;
    font-family: var(--bangers);
    font-size: 24px;
    letter-spacing: 1px;
    color: var(--text-2);
  }
</style>
