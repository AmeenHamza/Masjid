/**
 * Sunrise and sunset, worked out here so that Maghrib needs no outside service.
 * The formulas are those of the NOAA solar calculator (Meeus, Astronomical
 * Algorithms). A test compares every day of several years with an astronomy
 * package; docs/prayer-times.md holds the comparison with a public timetable.
 */
export type Place = { latitude: number; longitude: number };

/** The masjid (Google Maps: Noorani Masjid, Karachi), as its owner gave it. A super admin can enter another point. */
export const MASJID_PLACE: Place = { latitude: 24.8229311, longitude: 67.1316425 };

const RADIANS = Math.PI / 180;
const DAY_MS = 86_400_000;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
/** Pakistan is five hours ahead of UTC, without summer time. */
const KARACHI_MINUTES = 300;
/** The upper edge of the sun touches the horizon, seen through air that bends its light. */
const HORIZON = 90.833;

const sin = (degrees: number) => Math.sin(degrees * RADIANS);
const cos = (degrees: number) => Math.cos(degrees * RADIANS);

/** Where the sun stands: its tilt in degrees, and how many minutes a sundial is ahead of the clock. */
function getSolarPosition(at: number) {
  const century = (at - J2000_MS) / DAY_MS / 36_525;
  const longitude = 280.46646 + century * (36_000.76983 + century * 0.0003032);
  const anomaly = 357.52911 + century * (35_999.05029 - century * 0.0001537);
  const eccentricity = 0.016708634 - century * (0.000042037 + century * 0.0000001267);
  const centre = sin(anomaly) * (1.914602 - century * (0.004817 + century * 0.000014)) + sin(2 * anomaly) * (0.019993 - century * 0.000101) + sin(3 * anomaly) * 0.000289;
  const node = 125.04 - 1_934.136 * century;
  const apparent = longitude + centre - 0.00569 - 0.00478 * sin(node);
  const obliquity = 23.4392911 - 0.0130042 * century + 0.00256 * cos(node);
  const y = Math.tan((obliquity / 2) * RADIANS) ** 2;
  const dial = y * sin(2 * longitude) - 2 * eccentricity * sin(anomaly) + 4 * eccentricity * y * sin(anomaly) * cos(2 * longitude) - 0.5 * y * y * sin(4 * longitude) - 1.25 * eccentricity * eccentricity * sin(2 * anomaly);
  return { tilt: Math.asin(sin(obliquity) * sin(apparent)) / RADIANS, dialMinutes: (4 * dial) / RADIANS };
}

/** Sunrise and sunset of a day in Karachi's clock, in minutes since midnight, to the nearest minute. */
export function getSun(day: string, { latitude, longitude }: Place = MASJID_PLACE): { sunrise: number; sunset: number } {
  const midnight = Date.parse(`${day}T00:00:00Z`) - KARACHI_MINUTES * 60_000;
  const find = (side: 1 | -1) => {
    let minutes = 720 + side * 360;
    // The sun moves a little during the day, so the position is taken again at the time that was found.
    for (let round = 0; round < 3; round += 1) {
      const { tilt, dialMinutes } = getSolarPosition(midnight + minutes * 60_000);
      const halfDay = Math.acos((cos(HORIZON) - sin(latitude) * sin(tilt)) / (cos(latitude) * cos(tilt))) / RADIANS;
      minutes = 720 + KARACHI_MINUTES - 4 * longitude - dialMinutes + side * 4 * halfDay;
    }
    return Math.round(minutes);
  };
  return { sunrise: find(-1), sunset: find(1) };
}
