/**
 * Loads the pre-made daily December puzzles (scripts/daily-puzzles.txt) into
 * the database, one per door, as rounds after the last week.
 *
 *   pnpm load:daily --dry-run     # check what would happen, change nothing
 *   pnpm load:daily
 *   pnpm load:daily --allow-word-reuse   # if too few candidates pass (categories still unique)
 *
 * Unplayed puzzles already sitting in those rounds (the generated weeks 12 and
 * 13) move to the reserves. A round someone has played is never touched: the
 * script stops instead. Candidates whose words or categories were used in an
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

	// Already loaded? Then there is nothing to do.
	const inDays = all.filter((p) => p.week !== null && p.week >= first && p.week <= last);
	if (inDays.length === days && inDays.every((p) => candidates.some((c) => same(c, p)))) {
		console.log('Already loaded: every door has its puzzle. Nothing to do.');
		return;
	}

	// Anything else in the door rounds must be unplayed; it moves to the reserves.
	for (const p of inDays) {
		const played = repo.countAttempts(p.id);
		if (played > 0) {
			throw new Error(
				`${roundLabel(season, p.week!).title} (round ${p.week}) already has ${played} attempt(s); refusing to replace it.`
			);
		}
	}

	// Words and categories of the weeks that were played must not come back.
	const history = all.filter((p) => p.week !== null && p.week < first);
	const { picked, skipped } = pickPuzzles(candidates, days, {
		words: args['allow-word-reuse'] ? [] : history.flatMap((p) => p.groups.flatMap((g) => g.words)),
		categories: history.flatMap((p) => p.groups.map((g) => g.category))
	});
	for (const s of skipped) {
		console.log(`Candidate ${s.index + 1}: skipped (${s.problems} problem(s), details hidden)`);
	}
	if (picked.length < days) {
		throw new Error(
			`Only ${picked.length} usable puzzles for ${days} doors. Nothing was changed.` +
				(args['allow-word-reuse'] ? '' : ' Try again with --allow-word-reuse.')
		);
	}

	const toReserve = inDays.filter((p) => !candidates.some((c) => same(c, p)));
	const toDelete = inDays.filter((p) => candidates.some((c) => same(c, p)));
	console.log(
		`Plan: ${toReserve.length} unplayed puzzle(s) to the reserves, ${toDelete.length} earlier copies replaced, ${days} doors filled.`
	);
	if (args['dry-run']) {
		console.log('Dry run: nothing was changed.');
		return;
	}

	repo.db.transaction(() => {
		for (const p of toReserve) repo.setPuzzleWeek(p.id, null);
		for (const p of toDelete) repo.deletePuzzle(p.id);
		picked.forEach((p, i) => repo.insertPuzzle(roundOfDay(season, i + 1), p));
	})();
	console.log(`Loaded ${days} doors into ${config.databasePath}.`);
}

try {
	main();
} catch (err) {
	console.error(err instanceof Error ? err.message : err);
	process.exit(1);
}
