// CivicPlus Toolkit - automatic injection inventory
// This file is intentionally data-first. It backs detector-triggered script
// loading and keeps the manifest, docs, and service worker aligned.
(function(root) {
  'use strict';

  var LANES = Object.freeze({
    ADMIN: 'admin',
    LIVE_EDIT: 'live-edit',
    ALL_PAGES_CP_HOST_CSS: 'all-pages-cp-host-css',
    IDENTITY: 'identity',
    ON_DEMAND: 'on-demand'
  });

  var FRAME_TARGETS = Object.freeze({
    TOP: 'top',
    SELECTED_IMAGE_PICKER_FRAMES: 'selected-image-picker-frames',
    TOP_WITH_SERVICE_WORKER_FRAME_BRIDGE: 'top-with-service-worker-frame-bridge'
  });

  var WORLDS = Object.freeze({
    ISOLATED: 'ISOLATED',
    MAIN: 'MAIN'
  });

  var JQUERY = Object.freeze({
    NONE: 'none',
    REQUIRED: 'required',
    OPTIONAL: 'optional'
  });

  var TIMING_RISK = Object.freeze({
    LOW: 'low',
    MEDIUM: 'medium',
    HIGH: 'high',
    ORDER_CRITICAL: 'order-critical'
  });

  var CURRENT_STATIC_BOOTSTRAP = Object.freeze([
    'js/content/cp-dom-detector.js',
    'js/content/toolkit-activation-bootstrap.js'
  ]);

  var DOM_DETECTOR = Object.freeze({
    file: 'js/content/cp-dom-detector.js',
    world: WORLDS.ISOLATED,
    runAt: 'document_start',
    timeoutMs: 7000,
    targetLanes: [LANES.ADMIN, LANES.LIVE_EDIT, LANES.IDENTITY],
    notes: [
      'Bounded DOM-marker detector for Step 3 activation orchestration.',
      'Does not load jQuery or full toolkit files.',
      'All-pages CP-host CSS lane must be handled separately so it does not activate the full toolkit.'
    ]
  });

  var ACTIVATION_BOOTSTRAP = Object.freeze({
    file: 'js/content/toolkit-activation-bootstrap.js',
    world: WORLDS.ISOLATED,
    runAt: 'document_start',
    notes: [
      'Provides detect_if_cp_site compatibility only after detector activation.',
      'Sends lane-only activation messages; the service worker owns file selection.',
      'Image-picker frames request only remember-image-picker-state, not the full toolkit.'
    ]
  });

  function freezeSpec(spec) {
    if (Array.isArray(spec.files)) Object.freeze(spec.files);
    if (Array.isArray(spec.lanes)) Object.freeze(spec.lanes);
    if (Array.isArray(spec.dependsOn)) Object.freeze(spec.dependsOn);
    if (Array.isArray(spec.exactPaths)) Object.freeze(spec.exactPaths);
    if (Array.isArray(spec.pathPrefixes)) Object.freeze(spec.pathPrefixes);
    if (Array.isArray(spec.notes)) Object.freeze(spec.notes);
    return Object.freeze(spec);
  }

  function freezeList(list) {
    list.forEach(freezeSpec);
    return Object.freeze(list);
  }

  var ON_LOAD_INJECTION_ORDER = freezeList([
    {
      id: 'title-changer',
      kind: 'tool',
      files: ['js/tools/on-load/title-changer.js'],
      lanes: [LANES.ADMIN],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'keyboard-shortcuts',
      kind: 'tool',
      files: ['js/tools/on-load/keyboard-shortcuts.js'],
      lanes: [LANES.ADMIN, LANES.LIVE_EDIT],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW,
      notes: ['Keep existing double-init guard.']
    },
    {
      id: 'auto-dismiss-help-welcome',
      kind: 'tool',
      files: ['js/tools/on-load/auto-dismiss-help-welcome.js'],
      lanes: [LANES.ADMIN, LANES.LIVE_EDIT],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'advanced-styles-limits',
      kind: 'dependency',
      files: ['js/tools/on-load/helpers/advanced-styles-limits.js'],
      lanes: [LANES.ADMIN],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.ORDER_CRITICAL,
      notes: ['Must load before enforce-advanced-styles-text-limits and mini-ide.']
    },
    {
      id: 'enforce-advanced-styles-text-limits',
      kind: 'tool',
      files: ['js/tools/on-load/enforce-advanced-styles-text-limits.js'],
      lanes: [LANES.ADMIN],
      dependsOn: ['advanced-styles-limits'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'theme-manager-enhancer',
      kind: 'tool',
      files: ['js/tools/on-load/theme-manager-enhancer.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: [
        '/designcenter/themes/',
        '/designcenter/widgets/',
        '/designcenter/animations/'
      ],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.MEDIUM,
      notes: ['Late injection mainly risks visual flash.']
    },
    {
      id: 'theme-manager-skin-organizer',
      kind: 'tool',
      files: ['js/tools/on-load/theme-manager-skin-organizer.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: [
        '/designcenter/themes/index',
        '/admin/designcenter/themes/index'
      ],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.OPTIONAL,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'theme-manager-font-filter',
      kind: 'tool',
      files: ['js/tools/on-load/theme-manager-font-filter.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: [
        '/designcenter/themes/index',
        '/admin/designcenter/themes/index'
      ],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.OPTIONAL,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'widget-skin-custom-css-indicator',
      kind: 'tool',
      files: ['js/tools/on-load/widget-skin-custom-css-indicator.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: [
        '/designcenter/themes/index',
        '/admin/designcenter/themes/index'
      ],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.OPTIONAL,
      timingRisk: TIMING_RISK.LOW,
      notes: ['Injects MAIN-world helper file (widget-skin-custom-css-reader.js) to read DesignCenter.themeJSON; preserve helper relay.']
    },
    {
      id: 'widget-skin-default-override',
      kind: 'tool',
      files: ['js/tools/on-load/widget-skin-default-override.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: ['/designcenter/themes'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.MEDIUM,
      notes: ['Injects MAIN-world helper file for page DesignCenter access.']
    },
    {
      id: 'module-icons',
      kind: 'tool',
      files: ['js/tools/on-load/module-icons.js'],
      lanes: [LANES.ADMIN, LANES.LIVE_EDIT],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'cp-MultipleCategoryUpload',
      kind: 'tool',
      files: ['js/tools/on-load/cp-MultipleCategoryUpload.js'],
      lanes: [LANES.ADMIN],
      exactPaths: [
        '/admin/infoii.aspx',
        '/admin/graphiclinks.aspx',
        '/admin/quicklinks.aspx'
      ],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'cp-MultipleQuickLinks',
      kind: 'tool',
      files: ['js/tools/on-load/cp-MultipleQuickLinks.js'],
      lanes: [LANES.ADMIN],
      exactPaths: ['/admin/quicklinks.aspx'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'cp-InfoAdvancedImportExport',
      kind: 'tool',
      files: ['js/tools/on-load/cp-InfoAdvancedImportExport.js'],
      lanes: [LANES.ADMIN],
      exactPaths: ['/admin/infoii.aspx'],
      frameTarget: FRAME_TARGETS.TOP_WITH_SERVICE_WORKER_FRAME_BRIDGE,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.LOW,
      notes: ['Uses service worker frame bridge; do not blanket-inject every frame.']
    },
    {
      id: 'widget-skin-advanced-style-helper',
      kind: 'tool',
      files: ['js/tools/on-load/widget-skin-advanced-style-helper.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: ['/designcenter/themes/', '/designcenter/widgets/'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.MEDIUM,
      notes: ['Injects MAIN-world helper file; preserve helper relay.']
    },
    {
      id: 'graphic-link-advanced-style-helper',
      kind: 'tool',
      files: ['js/tools/on-load/graphic-link-advanced-style-helper.js'],
      lanes: [LANES.ADMIN],
      exactPaths: ['/admin/graphiclinks.aspx'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.MEDIUM,
      notes: ['Needs scan-existing behavior before later injection to avoid missing .insertFancy.']
    },
    {
      id: 'graphic-link-dark-preview',
      kind: 'tool',
      files: ['js/tools/on-load/graphic-link-dark-preview.js'],
      lanes: [LANES.ADMIN],
      exactPaths: ['/admin/graphiclinks.aspx'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW,
      notes: ['Button is placed after Import Item, which cp-ImportFancyButton adds; it re-checks briefly.']
    },
    {
      id: 'option-set-importer',
      kind: 'tool',
      files: ['js/tools/on-load/option-set-importer.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: ['/designcenter/widgets'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.LOW,
      notes: ['Widget Manager only; popup sends openOptionSetImporter message.']
    },
    {
      id: 'snippet-library',
      kind: 'dependency',
      files: [
        'js/shared/snippet-library-store.js',
        'js/shared/snippet-library-view.js'
      ],
      lanes: [LANES.ADMIN],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.ORDER_CRITICAL,
      notes: ['Must load before css-snippets.']
    },
    {
      id: 'css-snippets',
      kind: 'tool',
      files: ['js/tools/on-load/css-snippets.js'],
      lanes: [LANES.ADMIN],
      dependsOn: ['snippet-library'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.LOW,
      notes: ['Provides storage bridge used by MAIN-world on-demand tools.']
    },
    {
      id: 'mini-ide',
      kind: 'tool',
      files: ['js/tools/on-load/mini-ide.js'],
      lanes: [LANES.ADMIN],
      dependsOn: ['advanced-styles-limits', 'css-snippets'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.MEDIUM,
      notes: ['Runs only after centralized detector activation.']
    },
    {
      id: 'custom-css-deployer',
      kind: 'tool',
      files: ['js/tools/on-load/custom-css-deployer.js'],
      lanes: [LANES.ADMIN, LANES.ALL_PAGES_CP_HOST_CSS],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.MEDIUM,
      notes: ['All-pages lane should load only this minimal CSS applicator, not the full toolkit.']
    },
    {
      id: 'prevent-timeout',
      kind: 'tool',
      files: ['js/tools/on-load/prevent-timeout.js'],
      lanes: [LANES.ADMIN, LANES.LIVE_EDIT],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'graphic-link-autofill',
      kind: 'tool',
      files: ['js/tools/on-load/graphic-link-autofill.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: ['/admin/graphiclinks.aspx'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'quick-link-autofill',
      kind: 'tool',
      files: ['js/tools/on-load/quick-link-autofill.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: ['/admin/quicklinks.aspx'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'input-focus',
      kind: 'tool',
      files: ['js/tools/on-load/input-focus.js'],
      lanes: [LANES.ADMIN],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'xml-change-alerts',
      kind: 'tool',
      files: ['js/tools/on-load/xml-change-alerts.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: ['/admin/designcenter/layouts/modify'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'download-xml-css',
      kind: 'tool',
      files: ['js/tools/on-load/download-xml-css.js'],
      lanes: [LANES.ADMIN],
      exactPaths: ['/admin/designcenter/layouts'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'layout-manager-sorter',
      kind: 'tool',
      files: ['js/tools/on-load/layout-manager-sorter.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: [
        '/admin/designcenter/layouts',
        '/designcenter/layouts/'
      ],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.OPTIONAL,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'fancy-button-library',
      kind: 'dependency',
      files: ['js/shared/fancy-button-library.js'],
      lanes: [LANES.ADMIN],
      exactPaths: ['/admin/graphiclinks.aspx'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.ORDER_CRITICAL,
      notes: ['Must load before cp-ImportFancyButton.']
    },
    {
      id: 'cp-ImportFancyButton',
      kind: 'tool',
      files: ['js/tools/on-load/cp-ImportFancyButton.js'],
      lanes: [LANES.ADMIN],
      exactPaths: ['/admin/graphiclinks.aspx'],
      dependsOn: ['fancy-button-library'],
      frameTarget: FRAME_TARGETS.TOP_WITH_SERVICE_WORKER_FRAME_BRIDGE,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW,
      notes: ['Uses service worker frame bridge for upload/folder frames.']
    },
    {
      id: 'remember-image-picker-state',
      kind: 'tool',
      files: ['js/tools/on-load/remember-image-picker-state.js'],
      lanes: [LANES.ADMIN],
      frameTarget: FRAME_TARGETS.SELECTED_IMAGE_PICKER_FRAMES,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.OPTIONAL,
      timingRisk: TIMING_RISK.HIGH,
      notes: ['Must run in selected image-picker frames, not top-frame only.']
    },
    {
      id: 'fix-copied-skin-references',
      kind: 'tool',
      files: ['js/tools/on-load/fix-copied-skin-references.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: ['/designcenter/themes/'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.MEDIUM,
      notes: ['Injects MAIN-world helper file; preserve helper order.']
    },
    {
      id: 'adfs',
      kind: 'tool',
      files: ['js/tools/on-load/adfs.js'],
      lanes: [LANES.IDENTITY],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.HIGH,
      notes: ['Static identity/SAML lane; intentionally does not depend on detector or jQuery.']
    },
    {
      id: 'cp-MultipleInfoAdvancedItems',
      kind: 'tool',
      files: ['js/tools/on-load/cp-MultipleInfoAdvancedItems.js'],
      lanes: [LANES.ADMIN],
      exactPaths: ['/admin/infoii.aspx'],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.REQUIRED,
      timingRisk: TIMING_RISK.LOW
    },
    {
      id: 'redesign-manager-skin-sorter',
      kind: 'tool',
      files: ['js/tools/on-load/redesign-manager-skin-sorter.js'],
      lanes: [LANES.ADMIN],
      pathPrefixes: [
        '/designcenter/redesignmanager/index',
        '/admin/designcenter/redesignmanager/index'
      ],
      frameTarget: FRAME_TARGETS.TOP,
      world: WORLDS.ISOLATED,
      jquery: JQUERY.NONE,
      timingRisk: TIMING_RISK.LOW
    }
  ]);

  function flattenFiles(entries) {
    var files = [];
    entries.forEach(function(entry) {
      entry.files.forEach(function(file) {
        files.push(file);
      });
    });
    return files;
  }

  function getPathname(url) {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch (err) {
      return '';
    }
  }

  function entryMatchesUrl(entry, url) {
    if (!entry.exactPaths && !entry.pathPrefixes) return true;
    var pathname = getPathname(url);
    if (!pathname) return true;
    if (entry.exactPaths && entry.exactPaths.indexOf(pathname) !== -1) return true;
    return !!(entry.pathPrefixes && entry.pathPrefixes.some(function(prefix) {
      return pathname.indexOf(prefix) === 0;
    }));
  }

  function getEntriesForLane(lane, url) {
    return ON_LOAD_INJECTION_ORDER.filter(function(entry) {
      return entry.lanes.indexOf(lane) !== -1 && entryMatchesUrl(entry, url);
    });
  }

  function getFilesForLane(lane, options) {
    var includeJquery = !!(options && options.includeJquery);
    var files = includeJquery ? ['js/external/jquery-3.3.1.min.js'] : [];
    return files.concat(flattenFiles(getEntriesForLane(lane, options && options.url)));
  }

  root.CPToolkitInjectionRegistry = Object.freeze({
    version: '2026-07-22',
    lanes: LANES,
    frameTargets: FRAME_TARGETS,
    worlds: WORLDS,
    jquery: JQUERY,
    timingRisk: TIMING_RISK,
    detector: DOM_DETECTOR,
    activationBootstrap: ACTIVATION_BOOTSTRAP,
    currentStaticBootstrap: CURRENT_STATIC_BOOTSTRAP,
    onLoad: ON_LOAD_INJECTION_ORDER,
    entryMatchesUrl: entryMatchesUrl,
    getEntriesForLane: getEntriesForLane,
    getFilesForLane: getFilesForLane,
    onDemandSource: 'data/on-demand-tools.json',
    onLoadSettingsSource: 'data/on-load-tools.json'
  });
})(self);
