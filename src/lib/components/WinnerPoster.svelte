<script lang="ts" module>
	export interface PosterRow {
		name: string;
		place: number;
		total: number;
		wins: number;
	}

	export type PosterFormat = 'story' | 'wide' | 'a4';

	// Geometry per format. `cx`/`half` is the column with title, name and podium;
	// `list` is the box for everyone below the podium.
	const FORMATS = {
		story: {
			w: 1080,
			h: 1920,
			cx: 540,
			half: 470,
			tiles: 170,
			tile: 84,
			kicker: 345,
			name: [375, 245],
			trophy: 640,
			base: 1190,
			step: [350, 255, 195],
			list: { x: 90, y: 1235, w: 900, h: 420 },
			snow: 1720,
			greeting: 1845,
			bursts: [
				[125, 420, 120],
				[960, 390, 125],
				[170, 690, 110],
				[915, 690, 115],
				[540, 90, 90],
				[70, 90, 110],
				[1010, 110, 100]
			]
		},
		wide: {
			w: 1920,
			h: 1080,
			cx: 640,
			half: 540,
			tiles: 55,
			tile: 72,
			kicker: 190,
			name: [210, 180],
			trophy: 400,
			base: 930,
			step: [360, 260, 195],
			list: { x: 1270, y: 170, w: 560, h: 690 },
			snow: 895,
			greeting: 1030,
			bursts: [
				[130, 440, 150],
				[1130, 420, 150],
				[90, 120, 110],
				[1160, 110, 120],
				[1560, 80, 80],
				[1850, 90, 110],
				[330, 450, 80]
			]
		},
		a4: {
			w: 1080,
			h: 1527,
			cx: 540,
			half: 470,
			tiles: 80,
			tile: 80,
			kicker: 235,
			name: [255, 200],
			trophy: 465,
			base: 975,
			step: [325, 245, 190],
			list: { x: 90, y: 1010, w: 900, h: 310 },
			snow: 1375,
			greeting: 1480,
			bursts: [
				[115, 310, 105],
				[970, 300, 110],
				[165, 530, 95],
				[920, 530, 100],
				[80, 90, 80],
				[1000, 90, 80]
			]
		}
	} as const;

	const NIGHT = {
		sky: ['#0c1430', '#1f2050', '#4a2748'],
		ink: '#fdf3e1',
		soft: '#d9c9c4',
		gold: '#f9cf74',
		goldDark: '#c98a2b',
		panel: 'rgb(255 255 255 / 0.1)',
		snow: '#eef3fb',
		snowBack: '#b9c5de',
		tree: '#16213f',
		bursts: ['#f9d976', '#b9dc86', '#a5d0f7', '#e3aee6']
	};

	// For paper: a light background, so a home printer isn't drained.
	const PAPER = {
		sky: ['#fffdf7', '#fffdf7', '#fffdf7'],
		ink: '#1f2148',
		soft: '#5d5970',
		gold: '#a86a12',
		goldDark: '#8a540b',
		panel: '#f4ecdb',
		snow: '#e6ecf6',
		snowBack: '#cbd6e8',
		tree: '#2f5a3e',
		bursts: ['#d9a520', '#6f9a3a', '#3f82bd', '#a35fa8']
	};

	/** The game's four group colours. */
	const TILES = ['#f2cf6b', '#a7c27a', '#a9c5df', '#c7a1c9'];
	const METALS = ['#f6c653', '#cfd6e2', '#d99a66'];

	// Fixed pseudo-random sky, so the server and the browser draw the same one.
	const STARS = Array.from({ length: 110 }, (_, i) => ({
		x: (i * 0.618034 + 0.13) % 1,
		y: (i * i * 0.0713 + i * 0.317) % 1,
		r: 1 + ((i * 7) % 5) * 0.45,
		o: 0.35 + ((i * 3) % 7) * 0.09
	}));

	const round = (n: number) => Math.round(n * 10) / 10;
</script>

<script lang="ts">
	import { formatPoints } from '#lib/format.ts';
	import { fitLines, joinNames, podiumOrder } from '#lib/poster.ts';

	// The whole poster is one self-contained SVG: what's on the page is exactly what is
	// printed or exported. Looks go in attributes, not CSS, or the export would lose them.
	// Only the firework animation is CSS, and the still image is complete without it.
	let {
		rows,
		year,
		format,
		svg = $bindable()
	}: { rows: PosterRow[]; year: number; format: PosterFormat; svg?: SVGSVGElement } = $props();

	const uid = $props.id();
	const serif = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";

	let f = $derived(FORMATS[format]);
	let c = $derived(format === 'a4' ? PAPER : NIGHT);

	let winners = $derived(rows.filter((r) => r.place === 1));
	let rest = $derived(rows.filter((r) => r.place > 3));
	// Without a list beside it, the landscape podium moves to the middle.
	let cx = $derived(format === 'wide' && rest.length === 0 ? f.w / 2 : f.cx);

	// The firework between podium and list makes room when there is no list.
	let bursts = $derived(
		f.bursts.map(([x, y, r]) => [cx !== f.cx && x > 1100 && x < 1200 ? x + 480 : x, y, r])
	);

	let kicker = $derived(
		winners.length > 1 ? `Vinnerne av Ordkampen ${year}` : `Vinneren av Ordkampen ${year}`
	);
	let headline = $derived(
		fitLines(
			joinNames(winners.map((r) => r.name)),
			f.half * 2 - 60,
			f.name[1],
			format === 'wide' ? 170 : 200
		)
	);

	let blocks = $derived.by(() => {
		const ranked: (PosterRow | null)[] = rows.filter((r) => r.place <= 3);
		// An empty slot keeps a sole winner in the middle, under the trophy.
		if (winners.length === 1 && ranked.length % 2 === 0) ranked.push(null);
		const top = podiumOrder(ranked);
		const gap = 14;
		const w = Math.min(290, (f.half * 2 - gap * (top.length - 1)) / top.length);
		const left = cx - (w * top.length + gap * (top.length - 1)) / 2;
		return top.flatMap((r, i) => {
			if (!r) return [];
			const h = f.step[r.place - 1];
			return {
				...r,
				x: left + i * (w + gap),
				y: f.base - h,
				w,
				h,
				// The sole winner's name is the headline, right above the trophy.
				label: r.place === 1 && winners.length === 1 ? null : fitLines(r.name, w - 12, 100, 54)
			};
		});
	});

	let list = $derived.by(() => {
		const cols = format !== 'wide' && rest.length > 5 ? 2 : 1;
		const perCol = Math.ceil(rest.length / cols);
		const rowH = Math.min(84, f.list.h / Math.max(1, perCol));
		const colW = (f.list.w - (cols - 1) * 20) / cols;
		// Beside the podium the list is centred; below it, it starts at the top.
		const top = format === 'wide' ? f.list.y + (f.list.h - rowH * perCol) / 2 : f.list.y;
		return rest.map((r, i) => {
			const fit = fitLines(r.name, colW - rowH * 3.1, rowH * 0.74, rowH * 0.46);
			return {
				...r,
				x: f.list.x + Math.floor(i / perCol) * (colW + 20),
				y: top + (i % perCol) * rowH,
				w: colW,
				h: rowH,
				fit
			};
		});
	});

	/** An outline in the sky colour, so fireworks behind a name don't make it hard to read. */
	let halo = $derived({
		stroke: c.sky[1],
		'stroke-width': 12,
		'stroke-linejoin': 'round' as const,
		'paint-order': 'stroke'
	});

	/** Firework: rays with a spark at each end, and a shorter inner ring. */
	function rays(r: number) {
		return Array.from({ length: 28 }, (_, i) => {
			const a = (i / 28) * Math.PI * 2;
			const inner = i % 2 === 1;
			const to = inner ? r * 0.62 : r;
			const from = to * 0.42;
			return {
				x1: round(Math.cos(a) * from),
				y1: round(Math.sin(a) * from),
				x2: round(Math.cos(a) * to),
				y2: round(Math.sin(a) * to),
				inner
			};
		});
	}

	let trees = $derived(
		[0.03, 0.09, 0.14, 0.2, 0.74, 0.95].map((x, i) => [x * f.w, 80 + (i % 3) * 28])
	);
</script>

<svg
	bind:this={svg}
	viewBox="0 0 {f.w} {f.h}"
	role="img"
	aria-label="{kicker}: {joinNames(winners.map((r) => r.name))}"
	font-family={serif}
	font-weight="700"
>
	<defs>
		<linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color={c.sky[0]} />
			<stop offset="0.6" stop-color={c.sky[1]} />
			<stop offset="1" stop-color={c.sky[2]} />
		</linearGradient>
		<radialGradient id="{uid}-glow">
			<stop offset="0" stop-color={c.gold} stop-opacity={format === 'a4' ? 0.15 : 0.4} />
			<stop offset="1" stop-color={c.gold} stop-opacity="0" />
		</radialGradient>
	</defs>

	<rect width={f.w} height={f.h} fill="url(#{uid}-sky)" />

	{#if format !== 'a4'}
		{#each STARS as s, i (i)}
			<circle cx={round(s.x * f.w)} cy={round(s.y * f.snow)} r={s.r} fill="#fff" opacity={s.o} />
		{/each}
	{/if}

	{#each bursts as [x, y, r], i (i)}
		{@const color = c.bursts[i % 4]}
		<g transform="translate({x} {y})" opacity={format === 'a4' ? 0.75 : 0.9}>
			<g class="burst" class:odd={i % 2 === 1} class:late={i % 3 === 2}>
				{#each rays(r) as l, j (j)}
					<line
						x1={l.x1}
						y1={l.y1}
						x2={l.x2}
						y2={l.y2}
						stroke={color}
						stroke-width={l.inner ? 2.5 : 4}
						stroke-linecap="round"
						opacity={l.inner ? 0.65 : 0.9}
					/>
					{#if !l.inner}<circle cx={l.x2} cy={l.y2} r="5" fill={c.ink} />{/if}
				{/each}
			</g>
		</g>
	{/each}

	<circle {cx} cy={f.trophy + 80} r="330" fill="url(#{uid}-glow)" />

	<!-- Snowy hills, forest and the cabin from the site logo. -->
	<path
		d="M0 {f.snow + 10} Q {f.w * 0.25} {f.snow - 60} {f.w * 0.5} {f.snow + 5} T {f.w} {f.snow -
			10} V {f.h} H 0Z"
		fill={c.snowBack}
	/>
	{#each trees as [x, h], i (i)}
		<path
			d="M{x} {f.snow + 45 - h} l{h * 0.3} {h * 0.55} h{-h * 0.15} l{h * 0.22} {h * 0.45} h{-h *
				0.74} l{h * 0.22} {-h * 0.45} h{-h * 0.15}Z"
			fill={c.tree}
		/>
	{/each}
	<g transform="translate({f.w * 0.8} {f.snow - 62}) scale(3.9)">
		<path d="M7 14h18v14H7z" fill="#a0502b" />
		<path d="M7 18h18M7 22h18M7 26h18" stroke="#6b3418" stroke-width="1.2" />
		<path d="M13 19h6v5h-6z" fill="#ffd27a" />
		<path d="M16 19v5M13 21.5h6" stroke="#6b3418" stroke-width="1" />
		<path
			d="M4 15 16 5l12 10"
			fill="none"
			stroke={format === 'a4' ? '#8fa3c4' : '#fbfbf8'}
			stroke-width="3.5"
		/>
	</g>
	<path
		d="M0 {f.snow + 50} Q {f.w * 0.3} {f.snow + 5} {f.w * 0.6} {f.snow + 40} T {f.w} {f.snow +
			25} V {f.h} H 0Z"
		fill={c.snow}
	/>

	<!-- The name of the game in word tiles. -->
	{#each 'ORDKAMPEN' as letter, i (i)}
		{@const x = cx + (i - 4.5) * (f.tile + 9) + 4.5}
		<rect {x} y={f.tiles + 5} width={f.tile} height={f.tile} rx="14" fill="#000" opacity="0.3" />
		<rect {x} y={f.tiles} width={f.tile} height={f.tile} rx="14" fill={TILES[i % 4]} />
		<text
			x={x + f.tile / 2}
			y={f.tiles + f.tile * 0.71}
			font-size={f.tile * 0.6}
			text-anchor="middle"
			fill="#2b1a10">{letter}</text
		>
	{/each}

	<text x={cx} y={f.kicker} font-size="42" text-anchor="middle" fill={c.ink} {...halo}
		>{kicker}</text
	>

	{#each headline.lines as line, i (i)}
		{@const lh = headline.size * 1.05}
		<text
			x={cx}
			y={f.name[0] + (f.name[1] - lh * headline.lines.length) / 2 + lh * i + headline.size * 0.82}
			font-size={headline.size}
			text-anchor="middle"
			fill={c.gold}
			{...halo}>{line}</text
		>
	{/each}

	{#if winners.length === 1}
		<g transform="translate({cx} {f.trophy})">
			<path
				d="M-52 22 h-40 q0 66 56 72 M52 22 h40 q0 66 -56 72"
				fill="none"
				stroke={METALS[0]}
				stroke-width="12"
			/>
			<path d="M-58 6 H58 Q56 104 0 116 Q-56 104 -58 6Z" fill={METALS[0]} />
			<path d="M-40 18 Q-38 72 -14 94" fill="none" stroke="#fff" stroke-width="8" opacity="0.55" />
			<path d="M-9 112 h18 v26 h-18z" fill="#c98a2b" />
			<path d="M-48 136 h96 v34 h-96z" fill="#8a540b" />
			<path d="M0 30 l8 17 19 2 -14 13 4 19 -17 -10 -17 10 4 -19 -14 -13 19 -2z" fill="#fff6dc" />
		</g>
	{/if}

	{#each blocks as b, i (i)}
		{@const mid = b.x + b.w / 2}
		{@const metal = METALS[b.place - 1]}
		{@const k = Math.min(1, b.w / 230)}
		<rect x={b.x} y={b.y} width={b.w} height={b.h} rx="16" fill={metal} />
		<rect x={b.x} y={b.y} width={b.w} height="14" rx="7" fill="#fff" opacity="0.5" />
		{#if b.label}
			{#each b.label.lines as line, j (j)}
				<text
					x={mid}
					y={b.y - 18 - (b.label.lines.length - 1 - j) * b.label.size * 1.05}
					font-size={b.label.size}
					text-anchor="middle"
					fill={c.ink}
					{...halo}>{line}</text
				>
			{/each}
		{/if}
		{@const big = (b.place === 1 ? 150 : b.place === 2 ? 100 : 62) * k}
		<text x={mid} y={b.y + 22 + big * 0.82} font-size={big} text-anchor="middle" fill="#2b1a10"
			>{b.place}</text
		>
		<text
			x={mid}
			y={b.y + b.h - 48}
			font-size={(b.place === 1 ? 54 : 42) * k}
			text-anchor="middle"
			fill="#2b1a10">{formatPoints(b.total)} p</text
		>
		{#if b.wins > 0}
			<text x={mid} y={b.y + b.h - 16} font-size={25 * k} text-anchor="middle" fill="#2b1a10"
				>{b.wins} {b.wins === 1 ? 'seier' : 'seiere'}</text
			>
		{/if}
	{/each}

	{#each list as r, i (i)}
		<rect x={r.x} y={r.y} width={r.w} height={r.h * 0.88} rx={r.h * 0.2} fill={c.panel} />
		<text x={r.x + r.h * 0.3} y={r.y + r.h * 0.59} font-size={r.h * 0.42} fill={c.gold}
			>{r.place}.</text
		>
		{#each r.fit.lines as line, j (j)}
			<text
				x={r.x + r.h * 1.1}
				y={r.y +
					r.h * 0.44 +
					r.fit.size * 0.33 +
					(j - (r.fit.lines.length - 1) / 2) * r.fit.size * 1.05}
				font-size={r.fit.size}
				fill={c.ink}>{line}</text
			>
		{/each}
		<text
			x={r.x + r.w - r.h * 0.3}
			y={r.y + r.h * 0.59}
			font-size={r.h * 0.42}
			text-anchor="end"
			fill={c.ink}>{formatPoints(r.total)} p</text
		>
	{/each}

	<text
		x={f.w / 2}
		y={f.greeting}
		font-size={format === 'story' ? 92 : 76}
		text-anchor="middle"
		fill="#1f2148">Godt nyttår!</text
	>
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	@media screen and (prefers-reduced-motion: no-preference) {
		.burst {
			animation: burst 4.5s ease-out infinite;
		}

		.burst.odd {
			animation-delay: -1.6s;
			animation-duration: 5.2s;
		}

		.burst.late {
			animation-delay: -3s;
		}
	}

	@keyframes burst {
		0% {
			transform: scale(0.05);
			opacity: 0;
		}
		10% {
			opacity: 1;
		}
		35%,
		65% {
			transform: scale(1);
			opacity: 1;
		}
		100% {
			transform: scale(1.08) translateY(14px);
			opacity: 0;
		}
	}
</style>
