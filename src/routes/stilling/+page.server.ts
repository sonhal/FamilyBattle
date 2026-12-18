import { repo, season } from '#lib/server/index.ts';
import { now } from '#lib/server/config.ts';
import { seasonWeeksFor } from '#lib/server/results.ts';
import { isDay, roundLabel, roundPath, totalRounds } from '#lib/server/schedule.ts';
import { DAILY_WEIGHT, DROP_WORST, POINTS, seasonStandings } from '#lib/server/scoring.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	// Includes open rounds (this week, unlocked doors) once the viewer has finished them.
	const { weeks, liveWeeks } = seasonWeeksFor(repo, season, now(), locals.player.id);
	const names = new Map(repo.players().map((p) => [p.id, p.displayName]));
	const voided = weeks.filter((w) => w.voided).length;
	const rounds = totalRounds(season);
	const live = new Set(liveWeeks);

	const chip = (round: number) => {
		const day = isDay(season, round);
		return {
			short: day ? `L${round - season.weeks}` : `U${round}`,
			label: roundLabel(season, round).title,
			path: roundPath(season, round),
			isDay: day,
			live: live.has(round)
		};
	};

	return {
		rounds,
		weeks: season.weeks,
		days: season.daily?.days ?? 0,
		points: POINTS,
		dailyPoints: POINTS.map((p) => p * DAILY_WEIGHT),
		liveCount: liveWeeks.length,
		countedRounds: Math.max(1, rounds - voided - DROP_WORST),
		revealed: weeks
			.filter((w) => !live.has(w.week))
			.map((w) => ({ ...chip(w.week), week: w.week, voided: w.voided })),
		standings: seasonStandings(weeks, rounds).map((s) => ({
			name: names.get(s.playerId) ?? '?',
			isMe: s.playerId === locals.player.id,
			place: s.place,
			total: s.total,
			wins: s.wins,
			weeks: s.weeks.map((w) => ({ ...w, ...chip(w.week) }))
		}))
	};
};
