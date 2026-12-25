import { findClassModule } from 'millennium';
import { useEffect, useRef } from 'react';
import { OpenButtonPath, useButtonLabel } from '../services/actions';
import { MarkHookCalled } from '../services/diagnostics';
import { Debug, DebugOnChange, DescribePath, ReportError } from '../services/log';
import { isButtonShownForGame, useButtonsSettings } from '../services/settings';
import type { AppOverview, AppPageButton } from '../types';
import { SilentBoundary } from './SilentBoundary';

// The class module of the game page header, so the buttons look like the gear,
// info and favourite buttons next to them. Only for the older Steam build: the
// current one passes the class from its code. Looked up on first render, when Steam
// has certainly loaded it.
let header_classes: ReturnType<typeof findClassModule> | undefined;

function GetMenuButtonClass(): string | undefined {
	header_classes ??= findClassModule((module) => module.AppButtonsContainer && module.MenuButton);
	if (!header_classes) ReportError('app-page-class', 'the class of the game page buttons was not found, they will have no style');

	return header_classes ? header_classes.MenuButton : undefined;
}

function AppPageButtonView({ button, overview, button_class }: { button: AppPageButton; overview: AppOverview; button_class: string | undefined }) {
	const label = useButtonLabel(button.name, overview, button.format_game_name);

	return (
		<div className={button_class} title={label} onClick={() => OpenButtonPath(button, overview)}>
			<img src={button.icon} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
		</div>
	);
}

function AppPageButtonsList({ overview, buttonClass }: { overview: AppOverview; buttonClass?: string }) {
	const all_buttons = useButtonsSettings().app_page_buttons;
	const buttons = all_buttons.filter((button) => isButtonShownForGame(button, overview));
	const button_class = buttonClass ?? GetMenuButtonClass();
	const root_ref = useRef<HTMLSpanElement>(null);

	DebugOnChange(
		'app-page',
		'app-page',
		() => `rendering game page buttons for "${overview.display_name}" (${overview.appid}): ${buttons.length} shown of ${all_buttons.length}, class from Steam: ${buttonClass ?? 'none'}, class used: ${button_class ?? 'none'}`,
	);

	useEffect(() => {
		Debug('app-page', () => `game page buttons are in the page: ${DescribePath(root_ref.current?.nextElementSibling)}`);
		return () => Debug('app-page', 'game page buttons were removed from the page');
	}, [overview.appid]);

	return (
		<>
			<span ref={root_ref} style={{ display: 'none' }} />
			{buttons.map((button, index) => (
				<AppPageButtonView key={index} button={button} overview={overview} button_class={button_class} />
			))}
		</>
	);
}

// Rendered by Steam first in the row of round buttons on the game page.
export function AppPageButtons({ overview, buttonClass }: { overview?: AppOverview; buttonClass?: string }) {
	MarkHookCalled('AppPageButtons');

	if (!overview) {
		ReportError('app-page-no-game', 'Steam did not pass the game to the game page buttons');
		return null;
	}

	return (
		<SilentBoundary place="game page buttons">
			<AppPageButtonsList overview={overview} buttonClass={buttonClass} />
		</SilentBoundary>
	);
}
