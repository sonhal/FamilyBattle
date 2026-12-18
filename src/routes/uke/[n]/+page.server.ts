import { error, fail, redirect } from '@sveltejs/kit';
import { season } from '#lib/server/index.ts';
import { now } from '#lib/server/config.ts';
import { finalResults, liveResults, voteRound } from '#lib/server/rounds.ts';
import { isDay, phaseOf, roundPath } from '#lib/server/schedule.ts';
import type { Actions, PageServerLoad } from './$types';

function parseWeek(param: string) {
	const week = Number(param);
	if (!Number.isInteger(week) || week < 1) error(404, 'Ukjent uke.');
	// Daily challenges are rounds after the weeks; they live under /dag.
	if (isDay(season, week)) redirect(307, roundPath(season, week));
	if (week > season.weeks) error(404, 'Ukjent uke.');
	return week;
}

export const load: PageServerLoad = ({ params, locals }) => {
	const week = parseWeek(params.n);
	if (phaseOf(season, week, now()) === 'open') {
		const live = liveResults(week, locals.player.id);
		if (!live) error(404, 'Fullfør ukens oppgave for å se resultatene så langt.');
		return live;
	}
	return finalResults(week, locals.player.id);
};

export const actions: Actions = {
	vote: async ({ params, locals, request }) => {
		const week = parseWeek(params.n);
		const out = voteRound(week, locals.player.id, (await request.formData()).get('vote'));
		if (!out.ok) return fail(out.status, { message: out.message });
		return { saved: true };
	}
};
