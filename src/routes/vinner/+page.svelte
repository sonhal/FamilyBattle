<script lang="ts">
	import LocalTime from '#lib/components/LocalTime.svelte';
	import WinnerPoster from '#lib/components/WinnerPoster.svelte';
	import { download, posterPng } from '#lib/save-poster.ts';

	let { data } = $props();

	let story = $state<SVGSVGElement>();
	let wide = $state<SVGSVGElement>();
	let dialog = $state<HTMLDialogElement>();
	let canShare = $state(false);
	let showing = $state(false);
	let message = $state('');

	$effect(() => {
		const probe = new File([], 'x.png', { type: 'image/png' });
		canShare = navigator.canShare?.({ files: [probe] }) ?? false;
	});

	async function save(svg: SVGSVGElement | undefined, suffix: string, share: boolean) {
		if (!svg) return;
		message = '';
		const filename = `ordkampen-${data.year}${suffix}.png`;
		try {
			const blob = await posterPng(svg);
			if (share) {
				try {
					await navigator.share({ files: [new File([blob], filename, { type: 'image/png' })] });
					return;
				} catch (e) {
					// Closing the share sheet is fine; any other failure falls back to saving.
					if (e instanceof DOMException && e.name === 'AbortError') return;
				}
			}
			download(blob, filename);
		} catch {
			message = 'Klarte ikke å lage bildet. Ta et skjermbilde i stedet.';
		}
	}

	async function present() {
		// iPhones can't go fullscreen; the dialog still covers the whole page there.
		// Fullscreen first, so that the dialog ends up on top of it.
		await document.documentElement.requestFullscreen?.().catch(() => {});
		showing = true;
		dialog?.showModal();
	}

	function closed() {
		showing = false;
		if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
	}
</script>

<svelte:head>
	<title>Vinneren · Ordkampen</title>
</svelte:head>

<!-- Esc leaves fullscreen without telling the dialog. -->
<svelte:document
	onfullscreenchange={() => {
		if (!document.fullscreenElement) dialog?.close();
	}}
/>

{#if data.rows === null}
	<section class="notice">
		<h1>Hvem vinner Ordkampen?</h1>
		<p>Vinneren kåres <LocalTime iso={data.announcedAt} />.</p>
		<p><a href="/">Til kalenderen</a></p>
	</section>
{:else if data.rows.length === 0}
	<section class="notice">
		<h1>Ingen vinner</h1>
		<p>Ingen har spilt denne sesongen.</p>
	</section>
{:else}
	<h1 class="sr-only">Vinneren av Ordkampen {data.year}</h1>

	<div class="actions">
		{#if canShare}
			<button class="primary" onclick={() => save(story, '', true)}>Del bildet</button>
		{/if}
		<button class="primary" onclick={present}>Vis på skjerm</button>
		<button onclick={() => save(story, '', false)}>Last ned stående</button>
		<button onclick={() => save(wide, '-liggende', false)}>Last ned liggende</button>
		<button onclick={() => window.print()}>Skriv ut</button>
	</div>
	<p class="error" role="status">{message}</p>

	<div class="poster">
		<WinnerPoster rows={data.rows} year={data.year} format="story" bind:svg={story} />
	</div>

	<!-- Not shown on the page: the source of the landscape picture, and the printed sheet. -->
	<div class="offpage">
		<WinnerPoster rows={data.rows} year={data.year} format="wide" bind:svg={wide} />
	</div>
	<div class="sheet">
		<WinnerPoster rows={data.rows} year={data.year} format="a4" />
	</div>

	<dialog bind:this={dialog} onclose={closed} aria-label="Vinnerplakat">
		{#if showing}
			<div class="landscape">
				<WinnerPoster rows={data.rows} year={data.year} format="wide" />
			</div>
			<div class="portrait">
				<WinnerPoster rows={data.rows} year={data.year} format="story" />
			</div>
		{/if}
		<button class="close" onclick={() => dialog?.close()} aria-label="Lukk">✕</button>
	</dialog>
{/if}

<style>
	.notice {
		text-align: center;
		padding: 24px 16px;
	}

	.notice a {
		color: inherit;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: 0;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}

	.actions button {
		padding: 10px 18px;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--card);
		color: var(--fg);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.actions .primary {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-fg);
	}

	.error {
		margin: 8px 0;
		text-align: center;
		color: var(--danger);
	}

	.poster {
		border-radius: 20px;
		overflow: hidden;
		box-shadow: 0 10px 30px -14px rgb(0 0 0 / 0.6);
	}

	.offpage,
	.sheet {
		display: none;
	}

	dialog {
		width: 100vw;
		height: 100dvh;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: none;
		background: #0c1430;
		overflow: hidden;
	}

	.landscape,
	.portrait {
		width: 100%;
		height: 100%;
	}

	@media (orientation: landscape) {
		.portrait {
			display: none;
		}
	}

	@media (orientation: portrait) {
		.landscape {
			display: none;
		}
	}

	.close {
		position: absolute;
		top: calc(12px + env(safe-area-inset-top));
		right: 12px;
		width: 44px;
		height: 44px;
		border: none;
		border-radius: 50%;
		background: rgb(0 0 0 / 0.35);
		color: #fff;
		font-size: 1.1rem;
		opacity: 0.5;
		cursor: pointer;
	}

	.close:hover,
	.close:focus-visible {
		opacity: 1;
	}

	@page {
		size: A4 portrait;
		margin: 0;
	}

	@media print {
		/* Only the sheet, filling one A4 page. */
		:global(body > div > :not(main)),
		.actions,
		.error,
		.poster,
		.sr-only,
		dialog {
			display: none !important;
		}

		:global(html),
		:global(body) {
			min-height: 0;
			background: none;
		}

		:global(main) {
			max-width: none !important;
			padding: 0 !important;
		}

		.sheet {
			display: block;
			width: 210mm;
			height: 296mm;
			print-color-adjust: exact;
			-webkit-print-color-adjust: exact;
		}
	}
</style>
