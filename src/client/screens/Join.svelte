<script lang="ts">
  // Ancienne page « Rejoindre avec un code » : il n'y a plus qu'une partie à la fois,
  // on envoie directement vers elle (ou on l'indique s'il n'y en a pas).
  import type { CurrentRoom } from '../../shared/protocol';
  import { api } from '../lib/api';
  import { go } from '../lib/router.svelte';

  let none = $state(false);
  $effect(() => {
    api<CurrentRoom>('/api/rooms/current')
      .then((c) => (c.code ? go(`/p/${c.code}`, true) : (none = true)))
      .catch(() => (none = true));
  });
</script>

<main class="screen center">
  {#if none}
    <h1 class="punk">AUCUNE PARTIE</h1>
    <p class="hint">Personne n'a encore créé de partie. Un membre du groupe doit la lancer.</p>
    <button class="ghost" onclick={() => go('/')}>Retour à l'accueil</button>
  {:else}
    <p class="hint">Recherche de la partie…</p>
  {/if}
</main>

<style>
  .center {
    justify-content: center;
    text-align: center;
    gap: 16px;
  }
  h1 {
    align-self: center;
    font-size: 40px;
  }
</style>
