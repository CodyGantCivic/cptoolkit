(function loadTool() {
  var thisTool = "graphic-link-dark-preview";
  var BUTTON_ID = "cp-gl-dark-preview-btn";
  var STYLE_ID = "cp-gl-dark-preview-style";
  var BODY_CLASS = "cp-gl-dark-preview";

  chrome.storage.local.get(thisTool, function(stored) {
    detect_if_cp_site(function() {
      if (stored[thisTool] === false) return;
      if (window.location.pathname.toLowerCase().indexOf("/admin/graphiclinks.aspx") !== 0) return;

      try {
        // Not saved: the list always opens with the dark background off.
        var dark = false;

        // The whole link row is darkened, because white or very light link images
        // are invisible on the page's pale background. The row text is made white
        // so it stays readable. data-item="dragdrop" is on every row from the start;
        // ui-sortable-handle is added to it once the list's sorting is set up.
        if (!document.getElementById(STYLE_ID)) {
          var style = document.createElement("style");
          style.id = STYLE_ID;
          style.textContent =
            "body." + BODY_CLASS + " tr.ui-sortable-handle, " +
            "body." + BODY_CLASS + " tr[data-item=\"dragdrop\"] { background-color: #2b2b2b !important; color: #fff !important; }";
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
            btn.title = "Put a dark background behind the link rows so white images can be seen";
            btn.addEventListener("click", function() {
              dark = !dark;
              applyState();
            });
          }

          if (anchor.nextSibling !== btn) {
            anchor.parentNode.insertBefore(btn, anchor.nextSibling);
          }
          applyState();
          return true;
        }

        // Place the button. Import Item can appear a moment after Add Item,
        // so keep checking briefly and stay after it.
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
