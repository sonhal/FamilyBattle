// Text and layout helpers for the winner poster. An SVG can't wrap or shrink text by
// itself, and the poster is rendered on the server, so widths are estimated, not measured.

/** Estimated width of bold serif text at font size 1. Errs on the wide side. */
export function textWidth(text: string): number {
	let w = 0;
	for (const c of text) {
		if (/[MWÆ]/.test(c)) w += 1;
		else if (/[mwæ]/.test(c)) w += 0.92;
		else if (/[ijltfrI .,'-]/.test(c)) w += 0.42;
		else if (/[a-zøåéöäü0-9]/.test(c)) w += 0.6;
		else w += 0.82;
	}
	return w;
}

/** Splits at the space that gives the most even pair of lines; null without a space. */
function split(text: string): string[] | null {
	const words = text.split(/\s+/).filter(Boolean);
	let best: string[] | null = null;
	let bestWidth = Infinity;
	for (let i = 1; i < words.length; i++) {
		const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
		const width = Math.max(...lines.map(textWidth));
		if (width < bestWidth) [best, bestWidth] = [lines, width];
	}
	return best;
}

/** One or two lines, whichever lets the text be largest within the box. */
export function fitLines(
	text: string,
	width: number,
	height: number,
	max: number,
	leading = 1.05
): { lines: string[]; size: number } {
	const options = [[text], split(text)].filter((l) => l !== null);
	return options
		.map((lines) => ({
			lines,
			size: Math.min(
				max,
				width / Math.max(0.1, ...lines.map(textWidth)),
				height / (lines.length * leading)
			)
		}))
		.reduce((a, b) => (b.size > a.size ? b : a));
}

/** Best in the middle, then alternately left and right: [1, 2, 3] becomes [2, 1, 3]. */
export function podiumOrder<T>(ranked: T[]): T[] {
	const out: T[] = [];
	ranked.forEach((x, i) => (i % 2 ? out.unshift(x) : out.push(x)));
	return out;
}

/** "Anna", "Anna og Bob", "Anna, Bob og Carl". */
export function joinNames(names: string[]): string {
	return names.length < 2
		? (names[0] ?? '')
		: `${names.slice(0, -1).join(', ')} og ${names[names.length - 1]}`;
}
