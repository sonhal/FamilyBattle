import { describe, expect, it } from 'vitest';
import { setWeekVoided } from './admin';
import { openDatabase } from './db';
import type { Puzzle } from './puzzle-schema';
import { createRepo } from './repo';
import { seasonWeeksFor, standingsAt } from './results';
import {
	buildSeason,
	challengesLeft,
	closesAt,
	currentWeek,
	dailyPeriod,
	newYearAt,
	opensAt,
	phaseOf,
	revealedWeeks,
	roundLabel,
	roundOfDay,
	roundPath,
	today
} from './schedule';
import { seasonStandings } from './scoring';

// The 2026 season as configured in production: SEASON_WEEKS=13 in .env, but
// the daily doors start Sat Dec 19, so weeks 12 and 13 (Dec 20, Dec 27) go.
const season = buildSeason({
	start: '2026-10-04',
	weeks: 13,
	dailyStart: '2026-12-19',
	dailyDays: 13,
	finale: '2026-12-31T17:00'
});

const at = (iso: string) => new Date(iso);

describe('daily schedule', () => {
	it('keeps only the weeks that open before the first door', () => {
		expect(season.weeks).toBe(11);
		expect(roundOfDay(season, 1)).toBe(12);
		expect(roundOfDay(season, 13)).toBe(24);
	});

	it('works without daily challenges', () => {
		expect(buildSeason({ start: '2026-10-04', weeks: 13, dailyDays: 0 })).toEqual({
			start: '2026-10-04',
			weeks: 13
		});
	});

	it('rejects a finale before the last door opens', () => {
		expect(() =>
			buildSeason({
				start: '2026-10-04',
				weeks: 13,
				dailyStart: '2026-12-19',
				dailyDays: 13,
				finale: '2026-12-30T17:00'
			})
		).toThrow(/SEASON_FINALE/);
	});

	it('opens one door per day at 00:00 Oslo (23:00 UTC the day before)', () => {
		expect(opensAt(season, 12).toUTC().toISO()).toBe('2026-12-18T23:00:00.000Z');
		expect(opensAt(season, 24).toUTC().toISO()).toBe('2026-12-30T23:00:00.000Z');
		expect(roundPath(season, 12)).toBe('/dag/1');
		expect(roundPath(season, 11)).toBe('/uke/11');
		expect(roundLabel(season, 13)).toEqual({ title: 'Luke 2', date: '20. desember' });
	});

	it('keeps every door open for catch-up until the finale, then reveals', () => {
		expect(phaseOf(season, 12, at('2026-12-18T22:59:59Z'))).toBe('upcoming');
		expect(phaseOf(season, 12, at('2026-12-18T23:00:00Z'))).toBe('open');
		// Dec 31 16:59 Oslo: still playable.
		expect(phaseOf(season, 12, at('2026-12-31T15:59:59Z'))).toBe('open');
		// Dec 31 17:00 Oslo: the finale.
		expect(phaseOf(season, 12, at('2026-12-31T16:00:00Z'))).toBe('review');
		expect(phaseOf(season, 24, at('2026-12-31T16:00:00Z'))).toBe('review');
		// Votes lock Jan 3 00:00 Oslo.
		expect(closesAt(season, 24).toUTC().toISO()).toBe('2027-01-02T23:00:00.000Z');
		expect(newYearAt(season)!.toUTC().toISO()).toBe('2026-12-31T23:00:00.000Z');
	});

	it('reveals no door before the finale', () => {
		expect(revealedWeeks(season, at('2026-12-30T12:00:00Z'))).toEqual(
			Array.from({ length: 11 }, (_, i) => i + 1)
		);
		expect(revealedWeeks(season, at('2026-12-31T16:00:00Z'))).toHaveLength(24);
	});

	it('counts down the challenges left until New Year', () => {
		expect(challengesLeft(season, at('2026-12-18T12:00:00Z'))).toBe(13);
		expect(challengesLeft(season, at('2026-12-19T12:00:00Z'))).toBe(13);
		expect(challengesLeft(season, at('2026-12-20T12:00:00Z'))).toBe(12);
		expect(challengesLeft(season, at('2026-12-31T10:00:00Z'))).toBe(1);
		expect(challengesLeft(season, at('2026-12-31T16:00:00Z'))).toBe(0);
	});

	it('knows which door is today and which period it is', () => {
		expect(today(season, at('2026-12-18T12:00:00Z'))).toBeNull();
		expect(today(season, at('2026-12-19T12:00:00Z'))).toBe(1);
		expect(today(season, at('2026-12-24T12:00:00Z'))).toBe(6);
		expect(today(season, at('2026-12-31T16:00:00Z'))).toBeNull();
		expect(dailyPeriod(season, at('2026-12-18T12:00:00Z'))).toBe('before');
		expect(dailyPeriod(season, at('2026-12-19T12:00:00Z'))).toBe('during');
		expect(dailyPeriod(season, at('2026-12-31T16:00:00Z'))).toBe('after');
	});

	it('still shows week 11 in review on the first day, and no week after', () => {
		expect(currentWeek(season, at('2026-12-19T12:00:00Z'))).toBe(11);
		expect(currentWeek(season, at('2026-12-20T12:00:00Z'))).toBeNull();
	});
});

describe('daily scoring', () => {
	it('gives a door the same points as a week', () => {
		const result = (playerId: number, mistakes: number) => ({
			playerId,
			groupsSolved: 4,
			mistakes,
			solveMs: 1000
		});
		const s = seasonStandings(
			[
				{ week: 1, voided: false, results: [result(1, 0), result(2, 1)] },
				{ week: 12, voided: false, results: [result(2, 0), result(1, 1)] }
			],
			24
		);
		const points = (playerId: number) =>
			s.find((x) => x.playerId === playerId)!.weeks.map((w) => [w.week, w.points]);
		expect(points(1)).toEqual([
			[1, 10],
			[12, 7]
		]);
		expect(points(2)).toEqual([
			[1, 7],
			[12, 10]
		]);
	});
});

const puzzle: Puzzle = {
	groups: [
		{ category: 'A', color: 'yellow', words: ['a1', 'a2', 'a3', 'a4'] },
		{ category: 'B', color: 'green', words: ['b1', 'b2', 'b3', 'b4'] },
		{ category: 'C', color: 'blue', words: ['c1', 'c2', 'c3', 'c4'] },
		{ category: 'D', color: 'purple', words: ['d1', 'd2', 'd3', 'd4'] }
	]
};

describe('daily results', () => {
	function setup() {
		const repo = createRepo(openDatabase(':memory:'));
		const anna = repo.upsertPlayer('anna', 'Anna');
		const bob = repo.upsertPlayer('bob', 'Bob');
		const ids = new Map<number, number>();
		for (let r = 1; r <= 24; r++) ids.set(r, repo.insertPuzzle(r, puzzle));
		const play = (round: number, playerId: number, mistakes: number, finished = true) => {
			const a = repo.startAttempt(ids.get(round)!, playerId, at('2026-12-20T10:00:00Z'));
			repo.saveAttempt(a.id, {
				groupsSolved: finished ? 4 : 1,
				mistakes,
				guesses: [],
				submissions: 4,
				finishedAt: finished ? '2026-12-20T10:05:00Z' : null
			});
		};
		play(11, anna.id, 0);
		play(11, bob.id, 1);
		play(12, anna.id, 1); // door 1
		play(12, bob.id, 0);
		play(13, bob.id, 0); // door 2: only Bob
		play(14, anna.id, 0, false); // door 3: Anna mid-game
		return { repo, anna, bob, ids };
	}

	const dec22 = at('2026-12-22T12:00:00Z');

	it('shows a viewer only the doors they have finished, with finished attempts only', () => {
		const { repo, anna, bob } = setup();
		const forBob = seasonWeeksFor(repo, season, dec22, bob.id);
		expect(forBob.liveWeeks).toEqual([12, 13]);
		const forAnna = seasonWeeksFor(repo, season, dec22, anna.id);
		expect(forAnna.liveWeeks).toEqual([12]); // door 3 isn't finished
		expect(forAnna.weeks.map((w) => w.week)).not.toContain(13);
	});

	it('leaves every door out of the public standings until the finale', () => {
		const { repo, anna, bob } = setup();
		const before = standingsAt(repo, season, dec22);
		expect(before.map((s) => [s.playerId, s.total])).toEqual([
			[anna.id, 10],
			[bob.id, 7]
		]);
		const after = standingsAt(repo, season, at('2026-12-31T16:00:00Z'));
		// Bob: 7 + 10 + 10. Anna: 10 + 7 + 10 (her unfinished door 3 still ranks, alone).
		const total = new Map(after.map((s) => [s.playerId, s.total]));
		expect(total.get(bob.id)).toBe(27);
		expect(total.get(anna.id)).toBe(27);
	});

	it('lets the admin void a door only after the finale', () => {
		const { repo } = setup();
		expect(setWeekVoided(repo, season, dec22, 12, true, 'tvetydig').ok).toBe(false);
		expect(setWeekVoided(repo, season, at('2027-01-01T12:00:00Z'), 12, true, 'tvetydig').ok).toBe(
			true
		);
	});
});
