/**
 * The Firebase side, fetched the first time online play needs it: the game starts without downloading it. Every screen
 * and hook that goes online loads it through here.
 */
export const online = () => import('./firebase');
