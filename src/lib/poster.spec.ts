import { describe, expect, it } from 'vitest';
import { fitLines, joinNames, podiumOrder, textWidth } from './poster';

describe('fitLines', () => {
	it('keeps a short name on one line at full size', () => {
		expect(fitLines('Anna', 900, 300, 200)).toEqual({ lines: ['Anna'], size: 200 });
	});

	it('wraps a long name and stays inside the box', () => {
		const { lines, size } = fitLines('Kristoffer Halvorsen Bakke', 280, 110, 56);
		expect(lines).toHaveLength(2);
		for (const l of lines) expect(textWidth(l) * size).toBeLessThanOrEqual(280.01);
		expect(size * 2 * 1.05).toBeLessThanOrEqual(110.01);
	});

	it('shrinks a long name without spaces', () => {
		const { lines, size } = fitLines('W'.repeat(40), 280, 110, 56);
		expect(lines).toHaveLength(1);
		expect(size).toBeCloseTo(7);
	});
});

describe('podiumOrder', () => {
	it('puts the winner in the middle, with 2nd to the left', () => {
		expect(podiumOrder([1, 2, 3])).toEqual([2, 1, 3]);
		expect(podiumOrder([1])).toEqual([1]);
	});
});

describe('joinNames', () => {
	it('joins shared winners in Norwegian', () => {
		expect(joinNames(['Anna'])).toBe('Anna');
		expect(joinNames(['Anna', 'Bob', 'Carl'])).toBe('Anna, Bob og Carl');
	});
});
