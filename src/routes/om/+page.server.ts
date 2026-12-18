import { season } from '#lib/server/index.ts';
import { finaleAt, opensAt, roundOfDay } from '#lib/server/schedule.ts';
import { DAILY_WEIGHT, DROP_WORST, POINTS } from '#lib/server/scoring.ts';
import type { DateTime } from 'luxon';
import type { PageServerLoad } from './$types';

// Oslo dates and times, formatted on the server. The finale is a fixed Oslo
// time (the family's New Year's dinner), so it is shown as such.
const day = (t: DateTime) => t.setLocale('nb').toFormat('cccc d. MMMM');
const clock = (t: DateTime) => t.toFormat('HH.mm');

export const load: PageServerLoad = () => {
	const daily = season.daily
		? {
				days: season.daily.days,
				firstDay: day(opensAt(season, roundOfDay(season, 1))),
				lastDay: day(opensAt(season, roundOfDay(season, season.daily.days))),
				finaleDay: day(finaleAt(season)!),
				finaleTime: clock(finaleAt(season)!)
			}
		: null;
	return {
		weeks: season.weeks,
		points: POINTS,
		dailyPoints: POINTS.map((p) => p * DAILY_WEIGHT),
		dropWorst: DROP_WORST,
		seasonStart: day(opensAt(season, 1)),
		daily
	};
};
