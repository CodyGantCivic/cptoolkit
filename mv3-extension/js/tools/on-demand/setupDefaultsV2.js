/**
 * Setup Defaults V2 - Theme Configuration Tool
 * CivicPlus Toolkit - Manifest V3 Migration
 * 
 * This script configures professional default settings across the entire CivicPlus theme system:
 * - Site Styles (typography, spacing, colors)
 * - Menu Styles (main nav, secondary nav, mega menu, dropdowns)
 * - Banner Styles (header areas, logo padding)
 * - Container Styles (padding, margins, backgrounds)
 * - Widget Skins (default styles for widgets)
 * 
 * SiteStyle Map:
 *    body                         0
 *    p                            1
 *    h1                           2
 *    h2                           3
 *    h3                           4
 *    ol                           5
 *    ol > li                      6
 *    ul                           7
 *    ul > li                      8
 *    table                        9
 *    td                           10
 *    thead th                     11
 *    tbody th                     12
 *    .alt > td, .alt > th         13
 *    .alt > th                    14
 *    table > caption              15
 *    .imageBorder > img           16
 *    .imageBorder > figcaption    17
 *    a:link                       18
 *    BreadCrumbWrapper            19
 *    breadLeader                  20
 *    breadCrumb:link              21
 *    breadCrumbs li:before        22
 *    hr                           23
 *
 *
 * MenuStyles Map:
 *    MainWrapper                           0
 *    MainMainItem                          1
 *    MainMenuWrapper                       2
 *    MainMenuItem                          3
 *    MainSubMenuIndicator                  4
 *    MegaMenuWrapper                       5
 *    MegaMenuColumnSeparator               6
 *    SecondaryWrapper                      7
 *    SecondaryMainItem                     8
 *    SecondayMenuWrapper                   9
 *    SecondaryMenuItem                     10
 *    SecondarySubMenuIndicator             11
 *    SecondaryMainItemSubMenuIndicator     12
 *    SecondaryMenuWrapper1                 13
 *    SecondaryMenuItem1                    14
 *    SecondaryMenuWrapper2                 15
 *    SecondaryMenuItem2                    16
 *    SecondaryMenuWrapper3                 17
 *    SecondaryMenuItem3                    18
 *    SecondaryMenuWrapper4                 19
 *    SecondaryMenuItem4                    20
 *
 *
 * Skin map:
 *    Wrapper                               0
 *    Header                                1
 *    Item List                             2
 *    Item                                  3 ??
 *    Item Title                            4
 *    Item secondary text                   5 ??
 *    Item Bullets                          6 ??
 *    Item Link                             7 ??
 *    Read On                               8 ??
 *    View All                              9
 *    RSS Link                              10 ??
 *    Footer                                11 ??
 *    Tab List                              12
 *    Tab                                   13
 *    Tab Panel                             14
 *    Columns                               15
 *    Calendar Header                       16
 *    Calendar Grid                         17
 *    Calendar Day Headers                  18
 *    Calendar Day                          19
 *    Calendar Event Link                   20
 *    Calendar Today                        21
 *    Calendar Day Not In Current Month     22
 *    Calendar Wrapper                      23
 */

(function() {
  'use strict';

  // Apply Figma Styles loads this file "engine only" so it can run Setup
  // Defaults as one step of its wizard: the functions are registered on
  // window.CPToolkitSetupDefaults and no prompts are shown.
  const engineOnly = !!window.__cpToolkitEngineOnly;

  console.log('[CP Toolkit] Setup Defaults V2 ' + (engineOnly ? 'loading for Apply Figma Styles...' : 'starting...'));

  // Safety check: Verify we're on the Theme Manager page with DesignCenter available
  if (typeof DesignCenter === 'undefined' || !DesignCenter.themeJSON) {
    if (engineOnly) return;
    alert('[CP Toolkit] Error: DesignCenter is not available.\n\nThis tool must be run on the Theme Manager page.');
    console.error('[CP Toolkit] Setup Defaults V2 - DesignCenter not found');
    return;
  }

  // Safety check: Verify jQuery is available (needed for container selectors)
  // Use window.$ to avoid temporal dead zone issues with the const declaration below
  if (typeof window.$ === 'undefined' && typeof window.jQuery === 'undefined') {
    if (engineOnly) return;
    alert('[CP Toolkit] Error: jQuery is not available.\n\nPlease ensure you are on a CivicPlus page.');
    console.error('[CP Toolkit] Setup Defaults V2 - jQuery not found');
    return;
  }

  // Use jQuery reference from window to avoid scope conflicts
  const jQ = window.$ || window.jQuery;

  // Safety check: Verify saveTheme function exists
  if (typeof saveTheme !== 'function') {
    console.warn('[CP Toolkit] Warning: saveTheme function not found - changes may not be saveable');
  }

  const shouldIgnore = [
    "SiteStyleID",
    "ThemeID",
    "SiteStyleID",
    "Selector",
    "RecordStatus",
    "NumberStyle",
    "ModifiedOn",
    "ModifiedBy",
    "LeaderText",
    "ContentContainerID",
    "ParentId",
    "AnimationId",
    "ContentContainerID"
  ];

  // Properties that may not exist on all style objects - suppress warnings for these
  const optionalProperties = [
    "LinkNormalUnderlined",
    "LinkHoverUnderlined",
    "LinkVisitedUnderlined",
    "DisplayBreadCrumbs",
    "DisplayBreadCrumbHome",
    "DisplayBreadCrumbLeader",
    "BreadCrumbDivider",
    "DisplayTextResizer",
    "SterchToFullWidth",  // Note: This appears to be a typo in CivicPlus ("Stretch")
    "StretchToFullWidth"
  ];

  let madeChanges = false;
  const stat = DesignCenter.recordStatus;
  let ws, ss, cs, ms, bs;

  // Read the theme arrays at the moment of use. When Apply Figma Styles runs
  // this as a later step, the theme has been changed and saved since this
  // file was loaded.
  function refreshThemeRefs() {
    ws = DesignCenter.themeJSON.WidgetSkins;
    ss = DesignCenter.themeJSON.SiteStyles;
    cs = DesignCenter.themeJSON.ContainerStyles;
    ms = DesignCenter.themeJSON.MenuStyles;
    bs = DesignCenter.themeJSON.BannerStyles;
  }
  refreshThemeRefs();

  function copyStyles(to, from, debug = false) {
    if (to === null || from === null || typeof to !== "object" || typeof from !== "object") {
      console.warn("[CP Toolkit]: copyStyle - Invalid parameters");
      return to;
    }

    for (const [k, v] of Object.entries(from)) {
      if (debug) console.log(`${k}: ${v}`);
      if (shouldIgnore.indexOf(k) !== -1) continue;
      if (k === "LineHeight") {
        if (v > 0) {
          if (typeof from.HeaderMiscellaneousStyles1 === "string") {
            from.HeaderMiscellaneousStyles1 += `\nline-height: ${v}px;`;
          } else {
            from.HeaderMiscellaneousStyles1 = `line-height: ${v}px;`;
          }
        }
      } else if (k in to) {
        if (typeof v === "object" && v !== null) {
          to[k] = copyStyles(from[k], v);
        } else {
          if (debug) console.log(`SET: ${k}: ${v}`);

          to[k] = v;
        }
      } else {
        // Only warn for truly unexpected missing keys, not optional properties
        if (optionalProperties.indexOf(k) === -1) {
          console.warn(`[CP Toolkit] Key missing: ${k}`);
        }
      }
    }

    if (to.RecordStatus !== undefined) to.RecordStatus = stat.Modified;

    return to;
  }

  function getSpacingValues(type, vals, unit = "em") {
    const out = {
      top: null,
      bottom: null,
      left: null,
      right: null
    };

    switch (vals.length) {
      case 1:
        out.top = vals[0];
        out.right = vals[0];
        out.bottom = vals[0];
        out.left = vals[0];
        break;
      case 2:
        out.top = vals[0];
        out.right = vals[1];
        out.bottom = vals[0];
        out.left = vals[1];
        break;
      case 4:
        out.top = vals[0];
        out.right = vals[1];
        out.bottom = vals[2];
        out.left = vals[3];
        break;
      default:
        console.warn("[CP Toolkit]: getSpacingValues - Invalid parameters. 1, 2, or 4 values required.");
        return {};
    }

    function getUnitInt() {
      switch (unit) {
        case "em":
          return 0;
        case "px":
          return 1;
        case "%":
          return 2;
        default:
          return 0;
      }
    }

    const unitInt = getUnitInt();
    return {
      [`${type}Top`]: {
        Value: out.top,
        Unit: unitInt
      },
      [`${type}Right`]: {
        Value: out.right,
        Unit: unitInt
      },
      [`${type}Bottom`]: {
        Value: out.bottom,
        Unit: unitInt
      },
      [`${type}Left`]: {
        Value: out.left,
        Unit: unitInt
      }
    };
  }

  // Module color i (1-13). The color field on the page comes first: Apply
  // Figma Styles fills those fields, and when it runs this as a later step the
  // page hasn't been reloaded, so AllColors can still hold the old colors.
  function getColor(i) {
    const field = document.getElementById("Module_Color" + i);
    if (field && field.value) return field.value;
    const moduleStyle = DesignCenter.themeJSON.ModuleStyle;
    if (moduleStyle["Color" + i]) return moduleStyle["Color" + i];
    return moduleStyle.AllColors[i - 1];
  }

  // Declare variables that will be set by user prompts
  let filter, shouldSetupTheme, setSecondaryColor;
  // Variables for skipping styles that would override Figma colors (from apply-module-colors.js)
  let skipFigmaFontSizes = false;
  let skipFigmaSecondaryNav = false;
  // Set by the Apply Figma Styles chain: keep the #mainWrapTS background Figma just set
  let keepContentBackground = false;

  function setupSiteStyles() {
    if (!shouldSetupTheme) {
      return;
    }
    madeChanges = true;

    /* Body */
    ss[0] = copyStyles(ss[0], {
      // Skip FontSize if preserving Figma font sizes
      ...(skipFigmaFontSizes ? {} : { FontSize: "0" }),
      LineHeight: "1.5"
    });

    /* Paragraph */
    ss[1] = copyStyles(ss[1], {
      ...getSpacingValues("Margin", [0, null, 1.4, null]),
      FontColor: null // This is an override for the color tool's error.
    });

    /* Headline */
    ss[2] = copyStyles(ss[2], {
      // Skip FontSize if preserving Figma font sizes
      ...(skipFigmaFontSizes ? {} : { FontSize: 2.25 }),
      MiscellaneousStyles: "line-height: 1.2;\n" + ss[2].MiscellaneousStyles
    });

    /* h2 */
    ss[3] = copyStyles(ss[3], {
      // Skip FontSize if preserving Figma font sizes
      ...(skipFigmaFontSizes ? {} : { FontSize: 1.5 }),
      ...getSpacingValues("Margin", [0.167, null, 0, null])
    });

    /* h3 */
    ss[4] = copyStyles(ss[4], {
      // Skip FontSize if preserving Figma font sizes
      ...(skipFigmaFontSizes ? {} : { FontSize: 1.3 }),
      ...getSpacingValues("Margin", [0, null, 0, null])
    });

    /* ol */
    ss[5] = copyStyles(ss[5], {
      ...getSpacingValues("Padding", [null, null, null, 2])
    });

    /* a:link */
    ss[18] = copyStyles(ss[18], {
      LinkVisitedColor: ss[18].LinkNormalColor
    });
    /* Bread Crumbs Wrapper */
    ss[19] = copyStyles(ss[19], {
      DisplayBreadCrumbHome: true,
      DisplayBreadCrumbs: true
    });

    /* Bread Crumbs Wrapper */
    ss[23] = copyStyles(ss[23], {
      BorderStyle: "1",
      BorderWidth: "1"
    });
  }

  function setupBannerStyles() {
    if (!shouldSetupTheme) return;
    madeChanges = true;

    bs.forEach((banner, i) => {
      if (banner.SlotName === "bannerLogoTS") {
        bs[i] = copyStyles(banner, {
          ...getSpacingValues("Padding", [.5, null])
        });
      }
    });
  }

  function setupMenuStyles() {
    if (!shouldSetupTheme) {
      return;
    }
    madeChanges = true;

    /* MM Width */
    ms[0] = copyStyles(ms[0], {
      AdjustItemsToFillWidth: true,
      BackgroundColor: null,
      TextResizer: false,
      TextResizerRatio: 1
    });

    // Main Item
    ms[1] = copyStyles(ms[1], {
      ...getSpacingValues("Padding", [1.5, .2])
    });

    const dropdownStyles = {
      FontFamily: ss[0].FontFamily,
      FontVariant: ss[0].FontVariant,
      BackgroundColor: getColor(6),
      FontColor: getColor(8),
      HoverBackgroundColor: getColor(9),
      HoverFontColor: getColor(6),
      // Menu entries use NormalUnderline / HoverUnderline. (LinkNormalUnderlined
      // and LinkHoverUnderlined are Site Style keys and do not exist here, so
      // they were silently skipped and the dropdown never got its hover underline.)
      NormalUnderline: false,
      HoverUnderline: true,
      ...getSpacingValues("Padding", [0.5, 1])
    };

    /* Main Dropdown */
    ms[3] = copyStyles(ms[3], {
      ...dropdownStyles
    });

    // Main submenu indicators
    ms[4] = copyStyles(ms[4], {
      DisplaySubMenuIndicators: true,
      MiscellaneousStyles: `\
padding-right: 5px;
`});

    // Secondary submenu indicators
    ms[11] = copyStyles(ms[11], {
      DisplaySubMenuIndicators: true,
      MiscellaneousStyles: `\
padding-right: 5px;
`});
    // Secondary main item submenu indicators
    ms[12] = copyStyles(ms[12], {
      DisplaySubMenuIndicators: true,
      MiscellaneousStyles: `\
padding-right: 10px;
`});

    /* MMWrapper */
    ms[5].RecordStatus = stat.Modified;
    DesignCenter.themeJSON.MegaMenuWidthReference = 1;
    // Merge instead of replacing: Apply Figma Styles runs first and puts the mega menu's
    // border-radius / box-shadow here. Only a top-level "padding" declaration is replaced.
    const megaMenuMisc = (ms[5].MiscellaneousStyles || "")
      .replace(/(^|[;}\s])padding\s*:[^;{}]*;?/gi, (match, before, offset, text) => {
        const prefix = text.slice(0, offset);
        const depth = (prefix.match(/{/g) || []).length - (prefix.match(/}/g) || []).length;
        return depth > 0 ? match : before;
      })
      .replace(/\n\s*\n/g, "\n")
      .trim();
    ms[5] = copyStyles(ms[5], {
      MiscellaneousStyles: "padding: 1.5em;" + (megaMenuMisc ? "\n" + megaMenuMisc : "")
    });

    /* Secondary Wrapper - Always set SubMenuType for accordions */
    ms[7] = copyStyles(ms[7], {
      SubMenuType: 1
    });

    /* Main Style - Skip if preserving Figma secondary nav styles */
    const secondaryStyles = {
      FontFamily: ss[0].FontFamily,
      FontVariant: ss[0].FontVariant,
      FontSize: 1.1,
      FontColor: "#fff",
      HoverFontColor: "#fff",
      NormalUnderline: false,
      BackgroundColor: null,
      HoverBackgroundColor: null,
      HoverUnderline: true,
      HoverFontVariant: "",
      ...getSpacingValues("Padding", [0.85, 2])
    };

    /* Secondary Main Item - Skip if preserving Figma secondary nav styles */
    if (!skipFigmaSecondaryNav) {
      ms[8] = copyStyles(ms[8], {
        ...secondaryStyles
      });
    }

    /* Main Menu Item - DROPDOWN - Skip if preserving Figma secondary nav styles */
    if (!skipFigmaSecondaryNav) {
      ms[10] = copyStyles(ms[10], {
        ...dropdownStyles
      });
    }

    /* Secondary Menu Items - Skip if preserving Figma secondary nav styles */
    if (!skipFigmaSecondaryNav) {
      [14, 16, 18, 20].forEach((msID, i) => {
        ms[msID] = copyStyles(ms[msID], {
          ...secondaryStyles,
          MiscellaneousStyles: setSecondaryColor ? `background-color: rgba(0, 0, 0, ${(0.2 * (i + 1)).toFixed(2)});` : ""
        });
      });
    }

    /* Hover underline on the secondary nav items. Always applied, even when
       "skip secondary nav styles" is chosen: it is not a colour, font or padding
       and neither Figma step sets it. Only the hover underline is touched. */
    if (skipFigmaSecondaryNav) {
      [8, 10, 14, 16, 18, 20].forEach(msID => {
        ms[msID] = copyStyles(ms[msID], { HoverUnderline: true });
      });
    }
  }

  // The hidden ID of a container on the page. Normally it is a direct child of
  // the container. When a Wrapper has been added to a container the CMS builds
  // it differently and the ID is nested deeper, so fall back to the one ID found
  // inside it (only when there is exactly one, so a container that merely
  // holds other containers is never matched by mistake).
  function containerIdOnPage(selector) {
    const direct = jQ(`${selector} > .contentContainerID`);
    if (direct.length) return direct.text();
    const found = [];
    jQ(`${selector} .contentContainerID`).each(function() {
      const text = jQ(this).text();
      if (found.indexOf(text) === -1) found.push(text);
    });
    return found.length === 1 ? found[0] : "";
  }

  // A container that has had a Wrapper added has two entries sharing one ID,
  // told apart by WrapperDepth (0 = Wrapper, 1 = Inner). Only the Wrapper has
  // the Default Widget Skin setting, and every other style belongs on the
  // Inner. A container with no Wrapper has a single entry, handled as before.
  function copyContainerStyles(item, styles) {
    const depth = item.WrapperDepth || 0;
    let deepest = depth;
    cs.forEach(c => {
      if (c.ContentContainerID === item.ContentContainerID && (c.WrapperDepth || 0) > deepest) {
        deepest = c.WrapperDepth || 0;
      }
    });
    if (deepest === 0) return copyStyles(item, styles);

    if (depth === 0) {
      // Wrapper: only the Default Widget Skin
      if ("DefaultWidgetSkinID" in styles) {
        return copyStyles(item, { DefaultWidgetSkinID: styles.DefaultWidgetSkinID });
      }
      return item;
    }
    if (depth === deepest) {
      // Inner: everything except the Default Widget Skin
      const rest = Object.assign({}, styles);
      delete rest.DefaultWidgetSkinID;
      return Object.keys(rest).length ? copyStyles(item, rest) : item;
    }
    return item;
  }

  // "500" → "500px"; "60vh", "32em" etc. are kept. Anything else → null.
  function cssLength(value) {
    const text = String(value == null ? "" : value).trim().replace(/;+$/, "").trim();
    if (!text) return null;
    if (/^\d+(\.\d+)?$/.test(text)) return text + "px";
    if (/^\d+(\.\d+)?(px|em|rem|vh|vw|%)$/i.test(text)) return text;
    return null;
  }

  // Set one declaration in a container's Advanced Styles without wiping the rest
  // (e.g. the border-radius Apply Figma Styles puts on #mainWrapTS).
  // Only the container's own rule is touched: the text before the first "}"
  // (anything after it breaks out into other selectors or media queries).
  // An existing declaration of that property there is replaced, otherwise one is added.
  function setDeclaration(existing, property, value) {
    const text = typeof existing === "string" ? existing : "";
    const cut = text.indexOf("}");
    let head = cut === -1 ? text : text.slice(0, cut);
    const tail = cut === -1 ? "" : text.slice(cut);
    const rule = property + ": " + value + ";";
    const existingRule = new RegExp("(^|[;\\s])" + property.replace(/-/g, "\\-") + "\\s*:[^;\\n]*;?", "i");

    if (existingRule.test(head)) {
      head = head.replace(existingRule, (match, before) => before + rule);
    } else if (!head.trim()) {
      head = rule + (tail ? "\n" : "");
    } else {
      const trimmed = head.replace(/\s+$/, "");
      head = trimmed + (/;$/.test(trimmed) ? "" : ";") + "\n" + rule + (tail ? "\n" : "");
    }
    return head + tail;
  }

  function setMinHeight(existing, height) {
    return setDeclaration(existing, "min-height", height);
  }

  // getContentOverlap() and getBannerMinHeight() are only called when the
  // theme is being set up
  function setupContainerStyles(getContentOverlap, getBannerMinHeight) {
    function itemIsContainer(item, id) {
      return item.ContentContainerID === containerIdOnPage(id);
    }

    if (!shouldSetupTheme) {
      return;
    }
    madeChanges = true;
    let contentOverlap = getContentOverlap ? getContentOverlap() : null;
    if (!contentOverlap) contentOverlap = null;
    if (contentOverlap < 0) contentOverlap = -contentOverlap;
    let bannerMinHeight = null;
    if (getBannerMinHeight) {
      const answer = getBannerMinHeight();
      bannerMinHeight = cssLength(answer);
      if (answer && !bannerMinHeight) {
        console.warn(`[CP Toolkit] Setup Defaults V2 - "${answer}" isn't a height like 500px or 60vh, so the banner min-height was skipped`);
      }
    }

    cs.forEach((item, i) => {
      if (itemIsContainer(item, "#mainWrapTS")) {
        cs[i] = copyContainerStyles(item, {
          BackgroundColor: keepContentBackground && item.BackgroundColor ? item.BackgroundColor : "#fff",
          MiscellaneousStyles: contentOverlap === null
            ? cs[i].MiscellaneousStyles
            : setDeclaration(cs[i].MiscellaneousStyles, "margin-top", `-${contentOverlap}px`)
        });
      } else if (itemIsContainer(item, "#bannerContainerTS")) {
        cs[i] = copyContainerStyles(item, {
          MiscellaneousStyles: "overflow: hidden;"
        });
      } else if (itemIsContainer(item, "#bannerSizingTS")) {
        cs[i] = copyContainerStyles(item, {
          ...getSpacingValues("Padding", [null, null, contentOverlap, null], "px"),
          ...(bannerMinHeight ? { MiscellaneousStyles: setMinHeight(item.MiscellaneousStyles, bannerMinHeight) } : {})
        });
      } else if (itemIsContainer(item, "#bannerContentTS")) {
        cs[i] = copyContainerStyles(item, {
          MiscellaneousStyles: "min-height: 220px;",
          DefaultWidgetSkinID: skinMap.Default.skinIDs[0] || 0,
          ...getSpacingValues("Padding", [1, null])
        });
      } else if (itemIsContainer(item, "#contentTS")) {
        cs[i] = copyContainerStyles(item, {
          DefaultWidgetSkinID: skinMap.Default.skinIDs[0] || 0
        });
      } else if (itemIsContainer(item, "#searchTS")) {
        cs[i] = copyContainerStyles(item, {
          DefaultWidgetSkinID: skinMap.Search.skinIDs[0] || skinMap.Default.skinIDs[0] || 0
        });
      } else if (itemIsContainer(item, "#sidebarContainer1TS") || itemIsContainer(item, "#sidebarContainer2TS")) {
        cs[i] = copyContainerStyles(item, {
          DefaultWidgetSkinID: skinMap.Features.skinIDs[0] || 0
        });
      } else if (itemIsContainer(item, "#megaMenu")) {
        cs[i] = copyContainerStyles(item, {
          DefaultWidgetSkinID: skinMap["Mega Menu"].skinIDs[0]
        });
      } else if (itemIsContainer(item, "#featureColumn")) {
        cs[i] = copyContainerStyles(item, {
          BackgroundColor: null,
          DefaultWidgetSkinID: skinMap.Features.skinIDs[0] || 0,
          ...getSpacingValues("Padding", [0.75, 1.5]),
          ...getSpacingValues("Margin", [0.75, null])
        });
      } else if (itemIsContainer(item, ".contentWrap")) {
        cs[i] = copyContainerStyles(item, {
          ...getSpacingValues("Padding", [1.5])
        });
      } else if (itemIsContainer(item, ".siteSidebar")) {
        // Skip sidebar background if preserving Figma secondary nav styles
        if (!skipFigmaSecondaryNav) {
          cs[i] = copyContainerStyles(item, {
            BackgroundColor: setSecondaryColor ? getColor(3) : null
          });
        }
      } else if (itemIsContainer(item, "#moduleContent")) {
        cs[i] = copyContainerStyles(item, {
          DefaultWidgetSkinID: skinMap.Default.skinIDs[0] || 0
        });
      } else if (itemIsContainer(item, "#gbsTS")) {
        cs[i] = copyContainerStyles(item, {
          DefaultWidgetSkinID: skinMap["Graphic Buttons"].skinIDs[0] || 0
        });
      } else if (itemIsContainer(item, "#socialsTS")) {
        cs[i] = copyContainerStyles(item, {
          MiscellaneousStyles: "max-width: 415px;",
          DefaultWidgetSkinID: skinMap["Social Media"].skinIDs[0] || skinMap["Graphic Buttons"].skinIDs[0] || 0
        });
      } else if (itemIsContainer(item, "#footerTS")) {
        cs[i] = copyContainerStyles(item, {
          DefaultWidgetSkinID: skinMap.Footer.skinIDs[0] || 0
        });
      } else if (itemIsContainer(item, "#poweredByTS")) {
        cs[i] = copyContainerStyles(item, {
          DefaultWidgetSkinID: skinMap["Powered By"].skinIDs[0] || skinMap.Footer.skinIDs[0] || 0,
          MiscellaneousStyles: `\
}

@media (max-width: 40em) {
#poweredByContainerTS {
padding-bottom: 3.25em;
}`
        });
      }
    });
  }

  // Plain-language list of which Default Widget Skin each container ended up
  // with, shown before the save prompt so a missed container is obvious.
  function containerSkinReport() {
    const targets = [
      ["#bannerContentTS", "Banner content"],
      ["#contentTS", "Content"],
      ["#searchTS", "Search"],
      ["#megaMenu", "Mega menu"],
      ["#featureColumn", "Feature column"],
      ["#moduleContent", "Module content"],
      ["#gbsTS", "Graphic buttons"],
      ["#socialsTS", "Social media"],
      ["#footerTS", "Footer"],
      ["#poweredByTS", "Powered by"],
      ["#sidebarContainer1TS", "Sidebar container 1"],
      ["#sidebarContainer2TS", "Sidebar container 2"]
    ];
    return targets.map(([sel, label]) => {
      const idOnPage = containerIdOnPage(sel);
      if (idOnPage === "") return `${label} (${sel}): container not found on this page`;
      // A container with a Wrapper has more than one entry with the same ID.
      const items = cs.filter(c => c.ContentContainerID === idOnPage);
      if (!items.length) return `${label} (${sel}): not found in the theme data`;
      const holders = items.filter(c => (c.WrapperDepth || 0) === 0);
      const names = (holders.length ? holders : items).map(item => {
        const skinId = item.DefaultWidgetSkinID;
        const skin = ws.find(s => s.WidgetSkinID === skinId);
        return skin ? skin.Name : (skinId ? "skin " + skinId : "no skin");
      });
      return `${label} (${sel}): ${names.join(" / ")}`;
    }).join("\n");
  }

  // A function so the module color is read when a skin is styled, not when
  // this file is loaded (Apply Figma Styles may change the colors in between).
  const viewAllStyles = () => ({
    ...getSpacingValues("Padding", [0.75, 2]),
    LinkNormalMiscellaneousStyles: `\
background-color: ${getColor(3)};
transition: all .3s ease-in-out;
display: table;
margin: 1.25em auto;`,
    FontFamily: "Arial",
    FontVariant: "700",
    LinkNormalColor: "#fff",
    LinkVisitedColor: "#fff",
    LinkNormalUnderlined: false,
    LinkHoverUnderlined: true
  });

  function setupDefaultSkin(skin) {
    /* Wrapper */
    skin.Components[0] = copyStyles(skin.Components[0], {
      FontSize: null
    });

    /* Header/Item Title (matching) */
    skin.Components[1] = copyStyles(skin.Components[1], ss[3]);
    skin.Components[4] = copyStyles(skin.Components[4], ss[3]);

    /* View All */
    skin.Components[9] = copyStyles(skin.Components[9], viewAllStyles());

    /* Tab */
    skin.Components[13] = copyStyles(skin.Components[13], {
      FontFamily: ss[0].FontFamily,
      FontVariant: "700",
      FontSize: 1.2,
      HeaderMiscellaneousStyles1: `\
line-height: 1.2;
text-align: left;
text-transform: uppercase;
position: relative;
}

.widget.skin${skin.WidgetSkinID} .cpTabs > li:not(.active) > a:link:after {
border-top: 6px solid transparent;
border-bottom: 6px solid transparent;
border-left: 6px solid ${getColor(3)};
}

.widget.skin${skin.WidgetSkinID} .cpTabs > li.active > a:link:after {
border-left: 6px solid transparent;
border-right: 6px solid transparent;
border-top: 6px solid ${getColor(7)};
}

.widget.skin${skin.WidgetSkinID} .cpTabs > li > a:link::after {
content: "";
position: absolute;
left: 20px;
top: 50%;
transform: translate(0, -50%);
width: 0;
height: 0;`,
      LinkHoverUnderlined: true,
      SpaceBetweenTabs: 10,
      SpaceBetweenTabsUnits: "px",
      BackgroundColor: getColor(4),
      FontColor: getColor(3),
      SelectedBackgroundColor: getColor(3),
      SelectedFontColor: getColor(7),
      ...getSpacingValues("Padding", [0.65, 2.5])
    });

    /* Tab Panel */
    skin.Components[14] = copyStyles(skin.Components[14], {
      ...getSpacingValues("Padding", [1.5])
    });

    return skin;
  }

  function setupFeatureSkin(skin) {
    /* Wrapper */
    skin.Components[0] = copyStyles(skin.Components[0], {
      FontSize: null,
      ...getSpacingValues("Padding", [null, null, 2, null])
    });

    /* Header — ss[3] (Subhead 1/h2) styling, keeping this skin's own
       margin override (spread after ss[3] so it wins per-key) */
    skin.Components[1] = copyStyles(skin.Components[1], {
      ...ss[3],
      ...getSpacingValues("Margin", [null, null, .5, null])
    });

    /* Item */
    skin.Components[3] = copyStyles(skin.Components[3], {
      ...getSpacingValues("Padding", [.25, null, .75, null])
    });

    /* Item Title — ss[4] (Subhead 2/h3) styling */
    skin.Components[4] = copyStyles(skin.Components[4], ss[4]);

    /* View All */
    skin.Components[9] = copyStyles(skin.Components[9], viewAllStyles());

    /* Calendar Header */
    skin.Components[16] = copyStyles(skin.Components[16], {
      FontFamily: ss[2].FontFamily,
      FontVariant: ss[2].FontVariant,
      FontSize: 1.5,
      BackgroundColor: getColor(13),
      FontColor: getColor(7),
      TextAlignment: 3,
      Capitalization: 2,
      ...getSpacingValues("Padding", [0.75, 1])
    });

    /* Calendar Grid */
    skin.Components[17] = copyStyles(skin.Components[17], {
      BackgroundColor: getColor(1)
    });

    /* Calendar Day Headers*/
    skin.Components[18] = copyStyles(skin.Components[18], {
      FontFamily: ss[2].FontFamily,
      FontVariant: ss[2].FontVariant,
      BackgroundColor: getColor(6),
      FontColor: getColor(7),
      Capitalization: 2,
      HeaderMiscellaneousStyles1: `\
}
.widget.skin${skin.WidgetSkinID} .miniCalendar th abbr {
text-decoration: none;`,
      ...getSpacingValues("Padding", [0.75, null])
    });

    /* Calendar Day */
    skin.Components[19] = copyStyles(skin.Components[19], {
      FontFamily: ss[0].FontFamily,
      FontVariant: "700",
      FontColor: "#000",
      ...getSpacingValues("Padding", [0.75, null])
    });

    /* Calendar Event Link */
    skin.Components[20] = copyStyles(skin.Components[20], {
      FontFamily: ss[0].FontFamily,
      FontVariant: "700",
      FontColor: "#fff",
      LinkNormalMiscellaneousStyles: `\
background-size: contain;
position: relative;
z-index: 0;
}

.widget.skin${skin.WidgetSkinID} .miniCalendar td > a::after {
content: "";
position: absolute;
left: 50%;
top: 50%;
transform: translate(-50%, -50%);
width: 2em;
height: 2em;
border-radius: 50%;
z-index: -1;
background-color: ${getColor(6) || "#333"};
`,
      BackgroundImagePositionXUseKeyword: true,
      BackgroundImagePositionYUseKeyword: true,
      HoverBackgroundImagePositionXUseKeyword: true,
      HoverBackgroundImagePositionYUseKeyword: true,
      BackgroundImagePositionXKeyword: "1",
      BackgroundImagePositionYKeyword: "1",
      HoverBackgroundImagePositionXKeyword: "1",
      HoverBackgroundImagePositionYKeyword: "1",
      LinkHoverUnderlined: true
    });

    return skin;
  }

  function setupSocialsSkin(skin) {
    /* Wrapper */
    skin.Components[0] = copyStyles(skin.Components[0], {
      FontSize: null,
      MiscellaneousStyles: `\
}
.widget.skin${skin.WidgetSkinID} .widgetItem a {
  text-align: center !important;
  width:24px;
  margin:0 auto;
  position:relative;
  transition:all .3s ease-in-out;
  transform:scale(1);
}
  .widget.skin${skin.WidgetSkinID} .widgetItem a:is(:hover, :focus, :active){
    transform:scale(1.1);
  }
  `,
    });

    // Columns
    skin.Components[15] = copyStyles(skin.Components[15], {
      ...getSpacingValues("Padding", [0, .15])
    });

    return skin;
  }

  function setupMMSkin(skin) {
    /* Wrapper */
    skin.Components[0] = copyStyles(skin.Components[0], {
      FontSize: null
    });

    /* Item */
    skin.Components[3] = copyStyles(skin.Components[3], {
      MiscellaneousStyles: `\
}
.widget.skin${skin.WidgetSkinID} .megaMenuItem {
  padding: 6px 0;
  line-height: 1.3;`,
      ...getSpacingValues("Padding", [0.5, null])
    });

    /* Item Title */
    skin.Components[4] = copyStyles(skin.Components[4], {
      LinkNormalUnderlined: false,
      LinkHoverUnderlined: true,
      FontSize: 1.1
    });

    /* Item Link */
    skin.Components[7] = copyStyles(skin.Components[7], {
      LinkNormalUnderlined: false,
      LinkHoverUnderlined: true
    });

    return skin;
  }

  function setupGBSkin(skin) {
    /* Wrapper */
    skin.Components[0] = copyStyles(skin.Components[0], {
      FontSize: null
    });

    /* Header */
    skin.Components[1] = copyStyles(skin.Components[1], {
      ...getSpacingValues("Margin", [null])
    });

    /* Item */
    skin.Components[3] = copyStyles(skin.Components[3], {
      ...getSpacingValues("Padding", [0.35, null])
    });

    /* Columns */
    skin.Components[15] = copyStyles(skin.Components[15], {
      ...getSpacingValues("Padding", [null, 0])
    });

    return skin;
  }

  function setupPoweredBySkin(skin) {
    /* Wrapper — the sizing/layout that used to be hardcoded in the byline
       widget's own inline <style> block now lives here, scoped to this
       skin, so it survives regardless of which theme it's used on.
       "fill: currentColor" is left in place on purpose: it's what makes
       the SVG icon follow this skin's Item FontColor automatically once
       that's set (through the skin, manually, in Theme Manager) instead
       of being a color hardcoded into the widget markup. */
    skin.Components[0] = copyStyles(skin.Components[0], {
      FontSize: null,
      MiscellaneousStyles: `\
}
.widget.skin${skin.WidgetSkinID} .cpBylineIconTS {
  fill: currentColor;
  width: 39px;
  height: 26px;
  display: inline;
  vertical-align: middle;
`
    });

    /* Item — the byline text: centered, in the site's body font. Colors and
       font size are left alone (Generate Skins sets them from Figma). */
    skin.Components[3] = copyStyles(skin.Components[3], {
      FontFamily: ss[0].FontFamily,
      FontVariant: ss[0].FontVariant,
      TextAlignment: 3 /* 3 is centered */
    });

    /* Item Link — the "CivicPlus" anchor inside the byline text */
    skin.Components[7] = copyStyles(skin.Components[7], {
      LinkNormalUnderlined: true,
      LinkHoverUnderlined: true
    });

    return skin;
  }

  function setupFooterSkin(skin) {
    /* Wrapper */
    skin.Components[0] = copyStyles(skin.Components[0], {
      MiscellaneousStyles: `\
}
.row.outer:not(.wide) .widget.skin${skin.WidgetSkinID} {
  text-align: center !important;`,
      TextAlignment: 0,
      FontSize: null
    });

    /* Header */
    skin.Components[1] = copyStyles(skin.Components[1], {
      ...getSpacingValues("Margin", [1.5, null, 0.75, null])
    });

    /* Item */
    skin.Components[3] = copyStyles(skin.Components[3], {});

    /* Item Link */
    skin.Components[7] = copyStyles(skin.Components[7], {
      LinkNormalUnderlined: false,
      LinkHoverUnderlined: true
    });

    return skin;
  }

  const skinMap = {
    Default: {
      matching: ["default"],
      fn: setupDefaultSkin,
      skinIDs: []
    },
    Features: {
      matching: ["feat"],
      fn: setupFeatureSkin,
      skinIDs: []
    },
    "Social Media": {
      matching: ["social"],
      fn: setupSocialsSkin,
      skinIDs: []
    },
    "Mega Menu": {
      matching: ["mega", "menu", "mm"],
      fn: setupMMSkin,
      skinIDs: []
    },
    "Graphic Buttons": {
      matching: ["graphic", "gb"],
      fn: setupGBSkin,
      skinIDs: []
    },
    Footer: {
      matching: ["footer"],
      fn: setupFooterSkin,
      skinIDs: []
    },
    "Powered By": {
      matching: ["powered", "byline"],
      fn: setupPoweredBySkin,
      skinIDs: []
    },
    // Search skins are only picked up so #searchTS can use one as its Default
    // Widget Skin. Their styles are NOT changed (no fn), so the prompt asks
    // "use it" instead of "override its settings".
    Search: {
      matching: ["search"],
      fn: null,
      skinIDs: []
    }
  };

  // ============================================
  // Engine (shared by the prompts below and Apply Figma Styles)
  // ============================================

  function nameMatchesType(name, filterText, skinType) {
    const lower = String(name || "").toLowerCase();
    if (lower.indexOf(filterText) === -1) return false;
    return skinType.matching.some(m => lower.indexOf(m) !== -1);
  }

  /**
   * Run every step with the given choices. Questions are left to the caller:
   *   opts.pickSkin(skin, typeName, assignOnly) decides each skin that matches a type
   *   opts.getContentOverlap() and opts.getBannerMinHeight() are called only
   *   when the theme is being set up
   * Returns { madeChanges, report, skins: [{ name, type, assignOnly }] }.
   */
  function applyDefaults(opts) {
    refreshThemeRefs();
    Object.keys(skinMap).forEach(k => { skinMap[k].skinIDs = []; });
    madeChanges = false;

    filter = String(opts.filter || "").toLowerCase();
    shouldSetupTheme = !!opts.setupTheme;
    skipFigmaFontSizes = shouldSetupTheme && !!opts.skipFontSizes;
    skipFigmaSecondaryNav = shouldSetupTheme && !!opts.skipSecondaryNav;
    keepContentBackground = !!opts.keepContentBackground;
    // Secondary colors are only set when the Figma secondary nav isn't kept
    setSecondaryColor = !skipFigmaSecondaryNav && !!opts.setSecondaryColor;

    const pickedSkins = [];

    // Setup theme styles
    setupSiteStyles();
    setupMenuStyles();
    setupBannerStyles();

    // Process widget skins
    for (const skinName of Object.keys(skinMap)) {
      const skinType = skinMap[skinName];
      for (let i = 0; i < ws.length; i++) {
        const skin = ws[i];
        if (!nameMatchesType(skin.Name, filter, skinType)) continue;
        if (!opts.pickSkin(skin, skinName, !skinType.fn)) continue;

        skinType.skinIDs.push(skin.WidgetSkinID);
        if (skinType.fn) {
          // Assign-only types (no fn) are remembered but their styles are left alone
          ws[i] = skinType.fn(skin);
          ws[i].RecordStatus = stat.Modified;
        }
        madeChanges = true;
        pickedSkins.push({ name: skin.Name, type: skinName, assignOnly: !skinType.fn });
      }
    }

    // Setup container styles (after skins, so skinIDs are populated)
    setupContainerStyles(opts.getContentOverlap, opts.getBannerMinHeight);

    const report = shouldSetupTheme ? containerSkinReport() : "";
    if (report) console.log("[CP Toolkit] Default Widget Skin by container:\n" + report);

    return { madeChanges, report, skins: pickedSkins };
  }

  function isDeletedSkin(skin) {
    return stat && stat.Deleted !== undefined && skin.RecordStatus === stat.Deleted;
  }

  /**
   * The skins each type would pick up, for the checklist in Apply Figma Styles.
   * plannedNames are skins that will exist by the time this runs (the base
   * skins Apply Figma Styles is about to create). Each skin has a `key` that
   * run() accepts in opts.selections.
   */
  function previewMatches(filterText, plannedNames) {
    refreshThemeRefs();
    const f = String(filterText || "").toLowerCase();
    const existingNames = {};
    ws.forEach(s => {
      if (s.Name && !isDeletedSkin(s)) existingNames[s.Name.toLowerCase()] = true;
    });

    return Object.keys(skinMap).map(typeName => {
      const skinType = skinMap[typeName];
      const skins = [];
      ws.forEach(s => {
        if (!s.Name || isDeletedSkin(s) || !nameMatchesType(s.Name, f, skinType)) return;
        skins.push({ key: "id:" + s.WidgetSkinID, name: s.Name, planned: false });
      });
      (plannedNames || []).forEach(name => {
        if (existingNames[name.toLowerCase()] || !nameMatchesType(name, f, skinType)) return;
        skins.push({ key: "name:" + name.toLowerCase(), name: name, planned: true });
      });
      return { type: typeName, assignOnly: !skinType.fn, skins: skins };
    });
  }

  // Wait for the CMS save request to finish (same approach as Generate Skins)
  function waitForSave() {
    return new Promise(resolve => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      jQ(document).one("ajaxStop", () => setTimeout(finish, 1000));
      setTimeout(finish, 20000);
    });
  }

  /**
   * Run Setup Defaults without prompts and save.
   * opts: { filter, setupTheme, skipFontSizes, skipSecondaryNav, setSecondaryColor,
   *         contentOverlap, bannerMinHeight, keepContentBackground,
   *         selections: { [typeName]: [keys from previewMatches] } }
   * Returns { madeChanges, report, skins, saved, error }.
   */
  async function runWithOptions(opts) {
    const selections = opts.selections || {};
    const result = applyDefaults({
      filter: opts.filter,
      setupTheme: opts.setupTheme,
      skipFontSizes: opts.skipFontSizes,
      skipSecondaryNav: opts.skipSecondaryNav,
      keepContentBackground: opts.keepContentBackground,
      setSecondaryColor: opts.setSecondaryColor,
      getContentOverlap: () => opts.contentOverlap,
      getBannerMinHeight: () => opts.bannerMinHeight,
      pickSkin: (skin, typeName) => {
        const keys = selections[typeName] || [];
        return keys.indexOf("id:" + skin.WidgetSkinID) !== -1 ||
          keys.indexOf("name:" + String(skin.Name || "").toLowerCase()) !== -1;
      }
    });

    if (!result.madeChanges) return Object.assign(result, { saved: false });
    if (typeof saveTheme !== 'function') {
      return Object.assign(result, { saved: false, error: "saveTheme isn't available, so the changes weren't saved" });
    }
    const saved = waitForSave();
    saveTheme();
    await saved;
    console.log('[CP Toolkit] Setup Defaults V2 - Theme saved');
    return Object.assign(result, { saved: true });
  }

  window.CPToolkitSetupDefaults = {
    previewMatches: previewMatches,
    run: runWithOptions
  };

  if (engineOnly) {
    console.log('[CP Toolkit] Setup Defaults V2 ready for Apply Figma Styles');
    return;
  }

  // ============================================
  // Main Execution Flow
  // ============================================

  // User prompts
  let filterAnswer = prompt("String to filter skins by? ");
  filterAnswer = !filterAnswer ? "" : filterAnswer.toLowerCase();

  const setupAnswer = confirm("Setup theme?");
  let skipFontSizesAnswer = false;
  let skipSecondaryNavAnswer = false;

  // Ask if user wants to skip styles that would override Figma colors (from apply-figma-styles.js)
  if (setupAnswer && confirm("Skip styles that would override Figma colors?\n\nClick OK if you used 'Apply Figma Styles' tool.\nClick Cancel to apply all default styles.")) {
    skipFontSizesAnswer = confirm("Skip font sizes?\n\n• Normal Text (body)\n• Headline (h1)\n• Subhead 1 (h2)\n• Subhead 2 (h3)\n\nClick OK to preserve Figma font sizes.\nClick Cancel to apply default sizes.");
    skipSecondaryNavAnswer = confirm("Skip secondary nav styles?\n\n• Secondary nav menu items (colors, fonts, padding)\n• Sidebar container background (#siteSidebarTS)\n• Menu item background colors (MiscellaneousStyles)\n\nClick OK to preserve Figma styles.\nClick Cancel to apply default styles.");
  }

  // Only ask about secondary colors if not skipping Figma secondary nav
  const secondaryColorAnswer = !skipSecondaryNavAnswer && confirm("Set secondary navigation colors? ");

  const result = applyDefaults({
    filter: filterAnswer,
    setupTheme: setupAnswer,
    skipFontSizes: skipFontSizesAnswer,
    skipSecondaryNav: skipSecondaryNavAnswer,
    setSecondaryColor: secondaryColorAnswer,
    pickSkin: (skin, typeName, assignOnly) => assignOnly
      ? confirm(`Detected '${skin.Name}' as ${typeName} widget skin. Click OK to use it as the default skin for its container (its styles are not changed).`)
      : confirm(`Detected '${skin.Name}' as ${typeName} widget skin. Click OK to override its settings.`),
    getContentOverlap: () => prompt("Negative margin on main content (px)?"),
    getBannerMinHeight: () => prompt("Min-height on the banner (#bannerSizingTS)?\n\ne.g. 500px or 60vh. A number alone is px. Leave blank to skip.")
  });

  const skinReport = result.report;

  // Save or cancel
  if (result.madeChanges && confirm((skinReport ? "Default Widget Skin by container:\n" + skinReport + "\n\n" : "") + "Save changes? ")) {
    if (typeof saveTheme === 'function') {
      saveTheme();
      console.log('[CP Toolkit] Setup Defaults V2 - Theme saved successfully');
    } else {
      alert('[CP Toolkit] Warning: Could not save theme - saveTheme function not available.\n\nChanges have been applied but not saved. Please save manually.');
      console.warn('[CP Toolkit] Setup Defaults V2 - saveTheme function not available');
    }
  } else {
    alert("No changes were made.");
    console.log('[CP Toolkit] Setup Defaults V2 - No changes made or save cancelled');
  }

  console.log('[CP Toolkit] Setup Defaults V2 completed');

})();
