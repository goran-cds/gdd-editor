<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { theme } from '#lib/stores/theme.svelte.ts';
	import Toaster from '#lib/components/ui/Toaster.svelte';
	import DialogHost from '#lib/components/ui/DialogHost.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	theme.init();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>GDD Editor</title>
</svelte:head>

{@render children()}
<Toaster />
<DialogHost />
