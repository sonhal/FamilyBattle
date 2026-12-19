<script lang="ts">
	import CatchUp from '#lib/components/CatchUp.svelte';
	import RoundResults from '#lib/components/RoundResults.svelte';

	let { data, form } = $props();

	let meta = $derived(data.view === 'catchup' ? data : data.results);
</script>

<svelte:head>
	<title>{meta.title} · Ordkampen</title>
</svelte:head>

{#if meta.round > 1}
	<nav class="weeks" aria-label="Uker">
		<a href="/uke/{meta.round - 1}">← Uke {meta.round - 1}</a>
	</nav>
{/if}

<h1>
	{meta.title}
	{#if data.view === 'live'}<span class="badge live">Foreløpig</span>{/if}
	{#if data.view !== 'catchup' && data.results.voided}<span class="badge">Annullert</span>{/if}
</h1>

{#if data.view === 'catchup'}
	<CatchUp play={data.play} {form} isDay={false} closesAt={data.closesAt} />
{:else}
	{#if data.results.voided}
		<p class="muted">Denne uken teller ikke i sesongen.</p>
	{/if}
	<RoundResults data={data.results} {form} />
{/if}

<style>
	.weeks {
		display: flex;
		justify-content: space-between;
		font-size: 0.9rem;
		margin-bottom: 8px;
	}

	a {
		color: inherit;
	}

	h1 {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 8px 0 12px;
	}

	.badge {
		font-size: 0.8rem;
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

	.muted {
		color: var(--muted);
		font-size: 0.9rem;
	}
</style>
