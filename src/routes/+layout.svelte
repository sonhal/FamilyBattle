<script lang="ts">
	import { page } from '$app/state';
	import favicon from '#lib/assets/favicon.svg';

	let { data, children } = $props();

	const links = [
		{ href: '/', label: 'Kalender' },
		{ href: '/stilling', label: 'Stilling' },
		{ href: '/om', label: 'Om' }
	];
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<!-- Authelia guards every path, so the manifest must be fetched with cookies. -->
	<link rel="manifest" href="/manifest.webmanifest" crossorigin="use-credentials" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
	<meta name="theme-color" content="#4a2c1a" />
	<meta name="mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-capable" content="yes" />
	<meta name="apple-mobile-web-app-title" content="Ordkampen" />
	<title>Ordkampen</title>
</svelte:head>

<div class="snow" aria-hidden="true"></div>

<header>
	<div class="bar">
		<a class="brand" href="/">
			<span class="mark" aria-hidden="true">
				<svg viewBox="0 0 32 32" width="28" height="28">
					<path d="M4 15 16 5l12 10" fill="none" stroke="#fbfbf8" stroke-width="3.5" />
					<path d="M7 14h18v14H7z" fill="#a0502b" />
					<path d="M7 18h18M7 22h18M7 26h18" stroke="#6b3418" stroke-width="1.2" />
					<path d="M13 19h6v5h-6z" fill="#ffd27a" />
					<path d="M16 19v5M13 21.5h6" stroke="#6b3418" stroke-width="1" />
				</svg>
			</span>
			Ordkampen
		</a>
		<span class="who">{data.player.name}</span>
	</div>
	<nav>
		{#each links as l (l.href)}
			<a href={l.href} aria-current={page.url.pathname === l.href ? 'page' : undefined}>{l.label}</a
			>
		{/each}
		{#if data.player.isAdmin}
			<a href="/admin" aria-current={page.url.pathname === '/admin' ? 'page' : undefined}>Admin</a>
		{/if}
	</nav>
</header>
<div class="knit" aria-hidden="true"></div>

<main>
	{@render children()}
</main>

<footer>
	<div class="trees" aria-hidden="true">🌲 🏠 🌲</div>
	Ordkampen {data.version}
</footer>

<style>
	:global(:root) {
		/* Day at the cabin: linen, pine wood, forest green and lingonberry red. */
		--bg: #f5ecdc;
		--bg-2: #efe1c8;
		--fg: #3b2417;
		--muted: #7c604b;
		--card: #fcf6ea;
		--note: #f3e2c4;
		--border: #dcc6a3;
		--tile: #efe0c4;
		--tile-edge: #d4b98f;
		--tile-selected: #7d2b22;
		--tile-selected-fg: #fff7ea;
		--accent: #2f4a36;
		--accent-fg: #fff7ea;
		--berry: #a8322a;
		--danger: #b4231b;
		--candle: #f6c56b;
		--wood: #8a5232;
		--wood-light: #a8693f;
		--wood-dark: #5a3220;
		--wood-fg: #fff4e2;
		--pine: #2f5a3e;
		--pine-light: #3f7350;
		--night-1: #1e2c45;
		--night-2: #2c1d2a;
		--yellow: #f2cf6b;
		--green: #a7c27a;
		--blue: #a9c5df;
		--purple: #c7a1c9;
		--on-group: #2b1a10;
		--display: 'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif;
		color-scheme: light;
	}

	@media (prefers-color-scheme: dark) {
		/* Evening at the cabin: dark timber lit by candles. */
		:global(:root:not([data-theme='light'])) {
			--bg: #1c1410;
			--bg-2: #241a14;
			--fg: #f6e8d2;
			--muted: #c2a68a;
			--card: #2a1e17;
			--note: #3a2a1c;
			--border: #4b382a;
			--tile: #3b2b21;
			--tile-edge: #2a1d15;
			--tile-selected: #f6c56b;
			--tile-selected-fg: #2b1a10;
			--accent: #e5b45e;
			--accent-fg: #2b1a10;
			--berry: #e0675a;
			--danger: #f0766a;
			--night-1: #14203a;
			--night-2: #24151f;
			color-scheme: dark;
		}
	}

	:global(*) {
		box-sizing: border-box;
	}

	:global(html) {
		background: var(--bg-2);
	}

	:global(body) {
		margin: 0;
		min-height: 100vh;
		background:
			radial-gradient(ellipse at top, rgb(255 210 140 / 0.18), transparent 60%),
			linear-gradient(180deg, var(--bg), var(--bg-2));
		background-attachment: fixed;
		color: var(--fg);
		font-family:
			system-ui,
			-apple-system,
			'Segoe UI',
			Roboto,
			sans-serif;
		-webkit-tap-highlight-color: transparent;
	}

	:global(h1),
	:global(h2) {
		font-family: var(--display);
		letter-spacing: 0.01em;
	}

	/* Gentle snowfall: two layers of dots drifting down. Off for reduced motion. */
	.snow {
		position: fixed;
		inset: 0;
		pointer-events: none;
		z-index: 0;
		opacity: 0.55;
		background-image:
			radial-gradient(2px 2px at 20px 30px, #fff, transparent),
			radial-gradient(2px 2px at 90px 120px, #fff, transparent),
			radial-gradient(1.5px 1.5px at 160px 60px, #fff, transparent),
			radial-gradient(2.5px 2.5px at 230px 170px, #fff, transparent),
			radial-gradient(1.5px 1.5px at 50px 200px, #fff, transparent),
			radial-gradient(2px 2px at 140px 230px, #fff, transparent);
		background-size: 260px 260px;
		filter: drop-shadow(0 0 1px rgb(120 140 170 / 0.6));
	}

	@media (prefers-reduced-motion: no-preference) {
		.snow {
			animation: snowfall 22s linear infinite;
		}
	}

	@keyframes snowfall {
		from {
			background-position: 0 0;
		}
		to {
			background-position: 60px 260px;
		}
	}

	header {
		position: relative;
		z-index: 1;
		color: var(--wood-fg);
		/* Horizontal logs. */
		background:
			repeating-linear-gradient(
				180deg,
				transparent 0 30px,
				rgb(0 0 0 / 0.28) 30px 32px,
				rgb(255 255 255 / 0.06) 32px 33px
			),
			repeating-linear-gradient(
				90deg,
				rgb(0 0 0 / 0.04) 0 3px,
				transparent 3px 11px,
				rgb(255 255 255 / 0.03) 11px 13px,
				transparent 13px 29px
			),
			linear-gradient(180deg, #8a5232, #6e3f25);
		box-shadow: inset 0 -2px 0 rgb(0 0 0 / 0.25);
	}

	.bar,
	nav {
		max-width: 560px;
		margin: 0 auto;
		padding: 0 16px;
	}

	.bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-top: 12px;
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-family: var(--display);
		font-weight: 800;
		font-size: 1.35rem;
		color: inherit;
		text-decoration: none;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.4);
	}

	.mark {
		display: inline-flex;
	}

	.who {
		font-size: 0.85rem;
		opacity: 0.85;
	}

	nav {
		display: flex;
		gap: 4px;
		padding-top: 8px;
		padding-bottom: 8px;
	}

	nav a {
		padding: 4px 12px;
		border-radius: 999px;
		color: inherit;
		text-decoration: none;
		font-size: 0.95rem;
		opacity: 0.85;
	}

	nav a[aria-current='page'] {
		opacity: 1;
		font-weight: 700;
		background: rgb(255 244 226 / 0.16);
	}

	/* A strip of knitted "lusekofte" pattern under the header. */
	.knit {
		position: relative;
		z-index: 1;
		height: 14px;
		background-color: #7d2b22;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14'%3E%3Cpath d='M7 2 10 7 7 12 4 7Z' fill='%23fbf3e4'/%3E%3Cpath d='M0 0h1v1H0zM13 0h1v1h-1zM0 13h1v1H0zM13 13h1v1h-1z' fill='%23fbf3e4'/%3E%3C/svg%3E");
		box-shadow: 0 3px 6px -2px rgb(0 0 0 / 0.3);
	}

	main {
		position: relative;
		z-index: 1;
		max-width: 560px;
		margin: 0 auto;
		padding: 16px;
	}

	footer {
		position: relative;
		z-index: 1;
		max-width: 560px;
		margin: 0 auto;
		padding: 24px 16px 16px;
		text-align: center;
		color: var(--muted);
		font-size: 0.75rem;
		opacity: 0.75;
	}

	.trees {
		font-size: 1.1rem;
		margin-bottom: 4px;
	}
</style>
