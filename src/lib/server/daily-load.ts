import {
	cleanPuzzle,
	PuzzleSchema,
	validatePuzzle,
	type History,
	type Puzzle
} from './puzzle-schema';

// The daily December puzzles ship in the repo as base64-encoded JSON, so nobody
// reads the answers by accident while browsing the code. It is a courtesy, not
// a secret: `base64 -d` shows them. The loader script decodes them, picks one
// per day and never prints a word.

export function encodePuzzles(puzzles: Puzzle[]): string {
	const b64 = Buffer.from(JSON.stringify({ puzzles }), 'utf8').toString('base64');
	return (b64.match(/.{1,76}/g) ?? []).join('\n') + '\n';
}

export function decodePuzzles(text: string): Puzzle[] {
	const json = JSON.parse(Buffer.from(text.replace(/\s+/g, ''), 'base64').toString('utf8'));
	const raw = (json as { puzzles?: unknown }).puzzles;
	if (!Array.isArray(raw)) throw new Error('expected {"puzzles": [...]}');
	return raw.map((p) => cleanPuzzle(PuzzleSchema.parse(p)));
}

export interface Pick {
	/** Puzzles to load, in day order. */
	picked: Puzzle[];
	/** Indexes of candidates that were skipped, with how many problems each had. */
	skipped: { index: number; problems: number }[];
}

/**
 * Takes candidates in order, skipping any that fail validation against the
 * history (words and categories already used) or against the puzzles picked
 * before them, until `days` are picked. The spares exist for those skips.
 */
export function pickPuzzles(candidates: Puzzle[], days: number, history: History): Pick {
	const words = [...history.words];
	const categories = [...history.categories];
	const picked: Puzzle[] = [];
	const skipped: Pick['skipped'] = [];
	for (const [index, p] of candidates.entries()) {
		if (picked.length === days) break;
		const problems = validatePuzzle(p, { words, categories });
		if (problems.length > 0) {
			skipped.push({ index, problems: problems.length });
			continue;
		}
		picked.push(p);
		words.push(...p.groups.flatMap((g) => g.words));
		categories.push(...p.groups.map((g) => g.category));
	}
	return { picked, skipped };
}
