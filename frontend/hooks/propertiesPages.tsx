import { OpenButtonPath } from '../services/actions';
import { getButtonsSettings, isButtonShownForGame } from '../services/settings';
import type { AppOverview } from '../types';
import { MenuButtonLabel } from './contextMenu';
import { SilentBoundary } from './SilentBoundary';
import { MarkHookCalled } from '../services/diagnostics';
import { Debug, ReportError } from '../services/log';

// An entry of the page list in Steam's paged settings dialog. An entry with a
// 'click' function is not a page: Steam calls the function instead of opening it.
type PropertiesPage = {
	title: unknown;
	click?: () => void;
};

// Called by Steam with the pages of the game properties dialog; the buttons are
// appended after the last page.
export function propertiesPages(overview: AppOverview | undefined, pages: PropertiesPage[]): PropertiesPage[] {
	MarkHookCalled('propertiesPages');

	try {
		if (!overview) {
			ReportError('properties-no-game', 'Steam did not pass the game to the game properties buttons');
			return pages;
		}

		const buttons = getButtonsSettings().game_properties_menu_buttons.filter((button) => isButtonShownForGame(button, overview));

		Debug('properties', () => `game properties of "${overview.display_name}" (${overview.appid}): ${pages.length} pages from Steam, adding ${buttons.length} button(s)`);

		if (buttons.length === 0) return pages;

		return [
			...pages,
			...buttons.map((button) => ({
				title: (
					<SilentBoundary place="game properties buttons">
						<MenuButtonLabel button={button} overview={overview} />
					</SilentBoundary>
				),
				click: () => OpenButtonPath(button, overview),
			})),
		];
	} catch (error) {
		ReportError('add-game-properties-buttons', 'failed to add game properties buttons', error);
		return pages;
	}
}
