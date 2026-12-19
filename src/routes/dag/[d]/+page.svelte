<script lang="ts">
	import { enhance } from '$app/forms';
	import Board from '#lib/components/Board.svelte';
	import CatchUp from '#lib/components/CatchUp.svelte';
	import LocalTime from '#lib/components/LocalTime.svelte';
	import RoundResults from '#lib/components/RoundResults.svelte';

	let { data, form } = $props();

	let meta = $derived(data.view === 'results' ? data.results : data);
</script>

<svelte:head>
	<title>{meta.title} · Ordkampen</title>
</svelte:head>

<nav class="doors" aria-label="Luker">
	{#if data.day > 1}
		<a href="/dag/{data.day - 1}">← Luke {data.day - 1}</a>
	{:else}
		<span></span>
	{/if}
	<a href="/">Kalenderen</a>
	{#if data.day < data.days}
		<a href="/dag/{data.day + 1}">Luke {data.day + 1} →</a>
	{:else}
		<span></span>
	{/if}
</nav>

<header class="door-head">
	<span class="num">{data.day}</span>
	<div>
		<h1>
			{meta.title}
			{#if data.view === 'play' && data.live}<span class="badge live">Foreløpig</span>{/if}
			{#if data.view === 'results' && data.results.voided}<span class="badge">Annullert</span>{/if}
		</h1>
		<p class="date">{meta.date}</p>
	</div>
</header>

{#if data.view === 'locked'}
	<section class="notice">
		<div class="lock" aria-hidden="true">🔒</div>
		<p>Denne luken åpner {data.date} kl. 00.00.</p>
		<p class="small">Ingen titting!</p>
	</section>
{:else if data.view === 'play'}
	{#if data.play.state === 'missing'}
		<section class="notice">
			<p>Oppgaven til denne luken mangler. Si fra til admin.</p>
		</section>
	{:else}
		<p class="meta">{data.play.playedCount} av {data.play.playerCount} har åpnet luken</p>
		{#if data.play.state === 'not_started'}
			<section class="notice card">
				<p>16 ord, 4 skjulte grupper, 4 feil tillatt. Ett forsøk.</p>
				<p>
					Du kan ta igjen luken helt til <LocalTime iso={data.closesAt} />.
				</p>
				<p class="small">
					Tiden starter når du trykker Start. Den brukes bare ved likt resultat.
					<a href="/om">Slik spiller du</a>
				</p>
				<form method="POST" action="?/start" use:enhance>
					<button class="primary">Åpne luken</button>
				</form>
				{#if form?.message}<p class="error">{form.message}</p>{/if}
			</section>
		{:else}
			<Board board={data.play.board} {form} closesAt={data.closesAt} />
			{#if data.live}
				<RoundResults data={data.live} {form} showGroups={false} />
			{/if}
		{/if}
	{/if}
{:else if data.view === 'catchup'}
	<CatchUp play={data.play} {form} isDay={true} closesAt={data.closesAt} />
{:else}
	{#if data.results.voided}
		<p class="muted">Denne luken teller ikke i sesongen.</p>
	{/if}
	<RoundResults data={data.results} {form} />
{/if}

<style>
	.doors {
		display: flex;
		justify-content: space-between;
		font-size: 0.9rem;
		margin-bottom: 12px;
	}

	a {
		color: inherit;
	}

	.door-head {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-bottom: 12px;
	}

	.num {
		display: grid;
		place-items: center;
		width: 56px;
		height: 56px;
		flex: none;
		border-radius: 12px;
		background: var(--wood);
		color: var(--wood-fg);
		font-family: var(--display);
		font-size: 1.8rem;
		font-weight: 800;
		box-shadow:
			inset 0 0 0 3px rgb(255 255 255 / 0.12),
			0 3px 0 var(--wood-dark);
	}

	h1 {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
	}

	.date {
		margin: 2px 0 0;
		color: var(--muted);
	}

	.badge {
		font-size: 0.75rem;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--danger);
		color: #fff;
		font-family: system-ui, sans-serif;
	}

	.badge.live {
		background: var(--accent);
		color: var(--accent-fg);
	}

	.meta {
		color: var(--muted);
		font-size: 0.9rem;
		margin: 0 0 12px;
		text-align: right;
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

	.lock {
		font-size: 3rem;
	}

	.small,
	.muted {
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
</style>
