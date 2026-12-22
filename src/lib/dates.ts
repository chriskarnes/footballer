/**
 * A date as the app writes it: "Nov 13", in US order, everywhere. Read the
 * same on the server and in the browser — a locale default rendered
 * "13/11/2026" in one and "11/13/2026" in the other.
 *
 * Takes a day (2026-11-13), as stored for start dates and test days, or a
 * timestamp. A day is read at noon UTC so no time zone moves it.
 */
export function shortDate(iso: string, timeZone = 'UTC'): string {
  const day = /^\d{4}-\d\d-\d\d$/.test(iso);
  const d = day ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
  // A timestamp is the day it was where the player is (`timeZone`): a week
  // saved at 8pm in California isn't "tomorrow".
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: day ? 'UTC' : timeZone });
}

/** "Eastern Time" for America/New_York; the zone's own name if it isn't known. */
export function zoneName(timeZone: string): string {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longGeneric' })
      .formatToParts(new Date()).find((p) => p.type === 'timeZoneName');
    if (part) return part.value;
  } catch { /* not a zone this knows */ }
  return timeZone.replace(/_/g, ' ');
}
