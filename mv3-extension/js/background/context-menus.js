// CivicPlus Toolkit - Context Menus for On-Demand Tools (MV3)
// Handles creation and execution of context menu items for on-demand scripts
// Version 2.3.1 - PHASE 3 FIX: Force recreate on install/reload

console.log('[CP Toolkit] Loading context-menus module...');

// PHASE 2: Store in chrome.storage.local to survive service worker restarts
const STORAGE_KEY = 'cp-toolkit-tools-registry';

// PHASE 3: Track initialization by version to prevent duplicate menu creation
const MENUS_VERSION_KEY = 'cp-toolkit-menus-version';
const CURRENT_VERSION = chrome.runtime.getManifest().version;

// In-memory cache for performance (will be repopulated from storage if needed)
let loadedTools = {};

// Private tools: a folder git ignores, so it is never in the repo or in the
// store build. A developer who has it (a clone of a private repo) gets its
// tools in the right-click menu: private-tools/tools.json lists them in the
// same format as data/on-demand-tools.json, and their files sit next to it.
// Everyone else has no such folder and sees nothing different.
const PRIVATE_TOOLS_DIR = 'private-tools';

async function loadPrivateToolDefinitions() {
  try {
    const response = await fetch(chrome.runtime.getURL(`${PRIVATE_TOOLS_DIR}/tools.json`));
    if (!response.ok) return {};
    const definitions = await response.json();
    return definitions && typeof definitions === 'object' ? definitions : {};
  } catch (err) {
    // No private-tools folder: the normal case
    return {};
  }
}

// The packaged file a tool runs from, or null for a private tool whose file
// name isn't a plain "name.js" in its folder
function toolFilePath(tool) {
  if (tool.privateTool) {
    return /^[\w.-]+\.js$/.test(tool.file || '') ? `${PRIVATE_TOOLS_DIR}/${tool.file}` : null;
  }
  return `js/tools/on-demand/${tool.file}`;
}

/**
 * Get tool metadata - checks memory cache first, then chrome.storage.local
 * This ensures tools work even after service worker restarts
 * 
 * @param {string} toolName - The name of the tool to retrieve
 * @returns {Promise<Object|null>} Tool metadata or null if not found
 */
async function getToolMetadata(toolName) {
  // Check memory cache first (fast path)
  if (loadedTools[toolName]) {
    return loadedTools[toolName];
  }
  
  // Memory cache miss - load from storage
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const registry = result[STORAGE_KEY] || {};
    
    if (registry[toolName]) {
      // Repopulate memory cache for future calls
      loadedTools[toolName] = registry[toolName];
      console.log(`[CP Toolkit] Loaded "${toolName}" from storage (service worker restart recovery)`);
      return registry[toolName];
    }
    
    console.warn(`[CP Toolkit] Tool not found: "${toolName}"`);
    return null;
    
  } catch (err) {
    console.error(`[CP Toolkit] Storage error loading "${toolName}":`, err);
    return null;
  }
}

/**
 * Load a tool's companions into the page before the tool itself. A companion
 * is an on-demand tool whose entry says "companionOf": "<tool name>". It is
 * loaded "engine only" (window.__cpToolkitEngineOnly is set while it loads),
 * so it registers its functions for the tool to call and shows no UI of its
 * own. Apply Figma Styles uses this to run Setup Defaults V2 as a wizard step.
 * A disabled or missing companion is skipped; the tool then leaves that step out.
 */
async function injectCompanions(tabId, toolName) {
  let registry = {};
  try {
    const stored = await chrome.storage.local.get([STORAGE_KEY, 'cp-toolkit-disabled-od-tools']);
    registry = Object.assign({}, stored[STORAGE_KEY] || {}, loadedTools);
    const disabled = stored['cp-toolkit-disabled-od-tools'] || {};
    const companions = Object.values(registry).filter((t) =>
      t && t.companionOf === toolName && !disabled[t.name] && /^[\w.-]+\.js$/.test(t.file || '')
    );
    if (companions.length === 0) return;

    await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: () => { window.__cpToolkitEngineOnly = true; }
    });
    try {
      for (const companion of companions) {
        try {
          await chrome.scripting.executeScript({
            target: { tabId },
            files: [toolFilePath(companion)],
            world: 'MAIN'
          });
        } catch (err) {
          console.warn(`[CP Toolkit] Couldn't load "${companion.name}" for "${toolName}":`, err);
        }
      }
    } finally {
      await chrome.scripting.executeScript({
        target: { tabId },
        world: 'MAIN',
        func: () => { delete window.__cpToolkitEngineOnly; }
      });
    }
  } catch (err) {
    // The tool still runs; it just won't offer the companion steps
    console.warn(`[CP Toolkit] Couldn't load companions for "${toolName}":`, err);
  }
}


// Set (in session storage) only after a build finished with no failed items.
// Session storage is cleared when the browser restarts and when the extension is
// disabled, reloaded or updated, which are exactly the times Chrome drops the menus.
const MENUS_BUILT_KEY = 'cp-toolkit-menus-built';
const MAX_BUILD_ATTEMPTS = 3;

/**
 * Create one menu item and report whether Chrome accepted it.
 * chrome.contextMenus.create does not throw on failure (a duplicate id, for example);
 * it reports through chrome.runtime.lastError, which a try/catch never sees.
 */
function createMenuItem(props) {
  return new Promise(resolve => {
    chrome.contextMenus.create(props, () => {
      if (chrome.runtime.lastError) {
        console.warn(`[CP Toolkit] Failed to create menu "${props.id}":`, chrome.runtime.lastError.message);
        resolve(false);
      } else {
        resolve(true);
      }
    });
  });
}

async function menusAlreadyBuilt() {
  try {
    const area = chrome.storage.session || chrome.storage.local;
    const state = await area.get(MENUS_BUILT_KEY);
    return state[MENUS_BUILT_KEY] === CURRENT_VERSION;
  } catch (err) {
    return false;
  }
}

async function setMenusBuilt(built) {
  try {
    const area = chrome.storage.session || chrome.storage.local;
    if (built) {
      await area.set({ [MENUS_BUILT_KEY]: CURRENT_VERSION });
    } else {
      await area.remove(MENUS_BUILT_KEY);
    }
  } catch (err) {
    console.warn('[CP Toolkit] Could not record menu state:', err);
  }
}

// Menu builds run one at a time. After an update Chrome can fire onInstalled and
// onStartup together, and two builds running at once remove each other's items.
let menuBuildQueue = Promise.resolve();

/**
 * Make sure the right-click menus exist and are complete.
 *
 * @param {boolean} forceRecreate - If true, rebuild even if they look complete
 */
function initializeContextMenus(forceRecreate = false) {
  menuBuildQueue = menuBuildQueue
    .catch(() => {})
    .then(() => buildContextMenusWithRetry(forceRecreate));
  return menuBuildQueue;
}

async function buildContextMenusWithRetry(forceRecreate) {
  if (!forceRecreate && await menusAlreadyBuilt()) {
    console.log(`[CP Toolkit] Context menus already built for v${CURRENT_VERSION} (skipping)`);
    return;
  }

  await setMenusBuilt(false);

  for (let attempt = 1; attempt <= MAX_BUILD_ATTEMPTS; attempt++) {
    const ok = await buildContextMenus();
    if (ok) {
      await setMenusBuilt(true);
      await chrome.storage.local.set({ [MENUS_VERSION_KEY]: CURRENT_VERSION });
      return;
    }
    console.warn(`[CP Toolkit] Context menu build incomplete (attempt ${attempt} of ${MAX_BUILD_ATTEMPTS})`);
    await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
  }

  // Leave the "built" marker unset so the next service worker start tries again.
  console.error('[CP Toolkit] Context menus could not be fully built; will retry on next start');
}

/**
 * Remove every menu item and create them all again.
 *
 * @returns {Promise<boolean>} true only if every item was created
 */
async function buildContextMenus() {
  try {
    // Clear any existing menus
    await chrome.contextMenus.removeAll();

    // Create the "About a tool" parent menu and the "All Tools" help item
    const baseOk = await createMenuItem({
      id: 'tool-about-menu',
      title: 'About a tool',
      contexts: ['all']
    });
    const allOk = baseOk && await createMenuItem({
      id: 'tool-about-all',
      parentId: 'tool-about-menu',
      title: 'All Tools (tools you can run on this page appear below)',
      contexts: ['all']
    });
    if (!allOk) {
      console.error('[CP Toolkit] Failed to create base menu structure');
      return false;
    }

    let failedItems = 0;

    // Load tool definitions from JSON
    const toolDefinitionsUrl = chrome.runtime.getURL('data/on-demand-tools.json');
    const response = await fetch(toolDefinitionsUrl);

    if (!response.ok) {
      throw new Error(`Failed to load tools: ${response.status} ${response.statusText}`);
    }

    const toolDefinitions = await response.json();

    // Add private tools (see PRIVATE_TOOLS_DIR). A built-in tool's name always wins.
    const privateDefinitions = await loadPrivateToolDefinitions();
    for (const name of Object.keys(privateDefinitions)) {
      if (toolDefinitions[name]) {
        console.warn(`[CP Toolkit] Private tool "${name}" has the same name as a built-in tool; skipped`);
        continue;
      }
      toolDefinitions[name] = Object.assign({}, privateDefinitions[name], { privateTool: true });
      console.log(`[CP Toolkit] Private tool found: "${name}"`);
    }

    const toolNames = Object.keys(toolDefinitions);

    // Load disabled on-demand tools list
    const disabledResult = await chrome.storage.local.get('cp-toolkit-disabled-od-tools');
    const disabledTools = disabledResult['cp-toolkit-disabled-od-tools'] || {};

    // Build tool metadata array
    const tools = toolNames.map((toolName) => {
      const toolDef = toolDefinitions[toolName];

      return {
        name: toolName,
        file: toolDef.file,
        urlPatterns: toolDef.urlPatterns,
        help: toolDef.help,
        helpPages: toolDef.helpPages,
        companionOf: toolDef.companionOf,
        privateTool: toolDef.privateTool === true
      };
    });

    // Sort alphabetically
    tools.sort((a, b) => a.name.localeCompare(b.name));

    // Create context menu items for each tool
    for (const tool of tools) {
      // Store metadata in memory cache (even if disabled, for help lookups)
      loadedTools[tool.name] = tool;

      // Skip disabled tools
      if (disabledTools[tool.name]) {
        console.log(`[CP Toolkit] Skipping disabled tool: "${tool.name}"`);
        continue;
      }

      // Executable menu item
      const runOk = await createMenuItem({
        id: tool.name,
        title: tool.name,
        contexts: ['all'],
        documentUrlPatterns: tool.urlPatterns
      });

      // Help menu item
      const helpOk = await createMenuItem({
        id: `${tool.name}-help`,
        parentId: 'tool-about-menu',
        title: tool.name,
        contexts: ['all'],
        documentUrlPatterns: tool.urlPatterns
      });

      // Keep going so one bad item doesn't hide the rest, but remember it
      // so the build is reported incomplete and tried again.
      if (!runOk || !helpOk) failedItems++;
    }

    // PHASE 2: Save tool registry to chrome.storage.local for persistence
    await chrome.storage.local.set({ [STORAGE_KEY]: loadedTools });

    if (failedItems > 0) {
      console.error(`[CP Toolkit] ${failedItems} context menu tool(s) failed to build`);
      return false;
    }

    console.log(`[CP Toolkit] ✓ Initialized ${tools.length} context menu tools`);
    return true;

  } catch (err) {
    console.error('[CP Toolkit] ❌ FAILED to initialize context menus:', err);
    console.error('[CP Toolkit] Stack:', err.stack);
    return false;
  }
}

/**
 * Handle context menu clicks
 */
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const menuItemId = info.menuItemId;

  // "All Tools" help
  if (menuItemId === 'tool-about-all') {
    chrome.tabs.create({
      openerTabId: tab.id,
      url: chrome.runtime.getURL('html/help.html#on-demand-tools')
    });
    return;
  }

  // Tool help
  if (menuItemId.endsWith('-help')) {
    const toolName = menuItemId.replace('-help', '');
    const tool = await getToolMetadata(toolName);

    if (tool) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (toolName, help, helpPages) => {
          alert(
            `Tool Name:\n${toolName}\n\n` +
            `Description:\n${help}\n\n` +
            `Will run on:\n${helpPages}`
          );
        },
        args: [toolName, tool.help, tool.helpPages]
      });
    } else {
      console.warn(`[CP Toolkit] Help unavailable for: "${toolName}"`);
    }
    return;
  }

  // Tool execution - CSP-COMPLIANT with PHASE 2 persistence
  const tool = await getToolMetadata(menuItemId);
  
  if (!tool) {
    console.error(`[CP Toolkit] Tool not found: "${menuItemId}"`);
    
    // Show helpful error message to user
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (toolName) => {
          alert(
            `CP Toolkit - Tool Not Found\n\n` +
            `The tool "${toolName}" could not be loaded.\n\n` +
            `This may happen if:\n` +
            `• The extension was just updated\n` +
            `• The service worker restarted\n\n` +
            `Try reloading the extension:\n` +
            `1. Open chrome://extensions\n` +
            `2. Click the refresh icon on CivicPlus Toolkit`
          );
        },
        args: [menuItemId]
      });
    } catch (alertErr) {
      console.error('[CP Toolkit] Could not show error alert:', alertErr);
    }
    
    return;
  }

  try {
    const toolPath = toolFilePath(tool);
    if (!toolPath) throw new Error(`"${tool.file}" isn't a valid file name for a private tool`);

    await injectCompanions(tab.id, tool.name);

    // Use external file injection (CSP-compliant)
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [toolPath],
      world: 'MAIN'
    });
    
    console.log(`[CP Toolkit] ✓ Executed: "${menuItemId}"`);
    
  } catch (err) {
    console.error(`[CP Toolkit] Execution failed for "${menuItemId}":`, err);
    
    // Provide user feedback on error
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (toolName, errorMsg) => {
          console.error(`[CP Toolkit] Tool execution failed: ${toolName}`, errorMsg);
          alert(
            `CP Toolkit Error\n\n` +
            `Failed to execute: ${toolName}\n\n` +
            `Error: ${errorMsg}\n\n` +
            `Check the console for more details.`
          );
        },
        args: [menuItemId, err.message]
      });
    } catch (alertErr) {
      console.error('[CP Toolkit] Could not show error alert:', alertErr);
    }
  }
});

// Initialize on install / startup
// onInstalled: Always force recreate (Chrome clears menus on install/update/reload)
// onStartup and every service worker start: build only if the menus aren't known
// to be complete. This is what repairs a half-built menu, or menus lost when the
// extension was turned off and on, without waiting for a reinstall.
chrome.runtime.onInstalled.addListener(() => initializeContextMenus(true));  // Force recreate
chrome.runtime.onStartup.addListener(() => initializeContextMenus(false));
initializeContextMenus(false);
