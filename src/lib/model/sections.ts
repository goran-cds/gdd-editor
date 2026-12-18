import type { FieldDef, Section, SectionKind } from './types.ts';

interface SectionTemplate {
	kind: Exclude<SectionKind, 'custom'>;
	id: string;
	title: string;
	icon: string;
	/** One-line description shown in the sidebar tooltip and empty board. */
	blurb: string;
}

/** The 9 default GDD sections, in default order. Section id doubles as the root board id. */
export const DEFAULT_SECTIONS: readonly SectionTemplate[] = [
	{
		kind: 'overview',
		id: 'overview',
		title: 'Overview',
		icon: 'compass',
		blurb: 'Pitch, genre, platform, audience'
	},
	{
		kind: 'core-loop',
		id: 'core-loop',
		title: 'Core loop',
		icon: 'repeat',
		blurb: 'What players do again and again'
	},
	{
		kind: 'mechanics',
		id: 'mechanics',
		title: 'Mechanics',
		icon: 'cog',
		blurb: 'Rules, systems, win and lose'
	},
	{
		kind: 'controls',
		id: 'controls',
		title: 'Controls',
		icon: 'gamepad-2',
		blurb: 'Every input on every device'
	},
	{
		kind: 'world',
		id: 'world',
		title: 'World & levels',
		icon: 'map',
		blurb: 'Setting, level list, progression'
	},
	{
		kind: 'characters',
		id: 'characters',
		title: 'Characters',
		icon: 'users',
		blurb: 'Player, NPCs, enemies'
	},
	{
		kind: 'art-audio',
		id: 'art-audio',
		title: 'Art & audio',
		icon: 'palette',
		blurb: 'Style, references, sound, mood'
	},
	{ kind: 'ui', id: 'ui', title: 'UI', icon: 'layout-dashboard', blurb: 'Menus, HUD, screen flow' },
	{
		kind: 'scope',
		id: 'scope',
		title: 'Scope & plan',
		icon: 'list-checks',
		blurb: 'Must-haves, milestones'
	}
];

export const CUSTOM_SECTION_ICON = 'file-text';

export const SECTION_BLURBS: Record<SectionKind, string> = {
	...(Object.fromEntries(DEFAULT_SECTIONS.map((s) => [s.kind, s.blurb])) as Record<
		Exclude<SectionKind, 'custom'>,
		string
	>),
	custom: 'Your own section'
};

export function defaultSections(): Section[] {
	return DEFAULT_SECTIONS.map(({ id, title, kind, icon }) => ({
		id,
		title,
		kind,
		icon,
		hidden: false
	}));
}

const PLATFORMS = [
	'PC',
	'Mac',
	'Linux',
	'Steam Deck',
	'Web',
	'iOS',
	'Android',
	'Switch',
	'PlayStation',
	'Xbox',
	'VR'
];
const GENRES = [
	'Action',
	'Adventure',
	'Platformer',
	'Puzzle',
	'RPG',
	'Roguelike',
	'Roguelite',
	'Strategy',
	'Simulation',
	'Shooter',
	'Survival',
	'Horror',
	'Sports',
	'Racing',
	'Rhythm',
	'Metroidvania',
	'Sandbox',
	'Narrative',
	'Card game',
	'Tower defense'
];

/** Structured "Brief" fields for each section kind. Exported in this order, empty ones skipped. */
export const SECTION_FIELDS: Record<SectionKind, FieldDef[]> = {
	overview: [
		{ key: 'workingTitle', label: 'Working title', type: 'text', placeholder: 'Game A' },
		{
			key: 'pitch',
			label: 'Elevator pitch',
			type: 'longtext',
			hint: 'One or two sentences that sell the game.'
		},
		{ key: 'genre', label: 'Genre', type: 'tags', suggestions: GENRES },
		{ key: 'platforms', label: 'Platforms', type: 'tags', suggestions: PLATFORMS },
		{
			key: 'audience',
			label: 'Target audience',
			type: 'longtext',
			hint: 'Who is this for? Age, taste, play habits.'
		},
		{
			key: 'comparables',
			label: 'Comparable games',
			type: 'list',
			placeholder: 'Game — what we take from it'
		},
		{ key: 'usps', label: 'Unique selling points', type: 'list' },
		{
			key: 'tone',
			label: 'Tone / mood',
			type: 'tags',
			suggestions: ['Cozy', 'Dark', 'Funny', 'Tense', 'Epic', 'Melancholic', 'Whimsical']
		}
	],
	'core-loop': [
		{
			key: 'summary',
			label: 'Loop in one sentence',
			type: 'text',
			placeholder: 'Explore → fight → loot → upgrade'
		},
		{
			key: 'steps',
			label: 'Loop steps',
			type: 'list',
			hint: 'The actions players repeat, in order.'
		},
		{
			key: 'sessionLength',
			label: 'Session length',
			type: 'text',
			placeholder: 'e.g. 15–30 minutes'
		},
		{ key: 'motivation', label: 'Player motivation & rewards', type: 'longtext' }
	],
	mechanics: [
		{ key: 'rules', label: 'Rules', type: 'longtext' },
		{ key: 'systems', label: 'Systems', type: 'list', placeholder: 'e.g. Crafting, Stamina' },
		{ key: 'win', label: 'Win conditions', type: 'list' },
		{ key: 'lose', label: 'Lose / fail conditions', type: 'list' },
		{ key: 'progression', label: 'Progression & economy', type: 'longtext' }
	],
	controls: [
		{
			key: 'devices',
			label: 'Devices',
			type: 'tags',
			suggestions: ['Keyboard & mouse', 'Gamepad', 'Touch', 'Motion', 'VR controllers']
		},
		{
			key: 'controlMap',
			label: 'Control map',
			type: 'table',
			columns: ['Action', 'Keyboard / Mouse', 'Gamepad', 'Touch']
		},
		{ key: 'accessibility', label: 'Accessibility & remapping', type: 'longtext' }
	],
	world: [
		{ key: 'setting', label: 'Setting', type: 'longtext' },
		{
			key: 'levels',
			label: 'Level list',
			type: 'table',
			columns: ['Level', 'Goal', 'New mechanic', 'Difficulty']
		},
		{ key: 'progression', label: 'Progression structure', type: 'longtext' }
	],
	characters: [
		{ key: 'player', label: 'Player character', type: 'longtext' },
		{ key: 'npcs', label: 'NPCs', type: 'table', columns: ['Name', 'Role', 'Notes'] },
		{ key: 'enemies', label: 'Enemies', type: 'table', columns: ['Name', 'Behaviour', 'Threat'] }
	],
	'art-audio': [
		{ key: 'artStyle', label: 'Art style', type: 'longtext' },
		{ key: 'palette', label: 'Palette', type: 'swatches' },
		{ key: 'references', label: 'Visual references', type: 'list' },
		{ key: 'music', label: 'Music', type: 'longtext' },
		{ key: 'sfx', label: 'Sound effects', type: 'longtext' },
		{ key: 'mood', label: 'Mood keywords', type: 'tags' }
	],
	ui: [
		{ key: 'menus', label: 'Menus', type: 'list', placeholder: 'e.g. Title, Pause, Settings' },
		{ key: 'hud', label: 'HUD elements', type: 'list' },
		{ key: 'screenFlow', label: 'Screen flow', type: 'longtext' },
		{ key: 'principles', label: 'UX principles', type: 'list' }
	],
	scope: [
		{ key: 'mustHaves', label: 'Must-haves', type: 'checklist' },
		{ key: 'niceToHaves', label: 'Nice-to-haves', type: 'checklist' },
		{ key: 'outOfScope', label: 'Out of scope', type: 'list' },
		{
			key: 'milestones',
			label: 'Milestones',
			type: 'table',
			columns: ['Milestone', 'Target date', 'Deliverables', 'Status']
		},
		{ key: 'risks', label: 'Risks', type: 'list' }
	],
	custom: [{ key: 'summary', label: 'Summary', type: 'longtext' }]
};

export function fieldsFor(kind: SectionKind): FieldDef[] {
	return SECTION_FIELDS[kind] ?? SECTION_FIELDS.custom;
}
