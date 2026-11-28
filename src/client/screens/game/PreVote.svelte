<script lang="ts">
  // Courte pause entre la création et le vote : tout le monde arrive ensemble sur le premier meme.
  import type { GameView } from '../../../shared/view';

  let { view }: { view: GameView } = $props();
  const count = $derived(view.players.length);
</script>

<main class="screen prevote">
  <p class="kicker">MANCHE {view.round}/{view.totalRounds} · {count} MEMES</p>
  <h1 class="title">PLACE<br />AU VOTE !</h1>
  <p class="hint">Note de 0 à 22. Pas le temps de valider ? La note du curseur part toute seule.</p>
</main>

<style>
  .prevote {
    justify-content: center;
    align-items: center;
    text-align: center;
    gap: 18px;
  }
  .kicker {
    margin: 0;
    font-family: var(--bangers);
    font-size: 22px;
    letter-spacing: 3px;
    color: var(--text-2);
  }
  .title {
    margin: 0;
    font-family: var(--bangers);
    font-weight: 400;
    font-size: 76px;
    line-height: 0.95;
    letter-spacing: 2px;
    color: var(--pink);
    -webkit-text-stroke: 6px #000;
    paint-order: stroke fill;
    text-shadow: 5px 5px 0 var(--yellow);
    transform: skew(-8deg) rotate(-4deg);
    animation: slam 0.5s cubic-bezier(0.2, 1.6, 0.4, 1);
  }
  .hint {
    max-width: 300px;
  }
  @keyframes slam {
    from {
      transform: skew(-8deg) rotate(-4deg) scale(2.4);
      opacity: 0;
    }
  }
</style>
