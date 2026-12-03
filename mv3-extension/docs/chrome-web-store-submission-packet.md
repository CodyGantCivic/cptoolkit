# Chrome Web Store Submission Packet

Last updated: 2026-12-03

Purpose: keep the upload/review notes for the MV3 Web Store readiness submission in the repo.

## Package

- Extension name: `CivicPlus Internal Toolkit`
- Submission version: `1.3.2` (patch on top of `1.3.1`; last shipped version before the 1.2.x line: `1.1.71`)
- Source folder: `mv3-extension`
- Local unpacked test folder: the same `mv3-extension` source folder
- Production build folder: none; the Store package is assembled directly from the tested source tree
- Upload artifact: `mv3-extension/dist/civicplus-internal-toolkit-1.3.2.zip`
- Verified size: 2,311,665 bytes
- Verified runtime file count: 211
- SHA-256: `83E9EE9E0AC1727FF90EB38E236E030A419AD034F72E3C0A7E1DD62E850A27C1`
- Privacy policy URL: `https://cp-vlasak.github.io/cptoolkit/privacy.html`
- Submission type: update to the existing Chrome Web Store item. Compared with 1.1.71, the 1.2.x line adds one permission, `declarativeContent` (green toolbar dot on CivicPlus-looking pages); 1.3.2 adds no permissions or manifest changes beyond the version number. The justification is in the permissions section below.

## Single Purpose

CivicPlus employee-only toolkit that adds approved workflow helpers to CivicPlus CMS, Design Center, Live Edit, identity, and trusted customer vanity-domain admin/editor pages.

## Remote Code Declaration

Select: no remote code execution.

Notes:

- Extension scripts are bundled local files.
- The MV3 activation pipeline selects fixed local files from `js/background/toolkit-injection-registry.js`.
- On-demand tools are injected by the service worker using fixed files from `data/on-demand-tools.json`.
- Some tools can copy or write customer-site HTML/CSS snippets that contain external URLs, but those are site content outputs, not extension-loaded remote code.

## Permission Justifications

- `storage`: stores toolkit settings, saved snippets, saved skins/buttons, trusted vanity origins, and user workflow preferences locally in Chrome.
- `contextMenus`: provides employee-invoked on-demand tools from the browser context menu.
- `scripting`: injects bundled toolkit scripts only after CivicPlus CMS/Live Edit/identity detection or a user action.
- `alarms`: runs the session-timeout check reliably in background tabs without relying on throttled page timers.
- `webNavigation`: locates specific CMS iframe targets for image picker and upload workflows that require frame-aware behavior. It also reports the URL of top-level navigations so the toolbar popup can offer to approve a vanity domain whose address looks like a CivicPlus admin path (`/admin`, `/designcenter`); no script is injected and no page content is read for this.
- `activeTab`: lets the popup inspect the current tab after a user gesture, especially before requesting an exact-origin vanity-domain permission.
- `declarativeContent`: lets Chrome itself match a short list of CivicPlus-specific page markers (for example the admin header and Live Edit toolbar) and show a green dot on the toolbar icon. Chrome performs the match; no extension code runs on the page and no page content is read or transmitted. The dot only hints that the user can open the popup and choose whether to trust the site.
- Required host permissions: limited to enumerated CivicPlus-owned platform and QA hosts so the detector/bootstrap can run on known CivicPlus surfaces.
- Optional host permissions: `https://*/*` is used only to request the current exact customer vanity origin after the user clicks Trust in the toolbar popup and approves Chrome's own permission prompt. The popup may open automatically for an admin-looking URL, but it never grants access by itself, and nothing runs on the site until the user approves.

## Web Accessible Resources Justification

Web-accessible resources are limited to assets that activated tools must load into CMS pages.

- CP platform hosts can access bundled JSON, images, helper scripts, social assets, custom CSS, and Font Awesome assets needed by activated tools.
- Trusted vanity domains can access selected JSON/images/helper scripts through a dynamic HTTPS entry after origin trust.
- Font Awesome CSS/fonts are listed in a separate static HTTPS entry because the stylesheet loads fonts by relative URL on activated vanity pages.
- On-demand tool scripts are not web-accessible; they are injected by the service worker.

## Privacy Practices Draft

Recommended disclosure: no sale or transfer of user data. Data is stored locally in Chrome extension storage for employee workflow preferences and reusable snippets/skins/buttons. The extension does not send browsing data or saved toolkit data to CivicPlus or third-party analytics.

Public policy page: `https://cp-vlasak.github.io/cptoolkit/privacy.html`

If the dashboard asks for data categories, review carefully with the final privacy owner. The working assumption is local extension storage only, not external collection.

## Upload Checklist

1. Confirm local QA by loading the source-of-truth `mv3-extension` folder unpacked.
2. Run release checks and guardrails.
3. Create `mv3-extension/dist/civicplus-internal-toolkit-1.3.2.zip` directly from the tested source tree, including only `manifest.json`, `css/`, `data/`, `html/`, `images/`, `js/`, and `socials/`.
4. Verify `manifest.json` is at the ZIP root, the packaged version is `1.3.2`, and every packaged file matches the source tree.
5. Upload the ZIP in Chrome Developer Dashboard.
6. Review Package, Store Listing, Privacy Practices, and Distribution tabs.
7. Submit for review.

The artifact above was assembled and byte-compared against the source tree on 2026-12-03. If any runtime source file changes during acceptance testing, rebuild the ZIP and replace the size, file count, and SHA-256 recorded here.

Version 1.3.2 is a patch on top of 1.3.1: (1) a new on-load tool, Graphic Link Dark Preview (`js/tools/on-load/graphic-link-dark-preview.js`, registered in `js/background/toolkit-injection-registry.js` for `/admin/graphiclinks.aspx` and in `data/on-load-tools.json`), adds a button that darkens the link rows on the Graphic Links list; it makes no network request and stores nothing; (2) the Apply Figma Styles on-demand tool (`js/tools/on-demand/apply-figma-styles.js`) applies secondary navigation level colors and underlines, with a rebuilt dialog and results summary (PR #40). No permissions or manifest fields changed apart from the version number in `manifest.json`, which is also in the `js/background/service-worker.js` header, plus the new changelog entry. The runtime file list adds one file (the tool script) to the 1.3.1 list. The manifest-scope guardrail check could not run locally because Node is not installed (it passes in CI). Local unpacked acceptance testing for 1.3.2 is pending with the release owner; do not upload until it passes.

Version 1.3.1 is a patch on top of 1.3.0: (1) a new on-demand tool, Map Default Widget Skins (`js/tools/on-demand/map-default-widget-skins.js`, registered in `data/on-demand-tools.json`), lists content containers with Default Widget Skin dropdowns and saves the changed ones to the theme; (2) Setup Defaults V2 (`js/tools/on-demand/setupDefaultsV2.js`) sets the Default Widget Skin on more containers, handles containers that have a Wrapper and an Inner, and turns on menu hover underlines; (3) `js/background/context-menus.js` now detects an incomplete right-click menu build and rebuilds it, using `chrome.storage.session` (the `storage` permission already declared). No permissions or manifest fields changed apart from the version number in `manifest.json`, which is also in the `js/background/service-worker.js` header, plus the new changelog entry. The runtime file list adds one file (the tool script) to the 1.3.0 list. The manifest-scope guardrail check could not run here because Node is not installed. Local unpacked acceptance testing for 1.3.1 is pending with the release owner; do not upload until it passes.

Version 1.3.0 is a feature release on top of 1.2.2: (1) a new on-demand tool, Facebook Feed Generator (`js/tools/on-demand/facebook-feed-generator.js`, registered in `data/on-demand-tools.json`), builds an iframe, style and resize script for a Facebook Page and copies them to the clipboard for pasting into a Custom HTML widget; the extension itself makes no network request to Facebook and the iframe host `www.facebook.com` was added to the emitted-snippet allowlist in `scripts/security-guardrails.sh` and `docs/external-dependencies.md`; (2) the 14 Design System fancy buttons were added as built-ins in `data/fancy-button-library.json` with 17 SVGs under `images/templates/design-system/`; (3) bulk delete of saved buttons in the Import Fancy Button modal and on the Button Library page; (4) Apply Saved Skin lets the user choose which components to apply; (5) fixes to how an imported fancy button's selectors are written (hover selectors were cut in half) and to the Fancy Button Builder's selector status badge. No permissions or manifest fields changed apart from the version number in `manifest.json`, which is also in the `js/background/service-worker.js` header, plus the new changelog entry. The runtime file list adds 18 files (the tool script and the 17 SVGs) to the 1.2.2 list. The manifest-scope guardrail check could not run here because Node is not installed; the other five guardrail checks pass. Local unpacked acceptance testing for 1.3.0 is pending with the release owner; do not upload until it passes.

Version 1.2.2 is a patch on top of 1.2.1 with three changes: (1) the Setup Mega Menu on-demand tool is registered again in `data/on-demand-tools.json` and its script was reworked (one dialog for the skin and column count; it reads each menu's current settings from the page and reports problems); (2) the skin copy screens use polling and shorter completion timings instead of fixed waits (`skin-operation-overlay-helper.js`, `fix-copied-skin-references-helper.js`, `copy-multiple-skins.js`); (3) the Calendar Wrapper miscellaneous styles on the four grid calendar skin defaults (Calendar Grid Default, Boxes, Colored, Rounded Weekdays) in `data/saved-skins.json` were revised (equal-width day columns, a flex `.calendarInnerWrapper` when the widget has media on the left or right, and `flex: 1` on the media text blocks). No permissions or manifest fields changed apart from the version number in `manifest.json`, which is also in the `js/background/service-worker.js` header, plus the new changelog entry. The runtime file list is identical to 1.2.1. Local unpacked acceptance testing for 1.2.2 was done by the release owner on 2026-11-12.

Version 1.2.1 is a bugfix patch on top of 1.2.0: (1) the View All visited-state background on the Calendar and News Flash skin defaults was red and is now gray (`#757575`); (2) Multiple Category Upload no longer lets Submit be clicked twice while categories are saving; (3) the CSS editor no longer shows `PH0` for a skin class inside `:has()`/`:not()`; (4) an unsaved skin's temporary ID (`-1`, `-2`, ...) is no longer written into CSS, snippets or copied selectors, and leftover `.skin-N` text is repaired to the real ID when a saved skin is opened. The 1.2.0 package that was submitted first had SHA-256 `AB101DA3D279FB6E0DA79782FDFE15D51E8F5044BAE92A1F25FACD548A75C0BA`. Local unpacked acceptance testing for 1.2.1 is pending with the release owner; do not upload until it passes. Rollback checkpoint for the 1.1.6 release: `pre-v1.1.6-2026-07-27`.

## Manual QA Still Worth Doing Before Clicking Submit

- Known CP admin host activates toolkit normally.
- Known CP public Live Edit activates toolkit only when editor chrome is present.
- Trusted vanity Admin/DesignCenter and public Live Edit activate after the trust flow.
- Unknown non-CP page stays inactive and does not show extension errors.
- Theme Manager, Widget Manager, Graphic Links, snippet library, and Fancy Button library load without console regressions.
- Context-menu on-demand tools still appear and run on matching pages.
- Prevent-timeout has no extension errors after a two-minute alarm cycle with several CP tabs open.
- New in 1.2.0: the green dot appears on CivicPlus-looking pages; the Copy selector menu (media queries, row prefixes) works; the Skin Manager lists the new News Flash, Footer and Utilities defaults first; a View All button on a Calendar or News Flash default skin stays gray after it has been visited (1.2.1); in a skin's Advanced Styles, typing `:has(.widget.skin1)` shows the skin class (not `PH0`) and an unsaved skin never gets `.skin-2` written in (1.2.1); the Rectangular arrow snippet shows in the flyout for a news skin's Footer.
