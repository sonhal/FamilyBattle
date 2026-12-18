<script lang="ts">
	import { enhance } from '$app/forms';
	import Board from '#lib/components/Board.svelte';
	import Countdown from '#lib/components/Countdown.svelte';
	import DoorCalendar from '#lib/components/DoorCalendar.svelte';
	import LocalTime from '#lib/components/LocalTime.svelte';
	import { formatPoints } from '#lib/format.ts';

	let { data, form } = $props();

	let dec = $derived(data.december);
	let wk = $derived(data.weekly);
	// In December the doors take over; the weekly puzzle shows in full only before that.
	let weeklyInFull = $derived(!dec || dec.period === 'before');

	const todayText: Record<string, { lead: string; button: string }> = {
		open: { lead: 'Dagens luke venter på deg.', button: 'Åpne dagens luke' },
		started: { lead: 'Du er midt i dagens luke.', button: 'Fortsett' },
		done: { lead: 'Dagens luke er løst. Godt jobbet!', button: 'Se resultatene så langt' },
		missing: { lead: 'Dagens oppgave mangler. Si fra til admin.', button: 'Se luken' }
	};
</script>

{#if dec}
	{#if dec.period === 'after'}
		<section class="finale">
			<div class="fireworks" aria-hidden="true">🎆 🥂 🎇</div>
			<h1>Godt nyttår!</h1>
			<p>Alle lukene er åpnet, og sesongen er ferdigspilt.</p>
			{#if dec.podium.length > 0}
				<ol class="podium">
					{#each dec.podium as p, i (i)}
						<li class="p{p.place}">
							<span class="medal" aria-hidden="true">{['🥇', '🥈', '🥉'][p.place - 1]}</span>
							<strong>{p.name}</strong>
							<span>{formatPoints(p.total)} p</span>
						</li>
					{/each}
				</ol>
			{/if}
			<p><a class="primary" href="/stilling">Se hele stillingen</a></p>
		</section>
	{:else}
		<Countdown left={dec.left} newYearAt={dec.newYearAt} />

		{#if dec.period === 'before'}
			<section class="card intro">
				<h2>Juleutfordringene kommer!</h2>
				<p>
					Fra {dec.firstDay} åpnes én ny luke hver dag frem til nyttårsaften. Hver luke er en ny ordgåte,
					og poengene legges til sesongstillingen.
				</p>
			</section>
		{:else if dec.today}
			{@const t = todayText[dec.today.status] ?? todayText.open}
			<section class="card today">
				<div class="today-head">
					<span class="tag">Dagens luke</span>
					<h2>Luke {dec.today.day}</h2>
				</div>
				<p>{t.lead}</p>
				<a class="primary" href={dec.today.path}>{t.button}</a>
				{#if dec.todayCounts}
					<p class="small">
						{dec.todayCounts.played} av {dec.todayCounts.of} har åpnet luken i dag.
					</p>
				{/if}
			</section>
		{/if}

		{#if dec.catchUp > 0}
			<p class="catchup">
				🕯️ Du har {dec.catchUp}
				{dec.catchUp === 1 ? 'tidligere luke' : 'tidligere luker'} å ta igjen. Alle lukene kan spilles
				til <LocalTime iso={dec.finaleAt} />.
			</p>
		{/if}
	{/if}

	<h2 class="cal-title">Julekalenderen</h2>
	<DoorCalendar doors={dec.doors} />
	{#if dec.period !== 'after'}
		<p class="small cal-note">
			Én luke åpnes hver dag kl. 00.00. Fasiten og de endelige resultatene for alle lukene kommer
			<LocalTime iso={dec.finaleAt} />.
		</p>
	{/if}
{/if}

{#if weeklyInFull}
	{#if dec}<h2 class="cal-title">Ukens oppgave</h2>{/if}
	{#if wk.state === 'before'}
		<section class="notice">
			<h1>Sesongen starter snart</h1>
			<p>Uke 1 åpner <LocalTime iso={wk.opensAt} />.</p>
		</section>
	{:else if wk.state === 'over'}
		{#if !dec}
			<section class="notice">
				<h1>Sesongen er over</h1>
				<p>Takk for at du spilte!</p>
			</section>
		{/if}
	{:else}
		<div class="meta">
			<span>Uke {wk.week} av {wk.weeks}</span>
			{#if wk.state === 'not_started' || wk.state === 'playing'}
				<span>{wk.playedCount} av {wk.playerCount} har spilt</span>
			{/if}
		</div>

		{#if wk.state === 'missing'}
			<section class="notice">
				<h1>Ingen oppgave ennå</h1>
				<p>Ukens oppgave er ikke klar. Si fra til admin.</p>
			</section>
		{:else if wk.state === 'review'}
			<section class="notice">
				<h1>Uke {wk.week} er ferdigspilt</h1>
				<p><a class="primary" href="/uke/{wk.week}">Se resultatene</a></p>
				<p><a href="/stilling">Sesongstilling</a></p>
			</section>
		{:else if wk.state === 'not_started'}
			<section class="notice card">
				<h1>Uke {wk.week}</h1>
				<p>16 ord, 4 skjulte grupper, 4 feil tillatt. Ett forsøk.</p>
				<p>Åpen til <LocalTime iso={wk.closesAt} minusMinute />.</p>
				<p class="small">
					Tiden starter når du trykker Start. Den brukes bare ved likt resultat.
					<a href="/om">Slik spiller du</a>
				</p>
				<form method="POST" action="?/start" use:enhance>
					<button class="primary">Start</button>
				</form>
				{#if form?.message}<p class="error">{form.message}</p>{/if}
			</section>
		{:else if wk.state === 'playing'}
			<Board board={wk.board} {form} closesAt={wk.closesAt} resultsPath="/uke/{wk.week}" />
		{/if}
	{/if}
{:else if wk.state === 'review'}
	<p class="small week-link">
		Uke {wk.week} er ferdigspilt: <a href="/uke/{wk.week}">se resultatene</a>.
	</p>
{/if}

<style>
	h2 {
		font-size: 1.2rem;
	}

	.card {
		margin-top: 16px;
		padding: 16px 18px;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 16px;
		box-shadow: 0 6px 18px -14px rgb(60 30 10 / 0.6);
	}

	.card h2 {
		margin: 0 0 6px;
	}

	.card p {
		margin: 6px 0;
		line-height: 1.5;
	}

	.today {
		text-align: center;
	}

	.today-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
	}

	.tag {
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--berry);
	}

	.catchup {
		margin: 14px 0 0;
		padding: 10px 14px;
		border-radius: 12px;
		background: var(--note);
		font-size: 0.9rem;
		line-height: 1.45;
	}

	.cal-title {
		margin: 28px 0 12px;
	}

	.cal-note {
		margin-top: 12px;
	}

	.week-link {
		margin-top: 24px;
		text-align: center;
	}

	.meta {
		display: flex;
		justify-content: space-between;
		color: var(--muted);
		font-size: 0.9rem;
		margin-bottom: 12px;
	}

	.notice {
		text-align: center;
		padding: 24px 16px;
	}

	.notice h1 {
		margin: 0 0 12px;
		font-size: 1.5rem;
	}

	.small {
		color: var(--muted);
		font-size: 0.85rem;
	}

	.error {
		color: var(--danger);
	}

	a {
		color: inherit;
	}

	a.primary {
		display: inline-block;
		text-decoration: none;
	}

	.primary {
		margin-top: 8px;
		padding: 12px 32px;
		border-radius: 999px;
		border: none;
		background: var(--accent);
		color: var(--accent-fg);
		font-size: 1rem;
		font-weight: 700;
		cursor: pointer;
		box-shadow: 0 3px 0 rgb(0 0 0 / 0.2);
	}

	.finale {
		text-align: center;
		padding: 24px 16px;
		border-radius: 20px;
		background: linear-gradient(160deg, var(--night-1), var(--night-2));
		color: #fdf3e1;
	}

	.finale h1 {
		margin: 4px 0;
		font-size: 2.4rem;
		color: var(--candle);
	}

	.finale a.primary {
		background: var(--candle);
		color: #3b2417;
	}

	.fireworks {
		font-size: 2rem;
	}

	.podium {
		list-style: none;
		padding: 0;
		margin: 16px auto;
		max-width: 320px;
		display: grid;
		gap: 8px;
	}

	.podium li {
		display: grid;
		grid-template-columns: 2em 1fr auto;
		align-items: center;
		gap: 8px;
		padding: 8px 12px;
		border-radius: 12px;
		background: rgb(255 255 255 / 0.08);
		text-align: left;
	}

	.podium .p1 {
		font-size: 1.15rem;
		background: rgb(255 200 100 / 0.18);
	}

	.medal {
		font-size: 1.4rem;
	}
</style>
