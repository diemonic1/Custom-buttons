import { Millennium } from 'millennium';
import { Debug, DebugOnChange, IsDebugEnabled, ReportError } from './log';

// Finds out which of the patches from backend/main.lua really got into Steam's
// code. Millennium does not tell the plugin when a pattern stops matching, the
// buttons just silently disappear, so the served code itself is checked.

const MAIN_WINDOW_NAME = 'SP Desktop_uid0';
const CHECK_DELAY_MS = 10000;
const TOP_BUTTONS_DELAY_MS = 30000;
// Steam's small mode has no title bar controls, so no buttons are expected there.
const SMALL_MODE_MAX_WIDTH = 600;

type Place = {
	hook: string;
	title: string;
	// Text of Steam's code next to the patched place, to find it when the patch did not apply.
	landmark: RegExp;
};

const PLACES: Place[] = [
	{ hook: 'TopButtons', title: 'title bar buttons', landmark: /TitleBarControls/ },
	{ hook: 'contextMenu', title: 'game context menu buttons', landmark: /children:[^{}]{1,30}["`]#GameAction_GameProperties["`]/ },
	{ hook: 'rememberSubmenu', title: 'drop down submenu of the game context menu', landmark: /label:[^{}]{1,30}["`]#GameAction_Manage["`]/ },
	{ hook: 'propertiesPages', title: 'game properties buttons', landmark: /\.display_name,pages:/ },
	{ hook: 'storeItems', title: 'store menu buttons', landmark: /["`]Store Supernav["`]/ },
	{ hook: 'AppPageButtons', title: 'game page buttons', landmark: /["`]#GameAction_ViewDetails_ScrollUp["`]/ },
];

const CODE_FILE = /(?:^|\/)(?:sp|library|chunk~[0-9a-f]+)\.js/;
const SNIPPET_BEFORE = 300;
const SNIPPET_AFTER = 1500;

const called_hooks = new Set<string>();

// Called by every hook: a hook that runs proves that its patch works.
export function MarkHookCalled(hook: string) {
	if (called_hooks.has(hook)) return;

	called_hooks.add(hook);
	Debug('hooks', `Steam called ${hook} for the first time - its patch works`);
}

// The big files hold the UI code, so they go first and the rest is usually not needed.
async function GetCodeFileUrls(): Promise<string[]> {
	const urls = new Map<string, number>();

	for (const entry of performance.getEntriesByType('resource') as PerformanceResourceTiming[]) {
		if (CODE_FILE.test(new URL(entry.name).pathname)) urls.set(entry.name, entry.decodedBodySize || 0);
	}

	for (const script of Array.from(document.scripts)) {
		if (script.src && CODE_FILE.test(new URL(script.src).pathname) && !urls.has(script.src)) urls.set(script.src, 0);
	}

	const sorted = Array.from(urls.entries()).sort((a, b) => b[1] - a[1]);
	const result = sorted.map(([url]) => url);

	// The resource list of the browser is limited and may not have the file, but
	// the entry script names all of them.
	const library_url = result.find((url) => url.includes('/library.js')) ?? new URL('/library.js', location.href).href;
	const response = await fetch(library_url);

	if (response.ok) {
		const names = (await response.text()).match(/chunk~[0-9a-f]+\.js(?:\?contenthash=[\w-]+)?/g) ?? [];
		for (const name of names) {
			const url = new URL(name, library_url).href;
			if (!urls.has(url)) {
				urls.set(url, 0);
				result.push(url);
			}
		}
	}

	return result;
}

async function CheckPatches() {
	const not_found = new Set(PLACES);
	const unpatched = new Map<Place, { url: string; snippet: string }>();

	const urls = await GetCodeFileUrls();
	Debug('patches', () => `checking ${urls.length} Steam code file(s), first ones: ${urls.slice(0, 5).join(', ')}`);

	for (const url of urls) {
		if (not_found.size === 0) break;

		const response = await fetch(url);
		if (!response.ok) {
			Debug('patches', `could not read ${url}: status ${response.status}`);
			continue;
		}

		const code = await response.text();

		for (const place of Array.from(not_found)) {
			if (code.includes(`hooks?.${place.hook}`)) {
				Debug('patches', `${place.hook}: applied in ${url}`);
				not_found.delete(place);
				unpatched.delete(place);
				continue;
			}

			const position = code.search(place.landmark);
			if (position >= 0 && !unpatched.has(place)) {
				unpatched.set(place, { url, snippet: code.slice(Math.max(0, position - SNIPPET_BEFORE), position + SNIPPET_AFTER) });
			}
		}

		// Every remaining place has been located, just without the patch.
		if (Array.from(not_found).every((place) => unpatched.has(place))) break;
	}

	for (const place of not_found) {
		if (called_hooks.has(place.hook)) {
			Debug('patches', `${place.hook}: not seen in the files, but Steam calls it, so it works`);
			continue;
		}

		const found = unpatched.get(place);
		const reason = found
			? `the patch did not apply in ${found.url}, Steam has probably changed this code. Code at this place:\n${found.snippet}`
			: 'neither the patch nor the place for it was found in the Steam code';

		ReportError('patch-' + place.hook, `${place.title} (${place.hook}) will not be shown: ${reason}`);
	}

	if (not_found.size === 0) Debug('patches', 'all patches are in place');
}

function CheckTopButtonsCalled(main_window: Window | undefined) {
	if (called_hooks.has('TopButtons')) return;
	if (!main_window || main_window.closed || main_window.innerWidth < SMALL_MODE_MAX_WIDTH) return;

	ReportError('top-buttons-not-called', 'the main Steam window is open, but Steam has not asked for the title bar buttons');
}

export function StartDiagnostics() {
	Debug('start', () => `frontend loaded at ${location.href}, hooks available to Steam: ${PLACES.map((place) => place.hook).join(', ')}`);

	Millennium.AddWindowCreateHook?.((context: object) => {
		const popup = context as { m_strName?: string; m_popup?: Window };
		if (IsDebugEnabled()) DebugOnChange('window', 'window-' + popup?.m_strName, () => `window created: ${popup?.m_strName}`);

		if (popup?.m_strName === MAIN_WINDOW_NAME) {
			setTimeout(() => CheckTopButtonsCalled(popup.m_popup), TOP_BUTTONS_DELAY_MS);
		}
	});

	setTimeout(() => {
		CheckPatches().catch((error) => ReportError('check-patches', 'failed to check the patches', error));
	}, CHECK_DELAY_MS);
}
