<script lang="ts">
  import type { CurrentRoom } from '../../shared/protocol';
  import Logo from '../components/Logo.svelte';
  import { api } from '../lib/api';
  import { install, promptInstall } from '../lib/install.svelte';
  import { errorMessage } from '../lib/errors';
  import { go } from '../lib/router.svelte';
  import { logout, session } from '../lib/session.svelte';

  let creating = $state(false);
  let err = $state<string | null>(null);
  let current = $state<CurrentRoom | null>(null);

  // Une seule partie à la fois : l'accueil propose de la rejoindre si elle existe.
  $effect(() => {
    api<CurrentRoom>('/api/rooms/current')
      .then((c) => (current = c))
      .catch(() => (current = { code: null, phase: null, players: 0 }));
  });

  const PHASE_LABEL: Record<string, string> = {
    lobby: 'au salon',
    creation: 'en cours',
    prevote: 'en cours',
    vote: 'en cours',
    results: 'en cours',
    loading: 'en cours',
    final: 'terminée',
  };
  const running = $derived(current?.code && current.phase && current.phase !== 'final' ? current : null);

  async function create() {
    creating = true;
    err = null;
    try {
      const { code } = await api<{ code: string }>('/api/rooms', { method: 'POST', json: {} });
      go(`/p/${code}`);
    } catch (e) {
      err = errorMessage(e);
    } finally {
      creating = false;
    }
  }

  async function signOut() {
    try {
      await logout();
    } catch (e) {
      err = errorMessage(e);
    }
  }
</script>

<main class="screen">
  <div class="top"><Logo /></div>

  {#if !session.loaded || !current}
    <p class="hint center">Connexion au serveur…</p>
  {:else}
    {#if session.offline}
      <p class="error">Serveur injoignable. Vérifie ta connexion.</p>
    {/if}

    {#if session.member}
      <p class="hello">Salut <strong>{session.member}</strong> !</p>
    {/if}

    <div class="actions">
      {#if running}
        <button class="big" onclick={() => go(`/p/${running.code}`)}>REJOINDRE LA PARTIE</button>
        <p class="hint center">
          Partie {PHASE_LABEL[running.phase ?? ''] ?? 'en cours'} · {running.players} joueur{running.players > 1 ? 's' : ''}
        </p>
      {:else if session.member}
        <button class="big" onclick={create} disabled={creating}>{creating ? 'CRÉATION…' : 'CRÉER UNE PARTIE'}</button>
        {#if current.code && current.phase === 'final'}
          <button class="ghost" onclick={() => go(`/p/${current?.code}`)}>Revoir la dernière partie</button>
        {/if}
      {:else}
        <p class="none">Aucune partie en cours pour l'instant.</p>
      {/if}

      {#if session.member}
        <button class="ghost" onclick={() => go('/photos')}>Photothèque</button>
        <div class="pair">
          <button class="ghost" onclick={() => go(`/profils/${session.member}`)}>Mon profil</button>
          <button class="ghost" onclick={() => go('/profils')}>Profils</button>
        </div>
        <button class="ghost" onclick={() => go('/legendaires')}>Galerie légendaire</button>
      {:else}
        <button class="ghost" onclick={() => go('/connexion')}>Je suis du Groupe des 7</button>
      {/if}
    </div>

    {#if session.member}
      <button class="link" onclick={signOut}>Se déconnecter</button>
    {:else}
      <p class="hint center">Invité ? Un membre doit d'abord créer la partie.</p>
    {/if}

    {#if err}<p class="error" role="alert">{err}</p>{/if}

    {#if install.canPrompt}
      <button class="link" onclick={promptInstall}>Ajouter à l'écran d'accueil</button>
    {:else if install.iosHint}
      <p class="hint center">Pour l'avoir comme une appli : Partager, puis « Sur l'écran d'accueil ».</p>
    {/if}
  {/if}
</main>

<style>
  .top {
    display: flex;
    justify-content: center;
    margin: 24px 0 28px;
  }
  .hello {
    margin: 0;
    text-align: center;
    font-size: 18px;
  }
  .hello strong {
    font-weight: 900;
    color: var(--yellow);
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin-top: 8px;
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .center {
    text-align: center;
  }
  .none {
    margin: 0;
    text-align: center;
    font-family: var(--bangers);
    font-size: 24px;
    letter-spacing: 1px;
    color: var(--text-2);
  }
</style>
