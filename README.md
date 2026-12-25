# Millennium Apps Buttons

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
![GitHub Repo stars](https://img.shields.io/github/stars/diemonic1/Millennium-apps-buttons)
![GitHub issues](https://img.shields.io/github/issues/diemonic1/Millennium-apps-buttons)

This plugin allows you to add additional custom buttons to the Steam client, which allow you to open any websites or apps on your computer - for example `https://howlongtobeat.com/?q=%GAME_NAME%` or `S:\Programs\Epic Games\Launcher\Engine\Binaries\Win64\EpicGamesLauncher.exe`

You can customize, delete, or add absolutely all buttons in each section as you wish.

For button sections marked with * sign, the %GAME_NAME% parameter can be used in the button name and URL. It will be replaced to the name of the game for which the button was called. For example:
https://www.google.com/search?q=%GAME_NAME% → https://www.google.com/search?q=Subnautica

The %GAME_ID% parameter works the same way and is replaced with the Steam App ID of the game. For example:
https://steamdb.info/app/%GAME_ID%/ → https://steamdb.info/app/1091500/

Buttons in the sections marked with * can also be limited to certain games, in the settings of the button:
- "Show only for these games": the button is shown only for the listed games.
- "Show for all games except these": the button is shown for every game that is not listed.

Write one game per line, with its full name. Letter case, punctuation, spaces, accents and ™ signs do not matter, and Roman numerals are equal to ordinary ones, so `Diablo II` is `Diablo 2`, and `Infamous: Second Son` is `infamous second son`. The rest of the name must match completely: `Diablo` does not include `Diablo II`.

Web pages open in the default system browser. To open them inside the Steam window instead, turn on "Open in the Steam browser" in the settings of the button. `steam://` links, for example `steam://millennium/settings`, are supported too.

# Right click on game context menu buttons *
<img src="https://github.com/user-attachments/assets/68cbf1a3-1f9f-4a98-8f25-c221c0a187dc" />

# Right click on game context menu buttons in drop down *
<img src="https://github.com/user-attachments/assets/ad45dd6e-1155-4104-93a9-e94d38965147" />

# Game properties menu buttons *
<img src="https://github.com/user-attachments/assets/7f814354-486f-4424-a07c-0c54731f090f" />

# Top Buttons
<img src="https://github.com/user-attachments/assets/a13d33d5-372c-4698-93d9-09d952aa9858" />

# Store supernav buttons
<img src="https://github.com/user-attachments/assets/976bf101-73e6-480e-82fc-ed6fbca86f6a" />

# Apps page buttons *
<img src="https://github.com/user-attachments/assets/532d066e-f18c-4615-afd0-fd2e45d04517" />

# Changing the look of the top buttons
The top buttons use these classes, so their style can be changed with Millennium QuickCSS:

```css
.millennium-custom-buttons { }                  /* the button */
.millennium-custom-buttons:hover { }
.millennium-custom-buttons-inner-div { }        /* the content of the button */
.millennium-custom-buttons-img { }              /* the icon */
.millennium-custom-buttons-text-with-margin { } /* the name next to the icon */
```

## Prerequisites
- [Millennium](https://steambrew.app/) v3.4.0 or newer

## Building
```bash
pnpm install
pnpm run build
```
`pnpm run typecheck` checks the TypeScript code.
