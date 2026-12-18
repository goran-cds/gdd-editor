import { describe, it, expect } from 'vitest';
import { slugify, uniqueSlug } from './slug.ts';

describe('slugify', () => {
	it('lowercases and hyphenates', () => {
		expect(slugify('Game A')).toBe('game-a');
		expect(slugify('  Super   Mega!! Quest 2 ')).toBe('super-mega-quest-2');
	});
	it('strips accents and symbols', () => {
		expect(slugify('Café Ünïcode — Édition')).toBe('cafe-unicode-edition');
	});
	it('never returns an empty slug', () => {
		expect(slugify('!!!')).toBe('untitled');
		expect(slugify('')).toBe('untitled');
	});
});

describe('uniqueSlug', () => {
	it('appends a counter when taken', () => {
		expect(uniqueSlug('game-a', [])).toBe('game-a');
		expect(uniqueSlug('game-a', ['game-a', 'game-a-2'])).toBe('game-a-3');
	});
});
