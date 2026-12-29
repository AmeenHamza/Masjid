# Prayer times and Maghrib

Fajr, Zohar, Asr, Isha and Juma stay as an admin sets them under Admin, Prayer Times. Maghrib changes by itself every day.

## How Maghrib is worked out

- The server calculates sunset from the coordinates of the masjid and the clock of Karachi (`src/features/prayer-times/sun.ts`). No outside service is asked, so there is nothing that can be down, and the page for visitors without a connection can do the same calculation.
- `getMaghrib` in `src/features/prayer-times/maghrib.ts` is the only place that decides it. The home page, countdown, sky, attendance, iftar in Ramadan, reminders, the public API and the offline page all use it.
- Iftar is shown on the Home and Ramadan pages during Ramadan only.

## Settings, for super admins

Admin, Prayer Times, "How Maghrib is set":

- **Place.** Until it is entered, the centre of Karachi (24.8607, 67.0011) is used. **This is a placeholder**, not the masjid. In Google Maps, press and hold on the masjid and copy the two numbers.
- **Minutes to add**, from -30 to 30.
- **By hand.** Maghrib then stays until somebody changes it, and appears in the form with the other times. It must be within an hour of sunset, which catches 5:52 AM typed for 5:52 PM.

Every change is in the activity log.

## The comparison

One-off checks in December 2026, for the centre of Karachi:

| Compared with | Days | Biggest difference |
| --- | --- | --- |
| Public API api.aladhan.com, University of Karachi method | 699 days: all of 2026, and 2027 without January | 1 minute, on 14 days. The same minute on the other 685 |
| The package `astronomy-engine`, also in the automated tests | Every day of 2026 to 2033 | Less than 1 minute |

The masjid may have used a printed timetable that adds a few minutes for safety. If so, use "Minutes to add".
