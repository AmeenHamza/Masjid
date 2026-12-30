/**
 * Works out on which day every Islamic month begins in Karachi and prints the
 * table for src/lib/calculations/moon-table.ts:
 *
 *   npx tsx scripts/make-moon-table.ts
 *
 * A month begins on the day after the first evening on which the crescent can
 * be seen from Karachi, by the rule of B. D. Yallop (HM Nautical Almanac Office,
 * 1997): its height above the sun, compared with the width of its lit edge.
 */
import { AngleBetween, AstroTime, Body, Equator, Horizon, GeoVector, Libration, Observer, SearchMoonPhase, SearchRiseSet } from 'astronomy-engine';

const FIRST_YEAR = 1445;
const LAST_YEAR = 1480;
const DAY_MS = 86_400_000;
const KARACHI = new Observer(24.86, 67.01, 0);
/** Below this the crescent needs a telescope, or cannot be seen at all. */
const LEAST_Q = -0.014;

function getVisibility(day: number): number {
  const sunset = SearchRiseSet(Body.Sun, KARACHI, -1, new Date(day + 10 * 3_600_000), 1);
  const moonset = sunset && SearchRiseSet(Body.Moon, KARACHI, -1, sunset, 1);
  if (!sunset || !moonset) return -Infinity;
  const lag = moonset.date.getTime() - sunset.date.getTime();
  // More than five hours means that the moon set before the sun and this is its next setting.
  if (lag > 5 * 3_600_000) return -Infinity;

  const best = new AstroTime(new Date(sunset.date.getTime() + (lag * 4) / 9));
  const getAltitude = (body: Body) => {
    const place = Equator(body, best, KARACHI, true, true);
    return Horizon(best, KARACHI, place.ra, place.dec, '').altitude;
  };
  const height = getAltitude(Body.Moon) - getAltitude(Body.Sun);
  const elongation = AngleBetween(GeoVector(Body.Sun, best, true), GeoVector(Body.Moon, best, true));
  const width = Libration(best).diam_deg * 30 * (1 - Math.cos((elongation * Math.PI) / 180));
  return (height - (11.8371 - 6.3226 * width + 0.7319 * width ** 2 - 0.1018 * width ** 3)) / 10;
}

const starts: number[] = [];
// The new moon before 1 Muharram 1445.
let newMoon = SearchMoonPhase(0, new Date('2023-07-10'), 30);
while (newMoon && starts.length <= (LAST_YEAR - FIRST_YEAR + 1) * 12) {
  let evening = Math.floor(newMoon.date.getTime() / DAY_MS) * DAY_MS;
  while (getVisibility(evening) < LEAST_Q) evening += DAY_MS;
  starts.push(evening + DAY_MS);
  newMoon = SearchMoonPhase(0, new Date(newMoon.date.getTime() + 20 * DAY_MS), 20);
}

const lengths = starts.slice(1).map((start, index) => (start - starts[index]) / DAY_MS);
const odd = lengths.filter((length) => length !== 29 && length !== 30);
if (odd.length) throw new Error(`Months cannot have ${odd.join(', ')} days.`);

console.log(`first day ${new Date(starts[0]).toISOString().slice(0, 10)}`);
for (let year = FIRST_YEAR; year <= LAST_YEAR; year += 1) {
  console.log(`  '${lengths.slice((year - FIRST_YEAR) * 12, (year - FIRST_YEAR + 1) * 12).map((length) => length - 29).join('')}', // ${year}`);
}
