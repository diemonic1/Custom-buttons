import type { AppOverview, GameFilter } from '../types';
import { ROMAN_NUMERALS } from './gameId';

// Unlike the search for a game id, where the closest name wins, the names here have to be
// the same game: 'Diablo' never matches 'Diablo II', and an edition is a different name.
// Only differences in the way of writing are ignored.

// Single letters are safe to convert here, because the user writes the names on purpose:
// 'Final Fantasy X' and 'Final Fantasy 10' are the same game.
const NUMERALS: Record<string, string> = { ...ROMAN_NUMERALS, i: '1', v: '5', x: '10' };

// The one series where X is a name and not a number: Mega Man X and Mega Man 10 are different games.
const X_IS_NOT_A_NUMBER = /^(?:mega ?man|rock ?man) x(?: |$)/;

// Two names are the same game when their keys are equal.
export function GetGameNameKey(raw: string): string {
	let name = raw.toLowerCase();

	// Before NFKD on purpose: NFKD turns the trademark sign into the letters 'TM'.
	name = name.replace(/[™®©℠]/g, '');

	// Drops the accents of Latin and Cyrillic letters ('Pokémon' is 'Pokemon', 'ё' is 'е')
	// and turns special characters such as 'Ⅱ' or full-width letters into the usual ones.
	name = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase();

	name = name.replace(/['’‘ʼ´`]/g, '');
	name = name.replace(/(\d)[,.](?=\d{3}(?!\d))/g, '$1');
	name = name.replace(/&/g, ' and ');
	name = name.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

	// A name of punctuation only is compared as it is.
	if (name === '') return raw.trim().toLowerCase();

	const keep_x = X_IS_NOT_A_NUMBER.test(name);
	const words = name.split(' ').map((word) => (keep_x && word === 'x' ? word : (NUMERALS[word] ?? word)));

	// Spaces do not matter either ('Spider-Man' is 'Spiderman'), except between two numbers,
	// where 'F1 23' would become the same as 'F12 3'.
	return words.join(' ').replace(/(?<!\d) | (?!\d)/g, '');
}

// One game per line. Commas and semicolons are parts of names: 'Papers, Please', 'Steins;Gate'.
function GetGameKeys(list: string): string[] {
	return list
		.split(/\r?\n/)
		.filter((line) => line.trim() !== '')
		.map(GetGameNameKey);
}

// An empty list does not limit anything. When both are filled, the button is shown
// for the games of the first list that are not in the second one.
export function isShownForGame(button: GameFilter, game: AppOverview): boolean {
	const only = GetGameKeys(button.only_games);
	const except = GetGameKeys(button.except_games);
	if (only.length === 0 && except.length === 0) return true;

	const key = GetGameNameKey(game.display_name);
	return (only.length === 0 || only.includes(key)) && !except.includes(key);
}
