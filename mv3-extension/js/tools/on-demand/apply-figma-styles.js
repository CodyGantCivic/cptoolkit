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
 *   - "content-area" → #mainWrapTS Background, Border (corner radii) and Shadow fields
 *   - "feature-column" → #featureColumn advanced styles: desktop-only border-left divider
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
 *   5  = MegaMenuWrapper (mega menu wrapper) - gets BackgroundColor + advanced border-radius /
 *        box-shadow from the Figma "mega-menu" entry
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

  // The server rejects menu advanced styles longer than this (see helpers/advanced-styles-limits.js)
  const MENU_ADVANCED_STYLES_LIMIT = 1000;

  /**
   * Set CSS declarations in a MenuStyle entry's advanced styles (MiscellaneousStyles).
   * Replaces an existing declaration of the same property instead of adding a duplicate, and
   * leaves every other declaration alone. Only the exact property is replaced: "border-radius"
   * doesn't touch "border-top-left-radius", "padding" doesn't touch "padding-top".
   * @param {number} menuStyleIndex - Index in DesignCenter.themeJSON.MenuStyles array
   * @param {object} declarations - { 'border-radius': '0 0 10px 10px', 'box-shadow': '...' }
   */
  function setAdvancedCssToMenuStyle(menuStyleIndex, declarations) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.MenuStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.MenuStyles not available' };
    }

    const menuStyles = DesignCenter.themeJSON.MenuStyles;
    if (menuStyleIndex < 0 || menuStyleIndex >= menuStyles.length) {
      return { success: false, reason: `MenuStyle index ${menuStyleIndex} out of range (0-${menuStyles.length - 1})` };
    }

    try {
      const style = menuStyles[menuStyleIndex];
      let miscStyles = style.MiscellaneousStyles || '';
      const applied = [];

      for (const [property, value] of Object.entries(declarations || {})) {
        if (!value) continue;
        // Start of text or after ; } or whitespace, so a longer property name never matches.
        // Only top-level declarations are replaced, not ones inside a nested rule's { }.
        const existing = new RegExp('(^|[;}\\s])' + property.replace(/-/g, '\\-') + '\\s*:[^;{}]*;?', 'gi');
        miscStyles = miscStyles.replace(existing, (match, before, offset, text) => {
          const prefix = text.slice(0, offset);
          const depth = (prefix.match(/{/g) || []).length - (prefix.match(/}/g) || []).length;
          return depth > 0 ? match : before;
        }).replace(/\n\s*\n/g, '\n').trim(); // no blank line where the old one was
        if (miscStyles && !miscStyles.endsWith(';') && !miscStyles.endsWith('}')) miscStyles += ';';
        miscStyles += (miscStyles ? '\n' : '') + `${property}: ${value};`;
        applied.push(`${property}: ${value}`);
      }

      style.MiscellaneousStyles = miscStyles.trim();

      // Mark as modified so saveTheme() will include it
      if (typeof DesignCenter.recordStatus !== 'undefined') {
        style.RecordStatus = DesignCenter.recordStatus.Modified;
      } else {
        style.RecordStatus = 2; // 2 = Modified
      }

      return {
        success: true,
        applied,
        tooLong: style.MiscellaneousStyles.length > MENU_ADVANCED_STYLES_LIMIT,
        length: style.MiscellaneousStyles.length
      };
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

  // ==================== CONTAINER STYLES ====================
  // #mainWrapTS (content area) and #featureColumn (feature divider) come from the plugin's
  // "content-area" / "feature-column" entries.

  // The container's style entry to write to. A container with a Wrapper added has two entries
  // sharing one ID (WrapperDepth 0 = Wrapper, 1 = Inner); styles belong on the Inner one.
  function containerStyleFor(selector) {
    const containerStyles = DesignCenter.themeJSON.ContainerStyles;
    const direct = document.querySelector(`${selector} > .contentContainerID`);
    const any = direct || document.querySelector(`${selector} .contentContainerID`);
    const id = any ? (any.textContent || '').trim() : '';
    if (!id) return null;
    let found = null;
    for (const style of containerStyles) {
      if (style.ContentContainerID === id && (!found || (style.WrapperDepth || 0) > (found.WrapperDepth || 0))) found = style;
    }
    return found;
  }

  function markModified(style) {
    style.RecordStatus = typeof DesignCenter.recordStatus !== 'undefined' ? DesignCenter.recordStatus.Modified : 2;
  }

  // Container field values: corners are { Value, Unit: 1 } (px); shadow offsets, blur and spread
  // are plain px numbers, and the five shadows are ShadowColor, ShadowColor2 ... ShadowColor5.
  const CONTAINER_CORNERS = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'];
  const CONTAINER_SHADOW_SLOTS = 5;

  // Drop declarations of these properties from a container's own rule (the Advanced Styles text
  // before the first "}"; later rules and media queries are left alone)
  function removeOwnDeclarations(text, properties) {
    const cut = text.indexOf('}');
    let head = cut === -1 ? text : text.slice(0, cut);
    const tail = cut === -1 ? '' : text.slice(cut);
    properties.forEach(property => {
      head = head.replace(ownDeclaration(property, 'gi'), (match, before) => before);
    });
    return head + tail;
  }

  // "property: value;" at the start of the text or after ; or whitespace (so "border-radius"
  // never matches inside "border-top-left-radius"), plus the line break after it
  function ownDeclaration(property, flags) {
    return new RegExp('(^|[;\\s])' + property.replace(/-/g, '\\-') + '\\s*:[^;\\n]*;?[ \\t]*\\n?', flags);
  }

  /**
   * #mainWrapTS from the plugin's "content-area" entry, in the container's own tabs:
   * Background (BackgroundColor), Border (the four corner radii) and Shadow (up to five).
   * The same properties are removed from its Advanced Styles, so leftovers from an earlier
   * run can't override the fields.
   * @param {object} entry - { background: '#ffffff', radius: [12, 12, 12, 12],
   *                           shadows: [{ x, y, blur, spread, color, inset }] }
   */
  function setContentAreaFields(entry) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.ContainerStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.ContainerStyles not available' };
    }
    const style = containerStyleFor('#mainWrapTS');
    if (!style) return { success: false, reason: 'Container #mainWrapTS not found on this page' };

    const applied = [];
    const replaced = [];
    if (entry.background) {
      style.BackgroundColor = entry.background;
      applied.push(`Background ${entry.background}`);
      replaced.push('background', 'background-color');
    }
    const radius = Array.isArray(entry.radius) && entry.radius.length === 4 ? entry.radius : null;
    if (radius && radius.some(r => r > 0)) {
      CONTAINER_CORNERS.forEach((corner, i) => {
        style['BorderRadius' + corner] = { Value: Math.round((radius[i] || 0) * 100) / 100, Unit: 1 };
      });
      const same = radius.every(r => r === radius[0]);
      applied.push(`Corners ${same ? radius[0] + 'px' : radius.map(r => r + 'px').join(' ')}`);
      replaced.push('border-radius');
    }
    const shadows = Array.isArray(entry.shadows) ? entry.shadows.slice(0, CONTAINER_SHADOW_SLOTS) : [];
    shadows.forEach((shadow, i) => {
      const n = i === 0 ? '' : String(i + 1);
      style['ShadowColor' + n] = shadow.color;
      style['ShadowOffsetX' + n] = shadow.x || 0;
      style['ShadowOffsetY' + n] = shadow.y || 0;
      style['ShadowBlurRadius' + n] = shadow.blur || 0;
      style['ShadowSpreadRadius' + n] = shadow.spread || 0;
      style['ShadowInset' + n] = !!shadow.inset;
      applied.push(`Shadow ${shadow.inset ? 'inset ' : ''}${shadow.x || 0}px ${shadow.y || 0}px ${shadow.blur || 0}px ${shadow.spread || 0}px ${shadow.color}`);
    });
    if (shadows.length) replaced.push('box-shadow');
    if (!applied.length) return { success: false, reason: 'the export has no background, corners or shadow for it' };

    const before = style.MiscellaneousStyles || '';
    const after = removeOwnDeclarations(before, replaced);
    if (after !== before) {
      style.MiscellaneousStyles = after;
      const ownRule = before.split('}')[0];
      const removed = replaced.filter(property => ownDeclaration(property, 'i').test(ownRule));
      applied.push(`removed ${removed.join(', ')} from Advanced Styles`);
    }
    markModified(style);
    return { success: true, applied };
  }

  // Desktop-only divider on #featureColumn (only when the columns sit side by side). The block
  // is written last and left open (the CMS closes the container's rule), and a block written by
  // an earlier run is replaced rather than repeated.
  const FEATURE_COLUMN_MEDIA = '(min-width: 63em)';
  const FEATURE_COLUMN_MARGIN = '1.5em 0';

  function setFeatureColumnDivider(borderLeft) {
    if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON || !DesignCenter.themeJSON.ContainerStyles) {
      return { success: false, reason: 'DesignCenter.themeJSON.ContainerStyles not available' };
    }
    const style = containerStyleFor('#featureColumn');
    if (!style) return { success: false, reason: 'Container #featureColumn not found on this page' };

    const previous = /\s*\}\s*@media\s*\(min-width:\s*63em\)\s*\{\s*#featureColumn\s*\{[^{}]*\}\s*$/i;
    const kept = (style.MiscellaneousStyles || '').replace(previous, '').replace(/\s+$/, '');
    const block = [
      '}',
      '',
      `@media ${FEATURE_COLUMN_MEDIA} {`,
      '  #featureColumn {',
      `    border-left: ${borderLeft};`,
      `    margin: ${FEATURE_COLUMN_MARGIN};`,
      '  }'
    ].join('\n');
    style.MiscellaneousStyles = (kept ? kept + '\n' : '') + block;
    markModified(style);
    return { success: true, applied: [`border-left: ${borderLeft}`, `margin: ${FEATURE_COLUMN_MARGIN}`] };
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

  // ==================== SAVE HELPERS ====================

  // How long to wait for a save. Saving several new skins at once can take
  // well over 15 s, and the save is confirmed as soon as it lands anyway.
  const SAVE_TIMEOUT_MS = 45000;

  /**
   * Call the CMS saveTheme() and wait until it finishes. Resolves true when
   * the save finished, false when it didn't within timeoutMs. Rejects if
   * saveTheme() throws. The save counts as finished on the first of:
   *  - jQuery ajaxStop: every request on the page is done
   *  - a completed POST whose URL mentions "save": ajaxStop alone never
   *    fires while some other request on the page is still open
   *  - every skin that was new before the save has its real ID
   * plus a second for the page to catch up.
   */
  function saveThemeAndWait(timeoutMs) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let poll = null;
      const timer = setTimeout(() => finish(false), timeoutMs || SAVE_TIMEOUT_MS);
      const events = 'ajaxStop.cptSaveWait ajaxComplete.cptSaveWait';

      // New skins only get a real ID once the save has landed
      const deleted = DesignCenter.recordStatus ? DesignCenter.recordStatus.Deleted : undefined;
      const newSkinNames = (DesignCenter.themeJSON.WidgetSkins || [])
        .filter(s => s.Name && !(s.WidgetSkinID > 0) && (deleted === undefined || s.RecordStatus !== deleted))
        .map(s => s.Name);

      function stopWatching() {
        clearTimeout(timer);
        clearInterval(poll);
        $(document).off(events);
      }

      function finish(ok) {
        if (settled) return;
        settled = true;
        stopWatching();
        resolve(ok);
      }

      function finishSoon() {
        if (settled) return;
        stopWatching();
        setTimeout(() => finish(true), 1000);
      }

      $(document).on('ajaxStop.cptSaveWait', finishSoon);
      $(document).on('ajaxComplete.cptSaveWait', (event, xhr, settings) => {
        if (settings && /post/i.test(settings.type || '') && /save/i.test(settings.url || '')) finishSoon();
      });
      if (newSkinNames.length > 0) {
        poll = setInterval(() => {
          const allSaved = newSkinNames.every(n => {
            const skin = findLiveSkinByName(n);
            return skin && skin.WidgetSkinID > 0;
          });
          if (allSaved) finishSoon();
        }, 250);
      }

      try {
        saveTheme();
      } catch (e) {
        settled = true;
        stopWatching();
        reject(e);
      }
    });
  }

  function findLiveSkinByName(name) {
    const lower = name.toLowerCase();
    const deleted = DesignCenter.recordStatus ? DesignCenter.recordStatus.Deleted : undefined;
    return (DesignCenter.themeJSON.WidgetSkins || []).find(s =>
      s.Name && s.Name.toLowerCase() === lower && (deleted === undefined || s.RecordStatus !== deleted)
    ) || null;
  }

  /**
   * After a save, new skins get their real IDs (they start at -1). Wait until
   * every named skin that exists has one. Resolves with the names still
   * without an ID when timeoutMs runs out (empty when all are ready).
   */
  async function waitForSkinIds(names, timeoutMs) {
    const started = Date.now();
    for (;;) {
      const waiting = names.filter(n => {
        const skin = findLiveSkinByName(n);
        return skin && !(skin.WidgetSkinID > 0);
      });
      if (waiting.length === 0 || Date.now() - started > (timeoutMs || 15000)) return waiting;
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }

  // Names the base skins get for a prefix, e.g. "2026 - Default"
  function baseSkinNames(prefix) {
    return BASE_SKIN_NAMES.map(n => (prefix ? `${prefix} - ${n}` : n));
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

/* ---------- Wizard steps ---------- */

${S} [hidden] {
  display: none !important;
}

${S} .cpt-steps {
  display: flex;
  gap: 6px;
  margin: 0 0 18px;
}

${S} .cpt-steps span {
  flex: 1;
  padding: 6px 10px;
  border-radius: 6px;
  background: #f1efee;
  font-size: 12px;
  font-weight: 600;
  color: var(--ink-faint);
  text-align: center;
}

${S} .cpt-steps span.cpt-past {
  color: var(--ink-soft);
}

${S} .cpt-steps span.cpt-on {
  background: var(--red-tint);
  color: var(--red);
}

${S} .cpt-chain {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}

${S} .cpt-check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 0 0 10px;
  font-size: 14px;
  color: var(--ink);
  cursor: pointer;
}

${S} .cpt-check input[type="checkbox"] {
  width: 16px;
  height: 16px;
  margin: 2px 0 0;
  flex-shrink: 0;
  accent-color: var(--red);
  cursor: pointer;
}

${S} .cpt-check strong {
  display: block;
  font-weight: 600;
}

${S} .cpt-check-hint {
  display: block;
  font-size: 12px;
  color: var(--ink-faint);
}

${S} .cpt-field {
  margin: 0 0 16px;
}

${S} .cpt-field label {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ink);
}

${S} .cpt-field-hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--ink-faint);
}

${S} .cpt-sub {
  margin: 0 0 18px 26px;
}

${S} .cpt-section-label {
  margin: 20px 0 8px;
  font-size: 14px;
  font-weight: 600;
}

${S} .cpt-sd-skins {
  border: 1px solid #eceae9;
  border-radius: 10px;
}

${S} .cpt-sd-type {
  padding: 10px 14px;
}

${S} .cpt-sd-type + .cpt-sd-type {
  border-top: 1px solid #eceae9;
}

${S} .cpt-sd-type-name {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
}

${S} .cpt-sd-type-note {
  font-weight: 400;
  color: var(--ink-faint);
}

${S} .cpt-sd-type .cpt-check {
  margin: 0 0 4px;
  font-size: 13px;
}

${S} .cpt-sd-none {
  margin: 0;
  font-size: 12px;
  color: var(--ink-faint);
}

${S} .cpt-tag {
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--red-tint);
  font-size: 11px;
  font-weight: 600;
  color: var(--red);
}

${S} .cpt-list-heading {
  padding: 8px 14px;
  background: var(--surface-alt);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--ink-soft);
}

${S} .cpt-list-heading + .cpt-list-row,
${S} .cpt-list-row + .cpt-list-heading {
  border-top: 1px solid #eceae9;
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
          <div class="cpt-steps" id="cp-toolkit-amc-steps" hidden></div>
          <div class="cpt-step" data-step="figma">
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

          <!-- Optional later steps (shown only when their tools are loaded) -->
          <div class="cpt-chain" id="cp-toolkit-amc-chain" hidden>
            <p class="cpt-file-label">Then run</p>
            <label class="cpt-check" id="cp-toolkit-amc-run-sd-row">
              <input type="checkbox" id="cp-toolkit-amc-run-sd">
              <span><strong>Setup Defaults V2</strong><span class="cpt-check-hint">Theme, container and widget skin defaults</span></span>
            </label>
            <label class="cpt-check" id="cp-toolkit-amc-run-gs-row">
              <input type="checkbox" id="cp-toolkit-amc-run-gs">
              <span><strong>Generate Skins</strong><span class="cpt-check-hint">Create or update widget skins from a skins JSON</span></span>
            </label>
            <p class="cpt-skins-hint">Steps run in order: Figma styles, Setup Defaults, then Generate Skins. Each one saves before the next starts.</p>
          </div>
          </div>

          <div class="cpt-step" data-step="gs" hidden></div>
          <div class="cpt-step" data-step="sd" hidden></div>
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
    // Cancel on the first step, Back on later ones
    cancelBtn.addEventListener('click', () => {
      if (stepIndex === 0) closeOverlay();
      else showStep(stepIndex - 1);
    });
    document.addEventListener('keydown', onKeydown, true);

    // syncStartEnabled() is with the wizard code further down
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
      navigation: { name: 'Navigation', meta: 'Main nav, mega menu, secondary nav levels and sidebar' },
      layout: { name: 'Page Layout', meta: 'Content area corners and background, feature column divider' }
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

    // In a multi-step run this names the current step ("Step 2 of 3 · …")
    let progressPrefix = '';

    function updateProgress(label) {
      if (progressText) progressText.textContent = progressPrefix + label;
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
      let rowCount = 0;

      function addRow(r) {
        const row = document.createElement('div');
        row.className = 'cpt-list-row';
        const info = document.createElement('div');
        info.className = 'cpt-list-row-info';
        const name = document.createElement('div');
        name.className = 'cpt-list-row-name';
        name.textContent = r.name;
        const meta = document.createElement('div');
        meta.className = 'cpt-list-row-meta';
        meta.textContent = r.meta;
        if (r.title) meta.title = r.title;
        const badge = document.createElement('span');
        badge.className = 'cpt-badge ' + r.cls;
        badge.textContent = r.label;
        info.appendChild(name);
        info.appendChild(meta);
        row.appendChild(info);
        row.appendChild(badge);
        list.appendChild(row);
        rowCount++;
      }

      // opts.sections (multi-step runs): [{ title, rows: [{ name, meta, title, cls, label }] }]
      if (opts.sections) {
        opts.sections.forEach(section => {
          const heading = document.createElement('div');
          heading.className = 'cpt-list-heading';
          heading.textContent = section.title;
          list.appendChild(heading);
          section.rows.forEach(addRow);
        });
      } else {
        groupRows().forEach(addRow);
      }
      if (rowCount === 0) list.style.display = 'none';

      const doneBtn = overlay.querySelector('#cp-toolkit-amc-done');
      doneBtn.addEventListener('click', opts.reload ? hardReload : closeOverlay);
      overlay.querySelector('#cp-toolkit-amc-close').addEventListener('click', closeOverlay);
      doneBtn.focus();
    }

    // Completion rows for the Figma groups that ran
    function groupRows() {
      return Object.keys(groups).map(key => groups[key]).filter(g => g.used).map(g => {
        const status = groupStatus(g);
        return {
          name: g.name,
          meta: groupMeta(g),
          title: g.missing.length > 3 ? [...new Set(g.missing)].join(', ') : '',
          cls: status.cls,
          label: status.label
        };
      });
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

    /**
     * The Figma styles step: base skins, then the file's styles, then save.
     * cfg: { file, shouldCreateSkins, yearPrefix }
     * Returns { ok, saved, stopReason, screen }. `screen` is what the dialog
     * shows when this is the only step; ok is false when later steps
     * shouldn't run (stopReason says why).
     */
    async function runFigma(cfg) {
      const file = cfg.file;
      const shouldCreateSkins = cfg.shouldCreateSkins;
      const yearPrefix = cfg.yearPrefix;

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
          return {
            ok: true,
            saved: false,
            screen: {
              kind: 'summary',
              detail: skinsCreated > 0
                ? 'Base skins were created. Click Done to reload Design Center and see them.'
                : 'No new skins were created.',
              reload: skinsCreated > 0
            }
          };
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

        // ==================== APPLY MEGA MENU WRAPPER ====================
        // Main Navigation > Mega Menu Wrapper (MenuStyles[5]): the background goes in the Color
        // field, the corner radius and shadow in its advanced styles. The plugin builds the CSS.
        // Older exports don't have this entry, so a missing one is only noted in the console.
        const megaMenuNode = (figmaJson.children || []).find(c => c && c.name === 'mega-menu');
        if (megaMenuNode) {
          log('--- Mega Menu Wrapper (MenuStyles[5]) ---');
          if (megaMenuNode.background) {
            const setResult = setColorToMenuStyle(5, 'BackgroundColor', megaMenuNode.background);
            if (setResult.success) {
              log(`"mega-menu" → Mega Menu Wrapper: BackgroundColor ${megaMenuNode.background}`, 'success');
              totalApplied++;
            } else {
              log(`"mega-menu" → Mega Menu Wrapper background: Failed - ${setResult.reason}`, 'error');
              totalFailed++;
            }
          }
          const css = megaMenuNode.css || {};
          if (Object.keys(css).length > 0) {
            const cssResult = setAdvancedCssToMenuStyle(5, css);
            if (cssResult.success) {
              log(`"mega-menu" → Mega Menu Wrapper advanced styles: ${cssResult.applied.join('; ')}`, 'success');
              totalApplied++;
              if (cssResult.tooLong) {
                log(`Mega Menu Wrapper advanced styles are ${cssResult.length} characters, over the ${MENU_ADVANCED_STYLES_LIMIT} the server accepts`, 'warning');
              }
            } else {
              log(`"mega-menu" → Mega Menu Wrapper advanced styles: Failed - ${cssResult.reason}`, 'error');
              totalFailed++;
            }
          }
        } else {
          log('No "mega-menu" in this export (made before the plugin exported it), Mega Menu Wrapper left as is');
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

        // ==================== APPLY CONTENT AREA + FEATURE COLUMN ====================
        // #mainWrapTS gets the interior content row's background, corners and shadow in its fields;
        // #featureColumn gets the divider at its left edge, desktop only. Older exports (and
        // designs without a divider) don't have these entries, so a missing one is only noted.
        const contentAreaNode = (figmaJson.children || []).find(c => c && c.name === 'content-area');
        const featureColumnNode = (figmaJson.children || []).find(c => c && c.name === 'feature-column');
        if (contentAreaNode || featureColumnNode) {
          startGroup('layout');
          log('--- Content Area + Feature Column (ContainerStyles) ---');
        }
        if (contentAreaNode) {
          const result = setContentAreaFields(contentAreaNode);
          if (result.success) {
            log(`"content-area" → #mainWrapTS: ${result.applied.join('; ')}`, 'success');
            totalApplied++;
          } else {
            log(`"content-area" → #mainWrapTS: Failed - ${result.reason}`, 'error');
            totalFailed++;
          }
        } else {
          log('No "content-area" in this export, #mainWrapTS left as is');
        }
        if (featureColumnNode && featureColumnNode.css && featureColumnNode.css['border-left']) {
          const result = setFeatureColumnDivider(featureColumnNode.css['border-left']);
          if (result.success) {
            log(`"feature-column" → #featureColumn advanced styles (${FEATURE_COLUMN_MEDIA}): ${result.applied.join('; ')}`, 'success');
            totalApplied++;
          } else {
            log(`"feature-column" → #featureColumn: Failed - ${result.reason}`, 'error');
            totalFailed++;
          }
        } else {
          log('No "feature-column" divider in this export, #featureColumn left as is');
        }

        // ==================== SUMMARY & SAVE ====================
        log(`--- Summary: ${totalApplied} applied, ${totalFailed} failed ---`);
        currentGroup = null;

        if (totalApplied === 0) {
          return {
            ok: false,
            saved: false,
            stopReason: 'Nothing in the Figma file matched the theme, so nothing was saved',
            screen: {
              kind: 'done',
              opts: {
                ok: false,
                heading: 'Nothing Applied',
                title: 'Nothing was applied',
                detail: 'Nothing in this file matched the theme, so nothing was saved. Check that it’s an export from the CivicPlus Theme Exporter plugin.',
                reload: skinsCreated > 0
              }
            }
          };
        }

        if (typeof saveTheme !== 'function') {
          log('saveTheme() not available - please save manually', 'warning');
          return {
            ok: false,
            saved: false,
            stopReason: 'The Figma styles couldn’t be saved automatically',
            screen: {
              kind: 'summary',
              detail: 'The styles were applied but couldn’t be saved automatically. Save the theme in Design Center to keep them.',
              reload: false
            }
          };
        }

        // Auto-save, then show the summary; Done hard-refreshes the page
        updateProgress('Saving theme…');
        await tick();
        log('Saving theme...');

        let confirmed;
        try {
          confirmed = await saveThemeAndWait(SAVE_TIMEOUT_MS);
        } catch (saveErr) {
          log(`Save failed: ${saveErr.message}`, 'error');
          return {
            ok: false,
            saved: false,
            stopReason: `The theme wasn’t saved (${saveErr.message})`,
            screen: {
              kind: 'done',
              opts: {
                ok: false,
                heading: 'Save Failed',
                title: 'The theme wasn’t saved',
                detail: `${saveErr.message}. The styles are still applied on this page, so try saving the theme from Design Center.`,
                reload: false
              }
            }
          };
        }

        if (!confirmed) {
          log('Save timeout - showing results anyway', 'warning');
          return {
            ok: false,
            saved: false,
            stopReason: 'The save didn’t confirm in time',
            screen: {
              kind: 'summary',
              detail: 'The save didn’t confirm in time. Click Done to reload and check that your changes stuck.',
              reload: true
            }
          };
        }

        log('Theme saved!');
        updateProgress('Theme saved. Finishing up…');
        return {
          ok: true,
          saved: true,
          screen: {
            kind: 'summary',
            detail: 'Your Figma styles were added to the current theme and saved. Click Done to reload Design Center and see them.',
            reload: true
          }
        };

      } catch (err) {
        log(`Error: ${err.message}`, 'error');
        console.error(TOOL_NAME, err);
        // Base skins are created on the server before the file is read, so they
        // exist even when styling fails — reload so they show up.
        return {
          ok: false,
          saved: false,
          stopReason: err.message,
          screen: {
            kind: 'done',
            opts: {
              ok: false,
              heading: 'Error',
              title: 'Couldn’t apply styles',
              detail: skinsCreated > 0
                ? `${err.message}. No styles were applied, but ${skinsCreated} base skin${skinsCreated === 1 ? ' was' : 's were'} already created. Click Done to reload and see them.`
                : `${err.message}. Nothing was saved.`,
              reload: skinsCreated > 0
            }
          }
        };
      }
    }

    // ==================== WIZARD (optional later steps) ====================
    // When this tool is started from the right-click menu, Setup Defaults V2
    // (and Generate Skins, when it's installed) are loaded alongside it and
    // register themselves on window. Each one that's there gets a "Then run"
    // checkbox; checking it adds a step to this dialog. Run then does
    // Figma styles → Setup Defaults → Generate Skins, saving after each, and
    // Done reloads the page once at the end.

    const sdEngine = window.CPToolkitSetupDefaults && typeof window.CPToolkitSetupDefaults.run === 'function'
      ? window.CPToolkitSetupDefaults : null;
    const gsEngine = window.CPToolkitGenerateSkins && typeof window.CPToolkitGenerateSkins.mountStep === 'function'
      ? window.CPToolkitGenerateSkins : null;

    const runSdBox = document.getElementById('cp-toolkit-amc-run-sd');
    const runGsBox = document.getElementById('cp-toolkit-amc-run-gs');
    const stepsBar = document.getElementById('cp-toolkit-amc-steps');
    const bodyEl = overlay.querySelector('.cpt-body');
    const stepEls = {
      figma: overlay.querySelector('[data-step="figma"]'),
      gs: overlay.querySelector('[data-step="gs"]'),
      sd: overlay.querySelector('[data-step="sd"]')
    };
    const STEP_NAMES = { figma: 'Figma styles', gs: 'Generate Skins', sd: 'Setup Defaults' };

    document.getElementById('cp-toolkit-amc-chain').hidden = !sdEngine && !gsEngine;
    document.getElementById('cp-toolkit-amc-run-sd-row').hidden = !sdEngine;
    document.getElementById('cp-toolkit-amc-run-gs-row').hidden = !gsEngine;

    let stepIndex = 0;
    let gsStep = null;   // Generate Skins step controller, made on the first visit
    let sd = null;       // Setup Defaults form controls, made on the first visit
    let sdFilterEdited = false;
    const sdUnchecked = new Set();

    // Steps in the order they're shown (the run order differs: see runAllSteps)
    function activeSteps() {
      const steps = ['figma'];
      if (gsEngine && runGsBox.checked) steps.push('gs');
      if (sdEngine && runSdBox.checked) steps.push('sd');
      return steps;
    }

    function plannedBaseNames() {
      return skinsCheckbox.checked ? baseSkinNames(yearInput.value.trim()) : [];
    }

    function showStep(index) {
      const steps = activeSteps();
      stepIndex = Math.max(0, Math.min(index, steps.length - 1));
      const key = steps[stepIndex];
      Object.keys(stepEls).forEach(k => { stepEls[k].hidden = k !== key; });

      stepsBar.hidden = steps.length < 2;
      stepsBar.innerHTML = '';
      steps.forEach((k, i) => {
        const chip = document.createElement('span');
        chip.textContent = `${i + 1}. ${STEP_NAMES[k]}`;
        if (i === stepIndex) chip.classList.add('cpt-on');
        else if (i < stepIndex) chip.classList.add('cpt-past');
        stepsBar.appendChild(chip);
      });

      if (key === 'gs') enterGsStep();
      if (key === 'sd') enterSdStep();
      cancelBtn.textContent = stepIndex === 0 ? 'Cancel' : 'Back';
      bodyEl.scrollTop = 0;
      syncStartEnabled();
    }

    // Primary button label and whether the current step can go on
    function syncStartEnabled() {
      const steps = activeSteps();
      const key = steps[stepIndex] || 'figma';
      const last = stepIndex >= steps.length - 1;
      startBtn.textContent = !last ? 'Next' : (steps.length > 1 ? 'Run All Steps' : 'Apply Colors');
      if (key === 'figma') {
        startBtn.disabled = !(fileInput.files.length > 0 || skinsCheckbox.checked);
      } else if (key === 'gs') {
        startBtn.disabled = !gsStep || gsStep.chosenRows().length === 0;
      } else {
        startBtn.disabled = !sdHasWork();
      }
    }

    runSdBox.addEventListener('change', syncStartEnabled);
    runGsBox.addEventListener('change', syncStartEnabled);

    // ---------- Generate Skins step ----------

    function enterGsStep() {
      if (!gsStep) {
        stepEls.gs.innerHTML = `
          <p class="cpt-intro">Drop the skins JSON from the <strong>CivicPlus Skin Exporter</strong> plugin, then choose what to do with each skin.</p>
          <p class="cpt-note">Generate Skins runs last, after Setup Defaults, so its styles win where the two overlap.</p>
          <div class="cpt-gs-mount"></div>
        `;
        gsStep = gsEngine.mountStep(stepEls.gs.querySelector('.cpt-gs-mount'), { onChange: syncStartEnabled });
      }
      gsStep.setBaseNames(plannedBaseNames());
    }

    // ---------- Setup Defaults step ----------

    function enterSdStep() {
      if (!sd) buildSdForm();
      if (!sdFilterEdited) sd.filter.value = skinsCheckbox.checked ? yearInput.value.trim() : '';
      renderSdSkins();
    }

    function buildSdForm() {
      stepEls.sd.innerHTML = `
        <p class="cpt-intro">Setup Defaults V2 runs after the Figma styles are saved. Choose what it should change.</p>
        <div class="cpt-field">
          <label for="cp-toolkit-amc-sd-filter">Only skins whose names contain</label>
          <input type="text" id="cp-toolkit-amc-sd-filter" class="cpt-input" placeholder="Any name">
          <p class="cpt-field-hint">Starts as the base skin prefix. Leave it blank to match every skin.</p>
        </div>
        <label class="cpt-check">
          <input type="checkbox" id="cp-toolkit-amc-sd-setup" checked>
          <span><strong>Set up the theme</strong><span class="cpt-check-hint">Site, menu, banner and container styles, and each container's default skin</span></span>
        </label>
        <div class="cpt-sub" id="cp-toolkit-amc-sd-setup-opts">
          <label class="cpt-check">
            <input type="checkbox" id="cp-toolkit-amc-sd-fonts">
            <span>Keep the Figma font sizes<span class="cpt-check-hint">Body text, h1, h2 and h3</span></span>
          </label>
          <label class="cpt-check">
            <input type="checkbox" id="cp-toolkit-amc-sd-nav">
            <span>Keep the Figma secondary nav styles<span class="cpt-check-hint">Menu items, sidebar background and menu item backgrounds</span></span>
          </label>
          <label class="cpt-check" id="cp-toolkit-amc-sd-color-row">
            <input type="checkbox" id="cp-toolkit-amc-sd-color">
            <span>Set secondary navigation colors</span>
          </label>
          <div class="cpt-field">
            <label for="cp-toolkit-amc-sd-overlap">Negative margin on main content (px)</label>
            <input type="number" min="0" step="1" id="cp-toolkit-amc-sd-overlap" class="cpt-input" placeholder="None">
          </div>
          <div class="cpt-field">
            <label for="cp-toolkit-amc-sd-banner-height">Banner min-height (#bannerSizingTS)</label>
            <input type="text" id="cp-toolkit-amc-sd-banner-height" class="cpt-input" placeholder="None, e.g. 500px">
            <p class="cpt-field-hint">Added to its Advanced Styles. Use px, vh, em or %; a number alone is px.</p>
          </div>
        </div>
        <p class="cpt-section-label">Skins to set up</p>
        <div class="cpt-sd-skins" id="cp-toolkit-amc-sd-skins"></div>
      `;

      const byId = id => document.getElementById('cp-toolkit-amc-sd-' + id);
      sd = {
        filter: byId('filter'),
        setup: byId('setup'),
        setupOpts: byId('setup-opts'),
        fonts: byId('fonts'),
        nav: byId('nav'),
        color: byId('color'),
        colorRow: byId('color-row'),
        overlap: byId('overlap'),
        bannerHeight: byId('banner-height'),
        skins: byId('skins'),
        preview: []
      };

      // Figma already set these, so keep them by default when a file is used
      const hasFigmaFile = fileInput.files.length > 0;
      sd.fonts.checked = hasFigmaFile;
      sd.nav.checked = hasFigmaFile;
      sd.colorRow.hidden = sd.nav.checked;

      sd.filter.addEventListener('input', () => {
        sdFilterEdited = true;
        renderSdSkins();
      });
      sd.setup.addEventListener('change', () => {
        sd.setupOpts.hidden = !sd.setup.checked;
        syncStartEnabled();
      });
      sd.nav.addEventListener('change', () => {
        sd.colorRow.hidden = sd.nav.checked;
      });
    }

    // The checklist: every skin each type would pick up, checked unless the user unchecked it
    function renderSdSkins() {
      const groupsFound = sdEngine.previewMatches(sd.filter.value.trim(), plannedBaseNames());
      sd.preview = groupsFound;
      sd.skins.innerHTML = '';

      groupsFound.forEach(g => {
        const wrap = document.createElement('div');
        wrap.className = 'cpt-sd-type';
        const name = document.createElement('p');
        name.className = 'cpt-sd-type-name';
        name.textContent = g.type;
        if (g.assignOnly) {
          const note = document.createElement('span');
          note.className = 'cpt-sd-type-note';
          note.textContent = ' · used as its container’s default skin, not restyled';
          name.appendChild(note);
        }
        wrap.appendChild(name);

        if (g.skins.length === 0) {
          const none = document.createElement('p');
          none.className = 'cpt-sd-none';
          none.textContent = 'No matching skins';
          wrap.appendChild(none);
        }

        g.skins.forEach(s => {
          const id = g.type + '|' + s.key;
          const label = document.createElement('label');
          label.className = 'cpt-check';
          const box = document.createElement('input');
          box.type = 'checkbox';
          box.checked = !sdUnchecked.has(id);
          box.addEventListener('change', () => {
            if (box.checked) sdUnchecked.delete(id);
            else sdUnchecked.add(id);
            syncStartEnabled();
          });
          const text = document.createElement('span');
          text.textContent = s.name;
          if (s.planned) {
            const tag = document.createElement('span');
            tag.className = 'cpt-tag';
            tag.textContent = 'new';
            tag.title = 'Created by this run';
            text.appendChild(tag);
          }
          label.appendChild(box);
          label.appendChild(text);
          wrap.appendChild(label);
        });

        sd.skins.appendChild(wrap);
      });
      syncStartEnabled();
    }

    function sdSelections() {
      const selections = {};
      (sd ? sd.preview : []).forEach(g => {
        selections[g.type] = g.skins.filter(s => !sdUnchecked.has(g.type + '|' + s.key)).map(s => s.key);
      });
      return selections;
    }

    function sdHasWork() {
      if (!sd) return false;
      if (sd.setup.checked) return true;
      const selections = sdSelections();
      return Object.keys(selections).some(k => selections[k].length > 0);
    }

    function readSdOptions() {
      const overlap = parseInt(sd.overlap.value, 10);
      return {
        filter: sd.filter.value.trim(),
        setupTheme: sd.setup.checked,
        skipFontSizes: sd.fonts.checked,
        skipSecondaryNav: sd.nav.checked,
        setSecondaryColor: !sd.nav.checked && sd.color.checked,
        contentOverlap: isFinite(overlap) && overlap !== 0 ? Math.abs(overlap) : null,
        bannerMinHeight: sd.bannerHeight.value.trim() || null,
        // Figma ran first and set the content area's background: Setup Defaults keeps it
        keepContentBackground: true,
        selections: sdSelections()
      };
    }

    // ---------- Next / Run ----------

    startBtn.addEventListener('click', () => {
      const steps = activeSteps();
      const key = steps[stepIndex];
      if (key === 'figma' && !(fileInput.files.length > 0 || skinsCheckbox.checked)) return;
      if (key === 'gs') {
        const problem = gsStep.problem();
        if (problem) {
          gsStep.showError(problem);
          return;
        }
      }
      if (stepIndex < steps.length - 1) {
        showStep(stepIndex + 1);
        return;
      }
      startRun(steps);
    });

    async function startRun(steps) {
      const cfg = {
        file: fileInput.files && fileInput.files[0],
        shouldCreateSkins: skinsCheckbox.checked,
        yearPrefix: yearInput.value.trim()
      };

      // Just this tool: same as it always was
      if (steps.length === 1) {
        showRunning(cfg.file ? 'Applying your styles…' : 'Creating base skins…');
        const outcome = await runFigma(cfg);
        // Give the server a moment to propagate changes before Done reloads
        if (outcome.saved) await new Promise(resolve => setTimeout(resolve, 2000));
        if (outcome.screen.kind === 'summary') showSummary(outcome.screen.detail, outcome.screen.reload);
        else showDone(outcome.screen.opts);
        return;
      }

      // Read every step's choices before the dialog is replaced by the progress card
      if (steps.indexOf('gs') !== -1) {
        const problem = gsStep.problem();
        if (problem) {
          showStep(steps.indexOf('gs'));
          gsStep.showError(problem);
          return;
        }
      }
      const sdOptions = steps.indexOf('sd') !== -1 ? readSdOptions() : null;
      const gsRows = steps.indexOf('gs') !== -1 ? gsStep.chosenRows() : null;
      await runAllSteps(cfg, sdOptions, gsRows);
    }

    /**
     * Figma styles → Setup Defaults → Generate Skins. Setup Defaults changes
     * skins, so Generate Skins goes last and its styles win. Each step saves
     * before the next starts; a step that fails stops the ones after it.
     */
    async function runAllSteps(cfg, sdOptions, gsRows) {
      const total = 1 + (sdOptions ? 1 : 0) + (gsRows ? 1 : 0);
      let stepNo = 0;
      const result = { fig: null, sd: null, gs: null, stopped: null };

      function beginStep(name) {
        stepNo++;
        progressPrefix = `Step ${stepNo} of ${total} · ${name}: `;
      }

      showRunning('Running all steps…');

      // 1. Figma styles (and base skins)
      beginStep('Figma styles');
      result.fig = await runFigma(cfg);
      if (!result.fig.ok) result.stopped = { step: 'Figma styles', reason: result.fig.stopReason };

      // The later steps find the base skins by name and need their real IDs,
      // which they only get when the theme is saved
      if (!result.stopped && cfg.shouldCreateSkins) {
        try {
          if (!result.fig.saved) {
            updateProgress('Saving the theme so the base skins get their IDs…');
            const confirmed = await saveThemeAndWait(SAVE_TIMEOUT_MS);
            if (!confirmed) throw new Error('The save didn’t confirm in time');
          }
          updateProgress('Waiting for the base skins to get their IDs…');
          const waiting = await waitForSkinIds(baseSkinNames(cfg.yearPrefix), 15000);
          if (waiting.length) {
            throw new Error(`${waiting.join(', ')} ${waiting.length === 1 ? 'doesn’t' : 'don’t'} have a saved ID yet`);
          }
        } catch (e) {
          console.warn(`${TOOL_NAME} base skin IDs:`, e);
          result.stopped = { step: 'Figma styles', reason: e.message };
        }
      }

      // 2. Setup Defaults
      if (sdOptions && !result.stopped) {
        beginStep('Setup Defaults');
        updateProgress('Applying defaults…');
        await tick();
        try {
          result.sd = await sdEngine.run(sdOptions);
        } catch (e) {
          console.warn(`${TOOL_NAME} Setup Defaults error:`, e);
          result.sd = { error: e && e.message ? e.message : String(e) };
        }
        if (result.sd.error) result.stopped = { step: 'Setup Defaults', reason: result.sd.error };
      }

      // 3. Generate Skins
      if (gsRows && !result.stopped) {
        beginStep('Generate Skins');
        updateProgress('Starting…');
        try {
          result.gs = await gsEngine.run(gsRows, msg => updateProgress(msg));
        } catch (e) {
          console.warn(`${TOOL_NAME} Generate Skins error:`, e);
          result.gs = { error: e && e.message ? e.message : String(e) };
        }
      }

      progressPrefix = '';
      showAllStepsDone(sdOptions, gsRows, result);
    }

    function listNames(names) {
      const unique = [...new Set(names)];
      const more = unique.length > 3 ? ` and ${unique.length - 3} more` : '';
      return unique.slice(0, 3).join(', ') + more;
    }

    function showAllStepsDone(sdOptions, gsRows, result) {
      const OK = 'cpt-badge-success';
      const WARN = 'cpt-badge-warning';
      const ERR = 'cpt-badge-error';
      const notRun = () => ({
        name: 'Not run',
        meta: `Skipped because ${result.stopped.step} didn’t finish`,
        cls: WARN,
        label: 'Skipped'
      });
      const sections = [];

      const figRows = groupRows();
      sections.push({
        title: 'Figma styles',
        rows: figRows.length ? figRows : [result.fig.ok
          ? { name: 'Figma styles', meta: 'Nothing to apply', cls: WARN, label: 'No changes' }
          : { name: 'Figma styles', meta: result.fig.stopReason, cls: ERR, label: 'Errors' }]
      });

      if (sdOptions) {
        let rows = [];
        if (!result.sd) {
          rows.push(notRun());
        } else if (result.sd.error) {
          rows.push({ name: 'Setup Defaults', meta: result.sd.error, cls: ERR, label: 'Errors' });
        } else if (!result.sd.madeChanges) {
          rows.push({ name: 'Setup Defaults', meta: 'Nothing was chosen, so nothing changed', cls: WARN, label: 'No changes' });
        } else {
          if (sdOptions.setupTheme) {
            rows.push({ name: 'Theme setup', meta: 'Site, menu, banner and container styles', cls: OK, label: 'Applied' });
          }
          const styled = result.sd.skins.filter(s => !s.assignOnly).map(s => s.name);
          const assigned = result.sd.skins.filter(s => s.assignOnly).map(s => s.name);
          rows.push({
            name: 'Skins',
            meta: styled.length ? listNames(styled) : 'No skins were restyled',
            title: styled.length > 3 ? [...new Set(styled)].join(', ') : '',
            cls: styled.length ? OK : WARN,
            label: styled.length ? `${new Set(styled).size} set up` : 'None'
          });
          if (assigned.length) {
            rows.push({ name: 'Container default only', meta: listNames(assigned), cls: OK, label: 'Applied' });
          }
        }
        sections.push({ title: 'Setup Defaults', rows: rows });
      }

      if (gsRows) {
        let rows;
        if (!result.gs) {
          rows = [notRun()];
        } else if (result.gs.error) {
          rows = [{ name: 'Generate Skins', meta: result.gs.error, cls: ERR, label: 'Errors' }];
        } else {
          rows = result.gs.chosen.map(r => ({
            name: r.displayName || (r.mode === 'base' ? r.baseName : r.mode === 'update' ? r.skin.name : r.name),
            meta: r.result.meta,
            cls: r.result.status === 'ok' ? OK : r.result.status === 'partial' ? WARN : ERR,
            label: r.result.label
          }));
        }
        sections.push({ title: 'Generate Skins', rows: rows });
      }

      const anyFailed = !!result.stopped || sections.some(sec => sec.rows.some(r => r.cls === ERR));
      const anythingSaved = result.fig.saved || skinsCreated > 0 ||
        !!(result.sd && result.sd.saved) ||
        !!(result.gs && (result.gs.changed > 0 || result.gs.createdCount > 0));

      let detail;
      if (result.stopped) detail = `${result.stopped.reason}. The steps after it didn’t run. `;
      else if (anyFailed) detail = 'Some changes couldn’t be made (details are in the browser console). ';
      else detail = 'Every step was saved. ';
      detail += anythingSaved ? 'Click Done to reload Design Center and see the changes.' : 'Nothing was saved.';

      showDone({
        ok: !anyFailed,
        heading: anyFailed ? 'Completed with Errors' : 'All Steps Finished',
        title: result.stopped ? `Stopped at ${result.stopped.step}` :
          anyFailed ? 'Finished with errors' : `${sections.length} steps finished`,
        detail: detail,
        reload: anythingSaved,
        sections: sections
      });
    }

    showStep(0);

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
