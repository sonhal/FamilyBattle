<script lang="ts">
	// The December doors ("luker"), one per daily challenge.
	interface Door {
		day: number;
		date: string;
		weekday: string;
		path: string;
		status: 'locked' | 'missing' | 'open' | 'started' | 'done' | 'revealed';
		isToday: boolean;
		solved: number | null;
	}

	let { doors }: { doors: Door[] } = $props();

	const hint: Record<Door['status'], string> = {
		locked: 'Låst',
		missing: 'Mangler',
		open: 'Åpne!',
		started: 'Pågår',
		done: 'Ferdig',
		revealed: 'Fasit'
	};
</script>

<ol class="doors">
	{#each doors as d (d.day)}
		<li>
			<a
				href={d.path}
				class="door {d.status}"
				class:today={d.isToday}
				aria-label="Luke {d.day}, {d.weekday} {d.date}: {hint[d.status]}"
			>
				<span class="num">{d.day}</span>
				<span class="when">{d.weekday} {d.date}</span>
				<span class="state" aria-hidden="true">
					{#if d.status === 'locked'}❄{:else if d.solved !== null}★ {d.solved}/4{:else}{hint[
							d.status
						]}{/if}
				</span>
			</a>
		</li>
	{/each}
</ol>

<style>
	.doors {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
		gap: 10px;
	}

	.door {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		aspect-ratio: 3 / 3.6;
		border-radius: 10px 10px 6px 6px;
		text-decoration: none;
		color: var(--wood-fg);
		/* Vertical boards with a little grain. */
		background:
			repeating-linear-gradient(
				90deg,
				transparent 0 24%,
				rgb(0 0 0 / 0.12) 24% 25%,
				transparent 25% 49%,
				rgb(0 0 0 / 0.12) 49% 50%,
				transparent 50% 74%,
				rgb(0 0 0 / 0.12) 74% 75%,
				transparent 75%
			),
			linear-gradient(180deg, var(--wood-light), var(--wood));
		box-shadow:
			inset 0 0 0 2px rgb(255 255 255 / 0.08),
			0 3px 0 var(--wood-dark);
		transition: transform 120ms;
	}

	.door:hover {
		transform: translateY(-2px);
	}

	.num {
		font-family: var(--display);
		font-size: 1.7rem;
		font-weight: 800;
		line-height: 1;
		text-shadow: 0 1px 0 rgb(0 0 0 / 0.35);
	}

	.when {
		font-size: 0.7rem;
		opacity: 0.85;
	}

	.state {
		margin-top: 2px;
		padding: 1px 8px;
		border-radius: 999px;
		font-size: 0.7rem;
		font-weight: 700;
		background: rgb(0 0 0 / 0.22);
	}

	.door.locked {
		filter: saturate(0.6);
		opacity: 0.6;
	}

	/* Snow on the lintel of locked doors. */
	.door.locked::before {
		content: '';
		position: absolute;
		top: -3px;
		left: 4px;
		right: 4px;
		height: 8px;
		border-radius: 8px 8px 4px 4px;
		background: #fbfbf8;
		box-shadow: 0 1px 2px rgb(0 0 0 / 0.2);
	}

	.door.open .state,
	.door.started .state {
		background: var(--berry);
		color: #fff;
	}

	.door.done {
		background: linear-gradient(180deg, var(--pine-light), var(--pine));
	}

	.door.done .state {
		background: var(--candle);
		color: #3b2417;
	}

	.door.revealed {
		background: linear-gradient(180deg, var(--wood-light), var(--wood-dark));
	}

	.door.today {
		outline: 3px solid var(--candle);
		outline-offset: 2px;
		box-shadow:
			0 0 18px rgb(255 190 90 / 0.6),
			0 3px 0 var(--wood-dark);
	}

	@media (prefers-reduced-motion: no-preference) {
		.door.today.open {
			animation: glow 2.4s ease-in-out infinite;
		}
	}

	@keyframes glow {
		50% {
			box-shadow:
				0 0 28px rgb(255 190 90 / 0.9),
				0 3px 0 var(--wood-dark);
		}
	}
</style>
