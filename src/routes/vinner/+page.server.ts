import { repo, season } from '#lib/server/index.ts';
import { now } from '#lib/server/config.ts';
import { finalBoard } from '#lib/server/results.ts';
import { resultsFinalAt } from '#lib/server/schedule.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const at = resultsFinalAt(season);
	return {
		announcedAt: at.toISO()!,
		year: at.year,
		// null until the finale: nothing about the result is sent before then.
		rows: finalBoard(repo, season, now())
	};
};
