import { error, fail, redirect } from '@sveltejs/kit';
import { season } from '#lib/server/index.ts';
import { now } from '#lib/server/config.ts';
import {
	giveUpRound,
	guessRound,
	liveResults,
	revealedRound,
	startRound,
	voteRound
} from '#lib/server/rounds.ts';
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
	const phase = phaseOf(season, week, now());
	if (phase === 'open') {
		// The open week is played on the front page; here only its live results.
		const live = liveResults(week, locals.player.id);
		if (!live) error(404, 'Fullfør ukens oppgave for å se resultatene så langt.');
		return { view: 'live' as const, results: live };
	}
	if (phase === 'upcoming') error(404, 'Resultatene er ikke klare ennå.');
	// A missed week can still be played here; the answers show once it's done.
	return revealedRound(week, locals.player.id);
};

// Catch-up play for weeks whose answers are already out (the open week is played on `/`).
export const actions: Actions = {
	start: ({ params, locals }) => {
		const out = startRound(parseWeek(params.n), locals.player.id);
		if (!out.ok) return fail(out.status, { message: out.message });
	},

	guess: async ({ params, locals, request }) => {
		const week = parseWeek(params.n);
		const out = guessRound(week, locals.player.id, (await request.formData()).getAll('word'));
		if (!out.ok) return fail(out.status, { message: out.message });
		return { result: out.result };
	},

	giveUp: ({ params, locals }) => {
		const out = giveUpRound(parseWeek(params.n), locals.player.id);
		if (!out.ok) return fail(out.status, { message: out.message });
	},

	vote: async ({ params, locals, request }) => {
		const week = parseWeek(params.n);
		const out = voteRound(week, locals.player.id, (await request.formData()).get('vote'));
		if (!out.ok) return fail(out.status, { message: out.message });
		return { saved: true };
	}
};
