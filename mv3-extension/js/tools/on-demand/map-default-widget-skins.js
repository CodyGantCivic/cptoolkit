/**
 * Map Default Widget Skins
 * On-Demand Tool for CivicPlus Internal Toolkit
 *
 * One modal for the whole theme: every content container is listed in the
 * left column with a skin dropdown in the right column. Saving sets the
 * "Default Widget Skin" of each container you changed, then saves the theme.
 * Containers with no skin set stay blank and are highlighted in red.
 *
 * Runs in the MAIN world on the Theme Manager page (needs DesignCenter).
 */
(function() {
  'use strict';

  var OVERLAY_ID = 'cp-dws-overlay';
  var STYLE_ID = 'cp-dws-style';

  // Containers that always hold widgets. Used only to work out which container
  // "type" in the theme data means "holds widgets", so structural containers
  // (which cannot take a skin) are left out of the list.
  var KNOWN_CONTENT_CONTAINERS = [
    'megaMenu', 'featureColumn', 'moduleContent', 'gbsTS', 'socialsTS',
    'footerTS', 'poweredByTS', 'sidebarContainer1TS', 'sidebarContainer2TS',
    'contentTS'
  ];

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getSkins() {
    var skins = (DesignCenter.themeJSON.WidgetSkins || []).filter(function(s) {
      return s && s.Name && s.WidgetSkinID != null && s.Components;
    });
    return skins.slice().sort(function(a, b) {
      return String(a.Name).toLowerCase() < String(b.Name).toLowerCase() ? -1 : 1;
    });
  }

  // Group the theme's container styles by container. A container that has had
  // a Wrapper added has two entries sharing one container ID, told apart by
  // WrapperDepth (0 = Wrapper, 1 = Inner). Only the Wrapper has the Default
  // Widget Skin setting, so that is the entry that is read and updated.
  function getContainers(skins) {
    var structure = (DesignCenter.structureJSON && DesignCenter.structureJSON.ContentContainers) || [];
    var byId = {};
    structure.forEach(function(c) { byId[String(c.ContentContainerID)] = c; });

    var groups = {};
    var order = [];
    (DesignCenter.themeJSON.ContainerStyles || []).forEach(function(item) {
      if (!item || item.ContentContainerID == null || !('DefaultWidgetSkinID' in item)) return;
      var id = String(item.ContentContainerID);
      if (!groups[id]) {
        var info = byId[id];
        groups[id] = {
          id: id,
          name: (info && info.ExternalID) || id,
          type: info ? info.ContentContainerType : undefined,
          entries: []
        };
        order.push(id);
      }
      groups[id].entries.push(item);
    });

    var skinIds = {};
    skins.forEach(function(s) { skinIds[String(s.WidgetSkinID)] = true; });

    var list = order.map(function(id) { return groups[id]; });

    // Work out which container type(s) hold widgets from the known ones.
    var contentTypes = {};
    var haveTypes = false;
    list.forEach(function(g) {
      if (KNOWN_CONTENT_CONTAINERS.indexOf(g.name) !== -1 && g.type !== undefined) {
        contentTypes[String(g.type)] = true;
        haveTypes = true;
      }
    });

    list.forEach(function(g) {
      g.skinEntries = g.entries.filter(function(e) { return !e.WrapperDepth; });
      if (!g.skinEntries.length) g.skinEntries = g.entries;
      var current = '';
      g.skinEntries.forEach(function(e) {
        var v = e.DefaultWidgetSkinID;
        if (!current && v && skinIds[String(v)]) current = String(v);
      });
      g.currentValue = current;
      var hasAnySkin = g.skinEntries.some(function(e) { return !!e.DefaultWidgetSkinID; });
      g.likelyContent = !haveTypes || hasAnySkin ||
        (g.type !== undefined && !!contentTypes[String(g.type)]);
    });

    list = list.filter(function(g) { return g.likelyContent; });
    list.sort(function(a, b) {
      return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
    });
    return list;
  }

  function buildRows(containers, skins) {
    var options = '<option value="">— Not set —</option>' + skins.map(function(s) {
      return '<option value="' + escapeHtml(s.WidgetSkinID) + '">' + escapeHtml(s.Name) + '</option>';
    }).join('');

    return containers.map(function(g, i) {
      return '<div class="dws-row" data-index="' + i + '">' +
        '<div class="dws-row-info">' +
          '<label class="dws-row-name" for="dws-select-' + i + '">' + escapeHtml(g.name) + '</label>' +
        '</div>' +
        '<div class="dws-row-arrow" aria-hidden="true">&rarr;</div>' +
        '<div class="dws-row-target">' +
          '<select class="dws-select" id="dws-select-' + i + '" data-initial="' + escapeHtml(g.currentValue) + '">' + options + '</select>' +
          '<span class="dws-missing-tag">Missing</span>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent =
      '#' + OVERLAY_ID + ' {' +
        'position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 2147483647;' +
        'background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center;' +
        'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;' +
      '}' +
      '.dws-modal { background: #fff; border-radius: 8px; width: 720px; max-width: 90vw; max-height: 90vh;' +
        'display: flex; flex-direction: column; box-shadow: 0 10px 40px rgba(0,0,0,0.3); }' +
      '.dws-header { padding: 16px 20px; border-bottom: 1px solid #e0e0e0; display: flex; align-items: center; justify-content: space-between; }' +
      '.dws-header h3 { margin: 0; font-size: 18px; font-weight: 600; color: #333; }' +
      '.dws-close { background: none; border: none; font-size: 24px; cursor: pointer; color: #666; padding: 0 4px; line-height: 1; }' +
      '.dws-close:hover { color: #333; }' +
      '.dws-body { padding: 20px; overflow-y: auto; flex: 1; }' +
      '.dws-intro { font-size: 13px; color: #555; margin: 0 0 12px; line-height: 1.4; }' +
      '.dws-bar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; gap: 12px; }' +
      '.dws-summary { font-size: 13px; color: #666; font-weight: 500; }' +
      '.dws-summary .dws-missing-count { color: #c62828; font-weight: 600; }' +
      '.dws-rows { display: flex; flex-direction: column; gap: 6px; }' +
      '.dws-colhead { display: flex; gap: 12px; padding: 0 14px 4px; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #888; }' +
      '.dws-colhead span:first-child { flex: 1; }' +
      '.dws-colhead span:last-child { width: 260px; }' +
      '.dws-row { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border: 1px solid #e0e0e0; border-radius: 6px; background: #fafafa; }' +
      '.dws-row.dws-is-missing { border-color: #c62828; background: #fff5f5; }' +
      '.dws-row.dws-saved { border-color: #4CAF50; background: #f1f8e9; }' +
      '.dws-row-info { flex: 1; min-width: 0; }' +
      '.dws-row-name { font-size: 14px; font-weight: 500; color: #333; word-break: break-word; }' +
      '.dws-row-arrow { font-size: 18px; color: #aaa; flex-shrink: 0; }' +
      '.dws-row-target { flex-shrink: 0; width: 260px; display: flex; align-items: center; gap: 8px; }' +
      '.dws-select { flex: 1; min-width: 0; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px; font-size: 13px; background: #fff; color: #333; cursor: pointer; }' +
      '.dws-select:focus { border-color: #af282f; outline: none; }' +
      '.dws-row.dws-is-missing .dws-select { border-color: #c62828; box-shadow: 0 0 0 1px #c62828; }' +
      '.dws-missing-tag { display: none; font-size: 11px; font-weight: 600; color: #fff; background: #c62828; border-radius: 3px; padding: 2px 6px; flex-shrink: 0; }' +
      '.dws-row.dws-is-missing .dws-missing-tag { display: inline-block; }' +
      '.dws-empty { text-align: center; padding: 40px 20px; color: #888; font-size: 14px; }' +
      '.dws-footer { padding: 16px 20px; border-top: 1px solid #e0e0e0; display: flex; align-items: center; gap: 8px; }' +
      '.dws-status { flex: 1; font-size: 13px; color: #666; }' +
      '.dws-status.success { color: #2e7d32; }' +
      '.dws-status.error { color: #c62828; }' +
      '.dws-cancel { padding: 10px 20px; border: none; border-radius: 4px; font-size: 14px; font-weight: 500; cursor: pointer; background: #e0e0e0; color: #333; line-height: normal; }' +
      '.dws-cancel:hover { background: #d0d0d0; }' +
      '.dws-save { padding: 10px 20px; border: none; border-radius: 4px; font-size: 14px; font-weight: 500; cursor: pointer; background: #af282f; color: #fff; line-height: normal; }' +
      '.dws-save:hover { background: #c42f37; }' +
      '.dws-save:disabled { opacity: 0.5; cursor: not-allowed; }';
    document.head.appendChild(style);
  }

  function afterSave(done) {
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      setTimeout(done, 300);
    }
    if (window.jQuery) window.jQuery(document).one('ajaxStop', finish);
    setTimeout(finish, 8000);
  }

  function showModal() {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON) {
      alert('This tool must be run on the Theme Manager page.');
      return;
    }
    if (document.getElementById(OVERLAY_ID)) return;

    var skins = getSkins();
    var containers = getContainers(skins);

    var overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Map Default Widget Skins');

    var body;
    if (!containers.length) {
      body = '<div class="dws-empty">No containers with a Default Widget Skin setting were found in this theme.</div>';
    } else {
      body =
        '<p class="dws-intro">Pick the default widget skin for each container. Containers with no skin set are highlighted in red. Only the containers you change are updated when you save.</p>' +
        '<div class="dws-bar">' +
          '<div class="dws-summary" aria-live="polite"></div>' +
        '</div>' +
        '<div class="dws-colhead"><span>Container</span><span>Default widget skin</span></div>' +
        '<div class="dws-rows">' + buildRows(containers, skins) + '</div>';
    }

    overlay.innerHTML =
      '<div class="dws-modal">' +
        '<div class="dws-header"><h3>Map Default Widget Skins</h3><button class="dws-close" aria-label="Close">&times;</button></div>' +
        '<div class="dws-body">' + body + '</div>' +
        '<div class="dws-footer">' +
          '<div class="dws-status" role="status"></div>' +
          '<button class="dws-cancel">Cancel</button>' +
          '<button class="dws-save"' + (containers.length ? '' : ' disabled') + '>Save</button>' +
        '</div>' +
      '</div>';

    addStyles();
    document.body.appendChild(overlay);

    var status = overlay.querySelector('.dws-status');
    var saveBtn = overlay.querySelector('.dws-save');

    function closeModal() {
      document.removeEventListener('keydown', onKey);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
    function onKey(e) { if (e.key === 'Escape') closeModal(); }
    document.addEventListener('keydown', onKey);
    overlay.querySelector('.dws-close').addEventListener('click', closeModal);
    overlay.querySelector('.dws-cancel').addEventListener('click', closeModal);

    var rows = Array.prototype.slice.call(overlay.querySelectorAll('.dws-row'));

    // Preselect each container's current skin.
    rows.forEach(function(row) {
      var sel = row.querySelector('.dws-select');
      sel.value = sel.getAttribute('data-initial');
    });

    function refresh() {
      var visible = rows.length;
      var missing = 0;
      rows.forEach(function(row) {
        var sel = row.querySelector('.dws-select');
        var isMissing = sel.value === '';
        row.classList.toggle('dws-is-missing', isMissing);
        if (isMissing) missing++;
      });
      var summary = overlay.querySelector('.dws-summary');
      if (summary) {
        summary.innerHTML = (visible - missing) + ' of ' + visible + ' set' +
          (missing ? ' — <span class="dws-missing-count">' + missing + ' missing</span>' : '');
      }
    }

    rows.forEach(function(row) {
      row.querySelector('.dws-select').addEventListener('change', refresh);
    });
    refresh();

    saveBtn.addEventListener('click', function() {
      var changes = [];
      rows.forEach(function(row) {
        var sel = row.querySelector('.dws-select');
        if (sel.value !== sel.getAttribute('data-initial')) {
          changes.push({ group: containers[parseInt(row.getAttribute('data-index'), 10)], value: sel.value, row: row });
        }
      });

      if (!changes.length) {
        status.className = 'dws-status';
        status.textContent = 'Nothing to save: no container was changed.';
        return;
      }

      var modified = DesignCenter.recordStatus && DesignCenter.recordStatus.Modified;
      changes.forEach(function(change) {
        var skinId = change.value === '' ? 0 : parseInt(change.value, 10);
        change.group.skinEntries.forEach(function(entry) {
          entry.DefaultWidgetSkinID = skinId;
          if (modified !== undefined) entry.RecordStatus = modified;
        });
        change.row.classList.add('dws-saved');
      });

      saveBtn.disabled = true;
      var summary = 'Updated ' + changes.length + ' container' + (changes.length === 1 ? '' : 's');

      if (typeof saveTheme !== 'function') {
        status.className = 'dws-status error';
        status.textContent = summary + ', but the theme could not be saved automatically. Save the theme before leaving this page.';
        return;
      }

      status.className = 'dws-status success';
      status.textContent = summary + '. Saving the theme...';
      saveTheme();
      afterSave(function() {
        status.textContent = summary + ' and saved. Refreshing the page...';
        if (window.cpToolkitDwsNoReload) return;
        setTimeout(function() { window.location.reload(); }, 800);
      });
    });
  }

  showModal();
})();
