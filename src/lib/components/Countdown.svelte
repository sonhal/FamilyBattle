<script lang="ts">
	// The big "challenges left" number, with a ticking clock to New Year's midnight.
	// The clock needs the viewer's clock, so it appears after hydration.
	let { left, newYearAt }: { left: number; newYearAt: string } = $props();

	let remaining = $state<number | null>(null);

	$effect(() => {
		const target = Date.parse(newYearAt);
		const tick = () => (remaining = Math.max(0, target - Date.now()));
		tick();
		const timer = setInterval(tick, 1000);
		return () => clearInterval(timer);
	});

	function clock(ms: number) {
		const s = Math.floor(ms / 1000);
		const d = Math.floor(s / 86400);
		const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
		const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
		const ss = String(s % 60).padStart(2, '0');
		return d > 0 ? `${d} ${d === 1 ? 'dag' : 'dager'} ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
	}
</script>

<section class="countdown" aria-label="Nedtelling til nyttår">
	<div class="number" aria-hidden="true">{left}</div>
	<div class="label">
		<strong>{left === 1 ? 'utfordring igjen' : 'utfordringer igjen'}</strong>
		<span>til nyttår</span>
	</div>
	<p class="sr-only">{left} {left === 1 ? 'utfordring' : 'utfordringer'} igjen til nyttår.</p>
	<p class="clock">
		{#if remaining === null}
			&nbsp;
		{:else if remaining === 0}
			Godt nyttår! 🎆
		{:else}
			🎆 Nyttår om <time datetime={newYearAt}>{clock(remaining)}</time>
		{/if}
	</p>
</section>

<style>
	.countdown {
		position: relative;
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		gap: 4px 16px;
		padding: 18px 20px 14px;
		border-radius: 20px;
		background:
			radial-gradient(circle at 15% 20%, rgb(255 214 140 / 0.35), transparent 55%),
			linear-gradient(160deg, var(--night-1), var(--night-2));
		color: #fdf3e1;
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.08),
			0 8px 24px -12px rgb(0 0 0 / 0.5);
		overflow: hidden;
	}

	.countdown::after {
		/* A few stars over the night sky. */
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background-image:
			radial-gradient(1.5px 1.5px at 70% 18%, #fff, transparent),
			radial-gradient(1px 1px at 85% 40%, #fff, transparent),
			radial-gradient(1.5px 1.5px at 60% 70%, #fff, transparent),
			radial-gradient(1px 1px at 92% 78%, #fff, transparent),
			radial-gradient(1px 1px at 78% 60%, #fff, transparent);
		opacity: 0.7;
	}

	.number {
		font-family: var(--display);
		font-size: clamp(4.5rem, 22vw, 6.5rem);
		font-weight: 800;
		line-height: 0.9;
		color: var(--candle);
		text-shadow:
			0 0 18px rgb(255 190 90 / 0.55),
			0 2px 0 rgb(0 0 0 / 0.35);
		font-variant-numeric: tabular-nums;
	}

	.label {
		display: flex;
		flex-direction: column;
		font-family: var(--display);
		line-height: 1.15;
	}

	.label strong {
		font-size: 1.4rem;
	}

	.label span {
		font-size: 1.1rem;
		opacity: 0.85;
	}

	.clock {
		grid-column: 1 / -1;
		margin: 8px 0 0;
		font-size: 0.9rem;
		opacity: 0.85;
		font-variant-numeric: tabular-nums;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
