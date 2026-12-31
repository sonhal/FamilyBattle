import type { Repo } from './repo';
import { phaseOf, resultsFinalAt, revealedWeeks, totalRounds, type Season } from './schedule';
import { seasonStandings, type SeasonWeek, type WeekResult } from './scoring';

// Bridges stored attempts to the pure scoring functions.

export function solveMs(a: { startedAt: string; finishedAt: string | null }): number | null {
	return a.finishedAt ? Date.parse(a.finishedAt) - Date.parse(a.startedAt) : null;
}

export function weekResults(
	repo: Repo,
	puzzleId: number,
	opts: { finishedOnly?: boolean } = {}
): WeekResult[] {
	return repo
		.attemptsForPuzzle(puzzleId)
		.filter((a) => !opts.finishedOnly || a.finishedAt !== null)
		.map((a) => ({
			playerId: a.playerId,
			groupsSolved: a.groupsSolved,
			mistakes: a.mistakes,
			solveMs: solveMs(a)
		}));
}

/** Only rounds past their open phase are included, so standings never leak an open round. */
export function revealedSeasonWeeks(repo: Repo, season: Season, now: Date): SeasonWeek[] {
	const weeks: SeasonWeek[] = [];
	for (const week of revealedWeeks(season, now)) {
		const puzzle = repo.puzzleForWeek(week);
		if (!puzzle) continue;
		weeks.push({
			week,
			voided: puzzle.status === 'voided',
			results: weekResults(repo, puzzle.id)
		});
	}
	return weeks;
}

export function standingsAt(repo: Repo, season: Season, now: Date) {
	return seasonStandings(revealedSeasonWeeks(repo, season, now), totalRounds(season));
}

/** The final standings with names, for the winner poster. null until the result is final. */
export function finalBoard(repo: Repo, season: Season, now: Date) {
	if (now < resultsFinalAt(season).toJSDate()) return null;
	const names = new Map(repo.players().map((p) => [p.id, p.displayName]));
	return standingsAt(repo, season, now).map((s) => ({
		name: names.get(s.playerId) ?? '?',
		place: s.place,
		total: s.total,
		wins: s.wins
	}));
}

/**
 * Round `round` if it is open right now and `playerId` has finished it; otherwise null.
 *
 * Finished players see a provisional ranking while others are still playing.
 * Only finished attempts take part: someone who is mid-game shows up as
 * playing, never with their partial score. Answers are not part of this.
 */
export function liveRound(repo: Repo, season: Season, now: Date, playerId: number, round: number) {
	if (round < 1 || round > totalRounds(season)) return null;
	if (phaseOf(season, round, now) !== 'open') return null;
	const puzzle = repo.puzzleForWeek(round);
	if (!puzzle) return null;
	const mine = repo.attempt(puzzle.id, playerId);
	if (!mine?.finishedAt) return null;
	return { week: round, puzzle };
}

/** Every open round (the current week, or any unlocked day) the viewer has finished. */
export function liveRounds(repo: Repo, season: Season, now: Date, playerId: number) {
	const out: NonNullable<ReturnType<typeof liveRound>>[] = [];
	for (let r = 1; r <= totalRounds(season); r++) {
		const live = liveRound(repo, season, now, playerId, r);
		if (live) out.push(live);
	}
	return out;
}

/**
 * Revealed rounds, plus each open round the viewer has finished (finished
 * attempts only). Someone who hasn't finished a round sees nothing of it.
 */
export function seasonWeeksFor(
	repo: Repo,
	season: Season,
	now: Date,
	playerId: number
): { weeks: SeasonWeek[]; liveWeeks: number[] } {
	const weeks = revealedSeasonWeeks(repo, season, now);
	const live = liveRounds(repo, season, now, playerId);
	for (const l of live) {
		weeks.push({
			week: l.week,
			voided: l.puzzle.status === 'voided',
			results: weekResults(repo, l.puzzle.id, { finishedOnly: true })
		});
	}
	weeks.sort((a, b) => a.week - b.week);
	return { weeks, liveWeeks: live.map((l) => l.week) };
}
