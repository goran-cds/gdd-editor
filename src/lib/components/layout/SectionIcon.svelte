<script lang="ts" module>
	import {
		BookOpen,
		Cog,
		Compass,
		FileText,
		Gamepad2,
		LayoutDashboard,
		ListChecks,
		Map,
		Palette,
		Repeat,
		Users
	} from '@lucide/svelte';

	export const SECTION_ICONS: Record<string, typeof Compass> = {
		compass: Compass,
		repeat: Repeat,
		cog: Cog,
		'gamepad-2': Gamepad2,
		map: Map,
		users: Users,
		palette: Palette,
		'layout-dashboard': LayoutDashboard,
		'list-checks': ListChecks,
		'file-text': FileText,
		'book-open': BookOpen
	};
</script>

<script lang="ts">
	let { name, size = 16 }: { name: string; size?: number } = $props();
	const Icon = $derived(SECTION_ICONS[name] ?? FileText);
</script>

<Icon {size} />
