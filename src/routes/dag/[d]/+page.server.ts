import { error, fail } from '@sveltejs/kit';
import { season } from '#lib/server/index.ts';
import { now } from '#lib/server/config.ts';
import {
	giveUpRound,
	guessRound,
	liveResults,
	playState,
	revealedRound,
	roundMeta,
	startRound,
	voteRound
} from '#lib/server/rounds.ts';
import { phaseOf, roundOfDay } from '#lib/server/schedule.ts';
import type { Actions, PageServerLoad } from './$types';

/** Day `d` (1-based) of the daily challenges, as a round number. */
function parseDay(param: string) {
	const day = Number(param);
	if (!season.daily || !Number.isInteger(day) || day < 1 || day > season.daily.days) {
		error(404, 'Ukjent luke.');
	}
	return { day, round: roundOfDay(season, day) };
}

export const load: PageServerLoad = ({ params, locals }) => {
	const { day, round } = parseDay(params.d);
	const phase = phaseOf(season, round, now());
	const days = season.daily!.days;
	const nav = { day, days };

	if (phase === 'upcoming') {
		return { view: 'locked' as const, ...nav, ...roundMeta(round) };
	}
	if (phase === 'open') {
		const play = playState(round, locals.player.id);
		// Finished players see the provisional ranking right under their board.
		const live = play.state === 'playing' ? liveResults(round, locals.player.id) : null;
		return { view: 'play' as const, ...nav, ...roundMeta(round), play, live };
	}
	// After the finale a missed door can still be played; the answers show once it's done.
	return { ...nav, ...revealedRound(round, locals.player.id) };
};

export const actions: Actions = {
	start: ({ params, locals }) => {
		const { round } = parseDay(params.d);
		const out = startRound(round, locals.player.id);
		if (!out.ok) return fail(out.status, { message: out.message });
	},

	guess: async ({ params, locals, request }) => {
		const { round } = parseDay(params.d);
		const words = (await request.formData()).getAll('word');
		const out = guessRound(round, locals.player.id, words);
		if (!out.ok) return fail(out.status, { message: out.message });
		return { result: out.result };
	},

	giveUp: ({ params, locals }) => {
		const { round } = parseDay(params.d);
		const out = giveUpRound(round, locals.player.id);
		if (!out.ok) return fail(out.status, { message: out.message });
	},

	vote: async ({ params, locals, request }) => {
		const { round } = parseDay(params.d);
		const out = voteRound(round, locals.player.id, (await request.formData()).get('vote'));
		if (!out.ok) return fail(out.status, { message: out.message });
		return { saved: true };
	}
};
