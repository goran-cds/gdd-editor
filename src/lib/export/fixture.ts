/** A small but complete project used by export tests (every card and field type). */
import { createBoard, createCard, createProject, docFromText } from '../model/factory.ts';
import { placeInColumn } from '../model/columns.ts';
import type { Board, Card, Project, RichDoc } from '../model/types.ts';

const richPitch: RichDoc = {
	type: 'doc',
	content: [
		{
			type: 'paragraph',
			content: [
				{ type: 'text', text: 'Deliver packages across a ' },
				{ type: 'text', text: 'collapsing', marks: [{ type: 'bold' }] },
				{ type: 'text', text: ' galaxy before the ' },
				{ type: 'text', text: 'void', marks: [{ type: 'italic' }] },
				{ type: 'text', text: ' catches up.' }
			]
		}
	]
};

const richNote: RichDoc = {
	type: 'doc',
	content: [
		{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Pillars' }] },
		{
			type: 'bulletList',
			content: [
				{
					type: 'listItem',
					content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Speed over safety' }] }]
				},
				{
					type: 'listItem',
					content: [
						{ type: 'paragraph', content: [{ type: 'text', text: 'Every run tells a story' }] },
						{
							type: 'bulletList',
							content: [
								{
									type: 'listItem',
									content: [
										{ type: 'paragraph', content: [{ type: 'text', text: 'Emergent events' }] }
									]
								}
							]
						}
					]
				}
			]
		},
		{
			type: 'paragraph',
			content: [
				{ type: 'text', text: 'See ' },
				{
					type: 'text',
					text: 'the art bible',
					marks: [{ type: 'link', attrs: { href: 'https://example.com/art' } }]
				},
				{ type: 'text', text: ' and use ' },
				{ type: 'text', text: 'snake_case', marks: [{ type: 'code' }] },
				{ type: 'text', text: ' names. 5 * 3 = 15.' }
			]
		},
		{
			type: 'taskList',
			content: [
				{
					type: 'taskItem',
					attrs: { checked: true },
					content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Prototype' }] }]
				},
				{
					type: 'taskItem',
					attrs: { checked: false },
					content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Playtest' }] }]
				}
			]
		}
	]
};

function at<T extends Card>(card: T, x: number, y: number, h = 80): T {
	card.x = x;
	card.y = y;
	card.h = h;
	return card;
}

export function fixture(): { project: Project; boards: Board[] } {
	const project = createProject('Space Courier', 'space-courier');
	project.updatedAt = '2026-12-18T10:00:00.000Z';
	project.sections.find((s) => s.id === 'ui')!.hidden = true;
	project.sections.push({
		id: 's_narrative',
		title: 'Narrative',
		kind: 'custom',
		icon: 'file-text',
		hidden: false
	});

	const boards = project.sections.map((s) =>
		createBoard({ id: s.id, title: s.title, sectionId: s.id })
	);
	const board = (id: string) => boards.find((b) => b.id === id)!;

	// Overview: fields + a note
	const overview = board('overview');
	overview.fields = {
		workingTitle: { type: 'text', value: 'Space Courier' },
		pitch: { type: 'longtext', doc: richPitch },
		genre: { type: 'tags', values: ['Roguelite', 'Action'] },
		platforms: { type: 'tags', values: ['PC', 'Steam Deck'] },
		usps: { type: 'list', items: ['Procedural routes', '', 'Ship upgrades'] },
		audience: { type: 'longtext', doc: docFromText('') }
	};
	overview.cards = [at(createCard('note', 0, 0, { doc: richNote }), 0, 0, 200)];

	// Core loop: three notes connected by arrows, one labelled, plus a heading above them
	const loop = board('core-loop');
	const explore = at(createCard('note', 0, 0, { doc: docFromText('Explore') }), 0, 100, 40);
	const fight = at(createCard('note', 0, 0, { doc: docFromText('Fight "boss"') }), 300, 110, 40);
	const loot = at(createCard('note', 0, 0, { doc: docFromText('Loot') }), 600, 95, 40);
	const title = at(createCard('heading', 0, 0, { text: 'The loop', level: 1 }), 0, 0, 40);
	loop.cards = [loot, fight, explore, title];
	loop.edges = [
		{ id: 'e_1', source: explore.id, target: fight.id, label: 'finds enemy' },
		{ id: 'e_2', source: fight.id, target: loot.id },
		{ id: 'e_3', source: loot.id, target: explore.id }
	];
	loop.fields = { steps: { type: 'list', items: ['Explore', 'Fight', 'Loot'] } };

	// Controls: table field with a pipe in a cell
	board('controls').fields = {
		controlMap: {
			type: 'table',
			columns: ['Action', 'Keyboard / Mouse', 'Gamepad', 'Touch'],
			rows: [
				['Jump', 'Space', 'A', 'Tap'],
				['Boost | Dash', 'Shift', 'RB', ''],
				['', '', '', '']
			]
		}
	};

	// Characters: a column with two cards, and a sub-board with a nested sub-board
	const chars = board('characters');
	const col = at(createCard('column', 0, 0, { title: 'Crew' }), 0, 0, 300);
	const a = at(
		createCard('note', 0, 0, { doc: docFromText('Pilot — reckless but kind') }),
		0,
		0,
		40
	);
	const b = at(createCard('heading', 0, 0, { text: 'Robot', level: 2 }), 0, 0, 40);
	const hero = createBoard({ title: 'Hero', sectionId: 'characters', parentBoardId: 'characters' });
	const gear = createBoard({ title: 'Gear', sectionId: 'characters', parentBoardId: hero.id });
	const heroCard = at(createCard('board', 0, 0, { boardId: hero.id, title: 'Hero' }), 400, 0, 140);
	const excluded = at(createCard('note', 0, 0, { doc: docFromText('Secret note') }), 800, 0, 40);
	chars.cards = [col, a, b, heroCard, excluded];
	placeInColumn(chars.cards, a.id, col.id, 0);
	placeInColumn(chars.cards, b.id, col.id, 1);
	chars.outline = { order: [], excluded: [excluded.id] };
	hero.cards = [
		at(createCard('board', 0, 0, { boardId: gear.id, title: 'Gear' }), 0, 0, 140),
		at(createCard('note', 0, 0, { doc: docFromText('Main character') }), 0, -200, 40)
	];
	gear.cards = [
		at(
			createCard('checklist', 0, 0, {
				title: 'Loadout',
				items: [
					{ id: 'i1', text: 'Blaster', done: true },
					{ id: 'i2', text: 'Jetpack', done: false },
					{ id: 'i3', text: '', done: false }
				]
			}),
			0,
			0,
			100
		)
	];
	boards.push(hero, gear);

	// Art & audio: swatches field, image, audio, link, swatch card, table card
	const art = board('art-audio');
	art.fields = {
		palette: { type: 'swatches', colors: [{ hex: '#3b2a7a', name: 'Void' }, { hex: '#f07a3b' }] },
		mood: { type: 'tags', values: ['Neon', 'Lonely'] }
	};
	art.cards = [
		at(
			createCard('image', 0, 0, {
				src: 'assets/0123456789abcdef.png',
				caption: 'Key art',
				alt: 'Ship over a planet'
			}),
			0,
			0,
			200
		),
		at(
			createCard('audio', 0, 0, { src: 'assets/fedcba9876543210.ogg', caption: 'Engine hum' }),
			400,
			0,
			80
		),
		at(
			createCard('link', 0, 0, {
				url: 'https://example.com/refs (old)',
				title: 'Refs',
				description: 'Mood board'
			}),
			0,
			300,
			80
		),
		at(
			createCard('swatch', 0, 0, { title: 'UI', colors: [{ hex: '#ffffff', name: 'Text' }] }),
			400,
			300,
			80
		),
		at(
			createCard('table', 0, 0, {
				title: 'Tracks',
				columns: ['Track', 'Mood'],
				rows: [
					['Title', 'Calm'],
					['', '']
				]
			}),
			0,
			500,
			100
		)
	];

	// Scope: checklist field
	board('scope').fields = {
		mustHaves: {
			type: 'checklist',
			items: [
				{ id: 'm1', text: 'Core loop', done: true },
				{ id: 'm2', text: 'Three sectors', done: false }
			]
		}
	};

	return { project, boards };
}
