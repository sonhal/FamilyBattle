<script lang="ts">
	import { enhance } from '$app/forms';
	import type { BoardView } from '#lib/types.ts';
	import Board from './Board.svelte';

	// Catch-up play for a round whose answers are already out for others.
	// The answers and results appear once the player finishes or gives up.

	type Play =
		| { state: 'missing' }
		| { state: 'not_started'; playedCount: number; playerCount: number }
		| { state: 'playing'; playedCount: number; playerCount: number; board: BoardView };

	let {
		play,
		form,
		isDay,
		closesAt
	}: {
		play: Play;
		form: { result?: string; message?: string } | null | undefined;
		isDay: boolean;
		closesAt: string;
	} = $props();

	let unit = $derived(isDay ? 'luken' : 'uka');
</script>

{#if play.state === 'missing'}
	<section class="notice">
		<p>Oppgaven mangler. Si fra til admin.</p>
	</section>
{:else}
	{#if play.state === 'not_started'}
		<section class="notice card">
			<h2>Ta igjen {unit}</h2>
			<p>16 ord, 4 skjulte grupper, 4 feil tillatt. Ett forsøk.</p>
			<p>
				Fasiten er ute for de som har spilt, men du ser den ikke før du er ferdig. Resultatet ditt
				teller i stillingen som vanlig.
			</p>
			<p class="small">
				Tiden starter når du trykker Start. Den brukes bare ved likt resultat.
				<a href="/om">Slik spiller du</a>
			</p>
			<form method="POST" action="?/start" use:enhance>
				<button class="primary">Start</button>
			</form>
			{#if form?.message}<p class="error">{form.message}</p>{/if}
		</section>
	{:else}
		<Board board={play.board} {form} {closesAt} />
	{/if}

	<form
		class="give-up"
		method="POST"
		action="?/giveUp"
		use:enhance={({ cancel }) => {
			const ok = confirm(
				`Vil du se fasiten? Da er ${unit} over for deg, og den teller som tapt med 4 feil.`
			);
			if (!ok) cancel();
		}}
	>
		<button>Vis fasit</button>
		<span class="small">Avslutter {unit} som tapt.</span>
	</form>
{/if}

<style>
	a {
		color: inherit;
	}

	.notice {
		text-align: center;
		padding: 20px 16px;
	}

	.card {
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 16px;
	}

	h2 {
		margin-top: 0;
	}

	.small {
		color: var(--muted);
		font-size: 0.85rem;
	}

	.error {
		color: var(--danger);
	}

	.primary {
		margin-top: 8px;
		padding: 12px 36px;
		border-radius: 999px;
		border: none;
		background: var(--accent);
		color: var(--accent-fg);
		font-size: 1rem;
		font-weight: 700;
		cursor: pointer;
	}

	.give-up {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		margin-top: 24px;
	}

	.give-up button {
		padding: 6px 14px;
		border-radius: 999px;
		border: 1px solid var(--border);
		background: transparent;
		color: inherit;
		font-size: 0.85rem;
		cursor: pointer;
	}
</style>
