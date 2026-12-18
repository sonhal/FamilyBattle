import type { Repo } from './repo';
import { phaseOf, roundLabel, roundPath, totalRounds, type Phase, type Season } from './schedule';

// Admin overview and voiding. Deliberately never exposes puzzle contents:
// the admin also plays, and the honor system is easier to keep that way.

export interface AdminWeek {
	week: number;
	label: string;
	path: string;
	phase: Phase;
	hasPuzzle: boolean;
	status: 'active' | 'voided' | null;
	voidNote: string | null;
	played: number;
	votesBad: number;
	votesFine: number;
	/** Voiding is possible once play has closed for the week. */
	canVoid: boolean;
}

export function adminOverview(repo: Repo, season: Season, now: Date) {
	const weeks: AdminWeek[] = [];
	for (let week = 1; week <= totalRounds(season); week++) {
		const phase = phaseOf(season, week, now);
		const puzzle = repo.puzzleForWeek(week);
		const votes = puzzle ? repo.voteTotals(puzzle.id) : { bad: 0, fine: 0 };
		const label = roundLabel(season, week);
		weeks.push({
			week,
			label: label.date ? `${label.title} (${label.date})` : label.title,
			path: roundPath(season, week),
			phase,
			hasPuzzle: puzzle !== null,
			status: puzzle?.status ?? null,
			voidNote: puzzle?.voidNote ?? null,
			played: puzzle ? repo.countAttempts(puzzle.id) : 0,
			votesBad: votes.bad,
			votesFine: votes.fine,
			canVoid: puzzle !== null && (phase === 'review' || phase === 'closed')
		});
	}
	const reserves = repo.allPuzzles().filter((p) => p.week === null).length;
	return { weeks, reserves };
}

export type VoidResult = { ok: true } | { ok: false; message: string };

/** Voids or restores a round (week or day). Messages are shown to the admin, so they are Norwegian. */
export function setWeekVoided(
	repo: Repo,
	season: Season,
	now: Date,
	week: number,
	voided: boolean,
	note: string | null
): VoidResult {
	if (!Number.isInteger(week) || week < 1 || week > totalRounds(season)) {
		return { ok: false, message: 'Ukjent runde.' };
	}
	const puzzle = repo.puzzleForWeek(week);
	if (!puzzle) return { ok: false, message: 'Runden har ingen oppgave.' };
	const phase = phaseOf(season, week, now);
	if (phase !== 'review' && phase !== 'closed') {
		return { ok: false, message: 'En runde kan bare annulleres etter at spillet har stengt.' };
	}
	const cleanNote = note?.trim().slice(0, 500) || null;
	if (voided && !cleanNote) {
		return {
			ok: false,
			message: 'Skriv en kort begrunnelse. Den brukes til å lage bedre oppgaver.'
		};
	}
	// Restoring clears the note: the generator treats every stored note as a lesson.
	repo.setPuzzleStatus(puzzle.id, voided ? 'voided' : 'active', voided ? cleanNote : null);
	return { ok: true };
}
