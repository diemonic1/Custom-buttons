// Two log modes, both written to the plugin's log through the backend.
//
// Normal: nothing is written while everything works. A problem is written once,
// as a line starting with "ERROR:", and again only if its text changes.
//
// Debug: every step is written - what Steam called, with what, what was added
// and where it ended up. Turned on by DEBUG_LOGS at the top of backend/main.lua.

type LazyMessage = string | (() => string);

// The switch lives in the backend, so messages written before its answer
// arrives are kept and then either written or dropped.
let debug_enabled: boolean | undefined;
let early_messages: string[] = [];
let sequence = 0;

const reported_errors = new Map<string, string>();
const last_messages = new Map<string, string>();

function Write(text: string) {
	try {
		Promise.resolve(backend.print_log(text)).catch((error) => console.error('[Custom-buttons] failed to write a log', text, error));
	} catch (error) {
		// Logging must never break the code that logs.
		console.error('[Custom-buttons] failed to write a log', text, error);
	}
}

export async function InitLogs(): Promise<boolean> {
	try {
		debug_enabled = (await backend.is_debug_enabled()) === true;
	} catch (error) {
		debug_enabled = false;
		ReportError('init-logs', 'the backend did not answer', error);
	}

	if (debug_enabled) early_messages.forEach(Write);
	early_messages = [];

	return debug_enabled;
}

export function IsDebugEnabled(): boolean {
	return debug_enabled !== false;
}

function DescribeError(error: unknown): string {
	if (error === undefined) return '';
	return error instanceof Error ? `: ${error.message}${debug_enabled ? `\n${error.stack}` : ''}` : `: ${String(error)}`;
}

export function ReportError(key: string, text: string, error?: unknown) {
	const message = text + DescribeError(error);
	if (reported_errors.get(key) === message) return;

	reported_errors.set(key, message);
	Write('ERROR: ' + message);
}

export function Debug(area: string, message: LazyMessage) {
	if (!IsDebugEnabled()) return;

	let text: string;
	try {
		text = typeof message === 'function' ? message() : message;
	} catch (error) {
		text = `<failed to build the message: ${error}>`;
	}

	const now = new Date();
	const time = `${now.toLocaleTimeString('en-GB')}.${String(now.getMilliseconds()).padStart(3, '0')}`;
	const line = `[debug #${++sequence} ${time}] [${area}] ${text}`;

	if (debug_enabled) Write(line);
	else early_messages.push(line);
}

// For code that runs on every render: writes only when the message has changed.
export function DebugOnChange(area: string, key: string, message: () => string) {
	if (!IsDebugEnabled()) return;

	const text = message();
	if (last_messages.get(key) === text) return;

	last_messages.set(key, text);
	Debug(area, text);
}

// The element and its ancestors, innermost first, with their size on screen.
export function DescribePath(element: Element | null | undefined, depth = 6): string {
	const parts: string[] = [];

	for (let current = element; current && parts.length < depth; current = current.parentElement) {
		const box = current.getBoundingClientRect();
		const classes = Array.from(current.classList, (name) => '.' + name).join('');
		const size = `${Math.round(box.width)}x${Math.round(box.height)}@${Math.round(box.x)},${Math.round(box.y)}`;

		parts.push(`${current.tagName.toLowerCase()}${current.id ? '#' + current.id : ''}${classes} {${size}${current.getClientRects().length === 0 ? ' NOT RENDERED' : ''}}`);
	}

	return parts.join(' < ') || '<no element>';
}
