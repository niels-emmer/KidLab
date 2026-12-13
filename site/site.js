// Tiny interactions only: copy the install commands, with a selection fallback.
(function () {
  "use strict";

  var status = document.getElementById("copy-status");

  function selectText(el) {
    var range = document.createRange();
    range.selectNodeContents(el);
    var selection = window.getSelection();
    if (!selection) return false;
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }

  function fallbackCopy(el) {
    if (!selectText(el)) return false;
    try {
      return document.execCommand("copy");
    } catch (error) {
      return false;
    }
  }

  async function copyText(el) {
    var text = (el.textContent || "").trim();
    if (!text) return false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await Promise.race([
          navigator.clipboard.writeText(text),
          new Promise(function (_, reject) {
            window.setTimeout(function () {
              reject(new Error("clipboard timeout"));
            }, 900);
          }),
        ]);
        return true;
      } catch (error) {
        /* fall through to selection */
      }
    }
    return fallbackCopy(el);
  }

  var buttons = document.querySelectorAll("[data-copy-target]");
  var resetTimer = 0;
  Array.prototype.forEach.call(buttons, function (button) {
    button.addEventListener("click", async function () {
      var target = document.getElementById(button.getAttribute("data-copy-target"));
      if (!target) return;
      var copied = await copyText(target);
      button.textContent = copied ? "Copied!" : "Press Ctrl+C";
      if (status) {
        status.textContent = copied
          ? "Copied to clipboard."
          : "Copy was blocked — the command is selected, so press Ctrl+C.";
      }
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(function () {
        button.textContent = "Copy";
        if (status) status.textContent = "";
      }, 2400);
    });
  });
})();
