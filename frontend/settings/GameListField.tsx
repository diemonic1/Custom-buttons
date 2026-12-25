import type { CSSProperties } from 'react';
import { SettingsIcon } from './SettingsIcon';
import { SteamTooltip } from './SteamTooltip';

const TEXTAREA_STYLE: CSSProperties = {
	width: '100%',
	boxSizing: 'border-box',
	padding: '8px',
	resize: 'none',
	color: 'inherit',
	background: 'rgba(0, 0, 0, 0.3)',
	border: '1px solid rgba(255, 255, 255, 0.15)',
	borderRadius: '2px',
	fontFamily: 'inherit',
	fontSize: '14px',
	lineHeight: '1.4',
	whiteSpace: 'pre',
	overflow: 'auto',
};

type Props = {
	label: string;
	description: string;
	tooltip: string;
	value: string;
	onChange: (value: string) => void;
};

// A list of games, one per line: the Millennium API has no text field with several lines.
export function GameListField({ label, description, tooltip, value, onChange }: Props) {
	return (
		<div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
			{/* These fields are the last ones in the window, so the tooltip opens upwards. */}
			<SteamTooltip text={tooltip} direction="top" style={{ cursor: 'help' }}>
				<div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
					<span>{label}</span>
					<SettingsIcon name="Information" size={16} />
				</div>
				<div style={{ fontSize: '12px', opacity: 0.7 }}>{description}</div>
			</SteamTooltip>
			<textarea
				rows={4}
				spellCheck={false}
				aria-label={label}
				placeholder={'Diablo II\nInfamous: Second Son'}
				style={{ ...TEXTAREA_STYLE, marginTop: 'auto' }}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				// Enter starts a new line here, the dialog must not take it as "Save".
				onKeyDown={(event) => {
					if (event.key === 'Enter') event.stopPropagation();
				}}
			/>
		</div>
	);
}
