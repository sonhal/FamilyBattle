import { DateTime } from 'luxon';

// Phase boundaries follow Norwegian local time. Luxon handles the DST switch
// (last Sunday of October, 03:00), which never lands on a 00:00 boundary.
export const ZONE = 'Europe/Oslo';

export type Phase = 'upcoming' | 'open' | 'review' | 'closed';

/**
 * The season is a run of numbered rounds, each with one puzzle (stored in
 * `puzzles.week`). Rounds 1..weeks are weekly puzzles. Rounds after that are
 * the daily December challenges ("dager"), one per day up to the finale.
 */
export interface Season {
	start: string; // ISO date of week 1's Sunday, e.g. 2026-10-04
	weeks: number;
	daily?: Daily;
}

export interface Daily {
	start: string; // ISO date of day 1, e.g. 2026-12-19
	days: number;
	/**
	 * Oslo local date-time (2026-12-31T17:00) when catch-up play closes for every
	 * day and the final results are revealed. Days stay playable until then.
	 */
	finale: string;
}

/** How many days after the finale votes on the daily challenges lock. */
const VOTING_DAYS_AFTER_FINALE = 3;

/**
 * Builds the season from configuration. Weekly rounds that would open on or
 * after the first day are dropped, so an old `SEASON_WEEKS=13` still yields
 * the weeks that were actually played before December's daily challenges.
 */
export function buildSeason(cfg: {
	start: string;
	weeks: number;
	dailyStart?: string | null;
	dailyDays?: number;
	finale?: string | null;
}): Season {
	const base: Season = { start: cfg.start, weeks: cfg.weeks };
	if (!cfg.dailyStart || !cfg.dailyDays || !cfg.finale) return base;
	const daily: Daily = { start: cfg.dailyStart, days: cfg.dailyDays, finale: cfg.finale };
	const firstDay = DateTime.fromISO(daily.start, { zone: ZONE }).startOf('day');
	let weeks = cfg.weeks;
	while (weeks > 0 && weekOpensAt(base, weeks) >= firstDay) weeks--;
	const season = { start: cfg.start, weeks, daily };
	const lastDay = opensAt(season, totalRounds(season));
	if (finaleAt(season)! <= lastDay) {
		throw new Error(`SEASON_FINALE ${daily.finale} must be after the last day opens`);
	}
	return season;
}

export function totalRounds(season: Season): number {
	return season.weeks + (season.daily?.days ?? 0);
}

export function isDay(season: Season, round: number): boolean {
	return season.daily !== undefined && round > season.weeks && round <= totalRounds(season);
}

/** Day number (1-based) of a daily round. */
export function dayOf(season: Season, round: number): number {
	return round - season.weeks;
}

export function roundOfDay(season: Season, day: number): number {
	return season.weeks + day;
}

/** Path of a round's page: /uke/3 or /dag/5. */
export function roundPath(season: Season, round: number): string {
	return isDay(season, round) ? `/dag/${dayOf(season, round)}` : `/uke/${round}`;
}

export function finaleAt(season: Season): DateTime | null {
	return season.daily ? DateTime.fromISO(season.daily.finale, { zone: ZONE }) : null;
}

/** New Year's midnight after the finale (what the countdown counts down to). */
export function newYearAt(season: Season): DateTime | null {
	const f = finaleAt(season);
	return f ? f.plus({ days: 1 }).startOf('year') : null;
}

function weekOpensAt(season: Season, week: number): DateTime {
	return DateTime.fromISO(season.start, { zone: ZONE })
		.startOf('day')
		.plus({ weeks: week - 1 });
}

/** Weeks: Sunday 00:00. Days: 00:00 that day. The puzzle opens. */
export function opensAt(season: Season, round: number): DateTime {
	if (isDay(season, round)) {
		return DateTime.fromISO(season.daily!.start, { zone: ZONE })
			.startOf('day')
			.plus({ days: dayOf(season, round) - 1 });
	}
	return weekOpensAt(season, round);
}

/**
 * Play closes and answers and standings are revealed.
 * Weeks: Thursday 00:00. Days: the finale, so missed days can be caught up.
 */
export function reviewStartsAt(season: Season, round: number): DateTime {
	if (isDay(season, round)) return finaleAt(season)!;
	return opensAt(season, round).plus({ days: 4 });
}

/** When the season's result is final: the finale, or the last week's reveal without doors. */
export function resultsFinalAt(season: Season): DateTime {
	return reviewStartsAt(season, totalRounds(season));
}

/** Voting locks. Weeks: next Sunday 00:00. Days: a few days into the new year. */
export function closesAt(season: Season, round: number): DateTime {
	if (isDay(season, round)) {
		return finaleAt(season)!.plus({ days: VOTING_DAYS_AFTER_FINALE }).startOf('day');
	}
	return opensAt(season, round).plus({ weeks: 1 });
}

export function phaseOf(season: Season, round: number, now: Date): Phase {
	const t = DateTime.fromJSDate(now);
	if (t < opensAt(season, round)) return 'upcoming';
	if (t < reviewStartsAt(season, round)) return 'open';
	if (t < closesAt(season, round)) return 'review';
	return 'closed';
}

/**
 * The weekly round whose open or review phase contains `now`, or null before
 * the season starts and after the last week's review ends. Days are not weeks.
 */
export function currentWeek(season: Season, now: Date): number | null {
	const t = DateTime.fromJSDate(now);
	const start = opensAt(season, 1);
	if (t < start) return null;
	const week = Math.floor(t.diff(start, 'weeks').weeks) + 1;
	// The diff can be off by an hour across DST; correct against real boundaries.
	for (const w of [week - 1, week, week + 1]) {
		if (w < 1 || w > season.weeks) continue;
		const p = phaseOf(season, w, now);
		if (p === 'open' || p === 'review') return w;
	}
	return null;
}

/** Rounds (weeks and days) whose results may be shown to everyone: review or closed. */
export function revealedWeeks(season: Season, now: Date): number[] {
	const rounds: number[] = [];
	for (let r = 1; r <= totalRounds(season); r++) {
		const p = phaseOf(season, r, now);
		if (p === 'review' || p === 'closed') rounds.push(r);
	}
	return rounds;
}

/** The daily challenge whose calendar day contains `now`, or null outside the days. */
export function today(season: Season, now: Date): number | null {
	if (!season.daily) return null;
	const t = DateTime.fromJSDate(now);
	if (t >= finaleAt(season)!) return null;
	for (let d = season.daily.days; d >= 1; d--) {
		if (t >= opensAt(season, roundOfDay(season, d))) return d;
	}
	return null;
}

/**
 * Daily challenges left until New Year, today's included: 13 the day before
 * the first one, 1 on New Year's Eve, 0 after the finale.
 */
export function challengesLeft(season: Season, now: Date): number {
	if (!season.daily) return 0;
	const t = DateTime.fromJSDate(now);
	if (t >= finaleAt(season)!) return 0;
	const d = today(season, now);
	return d === null ? season.daily.days : season.daily.days - d + 1;
}

/** December mode: from the day before the first challenge until the finale. */
export function dailyPeriod(season: Season, now: Date): 'before' | 'during' | 'after' | null {
	if (!season.daily) return null;
	const t = DateTime.fromJSDate(now);
	if (t >= finaleAt(season)!) return 'after';
	if (t >= opensAt(season, roundOfDay(season, 1))) return 'during';
	return 'before';
}

/** Norwegian label: "Uke 3", or "Luke 4" (a calendar door) with its date ("22. desember"). */
export function roundLabel(season: Season, round: number): { title: string; date: string | null } {
	if (!isDay(season, round)) return { title: `Uke ${round}`, date: null };
	return {
		title: `Luke ${dayOf(season, round)}`,
		date: opensAt(season, round).setLocale('nb').toFormat('d. MMMM')
	};
}
