import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePuzzles, encodePuzzles, pickPuzzles } from './daily-load';
import type { Puzzle } from './puzzle-schema';

const make = (prefix: string): Puzzle => ({
	groups: (['yellow', 'green', 'blue', 'purple'] as const).map((color, g) => ({
		category: `${prefix}${g}`,
		color,
		words: [1, 2, 3, 4].map((w) => `${prefix}${g}${w}`)
	}))
});

describe('daily puzzle file', () => {
	it('round-trips through the encoding', () => {
		const puzzles = [make('a'), make('b')];
		expect(decodePuzzles(encodePuzzles(puzzles))).toEqual(puzzles);
	});

	it('skips candidates that reuse words, falling back to spares', () => {
		const old = make('a');
		const { picked, skipped } = pickPuzzles([make('a'), make('b'), make('c'), make('d')], 2, {
			words: old.groups.flatMap((g) => g.words),
			categories: []
		});
		expect(picked.map((p) => p.groups[0].category)).toEqual(['b0', 'c0']);
		expect(skipped.map((s) => s.index)).toEqual([0]);
	});

	it('ships at least 13 valid, mutually distinct puzzles (contents not printed)', () => {
		const shipped = decodePuzzles(
			fs.readFileSync(new URL('../../../scripts/daily-puzzles.txt', import.meta.url), 'utf8')
		);
		const { picked, skipped } = pickPuzzles(shipped, shipped.length, { words: [], categories: [] });
		expect(skipped).toHaveLength(0);
		expect(picked.length).toBeGreaterThanOrEqual(13);
	});
});
