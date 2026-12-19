import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openDatabase } from './db';
import type { Puzzle } from './puzzle-schema';
import { createRepo } from './repo';
import { standingsAt } from './results';
import { buildSeason } from './schedule';

// rounds.ts works on the process-wide repo, season and clock; swap in an
// in-memory database, a small season and a clock the tests can move.
const state = vi.hoisted(() => ({
	clock: new Date(),
	repo: null as unknown as ReturnType<typeof createRepo>
}));
const season = buildSeason({
	start: '2026-10-04',
	weeks: 13,
	dailyStart: '2026-12-19',
	dailyDays: 13,
	finale: '2026-12-31T17:00'
});

vi.mock('./index', () => ({
	get repo() {
		return state.repo;
	},
	season: buildSeason({
		start: '2026-10-04',
		weeks: 13,
		dailyStart: '2026-12-19',
		dailyDays: 13,
		finale: '2026-12-31T17:00'
	})
}));
// The guess limiter is per process and would trip across tests.
vi.mock('./rate-limit', () => ({ createRateLimiter: () => () => true }));
vi.mock('./config', async (original) => ({
	...(await original<typeof import('./config')>()),
	now: () => state.clock
}));

const {
	catchUpWeeks,
	finalResults,
	guessRound,
	mayReveal,
	previousWeek,
	revealedRound,
	startRound,
	voteRound
} = await import('./rounds');

const puzzle: Puzzle = {
	groups: [
		{ category: 'A', color: 'yellow', words: ['a1', 'a2', 'a3', 'a4'] },
		{ category: 'B', color: 'green', words: ['b1', 'b2', 'b3', 'b4'] },
		{ category: 'C', color: 'blue', words: ['c1', 'c2', 'c3', 'c4'] },
		{ category: 'D', color: 'purple', words: ['d1', 'd2', 'd3', 'd4'] }
	]
};

const solveAll = (round: number, playerId: number) => {
	for (const g of ['a', 'b', 'c', 'd']) {
		const out = guessRound(
			round,
			playerId,
			[1, 2, 3, 4].map((i) => `${g}${i}`)
		);
		expect(out).toEqual({ ok: true, result: 'correct' });
	}
};

let anna: { id: number };
let bob: { id: number };

beforeEach(() => {
	state.repo = createRepo(openDatabase(':memory:'));
	anna = state.repo.upsertPlayer('anna', 'Anna');
	bob = state.repo.upsertPlayer('bob', 'Bob');
	state.repo.insertPuzzle(1, puzzle); // week 1: Oct 4–7, closed since Oct 11
	state.repo.insertPuzzle(12, puzzle); // door 1: Dec 19, revealed at the finale
	state.repo.insertPuzzle(24, puzzle); // door 13: Dec 31
	state.clock = new Date('2026-12-19T10:00:00Z');
});

describe('catching up an old week', () => {
	it('lets a player who missed it start and finish it', () => {
		expect(startRound(1, bob.id)).toEqual({ ok: true });
		solveAll(1, bob.id);
		expect(mayReveal(1, bob.id)).toBe(true);
	});

	it('counts the late result in the standings', () => {
		state.clock = new Date('2026-10-05T10:00:00Z');
		startRound(1, anna.id);
		guessRound(1, anna.id, ['a1', 'a2', 'a3', 'b1']); // one mistake
		solveAll(1, anna.id);

		state.clock = new Date('2026-12-19T10:00:00Z');
		startRound(1, bob.id);
		solveAll(1, bob.id);

		const s = standingsAt(state.repo, season, state.clock);
		expect(s.map((x) => [x.playerId, x.total])).toEqual([
			[bob.id, 10],
			[anna.id, 7]
		]);
	});

	it('hides the answers until the viewer has finished', () => {
		expect(revealedRound(1, bob.id).view).toBe('catchup');
		expect(() => finalResults(1, bob.id)).toThrow();

		startRound(1, bob.id);
		guessRound(1, bob.id, ['a1', 'a2', 'a3', 'a4']);
		const mid = revealedRound(1, bob.id);
		expect(mid.view).toBe('catchup');
		// The catch-up board, like any running board, carries no unsolved groups.
		expect(JSON.stringify(mid)).not.toContain('"B"');

		for (const g of ['b', 'c', 'd'])
			guessRound(
				1,
				bob.id,
				[1, 2, 3, 4].map((i) => `${g}${i}`)
			);
		const done = revealedRound(1, bob.id);
		expect(done.view).toBe('results');
		if (done.view === 'results') expect(done.results.groups).toHaveLength(4);
	});

	it('hides a voided week too until the viewer has played it', () => {
		const id = state.repo.puzzleForWeek(1)!.id;
		state.repo.setPuzzleStatus(id, 'voided', 'broken');
		expect(revealedRound(1, bob.id).view).toBe('catchup');
		expect(() => finalResults(1, bob.id)).toThrow();
	});

	it('still refuses a round that has not opened', () => {
		expect(startRound(24, bob.id)).toMatchObject({ ok: false, status: 409 });
		expect(guessRound(24, bob.id, ['a1', 'a2', 'a3', 'a4'])).toMatchObject({ ok: false });
	});
});

describe('catching up a door after the finale', () => {
	it('lets a door be played after its answers are out', () => {
		state.clock = new Date('2027-01-10T10:00:00Z');
		expect(revealedRound(12, anna.id).view).toBe('catchup');
		expect(startRound(12, anna.id)).toEqual({ ok: true });
		solveAll(12, anna.id);
		expect(revealedRound(12, anna.id).view).toBe('results');
	});
});

describe('seeing the answers', () => {
	it('needs a played attempt: no way to reveal them without playing', () => {
		startRound(1, bob.id);
		expect(revealedRound(1, bob.id).view).toBe('catchup');
		expect(() => finalResults(1, bob.id)).toThrow();
	});

	it('shows them after losing on mistakes, like after solving', () => {
		startRound(1, bob.id);
		for (const w of [
			['a1', 'a2', 'b1', 'b2'],
			['a1', 'a3', 'b1', 'b3'],
			['a1', 'a4', 'b1', 'b4'],
			['a2', 'a3', 'b2', 'b3']
		]) {
			guessRound(1, bob.id, w);
		}
		const a = state.repo.attempt(state.repo.puzzleForWeek(1)!.id, bob.id)!;
		expect(a.finishedAt).not.toBeNull();
		expect(revealedRound(1, bob.id).view).toBe('results');
	});
});

describe('voting on a caught-up round', () => {
	it('stays closed once the review week is over', () => {
		startRound(1, bob.id);
		solveAll(1, bob.id);
		expect(voteRound(1, bob.id, 'bad')).toMatchObject({ ok: false, status: 409 });
	});
});

describe('weeks without a puzzle', () => {
	// Weeks 1, 3 and 5 had a puzzle; 2 and 4 had none. Week 5 is voided.
	beforeEach(() => {
		state.repo.insertPuzzle(3, puzzle);
		const w5 = state.repo.insertPuzzle(5, puzzle);
		state.repo.setPuzzleStatus(w5, 'voided', 'broken');
	});

	it('lists only past weeks that had a puzzle to catch up', () => {
		expect(catchUpWeeks(bob.id).map((w) => w.week)).toEqual([1, 3]);
	});

	it('drops a week from the list once the player has finished it', () => {
		startRound(1, bob.id);
		solveAll(1, bob.id);
		startRound(3, bob.id);
		expect(catchUpWeeks(bob.id)).toEqual([{ week: 3, path: '/uke/3', started: true }]);
	});

	it('lists nothing before any week has been revealed', () => {
		state.clock = new Date('2026-10-05T10:00:00Z'); // week 1 is still open
		expect(catchUpWeeks(bob.id)).toEqual([]);
	});

	it('links back past weeks that had no puzzle', () => {
		expect(previousWeek(5)).toBe(3);
		expect(previousWeek(3)).toBe(1);
		expect(previousWeek(1)).toBeNull();
	});
});
