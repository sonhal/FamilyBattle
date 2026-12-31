import { describe, expect, it } from 'vitest';
import { openDatabase } from './db';
import type { Puzzle } from './puzzle-schema';
import { createRepo } from './repo';
import { finalBoard, liveRound, seasonWeeksFor, standingsAt, weekResults } from './results';

const season = { start: '2026-10-04', weeks: 13 };

const puzzle: Puzzle = {
	groups: [
		{ category: 'A', color: 'yellow', words: ['a1', 'a2', 'a3', 'a4'] },
		{ category: 'B', color: 'green', words: ['b1', 'b2', 'b3', 'b4'] },
		{ category: 'C', color: 'blue', words: ['c1', 'c2', 'c3', 'c4'] },
		{ category: 'D', color: 'purple', words: ['d1', 'd2', 'd3', 'd4'] }
	]
};

function setup() {
	const repo = createRepo(openDatabase(':memory:'));
	const anna = repo.upsertPlayer('anna', 'Anna');
	const bob = repo.upsertPlayer('bob', 'Bob');
	const lurker = repo.upsertPlayer('lurker', 'Lurker');
	const w1 = repo.insertPuzzle(1, puzzle);
	const w2 = repo.insertPuzzle(2, puzzle);

	const play = (puzzleId: number, playerId: number, solved: number, mistakes: number) => {
		const a = repo.startAttempt(puzzleId, playerId, new Date('2026-10-04T10:00:00Z'));
		repo.saveAttempt(a.id, {
			groupsSolved: solved,
			mistakes,
			guesses: [],
			submissions: solved + mistakes,
			finishedAt: '2026-10-04T10:05:00Z'
		});
	};
	play(w1, anna.id, 4, 0);
	play(w1, bob.id, 4, 2);
	play(w2, bob.id, 4, 0); // week 2 is still open on Oct 12
	return { repo, anna, bob, lurker, w1 };
}

describe('standingsAt', () => {
	it('never includes the open week', () => {
		const { repo, anna, bob } = setup();
		// Mon Oct 12: week 1 closed, week 2 open.
		const s = standingsAt(repo, season, new Date('2026-10-12T10:00:00Z'));
		expect(s.map((x) => [x.playerId, x.total])).toEqual([
			[anna.id, 10],
			[bob.id, 7]
		]);
		expect(s[0].weeks.map((w) => w.week)).toEqual([1]);
	});

	it('includes week 2 once its review starts', () => {
		const { repo, bob } = setup();
		const s = standingsAt(repo, season, new Date('2026-10-15T10:00:00Z'));
		expect(s.find((x) => x.playerId === bob.id)!.total).toBe(17);
	});

	it('drops a voided week from the standings', () => {
		const { repo, w1 } = setup();
		repo.setPuzzleStatus(w1, 'voided', 'two words fit two groups');
		const s = standingsAt(repo, season, new Date('2026-10-12T10:00:00Z'));
		expect(s).toEqual([]);
	});
});

describe('finalBoard', () => {
	const withDoors = {
		start: '2026-10-04',
		weeks: 2,
		daily: { start: '2026-12-30', days: 2, finale: '2026-12-31T17:00' }
	};

	it('is null until the finale (17:00 Oslo)', () => {
		const { repo } = setup();
		expect(finalBoard(repo, withDoors, new Date('2026-12-31T15:59:59Z'))).toBeNull();
		expect(finalBoard(repo, withDoors, new Date('2026-12-31T16:00:00Z'))).toEqual([
			{ name: 'Bob', place: 1, total: 17, wins: 1 },
			{ name: 'Anna', place: 2, total: 10, wins: 1 }
		]);
	});

	it('waits for the last week when the season has no doors', () => {
		const { repo } = setup();
		const s = { start: '2026-10-04', weeks: 2 };
		expect(finalBoard(repo, s, new Date('2026-10-14T21:59:59Z'))).toBeNull();
		expect(finalBoard(repo, s, new Date('2026-10-14T22:00:00Z'))).toHaveLength(2);
	});
});

describe('countPlayers', () => {
	it('counts every player, including those who have not started yet', () => {
		const { repo, w1 } = setup();
		expect(repo.countAttempts(w1)).toBe(2);
		expect(repo.countPlayers()).toBe(3); // the lurker counts too
	});
});

describe('live results while a week is open', () => {
	// Mon Oct 12: week 1 is closed, week 2 is open.
	const mon = new Date('2026-10-12T10:00:00Z');

	function withCarol() {
		const ctx = setup();
		const carol = ctx.repo.upsertPlayer('carol', 'Carol');
		const w2 = ctx.repo.puzzleForWeek(2)!.id;
		// Carol has started week 2 and solved two groups, but isn't done.
		const a = ctx.repo.startAttempt(w2, carol.id, new Date('2026-10-12T09:00:00Z'));
		ctx.repo.saveAttempt(a.id, {
			groupsSolved: 2,
			mistakes: 0,
			guesses: [],
			submissions: 2,
			finishedAt: null
		});
		return { ...ctx, carol, w2 };
	}

	it('is available only to a player who has finished the open week', () => {
		const { repo, anna, bob, carol, lurker } = withCarol();
		expect(liveRound(repo, season, mon, bob.id, 2)?.week).toBe(2);
		expect(liveRound(repo, season, mon, anna.id, 2)).toBeNull(); // not started
		expect(liveRound(repo, season, mon, carol.id, 2)).toBeNull(); // mid-game
		expect(liveRound(repo, season, mon, lurker.id, 2)).toBeNull();
		expect(liveRound(repo, season, mon, bob.id, 1)).toBeNull(); // closed, not live
	});

	it('is gone once the week is in review', () => {
		const { repo, bob } = withCarol();
		expect(liveRound(repo, season, new Date('2026-10-15T10:00:00Z'), bob.id, 2)).toBeNull();
	});

	it('ranks finished attempts only', () => {
		const { repo, bob, w2 } = withCarol();
		expect(weekResults(repo, w2, { finishedOnly: true }).map((r) => r.playerId)).toEqual([bob.id]);
		expect(weekResults(repo, w2)).toHaveLength(2);
	});

	it('adds the open week to the standings for a finished viewer only', () => {
		const { repo, anna, bob, carol } = withCarol();

		const forBob = seasonWeeksFor(repo, season, mon, bob.id);
		expect(forBob.liveWeeks).toEqual([2]);
		expect(forBob.weeks.map((w) => w.week)).toEqual([1, 2]);
		// Carol is mid-game, so she is not part of week 2's results.
		expect(forBob.weeks[1].results.map((r) => r.playerId)).toEqual([bob.id]);

		for (const viewer of [anna, carol]) {
			const s = seasonWeeksFor(repo, season, mon, viewer.id);
			expect(s.liveWeeks).toEqual([]);
			expect(s.weeks.map((w) => w.week)).toEqual([1]);
		}
	});
});
