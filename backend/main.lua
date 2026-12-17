local millennium = require("millennium")

-- Log mode. false: only errors are written to the plugin's log. true: every step
-- is written in detail, see frontend/services/log.ts.
DEBUG_LOGS = false

require("rpc_functions")

-- All the buttons are injected by patching Steam's own UI code (the Hooking API),
-- so Steam renders them itself instead of the plugin cloning DOM nodes.
-- #{{self}} is the frontend module; every hook falls back to Steam's original
-- behaviour when the frontend is not loaded. If Steam changes the code and a
-- pattern stops matching, only that one place is left without buttons, and
-- frontend/services/diagnostics.ts reports it in the log.
-- window.PLUGIN_LIST does not exist until the first plugin has loaded.
--
-- Steam has two builds of the UI code, and each has its own set of patches:
-- the current one (chunk~*.js, strings in backticks) and the older one (sp.js).
local STEAM_UI_FILE = [[chunk~[0-9a-f]+\.js]]
local OLD_STEAM_UI_FILE = [[sp\.js]]

local patches = {
    -- Main window title bar: the buttons go first in the row of title bar controls,
    -- which is the only long list of components without props.
    -- Steam may draw the title bar before the frontend has loaded and never draw it
    -- again, so a small component waits there for the frontend to appear.
    {
        file = STEAM_UI_FILE,
        find = [=[[\w$]+\.memo\(function\([\w$]+\)\{let\{className:[\w$]+,\.\.\.[\w$]+\}=[\w$]+;return\(0,[\w$]+\.jsx\)\(`div`,\{className:[\w$]+\([\w$]+,[\w$]+\),\.\.\.[\w$]+,children:\(0,[\w$]+\.jsxs\)\([\w$]+,\{children:\[(?:\(0,[\w$]+\.jsx\)\([\w$]+,\{\}\),){8,}]=],
        transforms = {
            {
                match = [=[([\w$]+)(\.memo\(.*children:\(0,([\w$]+)\.jsxs\)\([\w$]+,\{children:\[)]=],
                replace = [=[\1\2(0,\3.jsx)(window.CustomButtonsTitleBar??=()=>{let[,update]=\1.useState(0),Buttons=(window.PLUGIN_LIST&&#{{self}})?.hooks?.TopButtons;\1.useEffect(()=>{if(Buttons)return;let timer=setInterval(()=>{(window.PLUGIN_LIST&&#{{self}})?.hooks?.TopButtons&&(clearInterval(timer),update(1))},200);return()=>clearInterval(timer)},[Buttons]);return Buttons?(0,\3.jsx)(Buttons,{}):null},{}),]=],
            },
        },
    },
    -- Game context menu (library list and the gear button on the game page).
    -- Its whole children array is passed through the frontend, which inserts
    -- the buttons and the drop down submenu. Steam's own menu item component is
    -- passed along with it, so the buttons are built from the same component.
    {
        file = STEAM_UI_FILE,
        find = [=[label:[\w$]+\.length==1\?[\w$]+\[0\]\.display_name:null,children:\[.*?`#GameAction_GameProperties`\)\}\)\]\}\)\]\}\)\}]=],
        transforms = {
            {
                match = [=[label:([\w$]+)\.length==1\?[\w$]+\[0\]\.display_name:null,children:\[]=],
                replace = [=[label:\1.length==1?\1[0].display_name:null,children:((window.PLUGIN_LIST&&#{{self}})?.hooks?.contextMenu||((a,c)=>c))(\1,[]=],
            },
            {
                match = [=[(\(0,[\w$]+\.jsx\)\(([\w$]+),\{onSelected:\(\)=>this\.props\.navigator\.AppProperties\([\w$]+\[0\]\.appid\),children:[\w$]+\(`#GameAction_GameProperties`\)\}\)\]\}\))\]\}\)\}]=],
                replace = [=[\1],\2)})}]=],
            },
        },
    },
    -- The "Manage" submenu of the same context menu. Its component is handed to
    -- the frontend, which builds the drop down submenu of the buttons from it.
    {
        file = STEAM_UI_FILE,
        find = [=[return\(0,[\w$]+\.jsxs\)\([\w$]+,\{label:[\w$]+\(`#GameAction_Manage`\)]=],
        transforms = {
            {
                match = [=[jsxs\)\(([\w$]+),\{label:]=],
                replace = [=[jsxs)(((window.PLUGIN_LIST&&#{{self}})?.hooks?.rememberSubmenu?.(\1),\1),{label:]=],
            },
        },
    },
    -- Game properties dialog: the buttons are appended to its list of pages.
    {
        file = STEAM_UI_FILE,
        find = [=[title:[\w$]+\.display_name,pages:[\w$]+,showTitle]=],
        transforms = {
            {
                match = [=[title:([\w$]+)\.display_name,pages:([\w$]+),]=],
                replace = [=[title:\1.display_name,pages:((window.PLUGIN_LIST&&#{{self}})?.hooks?.propertiesPages||((o,p)=>p))(\1,\2),]=],
            },
        },
    },
    -- "Store" menu in the main window header: the buttons are appended to its items.
    {
        file = STEAM_UI_FILE,
        find = [=[title:`Store Supernav`,name:`#Menu_Store`,[^\]]*?menuItems:\[[^\]]*\]]=],
        transforms = {
            {
                match = [=[(menuItems:\[[^\]]*)\]]=],
                replace = [=[\1,...((window.PLUGIN_LIST&&#{{self}})?.hooks?.storeItems?.()||[])]]=],
            },
        },
    },
    -- Game page: the buttons go first in the row with the gear, info and favourite
    -- buttons. The class of the info button is passed along, because this build has
    -- no class modules to look it up in.
    {
        file = STEAM_UI_FILE,
        find = [=[children:\[\(0,[\w$]+\.jsx\)\([\w$]+,\{\.\.\.this\.props\}\),\(0,[\w$]+\.jsx\)\([\w$]+,\{overview:[\w$]+,details:this\.props\.details\}\),![\w$]+\.BIsModOrShortcut\(\)&&\(0,[\w$]+\.jsx\)\([\w$]+,\{direction:`bottom`,className:[\w$]+\(`[^`]*`]=],
        transforms = {
            {
                match = [=[children:\[(\(0,([\w$]+)\.jsx\).*className:[\w$]+\((`[^`]*`))]=],
                replace = [=[children:[(0,\2.jsx)((window.PLUGIN_LIST&&#{{self}})?.hooks?.AppPageButtons||(()=>null),{overview:this.props.overview,buttonClass:\3}),\1]=],
            },
        },
    },

    -- The older build of the Steam UI, the same places in the same order.
    -- Main window title bar: the buttons go first in the row of title bar controls.
    {
        file = OLD_STEAM_UI_FILE,
        find = [=[TitleBarControls,[\w$]+\),\.\.\.[\w$]+,children:\(0,[\w$]+\.jsxs\)\([\w$]+\.[\w$]+,\{children:\[]=],
        transforms = {
            {
                match = [=[children:\(0,([\w$]+)\.jsxs\)\(([\w$]+\.[\w$]+),\{children:\[]=],
                replace = [=[children:(0,\1.jsxs)(\2,{children:[(0,\1.jsx)((window.PLUGIN_LIST&&#{{self}})?.hooks?.TopButtons||(()=>null),{}),]=],
            },
        },
    },
    -- Game context menu (library list and the gear button on the game page).
    -- Its whole children array is passed through the frontend, which inserts
    -- the buttons and the drop down submenu. Steam's own menu item component is
    -- passed along with it, so the buttons are built from the same component.
    {
        file = OLD_STEAM_UI_FILE,
        find = [=[render\(\)\{const [\w$]+=this\.GetTargetApps\(\).*?"#GameAction_GameProperties"\)\}\)\]\}\)\]\}\)\}]=],
        transforms = {
            {
                match = [=[label:([\w$]+)\.length==1\?[\w$]+\[0\]\.display_name:null,children:\[]=],
                replace = [=[label:\1.length==1?\1[0].display_name:null,children:((window.PLUGIN_LIST&&#{{self}})?.hooks?.contextMenu||((a,c)=>c))(\1,[]=],
            },
            {
                match = [=[(\(0,[\w$]+\.jsx\)\(([\w$]+\.[\w$]+),\{onSelected:\(\)=>this\.props\.navigator\.AppProperties\([\w$]+\[0\]\.appid\),children:\(0,[\w$]+\.we\)\("#GameAction_GameProperties"\)\}\)\]\}\))\]\}\)\}]=],
                replace = [=[\1],\2)})}]=],
            },
        },
    },
    -- The "Manage" submenu of the same context menu. Its component is handed to
    -- the frontend, which builds the drop down submenu of the buttons from it.
    {
        file = OLD_STEAM_UI_FILE,
        find = [=[return\(0,[\w$]+\.jsxs\)\([\w$]+\.[\w$]+,\{label:\(0,[\w$]+\.we\)\("#GameAction_Manage"\)]=],
        transforms = {
            {
                match = [=[jsxs\)\(([\w$]+\.[\w$]+),\{label:]=],
                replace = [=[jsxs)(((window.PLUGIN_LIST&&#{{self}})?.hooks?.rememberSubmenu?.(\1),\1),{label:]=],
            },
        },
    },
    -- Game properties dialog: the buttons are appended to its list of pages.
    {
        file = OLD_STEAM_UI_FILE,
        find = [=[title:[\w$]+\.display_name,pages:[\w$]+,showTitle]=],
        transforms = {
            {
                match = [=[title:([\w$]+)\.display_name,pages:([\w$]+),]=],
                replace = [=[title:\1.display_name,pages:((window.PLUGIN_LIST&&#{{self}})?.hooks?.propertiesPages||((o,p)=>p))(\1,\2),]=],
            },
        },
    },
    -- "Store" menu in the main window header: the buttons are appended to its items.
    {
        file = OLD_STEAM_UI_FILE,
        find = [=[title:"Store Supernav",name:"#Menu_Store",[^\]]*?menuItems:\[[^\]]*\]]=],
        transforms = {
            {
                match = [=[(menuItems:\[[^\]]*)\]]=],
                replace = [=[\1,...((window.PLUGIN_LIST&&#{{self}})?.hooks?.storeItems?.()||[])]]=],
            },
        },
    },
    -- Game page: the buttons go first in the row with the gear, info and favourite buttons.
    {
        file = OLD_STEAM_UI_FILE,
        find = [=[AppButtonsContainer,children:\[\(0,[\w$]+\.jsx\)]=],
        transforms = {
            {
                match = [=[children:\[\(0,([\w$]+)\.jsx\)]=],
                replace = [=[children:[(0,\1.jsx)((window.PLUGIN_LIST&&#{{self}})?.hooks?.AppPageButtons||(()=>null),{overview:this.props.overview}),(0,\1.jsx)]=],
            },
        },
    },
}

local function on_load()
    if DEBUG_LOGS then
        log_debug("backend loaded, Millennium " .. tostring(millennium.version()) .. ", patches: " .. tostring(#patches))
    end

    millennium.ready()
end

return {
    on_load = on_load,
    patches = patches,
}
