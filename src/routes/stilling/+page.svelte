<script lang="ts">
	import { formatPoints } from '#lib/format.ts';

	let { data } = $props();
</script>

<svelte:head>
	<title>Stilling · Ordkampen</title>
</svelte:head>

<h1>Stilling</h1>

{#if data.liveCount > 0}
	<p class="muted live-note">
		Inkluderer foreløpige resultater for {data.liveCount === 1
			? 'en runde'
			: `${data.liveCount} runder`}
		du har spilt som fortsatt er åpne (merket med *). Bare de som er ferdige er med, så stillingen kan
		endre seg.
	</p>
{/if}

{#if data.standings.length === 0}
	<p class="muted">
		Ingen resultater ennå. Stillingen oppdateres når en runde stenger, eller med en gang du har
		spilt den.
	</p>
{:else}
	{#if data.isFinal}
		<p><a class="poster-link" href="/vinner">🏆 Se vinnerplakaten</a></p>
	{/if}
	<ol class="standings">
		{#each data.standings as row, i (i)}
			<li class:me={row.isMe}>
				<div class="place">{row.place}.</div>
				<div class="who">
					<strong>{row.name}</strong>
					<span class="muted">{row.wins} {row.wins === 1 ? 'seier' : 'seiere'}</span>
				</div>
				<div class="total">{formatPoints(row.total)} p</div>
				<div class="weeks">
					{#each row.weeks as w (w.week)}
						<a
							href={w.path}
							class="chip"
							class:day={w.isDay}
							class:dropped={!w.counted}
							class:missed={w.place === null}
							class:live={w.live}
							title="{w.label}{w.live ? ' (foreløpig)' : ''}{w.counted ? '' : ' (strøket)'}"
						>
							<span class="wk">{w.short}{w.live ? '*' : ''}</span>
							{formatPoints(w.points)}
						</a>
					{/each}
				</div>
			</li>
		{/each}
	</ol>
{/if}

<section class="rules muted">
	<p>
		Plasspoeng for hver uke og hver luke i julekalenderen: {data.points.join(', ')}. Likt resultat
		deler poengene. En runde du ikke spiller gir 0.
	</p>
	<p>
		Bare de {data.countedRounds} beste rundene av {data.rounds} ({data.weeks} uker og {data.days} luker)
		teller. Før du har spilt flere runder enn det, teller alle. Strøkne runder er gjennomstreket. Ved
		likt totalt avgjør flest seire, deretter beste enkeltrunde, blant rundene som teller.
	</p>
	{#if data.revealed.some((w) => w.voided)}
		<p>
			Annullert:
			{data.revealed
				.filter((w) => w.voided)
				.map((w) => w.label)
				.join(', ')}.
		</p>
	{/if}
</section>

{#if data.revealed.length > 0}
	<h2>Runder</h2>
	<ul class="weeklist">
		{#each data.revealed as w (w.week)}
			<li><a href={w.path}>{w.label}{w.voided ? ' (annullert)' : ''}</a></li>
		{/each}
	</ul>
{/if}

<style>
	h1 {
		margin: 8px 0 12px;
	}

	h2 {
		font-size: 1.15rem;
		margin: 24px 0 8px;
	}

	.poster-link {
		color: inherit;
		font-weight: 600;
	}

	.standings {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 8px;
	}

	.standings li {
		background: var(--card);
		display: grid;
		grid-template-columns: 2.2em 1fr auto;
		grid-template-areas:
			'place who total'
			'place weeks weeks';
		gap: 6px 8px;
		padding: 10px 12px;
		border: 1px solid var(--border);
		border-radius: 12px;
	}

	.standings li.me {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}

	.place {
		grid-area: place;
		font-family: var(--display);
		font-weight: 800;
		font-size: 1.1rem;
	}

	.who {
		grid-area: who;
		display: flex;
		flex-direction: column;
	}

	.total {
		grid-area: total;
		font-weight: 800;
		font-size: 1.1rem;
	}

	.weeks {
		grid-area: weeks;
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.chip {
		display: inline-flex;
		gap: 4px;
		align-items: baseline;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--tile);
		color: var(--fg);
		font-size: 0.8rem;
		font-weight: 600;
		text-decoration: none;
	}

	.chip.day {
		background: var(--note);
	}

	.chip .wk {
		color: var(--muted);
		font-weight: 400;
	}

	.chip.missed {
		opacity: 0.7;
	}

	.chip.live {
		outline: 1px dashed var(--muted);
	}

	.chip.dropped {
		text-decoration: line-through;
		opacity: 0.5;
	}

	.rules {
		margin-top: 16px;
		font-size: 0.85rem;
	}

	.muted {
		color: var(--muted);
	}

	.weeklist {
		padding-left: 20px;
		columns: 2;
	}

	.weeklist a {
		color: inherit;
	}
</style>
