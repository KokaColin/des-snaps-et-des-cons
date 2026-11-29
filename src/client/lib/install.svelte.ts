/**
 * Ajout à l'écran d'accueil.
 * - Android / ordinateur (Chrome, Edge…) : le navigateur propose l'installation, on garde son
 *   invitation pour l'afficher sur un bouton.
 * - iPhone / iPad (Safari) : pas d'invitation possible, on explique le geste (Partager → Sur l'écran
 *   d'accueil).
 * Rien n'est proposé quand l'application tourne déjà installée.
 */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const standalone =
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

let deferred: InstallPromptEvent | null = null;

export const install = $state({
  /** Le navigateur accepte une installation en un clic. */
  canPrompt: false,
  /** iPhone/iPad dans Safari : afficher le mode d'emploi. */
  iosHint: ios && !standalone,
  installed: standalone,
});

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferred = event as InstallPromptEvent;
  install.canPrompt = true;
});

window.addEventListener('appinstalled', () => {
  deferred = null;
  install.canPrompt = false;
  install.installed = true;
});

export async function promptInstall(): Promise<void> {
  if (!deferred) return;
  const event = deferred;
  deferred = null;
  install.canPrompt = false;
  await event.prompt();
  await event.userChoice.catch(() => null);
}

/** Service worker : uniquement sur le site construit (en développement, Vite sert les fichiers). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('Service worker refusé', e));
  });
}
