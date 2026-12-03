/**
 * Apply Module Colors from Figma JSON
 *
 * This tool allows you to upload a Figma JSON export and automatically:
 * - Populate Module_Color1..13 from Rectangle 7..19
 * - Apply Table BACKGROUND styles from specific rectangles (via DesignCenter.themeJSON.SiteStyles):
 *   - Rectangle 28 → Table Header Cells (column, row, alternate rows) BackgroundColor
 *   - Rectangle 33 → Table Wrapper BackgroundColor
 *   - Rectangle 37 → Table Cells (alternate rows) BackgroundColor
 * - Apply Table BORDER styles from specific rectangles:
 *   - Rectangle 28 → Table Header Cells (column, row, alternate rows) BorderColor, BorderWidth, BorderStyle
 * - Apply TEXT/FONT styles from Figma text style nodes (FRAME nodes with TEXT children):
 *   - "headline" → Headline (h1) FontColor, FontFamily, FontSize
 *   - "subhead-1" → Subhead 1 (h2) FontColor, FontFamily, FontSize
 *   - "subhead-2" → Subhead 2 (h3) FontColor, FontFamily, FontSize
 *   - "normal-text" → Normal Text (body) FontColor, FontFamily, FontSize
 *   - "link" → Link (a:link) and Breadcrumb Links FontColor, FontFamily, FontSize
 *   - "one" → Table Header Cells (column, row, alternate rows) FontColor only
 * - Apply SIDEBAR CONTAINER styles from rectangles (via DesignCenter.themeJSON.ContainerStyles):
 *   - Rectangle 53 → .siteSidebar ContainerStyle BackgroundColor
 * - Apply MAIN NAV styles from Figma text nodes (via DesignCenter.themeJSON.MenuStyles):
 *   - "nav-item" → MainMainItem FontColor, FontFamily, FontSize
 * - Apply SECONDARY NAV styles from rectangles (via DesignCenter.themeJSON.MenuStyles):
 *   - Rectangle 54 → SecondaryMainItem HoverBg + SecondaryMenuItem1 Bg
 *   - Rectangle 57 → SecondaryMenuItem1 HoverBg + SecondaryMenuItem2 Bg
 *   - Rectangle 61 → SecondaryMenuItem2 HoverBg + SecondaryMenuItem3 Bg
 *   - Rectangle 67 → SecondaryMenuItem3 HoverBg
 *   - "sub-navigation-links" → Secondary nav font color + family
 *   - "secondary-nav-states" (component-based designs only) → each level's own
 *     Background/HoverBackground/FontColor/HoverFontColor/NormalUnderline/HoverUnderline,
 *     overriding the rectangle hover pattern and the single sub-navigation-links font color
 *
 * SiteStyles Index Reference:
 *   1  = .pageStyles p (Normal Text)
 *   2  = .headline, .pageStyles h1 (Headline)
 *   3  = .subhead1, .pageStyles h2 (Subhead 1)
 *   4  = .subhead2, .pageStyles h3 (Subhead 2)
 *   18 = a:link (Link)
 *   9  = table (Table Wrapper)
 *   10 = td (Table Cells)
 *   11 = thead th (Table Header Cells - column)
 *   12 = tbody th (Table Header Cells - row)
 *   13 = .alt > td, .alt > th (Table Cells alternate)
 *   14 = .alt > th (Table Header Cells alternate rows)
 *   15 = table > caption (Table Caption)
 *
 * MenuStyles Index Reference:
 *   Main Navigation:
 *   0  = MainWrapper (main nav wrapper)
 *   1  = MainMainItem (Main Item default) - gets font styles from Figma
 *   2  = MainMenuWrapper (menu wrapper)
 *   3  = MainMenuItem (dropdown menu item)
 *   4  = MainSubMenuIndicator (sub-menu indicators)
 *   5  = MegaMenuWrapper (mega menu wrapper)
 *   6  = MegaMenuColumnSeparator (mega menu column separator)
 *
 *   Secondary Navigation:
 *   7  = SecondaryWrapper (siteSidebar background)
 *   8  = SecondaryMainItem (Main Style) - gets font colors from Figma
 *   10 = SecondaryMenuItem (Main Menu Item) - colors CLEARED (no bg/font)
 *   14 = SecondaryMenuItem1 (Level 1)
 *   16 = SecondaryMenuItem2 (Level 2)
 *   18 = SecondaryMenuItem3 (Level 3)
 *
 * @requires Theme Manager page (/DesignCenter/Themes/)
 */
(function() {
  'use strict';

  const TOOL_NAME = '[CP Toolkit] Apply Figma Styles';
  const OVERLAY_ID = 'cp-toolkit-apply-figma-styles-overlay';
  const STORAGE_KEY = 'cp-toolkit-figma-styles-warnings';

  // ==================== TOAST NOTIFICATION ====================
  function showToast(message, type = 'warning') {
    const toast = document.createElement('div');
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 2147483647;
      background: ${type === 'error' ? '#d32f2f' : type === 'success' ? '#388e3c' : '#f57c00'};
      color: #fff;
      padding: 16px 24px;
      border-radius: 6px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.3);
      font-family: Arial, Helvetica, sans-serif;
      font-size: 14px;
      max-width: 400px;
      line-height: 1.5;
      cursor: pointer;
    `;
    toast.innerHTML = message;
    toast.title = 'Click to dismiss';
    toast.addEventListener('click', () => toast.remove());
    document.body.appendChild(toast);

    // Auto-dismiss after 10 seconds
    setTimeout(() => toast.remove(), 10000);
  }

  // Check for stored warnings from previous session (shown after refresh)
  const storedWarnings = sessionStorage.getItem(STORAGE_KEY);
  if (storedWarnings) {
    sessionStorage.removeItem(STORAGE_KEY);
    try {
      const warnings = JSON.parse(storedWarnings);
      if (warnings.length > 0) {
        const warningList = warnings.map(w => `• ${w}`).join('<br>');
        showToast(`<strong>Apply Figma Styles</strong><br>The following items were not found in the Figma file:<br>${warningList}`, 'warning');
      }
    } catch (e) {
      console.error(TOOL_NAME, 'Failed to parse stored warnings:', e);
    }
  }

  // Prevent duplicate overlays
  if (document.getElementById(OVERLAY_ID)) {
    const existing = document.getElementById(OVERLAY_ID);
    existing.style.display = existing.style.display === 'none' ? 'flex' : 'none';
    return;
  }

  // ==================== TABLE STYLE MAPPINGS ====================
  // Maps rectangle numbers to SiteStyles array indices for BACKGROUND COLOR
  // SiteStyles Map:
  //   9  = table (Table Wrapper)
  //   10 = td (Table Cells)
  //   11 = thead th (Table Header Cells - column)
  //   12 = tbody th (Table Header Cells - row)
  //   13 = .alt > td, .alt > th (Table Cells alternate)
  //   14 = .alt > th (Table Header Cells alternate rows)
  //   15 = table > caption (Table Caption)
  const TABLE_STYLE_MAPPINGS = [
    {
      rectangle: 28,
      targets: [
        { siteStyleIndex: 11, name: 'Table Header Cells (column)' },
        { siteStyleIndex: 12, name: 'Table Header Cells (row)' },
        { siteStyleIndex: 14, name: 'Table Header Cells (alternate rows)' }
      ]
    },
    {
      rectangle: 33,
      targets: [
        { siteStyleIndex: 9, name: 'Table Wrapper' }
      ]
    },
    {
      rectangle: 37,
      targets: [
        { siteStyleIndex: 13, name: 'Table Cells (alternate rows)' }
      ]
    }
  ];

  // ==================== BORDER STYLE MAPPINGS ====================
  // Maps rectangle numbers to SiteStyles array indices for BORDER styles
  // Border properties: BorderStyle (0=None,1=Solid,2=Dashed,3=Dotted), BorderWidth (px), BorderColor (hex)
  const BORDER_STYLE_MAPPINGS = [
    {
      rectangle: 28,
      targets: [
        { siteStyleIndex: 11, name: 'Table Header Cells (column)' },
        { siteStyleIndex: 12, name: 'Table Header Cells (row)' },
        { siteStyleIndex: 14, name: 'Table Header Cells (alternate rows)' }
      ]
    },
    {
      rectangle: 33,
      targets: [
        { siteStyleIndex: 10, name: 'Table Cells' }
      ]
    }
  ];

  // ==================== ADVANCED BORDER STYLE MAPPINGS ====================
  // Maps rectangle numbers to SiteStyles that need border in MiscellaneousStyles (advanced styles)
  // Used when the SiteStyle doesn't have standard border properties
  const ADVANCED_BORDER_STYLE_MAPPINGS = [
    {
      rectangle: 37,
      targets: [
        { siteStyleIndex: 13, name: 'Table Cells (alternate rows)' }
      ]
    }
  ];

  // ==================== TEXT STYLE MAPPINGS ====================
  // Maps Figma text style node names to SiteStyles array indices for font properties
  // Font properties: FontColor (hex), FontFamily (string), FontSize (number)
  // SiteStyles Map (from DesignCenter.themeJSON.SiteStyles):
  //   0  = body (Normal Text - Text tab)
  //   1  = .pageStyles p (Normal Text - Paragraph Spacing tab)
  //   2  = .headline, .pageStyles h1 (Headline)
  //   3  = .subhead1, .pageStyles h2 (Subhead 1)
  //   4  = .subhead2, .pageStyles h3 (Subhead 2)
  //   18 = a:link (Link)
  //   19 = .breadcrumbWrapper (Breadcrumb Wrapper)
  //   21 = .breadCrumb:link,.breadCrumb:visited, etc. (Breadcrumb Links)
  //   11 = thead th (Table Header Cells - column) font color
  //   12 = tbody th (Table Header Cells - row) font color
  //   14 = .alt > th (Table Header Cells - alternate rows) font color
  const TEXT_STYLE_MAPPINGS = [
    {
      figmaNodeName: 'headline',
      siteStyleIndex: 2,
      name: 'Headline (h1)'
    },
    {
      figmaNodeName: 'subhead-1',
      siteStyleIndex: 3,
      name: 'Subhead 1 (h2)'
    },
    {
      figmaNodeName: 'subhead-2',
      siteStyleIndex: 4,
      name: 'Subhead 2 (h3)'
    },
    {
      figmaNodeName: 'normal-text',
      siteStyleIndex: 0,
      name: 'Normal Text (body)'
    },
    // SiteStyles[1] (.pageStyles p) intentionally skipped — that record controls
    // paragraph spacing (margins) only. Its FontFamily must stay empty so <p>
    // elements inherit font from the body rule. Writing font here causes a
    // specificity override that breaks the CMS Theme Manager's Normal Text modal.
    {
      figmaNodeName: 'normal-text',
      siteStyleIndex: 19,
      name: 'Breadcrumb Wrapper (.breadcrumbWrapper)'
    },
    {
      figmaNodeName: 'link',
      siteStyleIndex: 18,
      name: 'Link (a:link)',
      fontColorOnly: true,
      useLinkColorProperties: true
    },
    {
      figmaNodeName: 'link',
      siteStyleIndex: 21,
      name: 'Breadcrumb Links',
      fontColorOnly: true,
      enableUnderline: true
    },
    {
      figmaNodeName: 'one',
      siteStyleIndex: 11,
      name: 'Table Header (column) font',
      fontColorOnly: true
    },
    {
      figmaNodeName: 'one',
      siteStyleIndex: 12,
      name: 'Table Header (row) font',
      fontColorOnly: true
    },
    {
      figmaNodeName: 'one',
      siteStyleIndex: 14,
      name: 'Table Header (alt rows) font',
      fontColorOnly: true
    }
  ];

  // ==================== SIDEBAR CONTAINER STYLE MAPPINGS ====================
  // Maps Figma rectangle to ContainerStyles for sidebar background
  // Rectangle 53 → .siteSidebar container BackgroundColor
  const SIDEBAR_CONTAINER_STYLE_MAPPINGS = [
    {
      rectangle: 53,
      containerSelector: '.siteSidebar',
      property: 'BackgroundColor',
      name: 'Sidebar Container (.siteSidebar)'
    }
  ];

  // ==================== SECONDARY NAV STYLE MAPPINGS ====================
  // Maps Figma rectangle names to MenuStyles array indices for secondary navigation
  // MenuStyles Map (from DesignCenter.themeJSON.MenuStyles):
  //   7  = SecondaryWrapper (nav wrapper - no background)
  //   8  = SecondaryMainItem (Main Style)
  //   10 = SecondaryMenuItem (Main Menu Item) - NO background or font colors applied here
  //   14 = SecondaryMenuItem1 (Level 1)
  //   16 = SecondaryMenuItem2 (Level 2)
  //   18 = SecondaryMenuItem3 (Level 3)
  //   20 = SecondaryMenuItem4 (Level 4)
  // NOTE: Secondary Menu Item (10) gets NO background colors - only Main Style and Level 1+ get colors
  const SECONDARY_NAV_STYLE_MAPPINGS = [
    {
      rectangle: 54,
      targets: [
        { menuStyleIndex: 8, property: 'HoverBackgroundColor', name: 'Secondary Main Item (hover)' },
        { menuStyleIndex: 14, property: 'BackgroundColor', name: 'Secondary Level 1' }
      ]
    },
    {
      rectangle: 57,
      targets: [
        { menuStyleIndex: 14, property: 'HoverBackgroundColor', name: 'Secondary Level 1 (hover)' },
        { menuStyleIndex: 16, property: 'BackgroundColor', name: 'Secondary Level 2' }
      ]
    },
    {
      rectangle: 61,
      targets: [
        { menuStyleIndex: 16, property: 'HoverBackgroundColor', name: 'Secondary Level 2 (hover)' },
        { menuStyleIndex: 18, property: 'BackgroundColor', name: 'Secondary Level 3' }
      ]
    },
    {
      rectangle: 67,
      targets: [
        { menuStyleIndex: 18, property: 'HoverBackgroundColor', name: 'Secondary Level 3 (hover)' }
      ]
    }
  ];

  // ==================== SECONDARY NAV FONT STYLE MAPPINGS ====================
  // Maps Figma text node to MenuStyles for font color and family
  // "sub-navigation-links" text node contains the font styles for secondary nav items
  // NOTE: SecondaryMenuItem (10 / Main Menu Item) intentionally excluded - colors cleared separately
  const SECONDARY_NAV_FONT_STYLE_MAPPINGS = [
    {
      figmaNodeName: 'sub-navigation-links',
      targets: [
        { menuStyleIndex: 8, name: 'Secondary Main Item (Main Style)' },
        { menuStyleIndex: 14, name: 'Secondary Level 1' },
        { menuStyleIndex: 16, name: 'Secondary Level 2' },
        { menuStyleIndex: 18, name: 'Secondary Level 3' }
      ]
    }
  ];

  // ==================== SECONDARY NAV STATE MAPPINGS ====================
  // Maps "secondary-nav-states" levels (exported by the Theme Exporter plugin for
  // component-based designs) to MenuStyles indices. Main Style gets no BackgroundColor:
  // its background comes from the sidebar container (Rectangle 53).
  const SECONDARY_NAV_STATE_MAPPINGS = [
    { level: 'Main Style', menuStyleIndex: 8, name: 'Secondary Main Item (Main Style)', setBackground: false },
    { level: 'Level 1', menuStyleIndex: 14, name: 'Secondary Level 1', setBackground: true },
    { level: 'Level 2', menuStyleIndex: 16, name: 'Secondary Level 2', setBackground: true },
    { level: 'Level 3', menuStyleIndex: 18, name: 'Secondary Level 3', setBackground: true }
  ];

  // ==================== SECONDARY NAV PADDING SETTINGS ====================
  // Padding values to apply to secondary nav menu items (from setupDefaultsV2.js)
  // Values are in em: 0.85em top/bottom, 2em left/right
  const SECONDARY_NAV_PADDING = {
    targets: [
      { menuStyleIndex: 8, name: 'Secondary Main Item' },
      { menuStyleIndex: 14, name: 'Secondary Level 1' },
      { menuStyleIndex: 16, name: 'Secondary Level 2' },
      { menuStyleIndex: 18, name: 'Secondary Level 3' }
    ],
    values: {
      PaddingTop: { Value: 0.85, Unit: 0 },
      PaddingBottom: { Value: 0.85, Unit: 0 },
      PaddingLeft: { Value: 2, Unit: 0 },
      PaddingRight: { Value: 2, Unit: 0 }
    }
  };

  // ==================== MAIN NAV FONT STYLE MAPPINGS ====================
  // Maps Figma text node to MenuStyles for main navigation font styles
  // "nav-item" text node contains the font styles for the main nav items
  const MAIN_NAV_FONT_STYLE_MAPPINGS = [
    {
      figmaNodeName: 'nav-item',
      targets: [
        { menuStyleIndex: 1, name: 'Main Item (default)' }
      ]
    }
  ];

  // ==================== UTILITY FUNCTIONS ====================

  /**
   * Normalize a node name for matching
   */
  function normalizeNameForMatch(n) {
    return (n || '').toString().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  }

  /**
   * Check if a node name matches the target name
   */
  function nameMatchesTarget(nodeName, targetName) {
    if (!nodeName || !targetName) return false;
    const nn = normalizeNameForMatch(nodeName);
    const tn = normalizeNameForMatch(targetName);
    const targetTokens = tn.split(' ').filter(Boolean);
    const nodeTokens = new Set(nn.split(' ').filter(Boolean));
    
    if (targetTokens.every(t => nodeTokens.has(t))) return true;
    
    const numMatch = tn.match(/\d+/);
    if (numMatch) {
      const n = numMatch[0];
      const regex = new RegExp(`\\b(rect|rectangle|r)\\W*${n}\\b`, 'i');
      if (regex.test(nodeName)) return true;
    }
    
    if (nn.includes(tn)) return true;
    return false;
  }

  /**
   * Find a node by name with tolerant matching
   */
  function findNodeByNameTolerant(root, targetName) {
    if (!root) return null;
    try {
      if (typeof root.name === 'string' && nameMatchesTarget(root.name, targetName)) return root;
      for (const k of Object.keys(root)) {
        const v = root[k];
        if (Array.isArray(v)) {
          for (const c of v) {
            const f = findNodeByNameTolerant(c, targetName);
            if (f) return f;
          }
        } else if (v && typeof v === 'object') {
          const f = findNodeByNameTolerant(v, targetName);
          if (f) return f;
        }
      }
    } catch (e) { /* ignore malformed nodes */ }
    return null;
  }

  /**
   * Find a node by EXACT name match (used for text styles to avoid "headline" matching "headline-2")
   * Also checks structure.name for exported JSON formats
   * IMPORTANT: Prefers FRAME nodes with children over TEXT label nodes
   */
  function findNodeByNameExact(root, targetName) {
    if (!root) return null;
    const normalizedTarget = normalizeNameForMatch(targetName);
    const matches = [];

    // Collect all matching nodes
    function collectMatches(obj) {
      if (!obj || typeof obj !== 'object') return;
      try {
        let matched = false;
        // Check direct name property
        if (typeof obj.name === 'string') {
          const normalizedNode = normalizeNameForMatch(obj.name);
          if (normalizedNode === normalizedTarget) {
            matches.push(obj);
            matched = true;
          }
        }
        // Also check structure.name (common in exported Figma JSON)
        if (!matched && obj.structure && typeof obj.structure.name === 'string') {
          const normalizedNode = normalizeNameForMatch(obj.structure.name);
          if (normalizedNode === normalizedTarget) {
            matches.push(obj);
          }
        }
        // Recurse into children and properties
        for (const k of Object.keys(obj)) {
          const v = obj[k];
          if (Array.isArray(v)) {
            for (const c of v) collectMatches(c);
          } else if (v && typeof v === 'object') {
            collectMatches(v);
          }
        }
      } catch (e) { /* ignore malformed nodes */ }
    }

    collectMatches(root);

    if (matches.length === 0) return null;
    if (matches.length === 1) return matches[0];

    // Prefer FRAME nodes with children (actual style containers) over TEXT nodes (labels)
    // A FRAME with children contains the actual text styles we want
    const frameWithChildren = matches.find(m =>
      m.type === 'FRAME' && Array.isArray(m.children) && m.children.length > 0
    );
    if (frameWithChildren) return frameWithChildren;

    // Fallback: prefer any FRAME over TEXT
    const frameNode = matches.find(m => m.type === 'FRAME');
    if (frameNode) return frameNode;

    // Last resort: return first match
    return matches[0];
  }

  /**
   * Find a style object by ID in the Figma JSON
   */
  function findStyleObjectById(root, styleId) {
    if (!root) return null;
    const normalizedTarget = String(styleId || '');
    const targetCore = normalizedTarget.replace(/^[A-Za-z]:/, '');
    let found = null;

    function walk(o) {
      if (!o || typeof o !== 'object' || found) return;
      if (o.id && (String(o.id) === normalizedTarget || String(o.id).replace(/^[A-Za-z]:/, '') === targetCore)) {
        if (o.paints || o.fills || o.color) {
          found = o;
          return;
        }
      }
      for (const k of Object.keys(o)) {
        if (k === normalizedTarget || k.replace(/^[A-Za-z]:/, '') === targetCore) {
          const candidate = o[k];
          if (candidate && (candidate.paints || candidate.fills || candidate.color)) {
            found = candidate;
            return;
          }
        }
      }
      for (const k of Object.keys(o)) {
        const v = o[k];
        if (Array.isArray(v)) {
          for (const it of v) walk(it);
        } else if (v && typeof v === 'object') {
          walk(v);
        }
        if (found) return;
      }
    }
    walk(root);
    return found;
  }

  /**
   * Parse a color value from various formats
   */
  function parseColorValue(val) {
    if (val === null || typeof val === 'undefined') return null;

    // String formats
    if (typeof val === 'string') {
      const s = val.trim();

      // rgb(...) or rgba(...)
      const rgbMatch = s.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,\s]\s*([\d.]+))?\s*\)/i);
      if (rgbMatch) {
        const rRaw = Number(rgbMatch[1]), gRaw = Number(rgbMatch[2]), bRaw = Number(rgbMatch[3]);
        const anyGreaterThanOne = (rRaw > 1) || (gRaw > 1) || (bRaw > 1);
        const r = anyGreaterThanOne ? Math.round(rRaw) : Math.round(rRaw * 255);
        const g = anyGreaterThanOne ? Math.round(gRaw) : Math.round(gRaw * 255);
        const b = anyGreaterThanOne ? Math.round(bRaw) : Math.round(bRaw * 255);
        return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('');
      }

      // Hex like #fff or #ffffff
      if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s)) {
        return s.length === 4 ? '#' + s.slice(1).split('').map(c => c + c).join('') : s.toLowerCase();
      }

      // Try to parse numbers in string "1 29 77" etc.
      const nums = s.match(/[-+]?\d+(\.\d+)?/g);
      if (nums && nums.length >= 3) {
        const rRaw = Number(nums[0]), gRaw = Number(nums[1]), bRaw = Number(nums[2]);
        const anyGreaterThanOne = (rRaw > 1) || (gRaw > 1) || (bRaw > 1);
        const r = anyGreaterThanOne ? Math.round(rRaw) : Math.round(rRaw * 255);
        const g = anyGreaterThanOne ? Math.round(gRaw) : Math.round(gRaw * 255);
        const b = anyGreaterThanOne ? Math.round(bRaw) : Math.round(bRaw * 255);
        return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('');
      }

      return null;
    }

    // Object with r,g,b fields
    if (typeof val === 'object') {
      const c = val;
      if ('r' in c && 'g' in c && 'b' in c) {
        const rRaw = Number(c.r), gRaw = Number(c.g), bRaw = Number(c.b);
        const anyGreaterThanOne = (rRaw > 1) || (gRaw > 1) || (bRaw > 1);
        const r = anyGreaterThanOne ? Math.round(rRaw) : Math.round(rRaw * 255);
        const g = anyGreaterThanOne ? Math.round(gRaw) : Math.round(gRaw * 255);
        const b = anyGreaterThanOne ? Math.round(bRaw) : Math.round(bRaw * 255);
        return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('');
      }
      if ('red' in c && 'green' in c && 'blue' in c) {
        const r = Math.round(Number(c.red)), g = Math.round(Number(c.green)), b = Math.round(Number(c.blue));
        return '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('');
      }
    }

    return null;
  }

  /**
   * Extract color from a paint array
   */
  function extractColorFromPaintArray(paints) {
    if (!Array.isArray(paints) || paints.length === 0) return null;
    for (const p of paints) {
      if (!p) continue;
      if ((p.type === 'SOLID' || p.paintType === 'SOLID') && p.color) {
        const parsed = parseColorValue(p.color);
        if (parsed) return parsed;
      }
      if (p.color) {
        const parsed = parseColorValue(p.color);
        if (parsed) return parsed;
      }
      if (p.value) {
        const parsed = parseColorValue(p.value);
        if (parsed) return parsed;
      }
      if (p.colorHex || p.hex) {
        const parsed = parseColorValue(p.colorHex || p.hex);
        if (parsed) return parsed;
      }
    }
    return null;
  }

  /**
   * Extract color from a Figma node (handles various JSON structures)
   */
  function extractColorFromNode(node, figmaJson) {
    if (!node) return null;
    
    let colorHex = null;

    // Try node.fills first
    if (Array.isArray(node.fills) && node.fills.length > 0) {
      colorHex = extractColorFromPaintArray(node.fills);
      if (colorHex) return colorHex;
    }

    // Try node.styles.bg or node.style.bg (common in exported JSON)
    const styleObjCandidates = [];
    if (node.styles) styleObjCandidates.push(node.styles);
    if (node.style) styleObjCandidates.push(node.style);
    
    const directProps = ['bg', 'background', 'fill', 'bgColor', 'backgroundColor', 'background_color'];
    let foundDirect = null;
    
    for (const s of styleObjCandidates) {
      for (const k of Object.keys(s || {})) {
        if (directProps.includes(k) || /bg|background|fill|color/i.test(k)) {
          foundDirect = s[k];
          if (foundDirect) break;
        }
      }
      if (foundDirect) break;
    }
    
    // Also check direct properties on node
    if (!foundDirect && typeof node.bg !== 'undefined') foundDirect = node.bg;
    if (!foundDirect && typeof node.background !== 'undefined') foundDirect = node.background;
    
    if (foundDirect) {
      colorHex = parseColorValue(foundDirect);
      if (colorHex) return colorHex;
    }

    // Try style references
    const styleCandidates = [];
    if (node.fillStyleId) styleCandidates.push({ key: 'fillStyleId', id: node.fillStyleId });
    if (node.fillStyleIds && Array.isArray(node.fillStyleIds) && node.fillStyleIds.length) {
      styleCandidates.push({ key: 'fillStyleIds', id: node.fillStyleIds[0] });
    }
    if (node.styleId) styleCandidates.push({ key: 'styleId', id: node.styleId });
    if (node.styles && node.styles.fill) styleCandidates.push({ key: 'styles.fill', id: node.styles.fill });
    if (node.styles && node.styles.bg) styleCandidates.push({ key: 'styles.bg', id: node.styles.bg });
    if (node.fill) styleCandidates.push({ key: 'fill', id: node.fill });

    for (const cand of styleCandidates) {
      if (!cand.id) continue;
      const styleObj = findStyleObjectById(figmaJson, cand.id);
      if (styleObj) {
        const paints = styleObj.paints || styleObj.fills || styleObj.value || styleObj.paint || styleObj.styles || null;
        const hex = extractColorFromPaintArray(Array.isArray(paints) ? paints : (paints && paints.paints ? paints.paints : []));
        if (hex) return hex;
        
        const fallbackColor = parseColorValue(styleObj.color || styleObj.value || styleObj.bg || styleObj.background || styleObj.fills || null);
        if (fallbackColor) return fallbackColor;
      }
    }

    // Try descendant fills
    let descendantColor = null;
    function searchDescendants(o) {
      if (!o || descendantColor) return;
      if (Array.isArray(o.fills) && o.fills.length > 0) {
        const h = extractColorFromPaintArray(o.fills);
        if (h) {
          descendantColor = h;
          return;
        }
      }
      for (const k of Object.keys(o)) {
        const v = o[k];
        if (Array.isArray(v)) {
          for (const it of v) {
            if (descendantColor) return;
            searchDescendants(it);
          }
        } else if (v && typeof v === 'object') {
          if (descendantColor) return;
          searchDescendants(v);
        }
      }
    }
    searchDescendants(node);
    if (descendantColor) return descendantColor;

    return null;
  }

  /**
   * Set a color to a Module_Color input
   */
  function setColorToModuleInput(i, color) {
    const inputId = `Module_Color${i}`;
    const input = document.querySelector(`#${inputId}`);
    if (!input) {
      return { success: false, reason: 'Input not found' };
    }
    try {
      input.value = color || '';
      input.style.display = '';
      const parent = input.parentElement;
      if (parent) {
        const replacer = parent.querySelector('.sp-replacer');
        if (replacer) {
          const previewInner = replacer.querySelector('.sp-preview-inner');
          if (previewInner) previewInner.style.backgroundColor = color || 'transparent';
          replacer.classList.remove('default');
        }
        const clearA = parent.querySelector('.clearValue');
        if (clearA) clearA.style.display = '';
      }
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return { success: true };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Set a color to a SiteStyle entry (table background color)
   * @param {number} siteStyleIndex - Index in DesignCenter.themeJSON.SiteStyles array
   * @param {string} color - Hex color value
   */
  function setColorToSiteStyle(siteStyleIndex, color) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.SiteStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.SiteStyles not available' };
    }
    
    const siteStyles = DesignCenter.themeJSON.SiteStyles;
    if (siteStyleIndex < 0 || siteStyleIndex >= siteStyles.length) {
      return { success: false, reason: `SiteStyle index ${siteStyleIndex} out of range (0-${siteStyles.length - 1})` };
    }
    
    try {
      const style = siteStyles[siteStyleIndex];
      style.BackgroundColor = color || null;
      
      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }
      
      return { success: true };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Extract border info from a Figma node
   * Returns { color: '#hex', width: number, style: number } or null
   * Style: 0=None, 1=Solid, 2=Dashed, 3=Dotted
   */
  function extractBorderFromNode(node, figmaJson) {
    if (!node) return null;
    
    let borderInfo = {
      color: null,
      width: null,
      style: 1 // Default to Solid if we find a border
    };
    
    // Try to find stroke/border info in various Figma JSON formats
    
    // Check node.strokes (common Figma format)
    if (Array.isArray(node.strokes) && node.strokes.length > 0) {
      for (const stroke of node.strokes) {
        if (stroke && stroke.type === 'SOLID' && stroke.color) {
          borderInfo.color = parseColorValue(stroke.color);
          break;
        }
        if (stroke && stroke.color) {
          borderInfo.color = parseColorValue(stroke.color);
          break;
        }
      }
    }
    
    // Check node.strokeWeight for width
    if (typeof node.strokeWeight === 'number') {
      borderInfo.width = Math.round(node.strokeWeight);
    }
    
    // Check node.styles.stroke or node.style.stroke for style reference
    if (node.styles && node.styles.stroke) {
      const styleObj = findStyleObjectById(figmaJson, node.styles.stroke);
      if (styleObj) {
        const paints = styleObj.paints || styleObj.strokes || [];
        if (Array.isArray(paints)) {
          for (const p of paints) {
            if (p && p.color) {
              borderInfo.color = parseColorValue(p.color);
              break;
            }
          }
        }
      }
    }
    
    // Check for border in styles object (exported JSON format)
    if (node.styles) {
      // Handle border as an object: { width: 1, color: "rgb(...)" }
      if (node.styles.border && typeof node.styles.border === 'object') {
        if (node.styles.border.color) {
          borderInfo.color = parseColorValue(node.styles.border.color);
        }
        if (node.styles.border.width !== undefined) {
          borderInfo.width = parseInt(node.styles.border.width, 10);
        }
        if (node.styles.border.style) {
          const styleMap = { 'solid': 1, 'dashed': 2, 'dotted': 3, 'none': 0 };
          borderInfo.style = styleMap[node.styles.border.style.toLowerCase()] || 1;
        }
      }
      // Handle border as a string (color only)
      else if (node.styles.border && typeof node.styles.border === 'string') {
        borderInfo.color = parseColorValue(node.styles.border);
      }
      if (node.styles.borderColor) {
        borderInfo.color = parseColorValue(node.styles.borderColor);
      }
      if (node.styles.borderWidth !== undefined) {
        borderInfo.width = parseInt(node.styles.borderWidth, 10);
      }
      if (node.styles.strokeWidth !== undefined) {
        borderInfo.width = parseInt(node.styles.strokeWidth, 10);
      }
    }
    
    // Check direct properties
    if (node.border) {
      borderInfo.color = parseColorValue(node.border);
    }
    if (node.borderColor) {
      borderInfo.color = parseColorValue(node.borderColor);
    }
    if (node.borderWidth !== undefined) {
      borderInfo.width = parseInt(node.borderWidth, 10);
    }
    if (node.stroke) {
      borderInfo.color = parseColorValue(node.stroke);
    }
    
    // Check for strokeDashes to determine style
    if (Array.isArray(node.strokeDashes) && node.strokeDashes.length > 0) {
      // Has dashes - determine if dashed or dotted
      const dashLength = node.strokeDashes[0];
      if (dashLength <= 2) {
        borderInfo.style = 3; // Dotted
      } else {
        borderInfo.style = 2; // Dashed
      }
    }
    
    // Only return if we found at least a color or width
    if (borderInfo.color || borderInfo.width) {
      return borderInfo;
    }
    
    return null;
  }

  /**
   * Set border styles to a SiteStyle entry
   * @param {number} siteStyleIndex - Index in DesignCenter.themeJSON.SiteStyles array
   * @param {object} borderInfo - { color: '#hex', width: number, style: number }
   */
  function setBorderToSiteStyle(siteStyleIndex, borderInfo) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.SiteStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.SiteStyles not available' };
    }
    
    const siteStyles = DesignCenter.themeJSON.SiteStyles;
    if (siteStyleIndex < 0 || siteStyleIndex >= siteStyles.length) {
      return { success: false, reason: `SiteStyle index ${siteStyleIndex} out of range (0-${siteStyles.length - 1})` };
    }
    
    try {
      const style = siteStyles[siteStyleIndex];
      
      // Set border properties
      if (borderInfo.color) {
        style.BorderColor = borderInfo.color;
      }
      if (borderInfo.width !== null && borderInfo.width !== undefined) {
        style.BorderWidth = borderInfo.width;
      }
      if (borderInfo.style !== null && borderInfo.style !== undefined) {
        style.BorderStyle = borderInfo.style; // 0=None, 1=Solid, 2=Dashed, 3=Dotted
      }
      
      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }
      
      return { success: true };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Set border styles to a SiteStyle entry via MiscellaneousStyles (advanced styles)
   * Used when the SiteStyle doesn't have standard border properties
   * @param {number} siteStyleIndex - Index in DesignCenter.themeJSON.SiteStyles array
   * @param {object} borderInfo - { color: '#hex', width: number, style: number }
   */
  function setBorderToSiteStyleAdvanced(siteStyleIndex, borderInfo) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.SiteStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.SiteStyles not available' };
    }

    const siteStyles = DesignCenter.themeJSON.SiteStyles;
    if (siteStyleIndex < 0 || siteStyleIndex >= siteStyles.length) {
      return { success: false, reason: `SiteStyle index ${siteStyleIndex} out of range (0-${siteStyles.length - 1})` };
    }

    try {
      const style = siteStyles[siteStyleIndex];

      // Build border CSS
      const styleNames = ['none', 'solid', 'dashed', 'dotted'];
      const borderStyle = styleNames[borderInfo.style] || 'solid';
      const borderWidth = (borderInfo.width !== null && borderInfo.width !== undefined) ? borderInfo.width : 1;
      const borderColor = borderInfo.color || '#000000';

      const borderCss = `border: ${borderWidth}px ${borderStyle} ${borderColor};`;

      // Get existing MiscellaneousStyles or start fresh
      let miscStyles = style.MiscellaneousStyles || '';

      // Remove any existing border declaration to avoid duplicates
      miscStyles = miscStyles.replace(/border\s*:\s*[^;]+;?\s*/gi, '');

      // Add our border CSS
      miscStyles = miscStyles.trim();
      if (miscStyles && !miscStyles.endsWith(';')) {
        miscStyles += ';';
      }
      miscStyles += ' ' + borderCss;

      style.MiscellaneousStyles = miscStyles.trim();

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }

      return { success: true, css: borderCss };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Set a color to a MenuStyle entry (for secondary nav)
   * @param {number} menuStyleIndex - Index in DesignCenter.themeJSON.MenuStyles array
   * @param {string} property - Property to set (e.g., 'BackgroundColor', 'HoverBackgroundColor')
   * @param {string} color - Hex color value
   */
  function setColorToMenuStyle(menuStyleIndex, property, color) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.MenuStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.MenuStyles not available' };
    }

    const menuStyles = DesignCenter.themeJSON.MenuStyles;
    if (menuStyleIndex < 0 || menuStyleIndex >= menuStyles.length) {
      return { success: false, reason: `MenuStyle index ${menuStyleIndex} out of range (0-${menuStyles.length - 1})` };
    }

    try {
      const style = menuStyles[menuStyleIndex];
      style[property] = color || null;

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }

      return { success: true };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Set a color to a ContainerStyle entry by selector
   * @param {string} containerSelector - CSS selector to match (e.g., '.siteSidebar')
   * @param {string} property - Property to set (e.g., 'BackgroundColor')
   * @param {string} color - Hex color value
   */
  function setColorToContainerStyle(containerSelector, property, color) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.ContainerStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.ContainerStyles not available' };
    }

    const containerStyles = DesignCenter.themeJSON.ContainerStyles;

    // Find container by checking if its element matches the selector
    // ContainerStyles have ContentContainerID which maps to DOM elements
    let foundContainer = null;
    let foundIndex = -1;
    let containerIdFromDom = null;

    // For .siteSidebar, we need the STRUCTURAL container (#siteSidebarTS),
    // not a content container inside it (#sidebarContainer1TS)
    // The structural container's .contentContainerID is a DIRECT child
    if (containerSelector === '.siteSidebar') {
      // Look for the structural container's own .contentContainerID (direct child)
      const structuralEl = document.querySelector('#siteSidebarTS > .contentContainerID');
      if (structuralEl) {
        containerIdFromDom = (structuralEl.textContent || structuralEl.innerText).trim();
      }
    } else {
      // For other selectors, try direct child first, then any descendant
      const directChildEl = document.querySelector(`${containerSelector} > .contentContainerID`);
      if (directChildEl) {
        containerIdFromDom = (directChildEl.textContent || directChildEl.innerText).trim();
      } else {
        const descendantEl = document.querySelector(`${containerSelector} .contentContainerID`);
        if (descendantEl) {
          containerIdFromDom = (descendantEl.textContent || descendantEl.innerText).trim();
        }
      }
    }

    // Find the matching ContainerStyle by ContentContainerID
    if (containerIdFromDom) {
      for (let i = 0; i < containerStyles.length; i++) {
        if (containerStyles[i].ContentContainerID === containerIdFromDom) {
          foundContainer = containerStyles[i];
          foundIndex = i;
          break;
        }
      }
    }

    if (!foundContainer) {
      return { success: false, reason: `Container matching "${containerSelector}" not found (looked for ID: ${containerIdFromDom || 'none'})` };
    }

    try {
      foundContainer[property] = color || null;

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        foundContainer.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        foundContainer.RecordStatus = 2; // 2 = Modified
      }

      return { success: true, containerIndex: foundIndex, containerId: containerIdFromDom };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Set font styles to a MenuStyle entry
   * @param {number} menuStyleIndex - Index in DesignCenter.themeJSON.MenuStyles array
   * @param {object} fontInfo - { color: '#hex', family: 'string', size: number, weight: 'string' }
   */
  function setFontStyleToMenuStyle(menuStyleIndex, fontInfo) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.MenuStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.MenuStyles not available' };
    }

    const menuStyles = DesignCenter.themeJSON.MenuStyles;
    if (menuStyleIndex < 0 || menuStyleIndex >= menuStyles.length) {
      return { success: false, reason: `MenuStyle index ${menuStyleIndex} out of range (0-${menuStyles.length - 1})` };
    }

    try {
      const style = menuStyles[menuStyleIndex];
      const applied = [];

      // Set font color
      if (fontInfo.color) {
        style.FontColor = fontInfo.color;
        applied.push(`FontColor: ${fontInfo.color}`);
      }

      // Set font family
      if (fontInfo.family) {
        style.FontFamily = fontInfo.family;
        applied.push(`FontFamily: ${fontInfo.family}`);
      }

      // Set font weight (as FontVariant - "700" for bold, "regular" for normal, etc.)
      if (fontInfo.weight) {
        style.FontVariant = fontInfo.weight;
        applied.push(`FontVariant: ${fontInfo.weight}`);
      }

      // Set font size (convert px to em: 1em = 16px)
      if (fontInfo.size !== null && fontInfo.size !== undefined) {
        const sizeInEm = parseFloat((fontInfo.size / 16).toFixed(3));
        style.FontSize = sizeInEm;
        applied.push(`FontSize: ${fontInfo.size}px → ${sizeInEm}em`);
      }

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }

      return { success: true, applied: applied };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Set one secondary nav level's default + hover state to a MenuStyle entry
   * @param {number} menuStyleIndex - Index in DesignCenter.themeJSON.MenuStyles array
   * @param {object} state - { background, hoverBackground, fontColor, hoverFontColor, underline, hoverUnderline }
   * @param {boolean} setBackground - false to leave BackgroundColor alone (Main Style)
   */
  /**
   * True for colors with zero alpha: 'transparent', rgba(..., 0), or {r,g,b,a:0}
   */
  function isTransparentColor(val) {
    if (val === null || typeof val === 'undefined') return false;
    if (typeof val === 'string') {
      const s = val.trim().toLowerCase();
      if (s === 'transparent') return true;
      const m = s.match(/rgba\(\s*[\d.]+\s*[,\s]\s*[\d.]+\s*[,\s]\s*[\d.]+\s*[,\s/]\s*([\d.]+)\s*\)/);
      return !!m && Number(m[1]) === 0;
    }
    if (typeof val === 'object') {
      if ('a' in val) return Number(val.a) === 0;
      if ('alpha' in val) return Number(val.alpha) === 0;
    }
    return false;
  }

  /**
   * "rgba(0, 0, 0, 0.2)" → normalized rgba() string when 0 < alpha < 1, otherwise null
   * (opaque colors go through parseColorValue, fully transparent ones are cleared)
   */
  function parseTranslucentColor(val) {
    if (typeof val !== 'string') return null;
    const m = val.trim().match(/^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/i);
    if (!m) return null;
    const alpha = Number(m[4]);
    if (!(alpha > 0 && alpha < 1)) return null;
    const channel = v => Math.max(0, Math.min(255, Math.round(Number(v))));
    return `rgba(${channel(m[1])}, ${channel(m[2])}, ${channel(m[3])}, ${alpha})`;
  }

  function setSecondaryNavStateToMenuStyle(menuStyleIndex, state, setBackground) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.MenuStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.MenuStyles not available' };
    }

    const menuStyles = DesignCenter.themeJSON.MenuStyles;
    if (menuStyleIndex < 0 || menuStyleIndex >= menuStyles.length) {
      return { success: false, reason: `MenuStyle index ${menuStyleIndex} out of range (0-${menuStyles.length - 1})` };
    }

    try {
      const style = menuStyles[menuStyleIndex];
      const applied = [];

      const colorProps = [
        ['HoverBackgroundColor', state.hoverBackground],
        ['FontColor', state.fontColor],
        ['HoverFontColor', state.hoverFontColor]
      ];
      if (setBackground) colorProps.unshift(['BackgroundColor', state.background]);

      for (const [property, value] of colorProps) {
        // A fully transparent color means "no color" — clear it (null, same as
        // clearSecondaryMenuItemColors) instead of letting parseColorValue drop
        // the alpha and write solid black.
        if (isTransparentColor(value)) {
          style[property] = null;
          applied.push(`${property}: cleared`);
          continue;
        }
        // See-through overlays (the template's Level 1-3 backgrounds are black at 20/40/60%)
        // stay rgba() so they layer on the sidebar color. parseColorValue would drop the alpha.
        const translucent = parseTranslucentColor(value);
        if (translucent) {
          style[property] = translucent;
          applied.push(`${property}: ${translucent}`);
          continue;
        }
        const color = parseColorValue(value);
        if (color) {
          style[property] = color;
          applied.push(`${property}: ${color}`);
        }
      }

      if (typeof state.underline === 'boolean') {
        style.NormalUnderline = state.underline;
        applied.push(`NormalUnderline: ${state.underline}`);
      }
      if (typeof state.hoverUnderline === 'boolean') {
        style.HoverUnderline = state.hoverUnderline;
        applied.push(`HoverUnderline: ${state.hoverUnderline}`);
      }

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }

      return { success: true, applied: applied };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Clear Secondary Menu Item colors (background and font)
   * The Main Menu Item (index 10 / SecondaryMenuItem) should have no background or font colors - they should inherit/be blank
   * This is different from Main Style (index 8 / SecondaryMainItem) which DOES get colors applied
   */
  function clearSecondaryMenuItemColors() {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.MenuStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.MenuStyles not available' };
    }

    const menuStyles = DesignCenter.themeJSON.MenuStyles;
    const menuItemIndex = 10; // SecondaryMenuItem (Main Menu Item)

    if (menuItemIndex >= menuStyles.length) {
      return { success: false, reason: `MenuStyle index ${menuItemIndex} (SecondaryMenuItem / Main Menu Item) out of range` };
    }

    try {
      const menuItem = menuStyles[menuItemIndex];
      const cleared = [];

      // Clear background colors
      menuItem.BackgroundColor = null;
      cleared.push('BackgroundColor: null');
      menuItem.HoverBackgroundColor = null;
      cleared.push('HoverBackgroundColor: null');

      // Clear font colors (leave blank to inherit)
      menuItem.FontColor = null;
      cleared.push('FontColor: null');
      menuItem.HoverFontColor = null;
      cleared.push('HoverFontColor: null');

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        menuItem.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        menuItem.RecordStatus = 2; // 2 = Modified
      }

      return { success: true, cleared: cleared };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Set SecondaryWrapper to Accordions mode (SubMenuType = "1")
   * This must be done before applying other secondary nav styles,
   * otherwise Level 1, 2, 3 menu items won't be on the page
   */
  function setSecondaryWrapperToAccordions() {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.MenuStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.MenuStyles not available' };
    }

    const menuStyles = DesignCenter.themeJSON.MenuStyles;
    const wrapperIndex = 7; // SecondaryWrapper

    if (wrapperIndex >= menuStyles.length) {
      return { success: false, reason: `MenuStyle index ${wrapperIndex} (SecondaryWrapper) out of range` };
    }

    try {
      const wrapper = menuStyles[wrapperIndex];
      wrapper.SubMenuType = "1"; // "0" = Flyouts, "1" = Accordions

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        wrapper.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        wrapper.RecordStatus = 2; // 2 = Modified
      }

      return { success: true };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Set padding values to a MenuStyle entry
   * @param {number} menuStyleIndex - Index in DesignCenter.themeJSON.MenuStyles array
   * @param {object} paddingValues - { PaddingTop, PaddingBottom, PaddingLeft, PaddingRight }
   *                                 Each value is { Value: number, Unit: 0 }
   */
  function setPaddingToMenuStyle(menuStyleIndex, paddingValues) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.MenuStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.MenuStyles not available' };
    }

    const menuStyles = DesignCenter.themeJSON.MenuStyles;
    if (menuStyleIndex < 0 || menuStyleIndex >= menuStyles.length) {
      return { success: false, reason: `MenuStyle index ${menuStyleIndex} out of range (0-${menuStyles.length - 1})` };
    }

    try {
      const style = menuStyles[menuStyleIndex];
      const applied = [];

      // Set padding properties
      if (paddingValues.PaddingTop) {
        style.PaddingTop = paddingValues.PaddingTop;
        applied.push(`PaddingTop: ${paddingValues.PaddingTop.Value}em`);
      }
      if (paddingValues.PaddingBottom) {
        style.PaddingBottom = paddingValues.PaddingBottom;
        applied.push(`PaddingBottom: ${paddingValues.PaddingBottom.Value}em`);
      }
      if (paddingValues.PaddingLeft) {
        style.PaddingLeft = paddingValues.PaddingLeft;
        applied.push(`PaddingLeft: ${paddingValues.PaddingLeft.Value}em`);
      }
      if (paddingValues.PaddingRight) {
        style.PaddingRight = paddingValues.PaddingRight;
        applied.push(`PaddingRight: ${paddingValues.PaddingRight.Value}em`);
      }

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }

      return { success: true, applied: applied };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Extract font style info from a Figma text style node
   * The node is expected to be a FRAME with a TEXT child containing styles
   * Also handles GROUP nodes with VECTOR children (for table header font colors)
   * Returns { color: '#hex', family: 'string', size: number, weight: 'string' } or null
   */
  function extractFontStyleFromNode(node, figmaJson) {
    if (!node) return null;

    let fontInfo = {
      color: null,
      family: null,
      size: null,
      weight: null
    };

    // The text style nodes are FRAMEs with TEXT children
    // Structure: node.children[0].styles.bg (color) and node.children[0].styles.text (family, size)
    // Also handle structure.children for exported JSON formats
    // Also handle GROUP nodes with VECTOR children (for table header font colors)
    let textChild = null;

    // Get children array - check both direct children and structure.children
    const childrenArray = Array.isArray(node.children) ? node.children :
      (node.structure && Array.isArray(node.structure.children)) ? node.structure.children : [];

    // Look for the first child with text styles or bg color
    if (childrenArray.length > 0) {
      for (const child of childrenArray) {
        if (child && child.styles && (child.styles.text || child.styles.bg)) {
          textChild = child;
          break;
        }
        // Also check if child is a TEXT node type
        if (child && child.type === 'TEXT') {
          textChild = child;
          break;
        }
        // Check structure.type for exported formats
        if (child && child.structure && child.structure.type === 'TEXT') {
          textChild = child;
          break;
        }
        // Handle VECTOR nodes with styles.bg (used for table header font colors)
        if (child && child.type === 'VECTOR' && child.styles && child.styles.bg) {
          textChild = child;
          break;
        }
      }
    }

    // If no child found, try the node itself
    if (!textChild && node.styles && (node.styles.text || node.styles.bg)) {
      textChild = node;
    }

    // Also check node.structure for exported JSON formats where styles are nested under structure
    if (!textChild && node.structure && node.structure.styles && (node.structure.styles.text || node.structure.styles.bg)) {
      textChild = node.structure;
    }

    if (!textChild) {
      // Try to find any descendant with text styles or bg color
      function findTextNode(obj) {
        if (!obj || typeof obj !== 'object') return null;
        if (obj.styles && (obj.styles.text || obj.styles.bg)) return obj;
        if (obj.type === 'TEXT' && obj.styles) return obj;
        // Check structure.type for exported formats
        if (obj.structure && obj.structure.type === 'TEXT' && obj.structure.styles) return obj.structure;
        // Handle VECTOR nodes with styles.bg
        if (obj.type === 'VECTOR' && obj.styles && obj.styles.bg) return obj;
        // Check both direct children and structure.children
        const children = Array.isArray(obj.children) ? obj.children :
          (obj.structure && Array.isArray(obj.structure.children)) ? obj.structure.children : [];
        for (const c of children) {
          const found = findTextNode(c);
          if (found) return found;
        }
        return null;
      }
      textChild = findTextNode(node);
    }

    if (!textChild) return null;

    // Extract color from styles.bg
    if (textChild.styles && textChild.styles.bg) {
      fontInfo.color = parseColorValue(textChild.styles.bg);
    }

    // Also try styles.fill or styles.color as fallbacks for color
    if (!fontInfo.color && textChild.styles) {
      if (textChild.styles.fill) {
        fontInfo.color = parseColorValue(textChild.styles.fill);
      } else if (textChild.styles.color) {
        fontInfo.color = parseColorValue(textChild.styles.color);
      }
    }

    // Extract font-family, font-size, and font-weight from styles.text
    if (textChild.styles && textChild.styles.text) {
      const textStyles = textChild.styles.text;

      if (textStyles.family) {
        fontInfo.family = textStyles.family;
      }

      if (textStyles.size !== undefined && textStyles.size !== null) {
        fontInfo.size = parseInt(textStyles.size, 10);
      }

      if (textStyles.weight) {
        fontInfo.weight = String(textStyles.weight);
      }
    }

    // Try alternative locations for font properties
    if (!fontInfo.family && textChild.fontFamily) {
      fontInfo.family = textChild.fontFamily;
    }
    if (!fontInfo.size && textChild.fontSize !== undefined) {
      fontInfo.size = parseInt(textChild.fontSize, 10);
    }
    if (!fontInfo.weight && textChild.fontWeight) {
      fontInfo.weight = String(textChild.fontWeight);
    }

    // Normalize font weight to CMS FontVariant dropdown values
    // Handles both Figma style names ("Bold", "ExtraBold") and numeric strings ("700", "800")
    if (fontInfo.weight) {
      const w = fontInfo.weight.toLowerCase().replace(/[\s\-_]/g, '');
      const weightMap = {
        'thin': '100', 'hairline': '100',
        'extralight': '200', 'ultralight': '200',
        'light': '300',
        'regular': 'regular', 'normal': 'regular', 'book': 'regular',
        'medium': '500',
        'semibold': '600', 'demibold': '600',
        'bold': '700',
        'extrabold': '800', 'ultrabold': '800',
        'black': '900', 'heavy': '900',
        '400': 'regular' // CMS uses "regular" instead of "400"
      };
      const cleaned = w.replace(/italic|oblique/g, '').trim();
      if (weightMap[cleaned]) {
        fontInfo.weight = weightMap[cleaned];
      }
    }

    // Only return if we found at least one property
    if (fontInfo.color || fontInfo.family || fontInfo.size || fontInfo.weight) {
      return fontInfo;
    }

    return null;
  }

  /**
   * Set font styles to a SiteStyle entry
   * @param {number} siteStyleIndex - Index in DesignCenter.themeJSON.SiteStyles array
   * @param {object} fontInfo - { color: '#hex', family: 'string', size: number }
   * @param {object} options - { useLinkColorProperties: boolean, enableUnderline: boolean }
   *                           useLinkColorProperties: sets LinkNormalColor/LinkVisitedColor/LinkHoverColor instead of FontColor
   *                           enableUnderline: sets LinkNormalUnderlined to true
   */
  function setFontStyleToSiteStyle(siteStyleIndex, fontInfo, options = {}) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.SiteStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.SiteStyles not available' };
    }

    const siteStyles = DesignCenter.themeJSON.SiteStyles;
    if (siteStyleIndex < 0 || siteStyleIndex >= siteStyles.length) {
      return { success: false, reason: `SiteStyle index ${siteStyleIndex} out of range (0-${siteStyles.length - 1})` };
    }

    try {
      const style = siteStyles[siteStyleIndex];
      const applied = [];

      // Set font color
      if (fontInfo.color) {
        if (options.useLinkColorProperties) {
          // For links, set the Link*Color properties that the Links modal reads
          style.LinkNormalColor = fontInfo.color;
          style.LinkVisitedColor = fontInfo.color;
          style.LinkHoverColor = fontInfo.color;
          applied.push(`LinkNormalColor: ${fontInfo.color}`);
          applied.push(`LinkVisitedColor: ${fontInfo.color}`);
          applied.push(`LinkHoverColor: ${fontInfo.color}`);
        } else {
          style.FontColor = fontInfo.color;
          applied.push(`color: ${fontInfo.color}`);
        }
      }

      // Set font family
      if (fontInfo.family) {
        style.FontFamily = fontInfo.family;
        applied.push(`family: ${fontInfo.family}`);
      }

      // Set font weight (as FontVariant - "700" for bold, "regular" for normal, etc.)
      if (fontInfo.weight) {
        style.FontVariant = fontInfo.weight;
        applied.push(`FontVariant: ${fontInfo.weight}`);
      }

      // Set font size (convert px to em: 1em = 16px)
      if (fontInfo.size !== null && fontInfo.size !== undefined) {
        const sizeInEm = parseFloat((fontInfo.size / 16).toFixed(3));
        style.FontSize = sizeInEm;
        applied.push(`size: ${fontInfo.size}px → ${sizeInEm}em`);
      }

      // Set underline if enabled
      if (options.enableUnderline) {
        style.LinkNormalUnderlined = true;
        applied.push('LinkNormalUnderlined: true');
      }

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }

      return { success: true, applied: applied };
    } catch (err) {
      return { success: false, reason: err.message };
    }
  }

  /**
   * Read a file as text
   */
  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = (e) => reject(e);
      reader.readAsText(file, 'utf-8');
    });
  }

  // ==================== BASE SKINS CREATION ====================

  /**
   * Base skin names to create
   */
  const BASE_SKIN_NAMES = [
    'Default',
    'Features',
    'Mega Menu',
    'Graphic Buttons',
    'Footer',
    'Powered By'
  ];

  /**
   * Create base widget skins via the CMS API
   * Uses parallel AJAX calls for speed, then waits for all to complete
   * @param {string} yearPrefix - Optional year prefix (e.g., "2026")
   * @param {function} logFn - Logging function
   * @returns {Promise<{created: number, failed: number, skipped: number, skins: Array}>}
   */
  async function createBaseSkins(yearPrefix, logFn) {
    const log = logFn || console.log;
    const results = { created: 0, failed: 0, skipped: 0, skins: [] };

    // Check if DesignCenter and API are available
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON) {
      log('DesignCenter not available - cannot create skins', 'error');
      return results;
    }

    log('--- Creating Base Widget Skins ---');

    // Build list of skins to create (skip existing ones)
    const skinsToCreate = [];
    for (const baseName of BASE_SKIN_NAMES) {
      const skinName = yearPrefix ? `${yearPrefix} - ${baseName}` : baseName;

      const existingSkin = DesignCenter.themeJSON.WidgetSkins.find(
        s => s.Name && s.Name.toLowerCase() === skinName.toLowerCase()
      );

      if (existingSkin) {
        log(`"${skinName}" already exists (ID: ${existingSkin.WidgetSkinID})`, 'warning');
        results.skipped++;
      } else {
        skinsToCreate.push(skinName);
      }
    }

    if (skinsToCreate.length === 0) {
      log('All skins already exist - nothing to create');
      return results;
    }

    // Disable widget-skin-default-override prompts during bulk creation
    // This prevents the confirm dialog from appearing for each skin
    window.cpToolkitSkipSkinDefaultOverride = true;

    // Track created skins via intercepting processNewSkin
    const originalProcessNewSkin = DesignCenter.widgetSkinManager.processNewSkin;

    DesignCenter.widgetSkinManager.processNewSkin = function(response) {
      log(`Created "${response.Name}" (ID: ${response.WidgetSkinID})`, 'success');
      results.skins.push(response);
      // Call original method
      originalProcessNewSkin.call(this, response);
    };

    // Fire all AJAX requests with small stagger to avoid overwhelming server
    log(`Creating ${skinsToCreate.length} skins...`);
    const themeID = DesignCenter.themeJSON.ThemeID;
    const newSkinID = DesignCenter.widgetSkinManager.newSkinID;

    const promises = skinsToCreate.map((skinName, index) => {
      return new Promise((resolve) => {
        // Stagger requests by 100ms each
        setTimeout(() => {
          $.ajax({
            url: '/DesignCenter/WidgetSkinAdd/Index',
            type: 'POST',
            data: JSON.stringify({
              themeID: themeID,
              widgetSkinID: newSkinID,
              name: skinName
            }),
            contentType: 'application/json',
            cache: false,
            success: function(response) {
              // Call processNewSkin to add skin to array and update UI
              // (our intercepted version will log and track it)
              DesignCenter.widgetSkinManager.processNewSkin(response);
              resolve({ success: true, name: skinName, response: response });
            },
            error: function(xhr, textStatus, exception) {
              log(`Failed to create "${skinName}": ${xhr.statusText}`, 'error');
              resolve({ success: false, name: skinName, error: xhr.statusText });
            }
          });
        }, index * 100); // 100ms stagger between requests
      });
    });

    // Wait for all requests to complete
    const requestResults = await Promise.all(promises);

    // Restore original processNewSkin
    DesignCenter.widgetSkinManager.processNewSkin = originalProcessNewSkin;

    // Tally results
    for (const result of requestResults) {
      if (result.success) {
        results.created++;
      } else {
        results.failed++;
      }
    }

    // Close any loading overlay that might be open
    if (typeof ajaxPostBackEnd === 'function') {
      try { ajaxPostBackEnd(); } catch (e) { /* ignore */ }
    }

    // Re-enable widget-skin-default-override prompts
    window.cpToolkitSkipSkinDefaultOverride = false;

    log(`--- Skins: ${results.created} created, ${results.skipped} skipped, ${results.failed} failed ---`);
    return results;
  }

  // ==================== UI CREATION ====================

  const STYLE_ID = 'cp-toolkit-apply-figma-styles-css';

  /**
   * Inject the modal stylesheet once. Every rule is scoped under the overlay id
   * so nothing leaks into Design Center.
   */
  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const S = '#' + OVERLAY_ID;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
${S} {
  --red: #af282f;
  --red-dark: #8c2026;
  --red-tint: #fbeeee;
  --red-tint-border: #f1cfd1;
  --ink: #232326;
  --ink-soft: #5b5b63;
  --ink-faint: #8a8a93;
  --line: #e7e5e4;
  --surface: #ffffff;
  --surface-alt: #faf9f8;

  position: fixed;
  inset: 0;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(24, 14, 15, 0.55);
  backdrop-filter: blur(3px);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  color: var(--ink);
  line-height: 1.45;
}

${S}.cpt-dark {
  background: rgba(17, 24, 39, 0.9);
  backdrop-filter: none;
}

${S} *,
${S} *::before,
${S} *::after {
  box-sizing: border-box;
}

/* ---------- Modal shell ---------- */

${S} .cpt-modal {
  width: 600px;
  max-width: 92vw;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface);
  border-radius: 12px;
  box-shadow: 0 24px 64px rgba(30, 10, 12, 0.35), 0 2px 6px rgba(30, 10, 12, 0.15);
}

${S} .cpt-modal-sm {
  width: 520px;
}

${S} .cpt-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 18px 24px;
  background: linear-gradient(135deg, var(--red) 0%, var(--red-dark) 100%);
  color: #fff;
}

${S} .cpt-title {
  margin: 0;
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: #fff;
}

${S} .cpt-close {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.15s;
}

${S} .cpt-close:hover {
  background: rgba(255, 255, 255, 0.24);
}

${S} .cpt-body {
  flex: 1;
  overflow-y: auto;
  padding: 22px 24px;
}

${S} .cpt-intro {
  margin: 0 0 12px;
  font-size: 14px;
  color: var(--ink);
}

${S} .cpt-mapping {
  margin: 0 0 14px;
  padding: 4px 0 4px 16px;
  border-left: 3px solid var(--red-tint-border);
  font-size: 13px;
  color: var(--ink-soft);
  line-height: 1.55;
}

${S} .cpt-mapping strong {
  color: var(--ink);
  font-weight: 600;
}

${S} .cpt-note {
  margin: 0 0 20px;
  font-size: 12px;
  font-style: italic;
  color: var(--ink-faint);
}

/* ---------- Base skins (collapsible) ---------- */

${S} .cpt-skins {
  margin-bottom: 22px;
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
}

${S} .cpt-skins-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 16px;
  background: var(--surface-alt);
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s;
}

${S} .cpt-skins-toggle:hover {
  background: #f4f2f1;
}

${S} .cpt-skins-check {
  display: flex;
  align-items: center;
  gap: 10px;
}

${S} .cpt-skins-check input[type="checkbox"] {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: var(--red);
  cursor: pointer;
}

${S} .cpt-skins-check label {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

${S} .cpt-skins-arrow {
  font-size: 10px;
  color: var(--ink-faint);
  transition: transform 0.2s;
}

${S} .cpt-skins-content {
  display: none;
  padding: 16px;
  border-top: 1px solid var(--line);
  background: var(--surface);
}

${S} .cpt-skins-desc {
  margin: 0 0 14px;
  font-size: 13px;
  color: var(--ink-soft);
}

${S} .cpt-skins-desc strong {
  color: var(--ink);
  font-weight: 600;
}

${S} .cpt-prefix-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

${S} .cpt-prefix-row label {
  margin: 0;
  font-size: 13px;
  color: var(--ink-soft);
  white-space: nowrap;
}

${S} .cpt-input {
  width: 100%;
  max-width: 220px;
  padding: 8px 12px;
  border: 1px solid #d4d2d0;
  border-radius: 6px;
  background: #fff;
  font-size: 14px;
  color: var(--ink);
  transition: border-color 0.15s, box-shadow 0.15s;
}

${S} .cpt-input::placeholder {
  color: #a9a7a5;
}

${S} .cpt-input:focus {
  outline: none;
  border-color: var(--red);
  box-shadow: 0 0 0 3px rgba(175, 40, 47, 0.15);
}

${S} .cpt-skins-hint {
  margin: 12px 0 0;
  font-size: 12px;
  font-style: italic;
  color: var(--ink-faint);
}

/* ---------- File picker ---------- */

${S} .cpt-file-label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
}

${S} .cpt-file {
  width: 100%;
  padding: 18px 16px;
  border: 2px dashed #d9b9bb;
  border-radius: 10px;
  background: var(--red-tint);
  font-size: 13px;
  color: var(--ink-soft);
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}

${S} .cpt-file:hover {
  border-color: var(--red);
  background: #f8e4e5;
}

${S} .cpt-file::file-selector-button {
  margin-right: 14px;
  padding: 8px 14px;
  border: 1px solid var(--red);
  border-radius: 6px;
  background: #fff;
  color: var(--red);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}

${S} .cpt-file:hover::file-selector-button {
  background: var(--red);
  color: #fff;
}

/* ---------- Footer & buttons ---------- */

${S} .cpt-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 24px;
  border-top: 1px solid var(--line);
  background: var(--surface-alt);
}

${S} .cpt-btn {
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, box-shadow 0.15s, transform 0.1s;
}

${S} .cpt-btn:active {
  transform: scale(0.98);
}

${S} .cpt-btn:focus-visible,
${S} .cpt-file:focus-visible {
  outline: 2px solid var(--red);
  outline-offset: 2px;
}

${S} .cpt-close:focus-visible {
  outline: 2px solid #fff;
  outline-offset: 2px;
}

${S} .cpt-btn-secondary {
  border: 1px solid #d4d2d0;
  background: #fff;
  color: var(--ink);
}

${S} .cpt-btn-secondary:hover {
  border-color: var(--red);
  background: var(--red-tint);
  color: var(--red);
}

${S} .cpt-btn-primary {
  border: 1px solid var(--red);
  background: var(--red);
  color: #fff;
  box-shadow: 0 1px 2px rgba(140, 32, 38, 0.4);
}

${S} .cpt-btn-primary:hover {
  background: var(--red-dark);
  border-color: var(--red-dark);
}

${S} .cpt-btn-primary:disabled {
  background: #c9c6c5;
  border-color: #c9c6c5;
  box-shadow: none;
  cursor: not-allowed;
  transform: none;
}

/* ---------- Running card ---------- */

${S} .cpt-card {
  width: min(440px, calc(100vw - 40px));
  padding: 26px 30px;
  border-radius: 10px;
  background: #fff;
  color: #1f2937;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.45);
  text-align: center;
}

${S} .cpt-spinner {
  width: 34px;
  height: 34px;
  margin: 0 auto 14px;
  border: 4px solid #e5e7eb;
  border-top-color: var(--red);
  border-radius: 50%;
  animation: cptApplyStylesSpin 0.9s linear infinite;
}

${S} .cpt-card-title {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
}

${S} .cpt-card-detail {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
  color: #4b5563;
}

${S} .cpt-dismiss {
  display: none;
  margin: 16px auto 0;
  padding: 0;
  border: none;
  background: none;
  color: #6b7280;
  font-size: 12px;
  text-decoration: underline;
  cursor: pointer;
}

${S} .cpt-dismiss.cpt-visible {
  display: block;
}

/* ---------- Completion summary ---------- */

${S} .cpt-summary {
  margin-bottom: 20px;
  text-align: center;
}

${S} .cpt-summary-icon {
  width: 42px;
  height: 42px;
  margin: 0 auto 12px;
  border-radius: 50%;
  background: #2e9e55;
  color: #fff;
  font-size: 24px;
  font-weight: 700;
  line-height: 42px;
}

${S} .cpt-summary-icon.cpt-error {
  background: var(--red);
}

${S} .cpt-summary-title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 700;
  color: #1f2937;
}

${S} .cpt-summary-detail {
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
  color: #4b5563;
}

${S} .cpt-list {
  max-height: 260px;
  overflow-y: auto;
  border: 1px solid #eceae9;
  border-radius: 10px;
}

${S} .cpt-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 14px;
}

${S} .cpt-list-row + .cpt-list-row {
  border-top: 1px solid #eceae9;
}

${S} .cpt-list-row-info {
  min-width: 0;
}

${S} .cpt-list-row-name {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

${S} .cpt-list-row-meta {
  margin-top: 2px;
  font-size: 12px;
  color: #6b7280;
}

${S} .cpt-badge {
  flex-shrink: 0;
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

${S} .cpt-badge-success {
  background: #e8f5e9;
  border: 1px solid #a5d6a7;
  color: #2e7d32;
}

${S} .cpt-badge-warning {
  background: #fff3e0;
  border: 1px solid #ffcc80;
  color: #b45309;
}

${S} .cpt-badge-error {
  background: var(--red-tint);
  border: 1px solid var(--red-tint-border);
  color: var(--red);
}

@keyframes cptApplyStylesSpin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  ${S} * {
    transition: none !important;
  }

  ${S} .cpt-spinner {
    animation-duration: 2.4s;
  }
}
`;
    document.head.appendChild(style);
  }

  /**
   * Create and show the overlay UI
   */
  function createOverlay() {
    ensureStyles();

    const overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.innerHTML = `
      <div class="cpt-modal" role="dialog" aria-modal="true" aria-labelledby="cp-toolkit-amc-title">
        <div class="cpt-header">
          <h2 class="cpt-title" id="cp-toolkit-amc-title">Apply Colors from Figma</h2>
          <button type="button" id="cp-toolkit-amc-close" class="cpt-close" aria-label="Close">&times;</button>
        </div>

        <div class="cpt-body">
          <!-- Create Base Skins Section -->
          <div class="cpt-skins">
            <div id="cp-toolkit-amc-skins-toggle" class="cpt-skins-toggle">
              <div class="cpt-skins-check">
                <input type="checkbox" id="cp-toolkit-amc-create-skins">
                <label for="cp-toolkit-amc-create-skins">Create Base Skins</label>
              </div>
              <span id="cp-toolkit-amc-skins-arrow" class="cpt-skins-arrow">▼</span>
            </div>
            <div id="cp-toolkit-amc-skins-content" class="cpt-skins-content">
              <p class="cpt-skins-desc">
                Creates 6 widget skins: <strong>Default</strong>, <strong>Features</strong>, <strong>Mega Menu</strong>, <strong>Graphic Buttons</strong>, <strong>Footer</strong>, <strong>Powered By</strong>
              </p>
              <div class="cpt-prefix-row">
                <label for="cp-toolkit-amc-year">Name prefix (optional):</label>
                <input type="text" id="cp-toolkit-amc-year" class="cpt-input" placeholder="e.g., 2026 or 2026 - DHP" maxlength="20">
              </div>
              <p class="cpt-skins-hint">
                Skins will be named like "2026 - Default" or "2026 - DHP - Default". Leave blank for just "Default".
              </p>
            </div>
          </div>

          <p class="cpt-intro">Upload a Figma JSON export to automatically apply colors and font styles:</p>
          <div class="cpt-mapping">
            Upload the JSON from the <strong>CivicPlus Theme Exporter</strong> Figma plugin. It sets module colors, tables, typography, main nav and sidebar styles, then saves the theme.
          </div>
          <p class="cpt-note">All styles are applied directly to theme SiteStyles/MenuStyles and saved automatically.</p>

          <div>
            <label class="cpt-file-label" for="cp-toolkit-amc-file">Select Figma JSON File</label>
            <input type="file" id="cp-toolkit-amc-file" class="cpt-file" accept=".json,application/json">
          </div>
        </div>

        <div class="cpt-footer">
          <button type="button" id="cp-toolkit-amc-cancel" class="cpt-btn cpt-btn-secondary">Cancel</button>
          <button type="button" id="cp-toolkit-amc-start" class="cpt-btn cpt-btn-primary" disabled>Apply Colors</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    // Event listeners
    const closeBtn = document.getElementById('cp-toolkit-amc-close');
    const cancelBtn = document.getElementById('cp-toolkit-amc-cancel');
    const startBtn = document.getElementById('cp-toolkit-amc-start');
    const fileInput = document.getElementById('cp-toolkit-amc-file');

    // Skin creation UI elements
    const skinsToggle = document.getElementById('cp-toolkit-amc-skins-toggle');
    const skinsCheckbox = document.getElementById('cp-toolkit-amc-create-skins');
    const skinsContent = document.getElementById('cp-toolkit-amc-skins-content');
    const skinsArrow = document.getElementById('cp-toolkit-amc-skins-arrow');
    const yearInput = document.getElementById('cp-toolkit-amc-year');

    // 'setup' → 'running' → 'done'. Escape is ignored while running.
    let phase = 'setup';
    let dismissed = false;
    let progressText = null;

    function closeOverlay() {
      document.removeEventListener('keydown', onKeydown, true);
      overlay.remove();
    }

    function onKeydown(e) {
      if (e.key === 'Escape' && phase !== 'running') {
        e.stopPropagation();
        closeOverlay();
      }
    }

    function hardReload() {
      const url = new URL(window.location.href);
      url.searchParams.set('_t', Date.now());
      window.location.href = url.toString();
    }

    closeBtn.addEventListener('click', closeOverlay);
    cancelBtn.addEventListener('click', closeOverlay);
    document.addEventListener('keydown', onKeydown, true);

    // Apply needs a file or skin creation to do anything
    function syncStartEnabled() {
      startBtn.disabled = !(fileInput.files.length > 0 || skinsCheckbox.checked);
    }
    fileInput.addEventListener('change', syncStartEnabled);

    // Toggle skins section visibility when checkbox changes
    skinsCheckbox.addEventListener('change', () => {
      const isChecked = skinsCheckbox.checked;
      skinsContent.style.display = isChecked ? 'block' : 'none';
      skinsArrow.style.transform = isChecked ? 'rotate(180deg)' : 'rotate(0deg)';
      if (isChecked) {
        yearInput.focus();
      }
      syncStartEnabled();
    });

    // Also toggle when clicking the header area (but not the checkbox itself)
    skinsToggle.addEventListener('click', (e) => {
      if (e.target !== skinsCheckbox && e.target.tagName !== 'LABEL') {
        skinsCheckbox.checked = !skinsCheckbox.checked;
        skinsCheckbox.dispatchEvent(new Event('change'));
      }
    });

    // ==================== RESULT GROUPS ====================
    // Rows on the completion screen. Log lines are tallied into whichever group
    // is active when they're written.
    const groups = {
      skins: { name: 'Base Skins', meta: '' },
      modules: { name: 'Module Colors', meta: 'Rectangle 7–19 → Module Color 1–13' },
      tables: { name: 'Table Styles', meta: 'Headers, wrapper, alternate rows, borders' },
      typography: { name: 'Typography', meta: 'Body text, headings and links' },
      navigation: { name: 'Navigation', meta: 'Main nav, secondary nav levels and sidebar' }
    };
    Object.keys(groups).forEach(key => {
      Object.assign(groups[key], { used: false, applied: 0, failed: 0, missing: [] });
    });
    let currentGroup = null;
    let skinsCreated = 0;

    function startGroup(key) {
      currentGroup = groups[key];
      currentGroup.used = true;
    }

    // Record a Figma node that wasn't in the file, e.g. 'Rectangle 9 (Module Color 3)' → 'Rectangle 9'
    function markMissing(item) {
      if (currentGroup) currentGroup.missing.push(item.replace(/\s*\([^)]*\)$/, ''));
    }

    function recordSkinResults(results) {
      const g = groups.skins;
      g.used = true;
      skinsCreated = results.created;
      g.applied = results.created + results.skipped;
      g.failed = results.failed;
      const parts = [];
      if (results.created) parts.push(`${results.created} created`);
      if (results.skipped) parts.push(`${results.skipped} already existed`);
      if (results.failed) parts.push(`${results.failed} failed`);
      if (parts.length === 0) {
        g.failed = 1;
        parts.push('Design Center wasn’t ready, so no skins were created');
      }
      g.meta = parts.join(' · ');
    }

    function groupStatus(g) {
      if (g.failed > 0) return { cls: 'cpt-badge-error', label: 'Errors' };
      if (g.missing.length > 0) return { cls: 'cpt-badge-warning', label: g.applied > 0 ? 'Partial' : 'Not found' };
      if (g.applied > 0) return { cls: 'cpt-badge-success', label: 'Applied' };
      return { cls: 'cpt-badge-warning', label: 'No changes' };
    }

    function groupMeta(g) {
      const missing = [...new Set(g.missing)];
      const parts = [];
      if (g.failed > 0 && g !== groups.skins) parts.push(`${g.failed} couldn’t be set (see console)`);
      if (missing.length > 0) {
        const more = missing.length > 3 ? ` and ${missing.length - 3} more` : '';
        parts.push(`Not in the file: ${missing.slice(0, 3).join(', ')}${more}`);
      }
      return parts.length ? parts.join(' · ') : g.meta;
    }

    // Logging function — details go to the console; the UI shows the per-group summary
    function log(message, type = 'info') {
      if (currentGroup) {
        if (type === 'success') currentGroup.applied++;
        if (type === 'error') currentGroup.failed++;
      }
      console.log(`${TOOL_NAME} ${message}`);
    }

    // Progress helpers
    function tick() {
      return new Promise(function(resolve) { setTimeout(resolve, 0); });
    }

    function updateProgress(label) {
      if (progressText) progressText.textContent = label;
    }

    // ==================== SCREENS ====================

    function showRunning(title) {
      phase = 'running';
      overlay.classList.add('cpt-dark');
      overlay.innerHTML = `
        <div class="cpt-card" role="alertdialog" aria-live="polite" aria-busy="true">
          <div class="cpt-spinner"></div>
          <p class="cpt-card-title"></p>
          <p class="cpt-card-detail" id="cp-toolkit-amc-progress-text">Starting…</p>
          <button type="button" class="cpt-dismiss">Dismiss</button>
        </div>
      `;
      overlay.querySelector('.cpt-card-title').textContent = title;
      progressText = overlay.querySelector('#cp-toolkit-amc-progress-text');

      // Escape hatch if the save hangs; the work itself keeps running
      const dismissBtn = overlay.querySelector('.cpt-dismiss');
      dismissBtn.addEventListener('click', () => {
        dismissed = true;
        closeOverlay();
      });
      setTimeout(() => dismissBtn.classList.add('cpt-visible'), 20000);
    }

    /**
     * Completion screen. All dynamic text is set via textContent.
     * @param {object} opts - { ok, heading, title, detail, reload } — reload makes Done hard-refresh the page
     */
    function showDone(opts) {
      if (dismissed) return;
      phase = 'done';
      overlay.innerHTML = `
        <div class="cpt-modal cpt-modal-sm" role="dialog" aria-modal="true" aria-labelledby="cp-toolkit-amc-title">
          <div class="cpt-header">
            <h2 class="cpt-title" id="cp-toolkit-amc-title"></h2>
            <button type="button" id="cp-toolkit-amc-close" class="cpt-close" aria-label="Close">&times;</button>
          </div>
          <div class="cpt-body">
            <div class="cpt-summary">
              <div class="cpt-summary-icon"></div>
              <p class="cpt-summary-title"></p>
              <p class="cpt-summary-detail"></p>
            </div>
            <div class="cpt-list"></div>
          </div>
          <div class="cpt-footer">
            <button type="button" id="cp-toolkit-amc-done" class="cpt-btn cpt-btn-primary">Done</button>
          </div>
        </div>
      `;

      overlay.querySelector('.cpt-title').textContent = opts.heading;
      const icon = overlay.querySelector('.cpt-summary-icon');
      icon.textContent = opts.ok ? '✓' : '!';
      if (!opts.ok) icon.classList.add('cpt-error');
      overlay.querySelector('.cpt-summary-title').textContent = opts.title;
      overlay.querySelector('.cpt-summary-detail').textContent = opts.detail;

      const list = overlay.querySelector('.cpt-list');
      const rows = Object.keys(groups).map(key => groups[key]).filter(g => g.used);
      rows.forEach(g => {
        const status = groupStatus(g);
        const row = document.createElement('div');
        row.className = 'cpt-list-row';
        const info = document.createElement('div');
        info.className = 'cpt-list-row-info';
        const name = document.createElement('div');
        name.className = 'cpt-list-row-name';
        name.textContent = g.name;
        const meta = document.createElement('div');
        meta.className = 'cpt-list-row-meta';
        meta.textContent = groupMeta(g);
        if (g.missing.length > 3) meta.title = [...new Set(g.missing)].join(', ');
        const badge = document.createElement('span');
        badge.className = 'cpt-badge ' + status.cls;
        badge.textContent = status.label;
        info.appendChild(name);
        info.appendChild(meta);
        row.appendChild(info);
        row.appendChild(badge);
        list.appendChild(row);
      });
      if (rows.length === 0) list.style.display = 'none';

      const doneBtn = overlay.querySelector('#cp-toolkit-amc-done');
      doneBtn.addEventListener('click', opts.reload ? hardReload : closeOverlay);
      overlay.querySelector('#cp-toolkit-amc-close').addEventListener('click', closeOverlay);
      doneBtn.focus();
    }

    // Summary of a normal run; `detail` explains the save state
    function showSummary(detail, reload) {
      const used = Object.keys(groups).map(key => groups[key]).filter(g => g.used);
      const anyFailed = used.some(g => g.failed > 0);
      const appliedCount = used.filter(g => g.applied > 0).length;
      showDone({
        ok: !anyFailed,
        heading: anyFailed ? 'Completed with Errors' : 'Styles Applied',
        title: anyFailed ? 'Finished with errors' : `${appliedCount} group${appliedCount === 1 ? '' : 's'} applied`,
        detail: anyFailed ? `Some styles couldn’t be set (details are in the browser console). ${detail}` : detail,
        reload: reload
      });
    }

    // Start button handler
    startBtn.addEventListener('click', async () => {
      const file = fileInput.files && fileInput.files[0];
      const shouldCreateSkins = skinsCheckbox.checked;
      const yearPrefix = yearInput.value.trim();

      // Button is disabled until one of these is chosen
      if (!file && !shouldCreateSkins) return;

      showRunning(file ? 'Applying your styles…' : 'Creating base skins…');

      try {
        // ==================== CREATE BASE SKINS (if enabled) ====================
        if (shouldCreateSkins) {
          updateProgress('Creating base skins…');
          await tick();
          const skinResults = await createBaseSkins(yearPrefix, log);
          recordSkinResults(skinResults);
        }

        // Skin creation only: Done reloads so the new skins show up
        if (!file) {
          log('--- No Figma file selected - skin creation only ---');
          showSummary(
            skinsCreated > 0
              ? 'Base skins were created. Click Done to reload Design Center and see them.'
              : 'No new skins were created.',
            skinsCreated > 0
          );
          return;
        }

        updateProgress('Parsing Figma JSON…');
        await tick();
        log(`Reading file: ${file.name} (${file.size} bytes)`);
        const text = await readFileAsText(file);
        const figmaJson = JSON.parse(text);
        log('Parsed JSON successfully');

        // Create backup
        if (typeof DesignCenter !== 'undefined' && DesignCenter.themeJSON) {
          window.__applyModuleColors_backup = JSON.parse(JSON.stringify(DesignCenter.themeJSON));
          log('Created backup (window.__applyModuleColors_backup)');
        }

        let totalApplied = 0;
        let totalFailed = 0;

        // ==================== APPLY MODULE COLORS ====================
        startGroup('modules');
        updateProgress('Applying module colors…');
        await tick();
        log('--- Module Colors (Rectangle 7-19) ---');
        
        for (let rect = 7; rect <= 19; rect++) {
          const nodeName = `Rectangle ${rect}`;
          const slot = rect - 6; // Rectangle 7 = Color 1, etc.
          const node = findNodeByNameTolerant(figmaJson, nodeName);

          if (!node) {
            log(`${nodeName}: NOT FOUND`, 'warning');
            markMissing(`${nodeName} (Module Color ${slot})`);
            continue;
          }

          const colorHex = extractColorFromNode(node, figmaJson);

          if (colorHex) {
            const setResult = setColorToModuleInput(slot, colorHex);
            if (setResult.success) {
              log(`${nodeName} → Color ${slot}: ${colorHex}`, 'success');
              totalApplied++;
            } else {
              log(`${nodeName}: Failed to set - ${setResult.reason}`, 'error');
              totalFailed++;
            }
          } else {
            log(`${nodeName}: No color found`, 'warning');
          }
        }

        // ==================== APPLY TABLE STYLES ====================
        startGroup('tables');
        updateProgress('Applying table styles…');
        await tick();
        log('--- Table Styles (via SiteStyles) ---');
        
        for (const mapping of TABLE_STYLE_MAPPINGS) {
          const nodeName = `Rectangle ${mapping.rectangle}`;
          const node = findNodeByNameTolerant(figmaJson, nodeName);

          if (!node) {
            log(`${nodeName}: NOT FOUND`, 'warning');
            markMissing(`${nodeName} (Table Styles)`);
            continue;
          }

          const colorHex = extractColorFromNode(node, figmaJson);
          
          if (colorHex) {
            for (const target of mapping.targets) {
              const setResult = setColorToSiteStyle(target.siteStyleIndex, colorHex);
              if (setResult.success) {
                log(`${nodeName} → ${target.name} (SiteStyles[${target.siteStyleIndex}]): ${colorHex}`, 'success');
                totalApplied++;
              } else {
                log(`${nodeName} → ${target.name}: Failed - ${setResult.reason}`, 'error');
                totalFailed++;
              }
            }
          } else {
            log(`${nodeName}: No color found`, 'warning');
          }
        }

        // ==================== APPLY BORDER STYLES ====================
        updateProgress('Applying border styles…');
        await tick();
        log('--- Border Styles (via SiteStyles) ---');
        
        for (const mapping of BORDER_STYLE_MAPPINGS) {
          const nodeName = `Rectangle ${mapping.rectangle}`;
          const node = findNodeByNameTolerant(figmaJson, nodeName);

          if (!node) {
            log(`${nodeName}: NOT FOUND (border)`, 'warning');
            markMissing(`${nodeName} (Border Styles)`);
            continue;
          }

          const borderInfo = extractBorderFromNode(node, figmaJson);
          
          if (borderInfo) {
            const borderDesc = [];
            if (borderInfo.color) borderDesc.push(`color: ${borderInfo.color}`);
            if (borderInfo.width !== null) borderDesc.push(`width: ${borderInfo.width}px`);
            if (borderInfo.style !== null) {
              const styleNames = ['None', 'Solid', 'Dashed', 'Dotted'];
              borderDesc.push(`style: ${styleNames[borderInfo.style] || borderInfo.style}`);
            }
            
            for (const target of mapping.targets) {
              const setResult = setBorderToSiteStyle(target.siteStyleIndex, borderInfo);
              if (setResult.success) {
                log(`${nodeName} → ${target.name} Border (SiteStyles[${target.siteStyleIndex}]): ${borderDesc.join(', ')}`, 'success');
                totalApplied++;
              } else {
                log(`${nodeName} → ${target.name} Border: Failed - ${setResult.reason}`, 'error');
                totalFailed++;
              }
            }
          } else {
            log(`${nodeName}: No border found`, 'warning');
          }
        }

        // ==================== APPLY ADVANCED BORDER STYLES ====================
        updateProgress('Applying advanced border styles…');
        await tick();
        log('--- Advanced Border Styles (via MiscellaneousStyles) ---');

        for (const mapping of ADVANCED_BORDER_STYLE_MAPPINGS) {
          const nodeName = `Rectangle ${mapping.rectangle}`;
          const node = findNodeByNameTolerant(figmaJson, nodeName);

          if (!node) {
            log(`${nodeName}: NOT FOUND (advanced border)`, 'warning');
            markMissing(`${nodeName} (Advanced Border)`);
            continue;
          }

          const borderInfo = extractBorderFromNode(node, figmaJson);

          if (borderInfo) {
            const borderDesc = [];
            if (borderInfo.color) borderDesc.push(`color: ${borderInfo.color}`);
            if (borderInfo.width !== null) borderDesc.push(`width: ${borderInfo.width}px`);
            if (borderInfo.style !== null) {
              const styleNames = ['None', 'Solid', 'Dashed', 'Dotted'];
              borderDesc.push(`style: ${styleNames[borderInfo.style] || borderInfo.style}`);
            }

            for (const target of mapping.targets) {
              const setResult = setBorderToSiteStyleAdvanced(target.siteStyleIndex, borderInfo);
              if (setResult.success) {
                log(`${nodeName} → ${target.name} Border (Advanced): ${setResult.css}`, 'success');
                totalApplied++;
              } else {
                log(`${nodeName} → ${target.name} Border (Advanced): Failed - ${setResult.reason}`, 'error');
                totalFailed++;
              }
            }
          } else {
            log(`${nodeName}: No border found`, 'warning');
          }
        }

        // ==================== APPLY TEXT/FONT STYLES ====================
        startGroup('typography');
        updateProgress('Applying text/font styles…');
        await tick();
        log('--- Text/Font Styles (via SiteStyles) ---');

        for (const mapping of TEXT_STYLE_MAPPINGS) {
          const nodeName = mapping.figmaNodeName;
          // Use exact matching for text styles to avoid "headline" matching "headline-2"
          const node = findNodeByNameExact(figmaJson, nodeName);

          if (!node) {
            log(`"${nodeName}": NOT FOUND`, 'warning');
            markMissing(`"${nodeName}" (Font Style)`);
            continue;
          }

          const fontInfo = extractFontStyleFromNode(node, figmaJson);

          if (fontInfo) {
            // If fontColorOnly flag is set, only keep the color
            const fontInfoToApply = mapping.fontColorOnly
              ? { color: fontInfo.color, family: null, size: null }
              : fontInfo;

            const setResult = setFontStyleToSiteStyle(mapping.siteStyleIndex, fontInfoToApply, {
              useLinkColorProperties: mapping.useLinkColorProperties || false,
              enableUnderline: mapping.enableUnderline || false
            });

            if (setResult.success && setResult.applied && setResult.applied.length > 0) {
              log(`"${nodeName}" → ${mapping.name} (SiteStyles[${mapping.siteStyleIndex}]): ${setResult.applied.join(', ')}`, 'success');
              totalApplied++;
            } else if (setResult.success) {
              // Success but nothing was applied (all values were null/undefined)
              log(`"${nodeName}" → ${mapping.name}: Found but no values to apply`, 'warning');
            } else {
              log(`"${nodeName}" → ${mapping.name}: Failed - ${setResult.reason}`, 'error');
              totalFailed++;
            }
          } else {
            log(`"${nodeName}": No font styles found`, 'warning');
          }
        }

        // ==================== APPLY SECONDARY NAV STYLES ====================
        startGroup('navigation');
        updateProgress('Applying secondary nav styles…');
        await tick();
        log('--- Secondary Nav Styles (via MenuStyles) ---');

        // First, set SecondaryWrapper to Accordions mode (required for Level 1, 2, 3 items to appear)
        const accordionResult = setSecondaryWrapperToAccordions();
        if (accordionResult.success) {
          log('SecondaryWrapper (MenuStyles[7]) SubMenuType → "1" (Accordions)', 'success');
          totalApplied++;
        } else {
          log(`SecondaryWrapper SubMenuType: Failed - ${accordionResult.reason}`, 'error');
          totalFailed++;
        }

        // Clear Secondary Menu Item colors (no background or font colors - should inherit)
        const clearResult = clearSecondaryMenuItemColors();
        if (clearResult.success) {
          log(`Secondary Menu Item (MenuStyles[10]) Colors cleared: ${clearResult.cleared.join(', ')}`, 'success');
          totalApplied++;
        } else {
          log(`Secondary Main Item Colors: Failed - ${clearResult.reason}`, 'error');
          totalFailed++;
        }

        // Apply padding to secondary nav menu items
        for (const target of SECONDARY_NAV_PADDING.targets) {
          const paddingResult = setPaddingToMenuStyle(target.menuStyleIndex, SECONDARY_NAV_PADDING.values);
          if (paddingResult.success && paddingResult.applied && paddingResult.applied.length > 0) {
            log(`${target.name} (MenuStyles[${target.menuStyleIndex}]) Padding: ${paddingResult.applied.join(', ')}`, 'success');
            totalApplied++;
          } else if (paddingResult.success) {
            log(`${target.name}: Padding - no values to apply`, 'warning');
          } else {
            log(`${target.name} Padding: Failed - ${paddingResult.reason}`, 'error');
            totalFailed++;
          }
        }

        // Apply background colors from Figma rectangles
        for (const mapping of SECONDARY_NAV_STYLE_MAPPINGS) {
          const nodeName = `Rectangle ${mapping.rectangle}`;
          const node = findNodeByNameTolerant(figmaJson, nodeName);

          if (!node) {
            log(`${nodeName}: NOT FOUND`, 'warning');
            markMissing(`${nodeName} (Secondary Nav)`);
            continue;
          }

          const colorHex = extractColorFromNode(node, figmaJson);

          if (colorHex) {
            for (const target of mapping.targets) {
              const setResult = setColorToMenuStyle(target.menuStyleIndex, target.property, colorHex);
              if (setResult.success) {
                log(`${nodeName} → ${target.name} (MenuStyles[${target.menuStyleIndex}].${target.property}): ${colorHex}`, 'success');
                totalApplied++;
              } else {
                log(`${nodeName} → ${target.name}: Failed - ${setResult.reason}`, 'error');
                totalFailed++;
              }
            }
          } else {
            log(`${nodeName}: No color found`, 'warning');
          }
        }

        // ==================== APPLY SIDEBAR CONTAINER STYLES ====================
        updateProgress('Applying sidebar container styles…');
        await tick();
        log('--- Sidebar Container Styles (via ContainerStyles) ---');

        for (const mapping of SIDEBAR_CONTAINER_STYLE_MAPPINGS) {
          const nodeName = `Rectangle ${mapping.rectangle}`;
          const node = findNodeByNameTolerant(figmaJson, nodeName);

          if (!node) {
            log(`${nodeName}: NOT FOUND`, 'warning');
            markMissing(`${nodeName} (Sidebar Container)`);
            continue;
          }

          const colorHex = extractColorFromNode(node, figmaJson);

          if (colorHex) {
            const setResult = setColorToContainerStyle(mapping.containerSelector, mapping.property, colorHex);
            if (setResult.success) {
              log(`${nodeName} → ${mapping.name} (ContainerStyles.${mapping.property}): ${colorHex}`, 'success');
              totalApplied++;
            } else {
              log(`${nodeName} → ${mapping.name}: Failed - ${setResult.reason}`, 'error');
              totalFailed++;
            }
          } else {
            log(`${nodeName}: No color found`, 'warning');
          }
        }

        // ==================== APPLY MAIN NAV FONT STYLES ====================
        updateProgress('Applying main nav font styles…');
        await tick();
        log('--- Main Nav Font Styles (via MenuStyles) ---');

        for (const mapping of MAIN_NAV_FONT_STYLE_MAPPINGS) {
          const nodeName = mapping.figmaNodeName;
          // Use tolerant matching for text nodes
          const node = findNodeByNameTolerant(figmaJson, nodeName);

          if (!node) {
            log(`"${nodeName}": NOT FOUND`, 'warning');
            markMissing(`"${nodeName}" (Main Nav Font)`);
            continue;
          }

          const fontInfo = extractFontStyleFromNode(node, figmaJson);

          if (fontInfo && (fontInfo.color || fontInfo.family || fontInfo.size || fontInfo.weight)) {
            for (const target of mapping.targets) {
              const setResult = setFontStyleToMenuStyle(target.menuStyleIndex, {
                color: fontInfo.color,
                family: fontInfo.family,
                size: fontInfo.size,
                weight: fontInfo.weight
              });
              if (setResult.success && setResult.applied && setResult.applied.length > 0) {
                log(`"${nodeName}" → ${target.name} (MenuStyles[${target.menuStyleIndex}]): ${setResult.applied.join(', ')}`, 'success');
                totalApplied++;
              } else if (setResult.success) {
                log(`"${nodeName}" → ${target.name}: Found but no values to apply`, 'warning');
              } else {
                log(`"${nodeName}" → ${target.name}: Failed - ${setResult.reason}`, 'error');
                totalFailed++;
              }
            }
          } else {
            log(`"${nodeName}": No font styles found`, 'warning');
          }
        }

        // ==================== APPLY SECONDARY NAV FONT STYLES ====================
        updateProgress('Applying secondary nav font styles…');
        await tick();
        log('--- Secondary Nav Font Styles (via MenuStyles) ---');

        for (const mapping of SECONDARY_NAV_FONT_STYLE_MAPPINGS) {
          const nodeName = mapping.figmaNodeName;
          // Use tolerant matching for text nodes
          const node = findNodeByNameTolerant(figmaJson, nodeName);

          if (!node) {
            log(`"${nodeName}": NOT FOUND`, 'warning');
            markMissing(`"${nodeName}" (Secondary Nav Font)`);
            continue;
          }

          const fontInfo = extractFontStyleFromNode(node, figmaJson);

          if (fontInfo && (fontInfo.color || fontInfo.family)) {
            for (const target of mapping.targets) {
              const setResult = setFontStyleToMenuStyle(target.menuStyleIndex, {
                color: fontInfo.color,
                family: fontInfo.family
              });
              if (setResult.success && setResult.applied && setResult.applied.length > 0) {
                log(`"${nodeName}" → ${target.name} (MenuStyles[${target.menuStyleIndex}]): ${setResult.applied.join(', ')}`, 'success');
                totalApplied++;
              } else if (setResult.success) {
                log(`"${nodeName}" → ${target.name}: Found but no values to apply`, 'warning');
              } else {
                log(`"${nodeName}" → ${target.name}: Failed - ${setResult.reason}`, 'error');
                totalFailed++;
              }
            }
          } else {
            log(`"${nodeName}": No font styles found`, 'warning');
          }
        }

        // ==================== APPLY SECONDARY NAV STATES (component designs) ====================
        // Only present in exports from component-based designs. Runs last so each level's own
        // hover/font colors win over the rectangle pattern and sub-navigation-links above.
        const statesNode = findNodeByNameExact(figmaJson, 'secondary-nav-states');
        if (statesNode && Array.isArray(statesNode.levels)) {
          log('--- Secondary Nav States (per level, via MenuStyles) ---');
          for (const mapping of SECONDARY_NAV_STATE_MAPPINGS) {
            const state = statesNode.levels.find(l => l && l.level === mapping.level);
            if (!state) {
              log(`"${mapping.level}": not in secondary-nav-states`, 'warning');
              continue;
            }
            const setResult = setSecondaryNavStateToMenuStyle(mapping.menuStyleIndex, state, mapping.setBackground);
            if (setResult.success && setResult.applied.length > 0) {
              log(`"${mapping.level}" → ${mapping.name} (MenuStyles[${mapping.menuStyleIndex}]): ${setResult.applied.join(', ')}`, 'success');
              totalApplied++;
            } else if (setResult.success) {
              log(`"${mapping.level}" → ${mapping.name}: Found but no values to apply`, 'warning');
            } else {
              log(`"${mapping.level}" → ${mapping.name}: Failed - ${setResult.reason}`, 'error');
              totalFailed++;
            }
          }
        } else {
          // Component-version sidebar colors are exported as type COMPONENT. If those are here but
          // the states entry isn't, the export came from an older plugin build: hover font colors
          // and underlines aren't applied, and hovers fall back to the rectangle pattern.
          const sidebarNode = findNodeByNameExact(figmaJson, 'Rectangle 53') || findNodeByNameExact(figmaJson, 'Rectangle 54');
          if (sidebarNode && sidebarNode.type === 'COMPONENT') {
            log('--- Secondary Nav States ---');
            log('This export has no "secondary-nav-states", so hover font colors and underlines were not applied. Re-export from the latest CivicPlus Theme Exporter plugin.', 'warning');
          }
        }

        // ==================== SUMMARY & SAVE ====================
        log(`--- Summary: ${totalApplied} applied, ${totalFailed} failed ---`);
        currentGroup = null;

        if (totalApplied === 0) {
          showDone({
            ok: false,
            heading: 'Nothing Applied',
            title: 'Nothing was applied',
            detail: 'Nothing in this file matched the theme, so nothing was saved. Check that it’s an export from the CivicPlus Theme Exporter plugin.',
            reload: skinsCreated > 0
          });
          return;
        }

        if (typeof saveTheme !== 'function') {
          log('saveTheme() not available - please save manually', 'warning');
          showSummary('The styles were applied but couldn’t be saved automatically. Save the theme in Design Center to keep them.', false);
          return;
        }

        // Auto-save, then show the summary; Done hard-refreshes the page
        updateProgress('Saving theme…');
        await tick();
        log('Saving theme...');

        let saveSettled = false;
        let saveFallback = null;

        function onSaveComplete() {
          if (saveSettled) return;
          saveSettled = true;
          $(document).off('ajaxComplete', onSaveComplete);
          clearTimeout(saveFallback);
          log('Theme saved!');
          updateProgress('Theme saved. Finishing up…');
          // Give the server a moment to propagate changes before Done reloads
          setTimeout(() => {
            showSummary('Your Figma styles were added to the current theme and saved. Click Done to reload Design Center and see them.', true);
          }, 2000);
        }

        // Use setTimeout to let the UI update before calling save
        setTimeout(() => {
          try {
            // Listen for AJAX complete to know when save is done
            $(document).on('ajaxComplete', onSaveComplete);

            // Call saveTheme - this triggers an async AJAX request
            saveTheme();

            // Fallback in case ajaxComplete doesn't fire (15 seconds)
            saveFallback = setTimeout(() => {
              if (saveSettled) return;
              saveSettled = true;
              $(document).off('ajaxComplete', onSaveComplete);
              log('Save timeout - showing results anyway', 'warning');
              showSummary('The save didn’t confirm in time. Click Done to reload and check that your changes stuck.', true);
            }, 15000);
          } catch (saveErr) {
            saveSettled = true;
            $(document).off('ajaxComplete', onSaveComplete);
            log(`Save failed: ${saveErr.message}`, 'error');
            showDone({
              ok: false,
              heading: 'Save Failed',
              title: 'The theme wasn’t saved',
              detail: `${saveErr.message}. The styles are still applied on this page, so try saving the theme from Design Center.`,
              reload: false
            });
          }
        }, 50);

      } catch (err) {
        log(`Error: ${err.message}`, 'error');
        console.error(TOOL_NAME, err);
        // Base skins are created on the server before the file is read, so they
        // exist even when styling fails — reload so they show up.
        showDone({
          ok: false,
          heading: 'Error',
          title: 'Couldn’t apply styles',
          detail: skinsCreated > 0
            ? `${err.message}. No styles were applied, but ${skinsCreated} base skin${skinsCreated === 1 ? ' was' : 's were'} already created. Click Done to reload and see them.`
            : `${err.message}. Nothing was saved.`,
          reload: skinsCreated > 0
        });
      }
    });

    return overlay;
  }

  // ==================== MAIN ====================

  // Check if we're on the Theme Manager page
  if (!/designcenter\/themes/i.test(window.location.pathname)) {
    alert(`${TOOL_NAME}\n\nThis tool only works on the Theme Manager page.\n\nPlease navigate to /DesignCenter/Themes/ and try again.`);
    return;
  }

  // Create and show the overlay
  createOverlay();
  console.log(`${TOOL_NAME} Overlay opened`);

})();
