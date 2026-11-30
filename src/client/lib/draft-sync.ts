/**
 * Brouillons écrits depuis plusieurs appareils (ordinateur puis téléphone, retour après une coupure).
 * Le serveur numérote chaque version du brouillon et retient l'appareil qui l'a écrite ; il ignore
 * un envoi d'un autre appareil basé sur une version dépassée (voir `acceptVersion` dans le moteur).
 */

/** Identifiant de cet appareil (un par page ouverte : un rechargement repart du serveur). */
export const DEVICE_ID = Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * La version du serveur, plus récente que celle vue ici et écrite par un autre appareil, doit
 * remplacer le brouillon affiché (sinon on garderait un texte dépassé).
 */
export function serverDraftWins(seenRev: number, serverRev: number, serverDevice: string | null, device: string): boolean {
  return serverRev > seenRev && serverDevice !== null && serverDevice !== device;
}
