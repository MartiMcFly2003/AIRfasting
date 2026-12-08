import { ZONE_ALIASES, ZONE_COORDINATES } from "./timezone-coordinates";

export interface ZoneLocation {
  lat: number;
  lon: number;
}

/**
 * Where to put somebody who has told us their time zone and nothing else.
 *
 * Ekadashi is resolved against sunrise, and sunrise needs coordinates a time zone cannot supply
 * on its own — but the zone narrows it enormously. The error left over is the spread within one
 * zone (tens of minutes of sunrise, and most of an hour only in the geographically largest),
 * against the hours of error that a single hardcoded city produced for anybody outside it.
 *
 * Null rather than a guess when the zone is unknown: the caller decides what to do without a
 * location, and a silent default is what this function exists to replace.
 */
export function locationForTimeZone(timeZone: string | null): ZoneLocation | null {
  if (!timeZone) return null;

  const canonical = ZONE_COORDINATES[timeZone] ? timeZone : ZONE_ALIASES[timeZone];
  const coordinates = canonical ? ZONE_COORDINATES[canonical] : undefined;
  if (!coordinates) return null;

  return { lat: coordinates[0], lon: coordinates[1] };
}

/**
 * Where to put somebody who has not told us a time zone at all — the one case where there is
 * nothing to derive a location from.
 *
 * Named for what it is: New Moon and Full Moon barely move with location, but Ekadashi is
 * resolved against sunrise, so this is a real guess with real consequences — a reader in Kuala
 * Lumpur given these coordinates gets roughly a quarter of their observances on the wrong day.
 * Everyone with a confirmed zone gets their own.
 *
 * Lives here rather than beside one page because two now need it, and two copies of a guess is
 * how they come to disagree.
 */
export const FALLBACK_LOCATION: ZoneLocation = { lat: 52.52, lon: 13.405 };
