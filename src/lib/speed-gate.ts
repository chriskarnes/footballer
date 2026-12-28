import 'server-only';
import { cache } from 'react';
import { getViewer } from './viewer';
import { loadDefaultsOnce } from './academy-data';

/**
 * Whether this academy has Speed & Stamina (0019). It's an extra library a
 * trainer can turn on for their players, and off until they do (0048): their
 * own sessions are what the app is for. Off too for anyone signed out or
 * outside an academy, and whenever it can't be read.
 */
export const speedAllowed = cache(async (): Promise<boolean> => {
  try {
    const v = await getViewer();
    if (!v.academy || !v.user || !v.role) return false;
    return (await loadDefaultsOnce(v.db, v.academy.id)).playerSpeed;
  } catch { return false; }
});

/** Who may open its pages: a trainer can look before turning it on. */
export const speedOpen = cache(async (): Promise<boolean> =>
  await speedAllowed() || !!(await getViewer().catch(() => null))?.staff);
