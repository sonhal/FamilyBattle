<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Color, GroupView } from '#lib/types.ts';
	import { formatDuration, formatPoints } from '#lib/format.ts';
	import GroupRow from './GroupRow.svelte';
	import GuessGrid from './GuessGrid.svelte';
	import LocalTime from './LocalTime.svelte';

	interface Row {
		name: string;
		isMe: boolean;
		place: number;
		points: number;
		groupsSolved: number;
		mistakes: number;
		solveMs: number | null;
		grid: Color[][];
	}

	type Results =
		| {
				live: true;
				isDay: boolean;
				ranking: Row[];
				playing: string[];
				revealsAt: string;
		  }
		| {
				live: false;
				isDay: boolean;
				title: string;
				groups: GroupView[];
				ranking: Row[];
				vote: {
					open: boolean;
					allowed: boolean;
					played: boolean;
					mine: boolean | null;
					locksAt: string;
				};
		  };

	let {
		data,
		form,
		showGroups = true
	}: {
		data: Results;
		form: { message?: string } | null | undefined;
		/** Off on a day page, where the finished board already shows the groups. */
		showGroups?: boolean;
	} = $props();

	let unit = $derived(data.isDay ? 'dagen' : 'uka');
</script>

{#if data.live}
	<p class="muted">
		{data.isDay ? 'Dagens luke' : 'Uka'} er fortsatt åpen. Listen viser alle som er ferdige så langt,
		og plassene kan endre seg. Den endelige listen kommer <LocalTime iso={data.revealsAt} />.
	</p>
{:else if showGroups}
	<section class="groups">
		{#each data.groups as g (g.category)}
			<GroupRow group={g} />
		{/each}
	</section>
{/if}

<h2>Resultater</h2>
{#if data.ranking.length === 0}
	<p class="muted">Ingen spilte {unit}.</p>
{:else}
	<ol class="ranking">
		{#each data.ranking as row, i (i)}
			<li class:me={row.isMe}>
				<div class="place">{row.place}.</div>
				<div class="who">
					<strong>{row.name}</strong>
					<span class="muted">
						{row.groupsSolved}/4 grupper · {row.mistakes} feil · {formatDuration(row.solveMs)}
					</span>
				</div>
				<div class="points">{formatPoints(row.points)} p</div>
				<div class="grid">
					<GuessGrid grid={row.grid} label="Gjetningene til {row.name}" />
				</div>
			</li>
		{/each}
	</ol>
{/if}

{#if data.live && data.playing.length > 0}
	<h2>Spiller nå</h2>
	<p class="muted">{data.playing.join(', ')}</p>
{/if}

{#if !data.live}
	<section class="vote">
		<h2>Var oppgaven dårlig?</h2>
		{#if data.vote.allowed}
			<p class="muted">
				Stem hvis et ord passet i flere grupper eller oppgaven var ødelagt. Du kan endre stemmen til <LocalTime
					iso={data.vote.locksAt}
				/>.
			</p>
			<form method="POST" action="?/vote" use:enhance>
				<button name="vote" value="bad" class:chosen={data.vote.mine === true}>Ja, dårlig</button>
				<button name="vote" value="fine" class:chosen={data.vote.mine === false}>Nei, grei</button>
			</form>
			{#if data.vote.mine !== null}
				<p class="small">Din stemme: {data.vote.mine ? 'dårlig' : 'grei'}.</p>
			{/if}
			{#if form?.message}<p class="error">{form.message}</p>{/if}
		{:else if !data.vote.open}
			<p class="muted">Avstemningen er stengt.</p>
		{:else}
			<p class="muted">Bare de som har spilt {data.title.toLowerCase()} kan stemme.</p>
		{/if}
	</section>
{/if}

<style>
	h2 {
		margin: 24px 0 8px;
		font-size: 1.15rem;
	}

	.groups {
		display: grid;
		gap: 8px;
	}

	.ranking {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 8px;
	}

	.ranking li {
		display: grid;
		grid-template-columns: 2.2em 1fr auto;
		grid-template-areas:
			'place who points'
			'place grid grid';
		gap: 4px 8px;
		padding: 10px 12px;
		border: 1px solid var(--border);
		border-radius: 12px;
		background: var(--card);
	}

	.ranking li.me {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}

	.place {
		grid-area: place;
		font-family: var(--display);
		font-weight: 800;
		font-size: 1.2rem;
	}

	.who {
		grid-area: who;
		display: flex;
		flex-direction: column;
	}

	.points {
		grid-area: points;
		font-weight: 700;
	}

	.grid {
		grid-area: grid;
		font-size: 0.9rem;
	}

	.vote form {
		display: flex;
		gap: 8px;
	}

	.vote button {
		padding: 10px 16px;
		border-radius: 999px;
		border: 1px solid var(--fg);
		background: transparent;
		color: var(--fg);
		font-weight: 600;
		cursor: pointer;
	}

	.vote button.chosen {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--accent-fg);
	}

	.muted {
		color: var(--muted);
		font-size: 0.9rem;
	}

	.small {
		font-size: 0.85rem;
	}

	.error {
		color: var(--danger);
	}
</style>
