(function loadTool() {
  var thisTool = "graphic-link-dark-preview";
  var STATE_KEY = "cp-graphic-link-dark-preview";
  var BUTTON_ID = "cp-gl-dark-preview-btn";
  var STYLE_ID = "cp-gl-dark-preview-style";
  var BODY_CLASS = "cp-gl-dark-preview";

  chrome.storage.local.get([thisTool, STATE_KEY], function(stored) {
    detect_if_cp_site(function() {
      if (stored[thisTool] === false) return;
      if (window.location.pathname.toLowerCase().indexOf("/admin/graphiclinks.aspx") !== 0) return;

      try {
        var dark = stored[STATE_KEY] === true;

        // Only the link images get a background. White or very light images are
        // invisible on the page's pale background, so the dark box behind each
        // image makes them readable. The control arrows and other images are
        // left alone.
        if (!document.getElementById(STYLE_ID)) {
          var style = document.createElement("style");
          style.id = STYLE_ID;
          style.textContent =
            "body." + BODY_CLASS + " img.graphicButtonLink { background-color: #2b2b2b !important; }";
          (document.head || document.documentElement).appendChild(style);
        }

        function applyState() {
          if (document.body) document.body.classList.toggle(BODY_CLASS, dark);
          var btn = document.getElementById(BUTTON_ID);
          if (btn) {
            btn.value = dark ? "Dark Preview: On" : "Dark Preview: Off";
            btn.setAttribute("aria-pressed", dark ? "true" : "false");
          }
        }

        function toolbarAnchor() {
          // Sit after Import Item when it is there (another tool adds it), otherwise after Add Item.
          var importBtn = document.querySelector("input[value='Import Item']");
          if (importBtn) return importBtn;
          return document.querySelector("input[value*='Add Item']");
        }

        function ensureButton() {
          var anchor = toolbarAnchor();
          if (!anchor) return false;

          var btn = document.getElementById(BUTTON_ID);
          if (!btn) {
            btn = document.createElement("input");
            btn.type = "button";
            btn.id = BUTTON_ID;
            btn.className = "cp-button";
            btn.style.marginLeft = "5px";
            btn.title = "Put a dark background behind the link images so white images can be seen";
            btn.addEventListener("click", function() {
              dark = !dark;
              applyState();
              try {
                var update = {};
                update[STATE_KEY] = dark;
                chrome.storage.local.set(update);
              } catch (e) {
                console.warn("[CP Toolkit](" + thisTool + ") could not save state:", e);
              }
            });
          }

          if (anchor.nextSibling !== btn) {
            anchor.parentNode.insertBefore(btn, anchor.nextSibling);
          }
          applyState();
          return true;
        }

        // Apply the remembered state right away, then place the button. Import Item can
        // appear a moment after Add Item, so keep checking briefly and stay after it.
        applyState();
        var tries = 0;
        var timer = setInterval(function() {
          ensureButton();
          tries++;
          if (tries >= 25) clearInterval(timer);
        }, 200);
        ensureButton();

        console.log("[CP Toolkit] Loaded " + thisTool);
      } catch (e) {
        console.warn("[CP Toolkit](" + thisTool + ") error:", e);
      }
    });
  });
})();
