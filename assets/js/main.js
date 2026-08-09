(function () {
  "use strict";

  /* ---------- Mobile navigation ---------- */
  function initNav() {
    var toggle = document.querySelector("[data-nav-toggle]");
    var nav = document.getElementById("primary-nav");
    if (!toggle || !nav) return;

    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- Theme toggle ----------
     The <head> script has already resolved data-theme before first paint, so
     this only wires the control: flip the attribute, persist the choice, and
     keep following the OS preference for visitors who never chose. */
  function initThemeToggle() {
    var btn = document.querySelector("[data-theme-toggle]");
    if (!btn) return;
    var root = document.documentElement;

    var label = function () {
      var dark = root.getAttribute("data-theme") === "dark";
      btn.setAttribute("aria-label", dark ? "Switch to the light theme" : "Switch to the dark theme");
      btn.setAttribute("title", dark ? "Switch to the light theme" : "Switch to the dark theme");
    };
    label();

    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem("theme", next);
      } catch (e) {}
      label();
    });

    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    var onOS = function (e) {
      var stored = null;
      try {
        stored = localStorage.getItem("theme");
      } catch (err) {}
      if (stored) return; // an explicit choice outranks the OS
      root.setAttribute("data-theme", e.matches ? "dark" : "light");
      label();
    };
    if (mq.addEventListener) mq.addEventListener("change", onOS);
    else if (mq.addListener) mq.addListener(onOS);
  }

  /* ---------- Copy-to-clipboard buttons on code blocks ---------- */
  var COPY_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

  function initCopyButtons() {
    var blocks = document.querySelectorAll('main pre[class*="language-"]');
    blocks.forEach(function (pre) {
      if (pre.parentElement && pre.parentElement.classList.contains("code-block")) return;

      var wrap = document.createElement("div");
      wrap.className = "code-block";
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-btn";
      btn.innerHTML = COPY_ICON + "<span>Copy</span>";
      btn.setAttribute("aria-label", "Copy code to clipboard");
      wrap.appendChild(btn);

      btn.addEventListener("click", function () {
        var code = pre.querySelector("code");
        var text = code ? code.innerText : pre.innerText;
        navigator.clipboard.writeText(text).then(function () {
          btn.classList.add("is-copied");
          btn.querySelector("span").textContent = "Copied";
          setTimeout(function () {
            btn.classList.remove("is-copied");
            btn.querySelector("span").textContent = "Copy";
          }, 1800);
        });
      });
    });
  }

  /* ---------- Task-list checkboxes: line-through + persistence ---------- */
  function initTaskLists() {
    var boxes = document.querySelectorAll(".task-list-item-checkbox");
    if (!boxes.length) return;
    var key = "tasks:" + location.pathname;
    var saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(key) || "{}");
    } catch (e) {
      saved = {};
    }

    boxes.forEach(function (box, i) {
      box.disabled = false;
      var li = box.closest(".task-list-item");
      if (saved[i]) {
        box.checked = true;
      }
      if (li) li.classList.toggle("is-checked", box.checked);

      box.addEventListener("change", function () {
        if (li) li.classList.toggle("is-checked", box.checked);
        saved[i] = box.checked;
        try {
          localStorage.setItem(key, JSON.stringify(saved));
        } catch (e) {}
      });
    });
  }

  /* ---------- FAQ accordions ----------
     The built HTML ships plain "## Frequently Asked Questions" + paragraphs of
     "**Q?**\nAnswer". This rewrites each Q/A pair into a styled <details class="faq-item">
     accordion that the site's CSS (.faq-item / .faq-answer) keys off. The question is
     wrapped in a single <span> so the flex (space-between) summary keeps it as one item. */
  function initFAQAccordions() {
    var norm = function (s) {
      return (s || "").replace(/\s+/g, " ").trim();
    };
    var headText = function (h) {
      return norm(h.textContent).toLowerCase().replace(/^[\s#¶]+|[\s#¶?:.]+$/g, "");
    };
    var isFaqHead = function (t) {
      return /frequently asked questions?|^faqs?$|^common questions$|^q ?& ?a$|^questions?\s+(and|&)\s+answers$/.test(
        t
      );
    };
    var isQuestionP = function (node) {
      if (!node || node.tagName !== "P") return false;
      var strong = node.firstElementChild;
      if (!strong || strong.tagName !== "STRONG") return false;
      return norm(strong.textContent).replace(/[\s#¶]+$/, "").endsWith("?");
    };

    var heads = Array.prototype.slice.call(
      document.querySelectorAll("h2, h3")
    ).filter(function (h) {
      return isFaqHead(headText(h));
    });

    heads.forEach(function (heading) {
      var stop = heading.tagName;
      var siblings = [];
      var el = heading.nextElementSibling;
      while (el && el.tagName !== stop && el.tagName !== "H2" && el.tagName !== "HR") {
        siblings.push(el);
        el = el.nextElementSibling;
      }

      // Wrap the accordions in a .faq container that replaces the first Q paragraph.
      var container = null;

      var i = 0;
      while (i < siblings.length) {
        var node = siblings[i];
        if (!isQuestionP(node)) {
          i++;
          continue;
        }
        var strong = node.firstElementChild;
        var qText = norm(strong.textContent).replace(/[\s#¶]+$/, "");

        var details = document.createElement("details");
        details.className = "faq-item";
        var summary = document.createElement("summary");
        var qSpan = document.createElement("span");
        qSpan.textContent = qText;
        summary.appendChild(qSpan);
        details.appendChild(summary);

        var answer = document.createElement("div");
        answer.className = "faq-answer";

        // Format B: answer text follows the <strong> in the same <p>.
        var afterStrong = false;
        Array.prototype.slice.call(node.childNodes).forEach(function (child) {
          if (child === strong) {
            afterStrong = true;
            return;
          }
          if (afterStrong) answer.appendChild(child.cloneNode(true));
        });
        var consumed = 1;
        if (norm(answer.textContent).length === 0) {
          // Format A: answer is the following non-question paragraph(s).
          answer.innerHTML = "";
          var j = i + 1;
          while (j < siblings.length && !isQuestionP(siblings[j])) {
            answer.appendChild(siblings[j].cloneNode(true));
            j++;
          }
          consumed = j - i;
        }
        if (norm(answer.textContent).length > 0) {
          // Move the answer content into a paragraph wrapper if it is loose text.
          if (!answer.firstElementChild) {
            var p = document.createElement("p");
            p.appendChild(answer.firstChild ? answer.firstChild : document.createTextNode(""));
            while (answer.firstChild) p.appendChild(answer.firstChild);
            answer.appendChild(p);
          }
          details.appendChild(answer);
        }

        if (!container) {
          container = document.createElement("div");
          container.className = "faq";
          node.parentNode.insertBefore(container, node);
        }
        container.appendChild(details);

        // Remove the source nodes that were folded into this accordion.
        for (var k = 0; k < consumed; k++) {
          var rm = siblings[i + k];
          if (rm && rm.parentNode) rm.parentNode.removeChild(rm);
        }
        i += consumed;
      }
    });
  }

  /* ---------- Service worker ---------- */
  function initServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  }

  function init() {
    initThemeToggle();
    initNav();
    initCopyButtons();
    initTaskLists();
    initFAQAccordions();
    initServiceWorker();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
