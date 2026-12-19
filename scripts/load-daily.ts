/**
 * Loads the pre-made daily December puzzles (scripts/daily-puzzles.txt) into
 * the database, one per door, as rounds after the last week.
 *
 *   pnpm load:daily --dry-run     # check what would happen, change nothing
 *   pnpm load:daily
 *   pnpm load:daily --allow-word-reuse   # if too few candidates pass (categories still unique)
 *
 * A door someone has started is never touched. Any other door that doesn't hold
 * one of the current candidates (empty, a generated week 12/13 puzzle, or an
 * older version of the file) gets a new puzzle; its old one moves to the reserves. Candidates whose words or categories were used in an
 * earlier week are skipped in favour of the spares at the end of the file.
 *
 * Never prints a puzzle word or category: the admin plays too.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { config } from '../src/lib/server/config.ts';
import { openDatabase } from '../src/lib/server/db.ts';
import { decodePuzzles, pickPuzzles } from '../src/lib/server/daily-load.ts';
import { createRepo } from '../src/lib/server/repo.ts';
import { buildSeason, roundLabel, roundOfDay, totalRounds } from '../src/lib/server/schedule.ts';

const { values: args } = parseArgs({
	options: {
		file: {
			type: 'string',
			default: path.join(path.dirname(new URL(import.meta.url).pathname), 'daily-puzzles.txt')
		},
		'dry-run': { type: 'boolean', default: false },
		// Last resort: accept single words that an earlier week used (never a reused category).
		'allow-word-reuse': { type: 'boolean', default: false }
	}
});

function main() {
	const season = buildSeason({
		start: config.seasonStart,
		weeks: config.seasonWeeks,
		dailyStart: config.dailyStart,
		dailyDays: config.dailyDays,
		finale: config.seasonFinale
	});
	if (!season.daily) throw new Error('Daily challenges are off (DAILY_DAYS=0).');
	const days = season.daily.days;
	const first = roundOfDay(season, 1);
	const last = totalRounds(season);
	console.log(
		`Season: ${season.weeks} weeks, then ${days} doors from ${season.daily.start} (rounds ${first}-${last}), finale ${season.daily.finale}`
	);

	const candidates = decodePuzzles(fs.readFileSync(args.file!, 'utf8'));
	const repo = createRepo(openDatabase(config.databasePath));
	const all = repo.allPuzzles();
	const same = (a: { groups: unknown }, b: { groups: unknown }) =>
		JSON.stringify(a.groups) === JSON.stringify(b.groups);

	// A door keeps its puzzle when someone has started it (never touched) or when the
	// puzzle is already one of the current candidates. Every other door is filled:
	// empty ones, and unstarted ones holding an older or generated puzzle, which move
	// to the reserves. Nobody has seen the words of a door they haven't started.
	const kept: { round: number; puzzle: (typeof all)[number]; played: boolean }[] = [];
	const toReserve: typeof all = [];
	const free: number[] = [];
	for (let round = first; round <= last; round++) {
		const p = all.find((x) => x.week === round);
		const played = p ? repo.countAttempts(p.id) > 0 : false;
		if (p && (played || candidates.some((c) => same(c, p))))
			kept.push({ round, puzzle: p, played });
		else {
			if (p) toReserve.push(p);
			free.push(round);
		}
	}
	const playedDoors = kept.filter((k) => k.played).map((k) => roundLabel(season, k.round).title);
	if (playedDoors.length) console.log(`Started by someone, kept as is: ${playedDoors.join(', ')}`);
	if (free.length === 0) {
		console.log('Already loaded: every door has its puzzle. Nothing to do.');
		return;
	}

	// Words and categories of the weeks and the kept doors must not come back.
	const history = [
		...all.filter((p) => p.week !== null && p.week < first),
		...kept.map((k) => k.puzzle)
	];
	const unused = candidates.filter((c) => !kept.some((k) => same(c, k.puzzle)));
	const { picked, skipped } = pickPuzzles(unused, free.length, {
		words: args['allow-word-reuse'] ? [] : history.flatMap((p) => p.groups.flatMap((g) => g.words)),
		categories: history.flatMap((p) => p.groups.map((g) => g.category))
	});
	for (const s of skipped) {
		console.log(`Candidate ${s.index + 1}: skipped (${s.problems} problem(s), details hidden)`);
	}
	if (picked.length < free.length) {
		throw new Error(
			`Only ${picked.length} usable puzzles for ${free.length} doors. Nothing was changed.` +
				(args['allow-word-reuse'] ? '' : ' Try again with --allow-word-reuse.')
		);
	}

	console.log(
		`Plan: ${kept.length} door(s) kept, ${toReserve.length} unstarted puzzle(s) to the reserves, ${free.length} door(s) filled.`
	);
	if (args['dry-run']) {
		console.log('Dry run: nothing was changed.');
		return;
	}

	repo.db.transaction(() => {
		for (const p of toReserve) repo.setPuzzleWeek(p.id, null);
		free.forEach((round, i) => repo.insertPuzzle(round, picked[i]));
	})();
	console.log(`Filled ${free.length} door(s) in ${config.databasePath}.`);
}

try {
	main();
} catch (err) {
	console.error(err instanceof Error ? err.message : err);
	process.exit(1);
}
