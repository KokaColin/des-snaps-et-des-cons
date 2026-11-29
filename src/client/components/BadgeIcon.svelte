<script lang="ts">
  // Pictogrammes à plat des badges gwero : couronne, pièce cassée, rat.
  let { kind, size = 30 }: { kind: 'goofy' | 'broke' | 'shame'; size?: number } = $props();
</script>

{#if kind === 'goofy'}
  <svg width={size} height={size} viewBox="0 0 30 30" role="img" aria-label="Couronne : le plus de points">
    <path d="M4 21L5.5 8.5L11 14.5L15 5.5L19 14.5L24.5 8.5L26 21Z" fill="#ffe433" /><rect x="4" y="22.5" width="22" height="3.5" fill="#ffe433" />
  </svg>
{:else if kind === 'broke'}
  <svg width={size} height={size} viewBox="0 0 30 30" role="img" aria-label="Pièce cassée : le moins de points">
    <path d="M14 3.5A11.5 11.5 0 0 0 14 26.5L16 20L12.5 15L16 9.5Z" fill="#f3ecdc" />
    <path d="M17.5 4A11.5 11.5 0 0 1 17.5 26L19.5 19.5L16 15L19.5 9.5Z" fill="#f3ecdc" transform="translate(1.5 1) rotate(6 22 15)" />
  </svg>
{:else}
  <svg width={size} height={size} viewBox="0 0 30 30" role="img" aria-label="Rat : le plus radin dans ses notes">
    <path d="M7 21.5C3 21 1.5 24.5 4 26.5C6 28 9.5 27 12 25.5" fill="none" stroke="#f3ecdc" stroke-width="1.8" stroke-linecap="round" />
    <path d="M6 21.5C6 15 11 11.5 17 12C21 12.3 24 14.5 26 17.2L28.5 18.6L26 20C24.5 21.6 21.5 22.5 17.5 22.5H8C6.8 22.5 6 22.2 6 21.5Z" fill="#f3ecdc" />
    <circle cx="19" cy="11" r="3.4" fill="#f3ecdc" /><circle cx="19" cy="11" r="1.8" fill="#e63b2e" />
    <circle cx="23.3" cy="16.3" r="1.1" fill="#17161b" /><circle cx="28.4" cy="18.6" r="1.1" fill="#e63b2e" />
    <path d="M11 22.5V25M19 22.5V25" stroke="#f3ecdc" stroke-width="1.8" stroke-linecap="round" />
  </svg>
{/if}
