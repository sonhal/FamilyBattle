import { error } from '@sveltejs/kit';
import { now } from './config';
import { applyGuess, guessGrid } from './game';
import { repo, season } from './index';
import { createRateLimiter } from './rate-limit';
import { liveRound, solveMs, weekResults } from './results';
import { closesAt, isDay, phaseOf, reviewStartsAt, roundLabel, roundPath } from './schedule';
import { DAILY_WEIGHT, rankWeek } from './scoring';
import { boardView } from './views';

// Play, live results, final results and voting for one round (a week or a
// day), shared by `/`, `/uke/[n]` and `/dag/[d]`. Page data is built here and
// in views.ts only, so answers never leave the server before they should.

const guessLimiter = createRateLimiter(10, 10_000);

export function roundMeta(round: number) {
	const label = roundLabel(season, round);
	return {
		round,
		title: label.title,
		date: label.date,
		path: roundPath(season, round),
		isDay: isDay(season, round),
		closesAt: reviewStartsAt(season, round).toISO()!,
		nextOpensAt: closesAt(season, round).toISO()!
	};
}

/** The player's view of a round that is open for play. */
export function playState(round: number, playerId: number) {
	const puzzle = repo.puzzleForWeek(round);
	if (!puzzle) return { state: 'missing' as const };
	const playedCount = repo.countAttempts(puzzle.id);
	// Everyone who has logged in, so players who haven't started yet show as missing.
	const playerCount = repo.countPlayers();
	const attempt = repo.attempt(puzzle.id, playerId);
	if (!attempt) return { state: 'not_started' as const, playedCount, playerCount };
	return {
		state: 'playing' as const,
		playedCount,
		playerCount,
		board: boardView(puzzle.groups, attempt, `${playerId}:${puzzle.id}`)
	};
}

/**
 * Every round that has opened stays playable, also after its answers are
 * revealed, so a missed week or door can be caught up. A late attempt counts
 * like any other in the ranking and the standings.
 */
function playablePuzzle(round: number | null) {
	if (round === null || phaseOf(season, round, now()) === 'upcoming') return null;
	return repo.puzzleForWeek(round);
}

/** Answers and final results are out for everyone who has finished the round. */
export function isRevealed(round: number): boolean {
	const phase = phaseOf(season, round, now());
	return phase === 'review' || phase === 'closed';
}

/**
 * Whether the viewer may see a revealed round's answers: only once they have
 * played it to the end. Otherwise they get the board, so they can still play
 * it. This holds for voided rounds too. (With no puzzle there is nothing to
 * hide, and `finalResults` answers 404.)
 */
export function mayReveal(round: number, playerId: number): boolean {
	const puzzle = repo.puzzleForWeek(round);
	if (!puzzle) return true;
	return repo.attempt(puzzle.id, playerId)?.finishedAt != null;
}

/**
 * Past weeks this player can still catch up: the answers are out, the week
 * had a puzzle (weeks without one are skipped), it isn't voided, and the
 * player hasn't finished it.
 */
export function catchUpWeeks(playerId: number) {
	const weeks: { week: number; path: string; started: boolean }[] = [];
	for (let week = 1; week <= season.weeks; week++) {
		if (!isRevealed(week)) continue;
		const puzzle = repo.puzzleForWeek(week);
		if (!puzzle || puzzle.status === 'voided' || mayReveal(week, playerId)) continue;
		const started = repo.attempt(puzzle.id, playerId) !== null;
		weeks.push({ week, path: roundPath(season, week), started });
	}
	return weeks;
}

/** The nearest earlier week that had a puzzle, for the "← Uke n" link; null if none. */
export function previousWeek(round: number): number | null {
	for (let week = Math.min(round - 1, season.weeks); week >= 1; week--) {
		if (repo.puzzleForWeek(week)) return week;
	}
	return null;
}

export function startRound(round: number | null, playerId: number) {
	const puzzle = playablePuzzle(round);
	if (!puzzle) return { ok: false as const, status: 409, message: 'Denne oppgaven er ikke åpen.' };
	repo.startAttempt(puzzle.id, playerId, now());
	return { ok: true as const };
}

export function guessRound(round: number | null, playerId: number, words: FormDataEntryValue[]) {
	if (!guessLimiter(String(playerId))) {
		return { ok: false as const, status: 429, message: 'Rolig litt.' };
	}
	const puzzle = playablePuzzle(round);
	if (!puzzle) return { ok: false as const, status: 409, message: 'Denne oppgaven er ikke åpen.' };

	// better-sqlite3 transactions are synchronous, so two quick taps on
	// Submit are applied one after the other, never interleaved.
	const outcome = repo.db.transaction(() => {
		const attempt = repo.attempt(puzzle.id, playerId);
		if (!attempt) return { kind: 'invalid' as const, reason: 'Start oppgaven først.' };
		const out = applyGuess(puzzle.groups, attempt, words, now());
		if (out.kind === 'scored') repo.saveAttempt(attempt.id, out.state);
		if (out.kind === 'already_guessed') repo.bumpSubmissions(attempt.id);
		return out;
	})();

	if (outcome.kind === 'invalid')
		return { ok: false as const, status: 400, message: outcome.reason };
	if (outcome.kind === 'already_guessed') return { ok: true as const, result: 'already_guessed' };
	return { ok: true as const, result: outcome.verdict };
}

function ranking(
	puzzle: NonNullable<ReturnType<typeof repo.puzzleForWeek>>,
	viewerId: number,
	finishedOnly: boolean,
	weight: number
) {
	const names = new Map(repo.players().map((p) => [p.id, p.displayName]));
	const attempts = new Map(repo.attemptsForPuzzle(puzzle.id).map((a) => [a.playerId, a]));
	return rankWeek(weekResults(repo, puzzle.id, { finishedOnly })).map((p) => {
		const a = attempts.get(p.playerId)!;
		return {
			name: names.get(p.playerId) ?? '?',
			isMe: p.playerId === viewerId,
			place: p.place,
			points: p.points * weight,
			groupsSolved: p.groupsSolved,
			mistakes: p.mistakes,
			solveMs: solveMs(a),
			grid: guessGrid(puzzle.groups, a.guesses)
		};
	});
}

/**
 * While a round is open, a player who has finished it sees a provisional
 * ranking of everyone else who has finished. No answers, no votes, and
 * unfinished attempts appear only as "playing", without their progress.
 * Returns null for anyone who hasn't finished the round.
 */
export function liveResults(round: number, playerId: number) {
	const live = liveRound(repo, season, now(), playerId, round);
	if (!live) return null;
	const { puzzle } = live;
	const names = new Map(repo.players().map((p) => [p.id, p.displayName]));
	const playing = repo
		.attemptsForPuzzle(puzzle.id)
		.filter((a) => a.finishedAt === null)
		.map((a) => names.get(a.playerId) ?? '?')
		.sort((a, b) => a.localeCompare(b, 'nb'));

	return {
		live: true as const,
		...roundMeta(round),
		voided: puzzle.status === 'voided',
		ranking: ranking(puzzle, playerId, true, isDay(season, round) ? DAILY_WEIGHT : 1),
		playing,
		revealsAt: reviewStartsAt(season, round).toISO()!
	};
}

/**
 * Answers, final ranking and voting, once the round is revealed and the
 * viewer has finished it (see `mayReveal`).
 */
export function finalResults(round: number, playerId: number) {
	const phase = phaseOf(season, round, now());
	// Answers stay hidden until the round is revealed, and from anyone who can still play it.
	if (phase === 'upcoming' || phase === 'open') error(404, 'Resultatene er ikke klare ennå.');
	const puzzle = repo.puzzleForWeek(round);
	if (!puzzle) error(404, 'Ingen oppgave denne runden.');
	if (!mayReveal(round, playerId)) error(404, 'Spill oppgaven for å se fasiten.');
	const played = repo.attempt(puzzle.id, playerId) !== null;
	return {
		live: false as const,
		...roundMeta(round),
		groups: puzzle.groups,
		voided: puzzle.status === 'voided',
		ranking: ranking(puzzle, playerId, false, isDay(season, round) ? DAILY_WEIGHT : 1),
		vote: {
			open: phase === 'review',
			allowed: phase === 'review' && played,
			played,
			mine: repo.vote(puzzle.id, playerId),
			locksAt: closesAt(season, round).toISO()!
		}
	};
}

/**
 * A revealed round from the viewer's side: the final results if they may see
 * the answers, otherwise the board so they can catch it up.
 */
export function revealedRound(round: number, playerId: number) {
	if (mayReveal(round, playerId)) {
		return { view: 'results' as const, results: finalResults(round, playerId) };
	}
	return { view: 'catchup' as const, ...roundMeta(round), play: playState(round, playerId) };
}

export function voteRound(round: number, playerId: number, value: FormDataEntryValue | null) {
	const phase = phaseOf(season, round, now());
	const puzzle = repo.puzzleForWeek(round);
	if (!puzzle || phase === 'upcoming' || phase === 'open') {
		return { ok: false as const, status: 404, message: 'Resultatene er ikke klare ennå.' };
	}
	if (phase !== 'review')
		return { ok: false as const, status: 409, message: 'Avstemningen er stengt.' };
	if (!repo.attempt(puzzle.id, playerId)) {
		return { ok: false as const, status: 403, message: 'Bare de som har spilt kan stemme.' };
	}
	if (value !== 'bad' && value !== 'fine') {
		return { ok: false as const, status: 400, message: 'Ugyldig stemme.' };
	}
	repo.setVote(puzzle.id, playerId, value === 'bad', now());
	return { ok: true as const };
}
