import { fail } from '@sveltejs/kit';
import { repo, season } from '#lib/server/index.ts';
import { now } from '#lib/server/config.ts';
import { standingsAt } from '#lib/server/results.ts';
import { guessRound, mayReveal, playState, roundMeta, startRound } from '#lib/server/rounds.ts';
import {
	challengesLeft,
	currentWeek,
	dailyPeriod,
	finaleAt,
	newYearAt,
	opensAt,
	phaseOf,
	roundOfDay,
	today
} from '#lib/server/schedule.ts';
import type { Actions, PageServerLoad } from './$types';

/** How long before the first door the December countdown appears on the front page. */
const TEASER_DAYS = 14;

function weekly(t: Date, playerId: number) {
	const week = currentWeek(season, t);
	if (week === null) {
		const beforeSeason = t < opensAt(season, 1).toJSDate();
		return beforeSeason
			? { state: 'before' as const, opensAt: opensAt(season, 1).toISO()! }
			: { state: 'over' as const };
	}
	const base = { week, weeks: season.weeks, ...roundMeta(week) };
	if (phaseOf(season, week, t) !== 'open') {
		const puzzle = repo.puzzleForWeek(week);
		if (!puzzle) return { ...base, state: 'missing' as const };
		// Missed it? It can still be played on /uke/[n].
		return { ...base, state: 'review' as const, finished: mayReveal(week, playerId) };
	}
	return { ...base, ...playState(week, playerId) };
}

/** Past weeks whose answers are out but which this player hasn't finished yet. */
function catchUpWeeks(t: Date, playerId: number) {
	const weeks: { week: number; path: string; started: boolean }[] = [];
	for (let week = 1; week <= season.weeks; week++) {
		const phase = phaseOf(season, week, t);
		if (phase !== 'review' && phase !== 'closed') continue;
		const puzzle = repo.puzzleForWeek(week);
		if (!puzzle || mayReveal(week, playerId)) continue;
		const started = repo.attempt(puzzle.id, playerId) !== null;
		weeks.push({ week, path: `/uke/${week}`, started });
	}
	return weeks;
}

type DoorStatus = 'locked' | 'missing' | 'open' | 'started' | 'done' | 'revealed';

/** The December calendar: one door per daily challenge, from this player's point of view. */
function december(t: Date, playerId: number) {
	const daily = season.daily!;
	const period = dailyPeriod(season, t)!;
	const todayDay = today(season, t);

	const doors = Array.from({ length: daily.days }, (_, i) => {
		const day = i + 1;
		const round = roundOfDay(season, day);
		const phase = phaseOf(season, round, t);
		const opens = opensAt(season, round).setLocale('nb');
		const puzzle = phase === 'upcoming' ? null : repo.puzzleForWeek(round);
		const attempt = puzzle ? repo.attempt(puzzle.id, playerId) : null;
		let status: DoorStatus;
		if (phase === 'upcoming') status = 'locked';
		else if (!puzzle) status = 'missing';
		// Revealed doors stay playable for anyone who hasn't finished them.
		else if (phase !== 'open' && mayReveal(round, playerId)) status = 'revealed';
		else if (!attempt) status = 'open';
		else status = attempt.finishedAt ? 'done' : 'started';
		return {
			day,
			date: opens.toFormat('d.'),
			weekday: opens.toFormat('ccc').replace('.', ''),
			path: `/dag/${day}`,
			status,
			isToday: day === todayDay,
			solved: attempt?.finishedAt ? attempt.groupsSolved : null
		};
	});

	const todayDoor = todayDay ? doors[todayDay - 1] : null;
	const todayCounts =
		todayDay && todayDoor?.status !== 'missing'
			? (() => {
					const s = playState(roundOfDay(season, todayDay), playerId);
					return s.state === 'missing' ? null : { played: s.playedCount, of: s.playerCount };
				})()
			: null;

	const names = new Map(repo.players().map((p) => [p.id, p.displayName]));
	const podium =
		period === 'after'
			? standingsAt(repo, season, t)
					.filter((s) => s.place <= 3)
					.map((s) => ({ name: names.get(s.playerId) ?? '?', place: s.place, total: s.total }))
			: [];

	return {
		period,
		left: challengesLeft(season, t),
		total: daily.days,
		firstDay: opensAt(season, roundOfDay(season, 1)).setLocale('nb').toFormat('cccc d. MMMM'),
		finaleAt: finaleAt(season)!.toISO()!,
		newYearAt: newYearAt(season)!.toISO()!,
		doors,
		today: todayDoor,
		todayCounts,
		catchUp: doors.filter((d) => !d.isToday && (d.status === 'open' || d.status === 'started'))
			.length,
		podium
	};
}

export const load: PageServerLoad = ({ locals }) => {
	const t = now();
	const playerId = locals.player.id;
	const period = dailyPeriod(season, t);
	const teaserFrom = season.daily
		? opensAt(season, roundOfDay(season, 1)).minus({ days: TEASER_DAYS }).toJSDate()
		: null;
	const showDecember = period !== null && (period !== 'before' || t >= teaserFrom!);
	return {
		weekly: weekly(t, playerId),
		catchUpWeeks: catchUpWeeks(t, playerId),
		december: showDecember ? december(t, playerId) : null
	};
};

// Play actions for the weekly puzzle; the daily doors have their own on /dag/[d].
export const actions: Actions = {
	start: ({ locals }) => {
		const out = startRound(currentWeek(season, now()), locals.player.id);
		if (!out.ok) return fail(out.status, { message: out.message });
	},

	guess: async ({ locals, request }) => {
		const words = (await request.formData()).getAll('word');
		const out = guessRound(currentWeek(season, now()), locals.player.id, words);
		if (!out.ok) return fail(out.status, { message: out.message });
		return { result: out.result };
	}
};
