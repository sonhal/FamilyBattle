<script lang="ts">
	import GroupRow from '#lib/components/GroupRow.svelte';
	import { formatPoints } from '#lib/format.ts';

	let { data } = $props();
</script>

<svelte:head>
	<title>Om spillet · Ordkampen</title>
</svelte:head>

<h1>Om spillet</h1>

<section>
	<h2>Slik spiller du</h2>
	<p>
		Hver oppgave har 16 ord. De hører sammen i fire skjulte grupper på fire ord. Velg fire ord du
		tror hører sammen, og trykk Send. Treffer du, legger gruppen seg fast med navnet sitt.
	</p>
	<div class="example">
		<GroupRow
			group={{ category: 'Trær', color: 'yellow', words: ['Bjørk', 'Eik', 'Gran', 'Furu'] }}
		/>
		<GroupRow
			group={{ category: '___lys', color: 'purple', words: ['Nord', 'Måne', 'Sol', 'Stearin'] }}
		/>
	</div>
	<p>
		Fargen viser hvor vanskelig gruppen er: <strong>gul</strong> er enklest, så
		<strong>grønn</strong> og <strong>blå</strong>, og <strong>lilla</strong> er den lureste. Pass på
		ord som passer flere steder. Sol og måne kunne vært «ting på himmelen», men her hører de til «___lys».
	</p>
	<ul>
		<li>Du har <strong>4 feil</strong> å gå på. Ved fjerde feil er spillet over.</li>
		<li>«Én unna» betyr at tre av de fire ordene hører sammen.</li>
		<li>Gjetter du det samme to ganger, teller det ikke som feil.</li>
		<li>
			Du har <strong>ett forsøk</strong> per oppgave. Klokka starter når du trykker Start, og brukes bare
			ved likt resultat.
		</li>
	</ul>
</section>

{#if data.daily}
	<section>
		<h2>Julekalenderen</h2>
		<p>
			Fra {data.daily.firstDay} til {data.daily.lastDay} åpnes én luke hver dag kl. 00.00, til sammen
			{data.daily.days} utfordringer. På forsiden teller vi ned hvor mange som er igjen til nyttår.
		</p>
		<ul>
			<li>
				Har du ikke rukket en luke? Du kan <strong>ta igjen</strong> alle luker som har åpnet, når som
				helst, også etter nyttårsaften. De teller i stillingen som vanlig.
			</li>
			<li>
				Når du er ferdig med en luke, ser du resultatene og stillingen så langt for den luken,
				oppdatert etter hvert som de andre blir ferdige.
			</li>
			<li>
				Fasiten og de endelige resultatene for alle lukene kommer {data.daily.finaleDay} kl.
				{data.daily.finaleTime}. Da kan du også stemme hvis du synes en oppgave var urettferdig. En
				luke du ikke har spilt ferdig, viser fasiten først når du er ferdig.
			</li>
			<li>
				En luke gir halvparten av ukepoengene: {data.dailyPoints.map(formatPoints).join(', ')}.
			</li>
		</ul>
	</section>
{/if}

<section>
	<h2>Ukene i høst</h2>
	<p>
		Sesongen startet {data.seasonStart} med {data.weeks} ukesoppgaver. Hver uke var åpen søndag til onsdag,
		og svarene kom torsdag. Plassene ga {data.points.join(', ')} poeng, og poengene fra ukene teller fortsatt
		i stillingen.
	</p>
	<p>
		Gikk du glipp av en uke? Du kan fortsatt spille den fra forsiden eller stillingen. Fasiten og
		resultatene for uka ser du først når du er ferdig, og resultatet ditt teller i stillingen som
		vanlig. Vil du heller se fasiten med en gang, kan du trykke «Vis fasit». Da teller runden som
		tapt med 4 feil.
	</p>
	<p>
		Plassen din i en runde avgjøres av antall grupper du fant, så færrest feil, så tiden. Likt
		resultat deler poengene, og en runde du ikke spiller gir 0.
	</p>
</section>

<section>
	<h2>Sesongen</h2>
	<p>
		Alle poengene, fra ukene og lukene, samles i <a href="/stilling">stillingen</a>, der dine
		{data.dropWorst} dårligste runder strykes.
	</p>
	{#if data.daily}
		<p class="finale">
			Spillet avsluttes nyttårsaften, {data.daily.finaleDay} kl. {data.daily.finaleTime}, da de
			siste resultatene kommer. Sesongens vinner kåres under nyttårsmiddagen. 🎆
		</p>
	{/if}
	<p class="muted">Ved likt totalt vinner den med flest rundeseire, deretter beste enkeltrunde.</p>
</section>

<style>
	h1 {
		margin: 8px 0 12px;
	}

	h2 {
		font-size: 1.15rem;
		margin: 24px 0 8px;
	}

	p,
	li {
		line-height: 1.5;
	}

	ul {
		padding-left: 20px;
	}

	.example {
		display: grid;
		gap: 8px;
		margin: 12px 0;
	}

	.finale {
		font-weight: 600;
	}

	.muted {
		color: var(--muted);
		font-size: 0.9rem;
	}

	a {
		color: inherit;
	}
</style>
