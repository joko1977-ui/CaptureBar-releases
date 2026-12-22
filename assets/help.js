// CaptureRama Help: guided tours, the onboarding checklist, the practice area, the switch
// between ctrl+shift and the Mac's keys, search and the menu on small screens.
// Everything works without it, too: tours then show their steps as a list.
(function () {
  "use strict";

  var html = document.documentElement;
  var lang = html.lang === "de" ? "de" : "en";
  var T = window.HELP_UI || {};

  function store(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem("capturebar-help:" + key);
      if (value === null) window.localStorage.removeItem("capturebar-help:" + key);
      else window.localStorage.setItem("capturebar-help:" + key, value);
    } catch (e) { /* private window or storage blocked: nothing is remembered */ }
    return null;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") node.textContent = attrs[k];
      else if (k === "html") node.innerHTML = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.appendChild(c); });
    return node;
  }

  function t(key, fallback) { return T[key] || fallback; }

  // ---------- Theme (follows macOS unless chosen) ----------

  var theme = store("theme");
  if (theme === "light" || theme === "dark") html.setAttribute("data-theme", theme);
  var themeButton = document.querySelector("[data-theme-toggle]");
  if (themeButton) {
    themeButton.addEventListener("click", function () {
      var dark = html.getAttribute("data-theme") === "dark" ||
        (!html.getAttribute("data-theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
      var next = dark ? "light" : "dark";
      html.setAttribute("data-theme", next);
      store("theme", next);
    });
  }

  // ---------- Remember the language ----------

  store("lang", lang);
  document.querySelectorAll("a[data-lang]").forEach(function (a) {
    a.addEventListener("click", function () { store("lang", a.getAttribute("data-lang")); });
  });

  // ---------- Menu on small screens ----------

  var toggle = document.querySelector(".menu-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", function (e) {
      if (document.body.classList.contains("nav-open") && !e.target.closest(".sidebar") && !e.target.closest(".menu-toggle")) {
        document.body.classList.remove("nav-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // ---------- "On this page": highlight the section in view ----------
  // The last heading above the upper part of the window; at the top of the page the first.

  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc a"));
  if (tocLinks.length) {
    var tocHeads = tocLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    var tocQueued = false;
    var pickSection = function () {
      tocQueued = false;
      var current = tocLinks[0];
      tocHeads.forEach(function (h, i) {
        if (h && h.getBoundingClientRect().top < window.innerHeight * 0.45) current = tocLinks[i];
      });
      tocLinks.forEach(function (a) { a.classList.toggle("active", a === current); });
    };
    var queueSection = function () {
      if (!tocQueued) { tocQueued = true; window.requestAnimationFrame(pickSection); }
    };
    window.addEventListener("scroll", queueSection, { passive: true });
    window.addEventListener("resize", queueSection);
    pickSection();
  }

  // ---------- ctrl+shift or the Mac's keys ----------

  function setKeys(mac) {
    html.classList.toggle("mac-keys", mac);
    document.querySelectorAll(".keyset button").forEach(function (b) {
      b.setAttribute("aria-pressed", (b.getAttribute("data-keys") === "mac") === mac ? "true" : "false");
    });
    store("keys", mac ? "mac" : "std");
  }
  if (document.querySelector(".keyset")) {
    setKeys(store("keys") === "mac");
    document.querySelectorAll(".keyset button").forEach(function (b) {
      b.addEventListener("click", function () { setKeys(b.getAttribute("data-keys") === "mac"); });
    });
  } else if (store("keys") === "mac") {
    html.classList.add("mac-keys");
  }

  // ---------- Guided tours ----------

  document.querySelectorAll(".tour").forEach(function (tour) {
    var img = tour.querySelector(".tour-stage img");
    var items = Array.prototype.slice.call(tour.querySelectorAll(".tour-steps > li"));
    if (!img || !items.length) return;
    var title = tour.getAttribute("data-title") || "";
    var frame = el("div", { "class": "tour-frame" });
    img.parentNode.insertBefore(frame, img);
    frame.appendChild(img);
    var spot = el("div", { "class": "tour-spot", "aria-hidden": "true" });
    frame.appendChild(spot);

    var steps = items.map(function (li, i) {
      // A step without data-px (something the picture doesn't show yet) highlights nothing.
      var px = li.hasAttribute("data-px") ? li.getAttribute("data-px").split(",").map(Number) : null;
      var heading = li.querySelector("b, strong");
      var name = heading ? heading.textContent : "";
      var dot = el("button", { "class": "tour-dot", type: "button", "aria-label": (i + 1) + ": " + name, text: String(i + 1) });
      dot.addEventListener("click", function () { show(i); });
      frame.appendChild(dot);
      return { li: li, px: px, name: name, dot: dot };
    });

    var head = el("div", { "class": "tour-head" }, [
      el("b", { text: title || t("tour", "Tour") }),
      el("span", { "class": "count", "aria-live": "polite" }),
    ]);
    var card = el("div", { "class": "tour-card", "aria-live": "polite" });
    var back = el("button", { type: "button", text: t("back", "Back") });
    var next = el("button", { type: "button", "class": "primary", text: t("next", "Next") });
    var bar = el("div", { "class": "bar" }, [el("i")]);
    var all = el("button", { type: "button", "class": "tour-all", text: t("allSteps", "All steps") });
    var nav = el("div", { "class": "tour-nav" }, [back, bar, all, next]);
    tour.insertBefore(head, tour.firstChild);
    var stage = tour.querySelector(".tour-stage");
    stage.parentNode.insertBefore(card, stage.nextSibling);
    card.parentNode.insertBefore(nav, card.nextSibling);
    tour.classList.add("ready");
    tour.setAttribute("tabindex", "0");

    var current = 0;
    function place() {
      var w = img.naturalWidth || Number(img.getAttribute("width")) || 1;
      var h = img.naturalHeight || Number(img.getAttribute("height")) || 1;
      var s = steps[current].px;
      spot.hidden = !s;
      if (s) {
        spot.style.left = (s[0] / w * 100) + "%";
        spot.style.top = (s[1] / h * 100) + "%";
        spot.style.width = (s[2] / w * 100) + "%";
        spot.style.height = (s[3] / h * 100) + "%";
      }
      steps.forEach(function (step) {
        step.dot.hidden = !step.px;
        if (!step.px) return;
        // At the top-right corner of its place, so the symbol under it stays visible.
        step.dot.style.left = ((step.px[0] + step.px[2]) / w * 100) + "%";
        step.dot.style.top = (step.px[1] / h * 100) + "%";
      });
    }
    function show(i) {
      current = Math.max(0, Math.min(steps.length - 1, i));
      card.innerHTML = "";
      var copy = steps[current].li.cloneNode(true);
      var h = el("h3", { text: steps[current].name });
      var first = copy.querySelector("b, strong");
      if (first && first.parentNode === copy) {
        copy.removeChild(first);
        // "<b>Name</b>&nbsp;– text": the dash after the name goes, the build ties it with &nbsp;
        copy.innerHTML = copy.innerHTML.replace(/^(?:\s|&nbsp;)*[–—:-]?\s*/, "");
      }
      card.appendChild(h);
      var p = el("p", { html: copy.innerHTML });
      card.appendChild(p);
      head.querySelector(".count").textContent = (current + 1) + " / " + steps.length;
      bar.firstChild.style.width = ((current + 1) / steps.length * 100) + "%";
      back.disabled = current === 0;
      next.textContent = current === steps.length - 1 ? t("again", "Start again") : t("next", "Next");
      steps.forEach(function (step, n) { step.dot.setAttribute("aria-current", n === current ? "step" : "false"); });
      place();
    }
    back.addEventListener("click", function () { show(current - 1); });
    next.addEventListener("click", function () { show(current === steps.length - 1 ? 0 : current + 1); });
    all.addEventListener("click", function () {
      var open = tour.classList.toggle("all");
      all.textContent = open ? t("hideSteps", "Hide list") : t("allSteps", "All steps");
    });
    tour.addEventListener("keydown", function (e) {
      if (e.target.closest("input, textarea")) return;
      if (e.key === "ArrowRight") { show(current + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { show(current - 1); e.preventDefault(); }
    });
    if (img.complete) show(0); else { img.addEventListener("load", function () { show(current); }); show(0); }
    window.addEventListener("resize", place);
  });

  // ---------- Onboarding checklist ----------

  document.querySelectorAll("ol.checklist").forEach(function (list) {
    var key = "check:" + (list.getAttribute("data-store") || "list");
    var done = {};
    try { done = JSON.parse(store(key) || "{}") || {}; } catch (e) { done = {}; }
    var items = Array.prototype.slice.call(list.children);
    var progress = document.querySelector('.progress[data-for="' + list.id + '"]');
    var finished = document.querySelector('.all-done[data-for="' + list.id + '"]');

    function update() {
      var count = 0;
      items.forEach(function (li) {
        var on = !!done[li.getAttribute("data-id")];
        li.classList.toggle("done", on);
        var box = li.querySelector("input[type=checkbox]");
        if (box) box.checked = on;
        if (on) count++;
      });
      if (progress) {
        progress.querySelector(".bar i").style.width = (count / items.length * 100) + "%";
        progress.querySelector("span").textContent = t("progress", "%1 of %2 done").replace("%1", count).replace("%2", items.length);
      }
      if (finished) finished.classList.toggle("show", count === items.length);
      store(key, JSON.stringify(done));
    }
    items.forEach(function (li) {
      var id = li.getAttribute("data-id");
      var box = li.querySelector("input[type=checkbox]");
      var row = li.querySelector(".row");
      if (box) box.addEventListener("change", function () { done[id] = box.checked; update(); });
      if (row) row.addEventListener("click", function (e) {
        if (e.target === box) return;
        if (li.classList.contains("done")) li.classList.toggle("open");
      });
    });
    if (progress) {
      var reset = progress.querySelector("button");
      if (reset) reset.addEventListener("click", function () { done = {}; items.forEach(function (li) { li.classList.remove("open"); }); update(); });
    }
    update();
  });

  // ---------- Practice: choosing an area as with ⇧⌘4 ----------
  // The same rules as CaptureRama (CaptureBarCore/AreaSelection.swift): the frame between
  // where the drag began and the pointer; Option from the centre; Shift keeps the side
  // across the movement; Space moves the frame. The numbers are pixels of a 1512 × 982
  // point Retina screen (2 pixels per point).

  var POINTS_WIDE = 1512, POINTS_HIGH = 982, SCALE = 2;

  function frame(start, p, fromCenter, lockedW, lockedH) {
    var dx = p.x - start.x, dy = p.y - start.y;
    var part = fromCenter ? 0.5 : 1;
    if (lockedW != null) dx = (dx < 0 ? -lockedW : lockedW) * part;
    if (lockedH != null) dy = (dy < 0 ? -lockedH : lockedH) * part;
    if (fromCenter) return { x: start.x - Math.abs(dx), y: start.y - Math.abs(dy), w: Math.abs(dx) * 2, h: Math.abs(dy) * 2 };
    return { x: Math.min(start.x, start.x + dx), y: Math.min(start.y, start.y + dy), w: Math.abs(dx), h: Math.abs(dy) };
  }

  function sideToKeep(mx, my) {
    if (Math.max(Math.abs(mx), Math.abs(my)) < 2) return null;
    return Math.abs(mx) >= Math.abs(my) ? "height" : "width";
  }

  function crosshairSVG() {
    var arms = "M19.5 16.5h12M13.5 16.5h-12M16.5 13.5v-12M16.5 19.5v12";
    return '<svg class="cross" viewBox="0 0 33 33" aria-hidden="true"><path d="' + arms +
      '" stroke="rgba(255,255,255,.9)" stroke-width="3" fill="none"/><path d="' + arms + '" stroke="#000" stroke-width="1" fill="none"/></svg>';
  }

  document.querySelectorAll(".practice").forEach(function (box) {
    var desk = box.querySelector(".desk");
    if (!desk) return;
    desk.insertAdjacentHTML("beforeend", '<div class="dim"></div><div class="sel"></div>' + crosshairSVG() + '<div class="nums"></div><div class="flash"></div>');
    var sel = desk.querySelector(".sel"), cross = desk.querySelector(".cross"), nums = desk.querySelector(".nums"), flash = desk.querySelector(".flash");
    var out = box.querySelector("output");
    var shots = box.querySelector(".shots");
    var mods = {};
    box.querySelectorAll(".mods kbd").forEach(function (k) { mods[k.getAttribute("data-key")] = k; });
    var count = 0;
    var start = null, current = null, shiftFrom = null, lockedW = null, lockedH = null, fromCenter = false, space = false, shift = false;

    function toPoints(e) {
      var r = desk.getBoundingClientRect();
      var k = POINTS_WIDE / r.width;
      return { x: Math.max(0, Math.min(POINTS_WIDE, (e.clientX - r.left) * k)), y: Math.max(0, Math.min(POINTS_HIGH, (e.clientY - r.top) * k)), k: k };
    }
    function lit() {
      if (mods.shift) mods.shift.classList.toggle("on", shift);
      if (mods.option) mods.option.classList.toggle("on", fromCenter);
      if (mods.space) mods.space.classList.toggle("on", space);
    }
    function follow() {
      if (!shift) { shiftFrom = null; lockedW = null; lockedH = null; return; }
      if (lockedW != null || lockedH != null || !current || !start) return;
      if (!shiftFrom) { shiftFrom = { x: current.x, y: current.y }; return; }
      var side = sideToKeep(current.x - shiftFrom.x, current.y - shiftFrom.y);
      if (!side) return;
      var before = frame(start, shiftFrom, fromCenter);
      if (side === "width") lockedW = before.w; else lockedH = before.h;
    }
    function draw(p) {
      var k = p.k || (POINTS_WIDE / desk.getBoundingClientRect().width);
      cross.style.left = (p.x / k) + "px";
      cross.style.top = (p.y / k) + "px";
      var text;
      if (start) {
        var f = frame(start, current, fromCenter, lockedW, lockedH);
        sel.style.left = (f.x / k) + "px";
        sel.style.top = (f.y / k) + "px";
        sel.style.width = (f.w / k) + "px";
        sel.style.height = (f.h / k) + "px";
        text = Math.round(f.w * SCALE) + "\n" + Math.round(f.h * SCALE);
      } else {
        text = Math.floor(p.x * SCALE) + "\n" + Math.floor(p.y * SCALE);
      }
      nums.textContent = text;
      // Below and right of the pointer; left of it near the right edge, above it near the bottom.
      var r = desk.getBoundingClientRect(), gap = 14;
      var px = p.x / k, py = p.y / k, w = nums.offsetWidth || 44, h = nums.offsetHeight || 32;
      var x = px + gap, y = py + gap;
      if (x + w > r.width) x = px - gap - w;
      if (y + h > r.height) y = py - gap - h;
      nums.style.left = x + "px";
      nums.style.top = y + "px";
    }
    desk.addEventListener("pointerenter", function () { desk.classList.add("inside"); });
    desk.addEventListener("pointerleave", function () { if (!start) desk.classList.remove("inside"); });
    desk.addEventListener("pointermove", function (e) {
      desk.classList.add("inside");
      var p = toPoints(e);
      shift = e.shiftKey; fromCenter = e.altKey;
      if (start) {
        if (space && current) { start = { x: start.x + p.x - current.x, y: start.y + p.y - current.y }; }
        current = p;
        follow();
      }
      lit();
      draw(p);
    });
    desk.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) { cancel(); return; }
      desk.focus({ preventScroll: true });
      desk.setPointerCapture(e.pointerId);
      start = toPoints(e); current = start;
      shiftFrom = null; lockedW = null; lockedH = null;
      shift = e.shiftKey; fromCenter = e.altKey;
      desk.classList.add("dragging", "inside");
      draw(start);
      e.preventDefault();
    });
    function cancel(message) {
      start = null; current = null; space = false;
      desk.classList.remove("dragging");
      lit();
      if (out) out.textContent = message || t("cancelled", "Cancelled – nothing captured.");
    }
    desk.addEventListener("pointerup", function (e) {
      if (!start) return;
      var f = frame(start, current, fromCenter, lockedW, lockedH);
      var p = toPoints(e);
      start = null; current = null;
      desk.classList.remove("dragging");
      if (f.w < 4 || f.h < 4) { draw(p); return; }
      count++;
      flash.classList.remove("go"); void flash.offsetWidth; flash.classList.add("go");
      if (out) out.textContent = t("captured", "Captured: %1 × %2 pixels").replace("%1", Math.round(f.w * SCALE)).replace("%2", Math.round(f.h * SCALE));
      if (shots) shots.textContent = t("shots", "Pictures: %1").replace("%1", count);
      draw(p);
      if (e.pointerType !== "mouse") desk.classList.remove("inside");
    });
    desk.addEventListener("pointercancel", function () { cancel(); });
    desk.addEventListener("contextmenu", function (e) { e.preventDefault(); cancel(); });
    desk.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { cancel(); e.preventDefault(); }
      if (e.key === " ") { space = true; lit(); e.preventDefault(); }
      if (e.key === "Shift" || e.key === "Alt") { shift = e.shiftKey; fromCenter = e.altKey; follow(); lit(); if (current) draw(current); }
    });
    desk.addEventListener("keyup", function (e) {
      if (e.key === " ") { space = false; lit(); e.preventDefault(); }
      if (e.key === "Shift" || e.key === "Alt") { shift = e.shiftKey; fromCenter = e.altKey; follow(); lit(); if (current) draw(current); }
    });
  });

  // ---------- Search ----------

  var input = document.querySelector(".search input");
  var results = document.querySelector(".results");
  var index = null, loading = false, selected = -1, pending = "";

  function fold(s) {
    return (s || "").toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .normalize("NFD").replace(/[̀-ͯ]/g, "");
  }
  function escapeHTML(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function load(then) {
    if (index) { then(); return; }
    if (loading) return;
    loading = true;
    var script = document.createElement("script");
    script.src = input.getAttribute("data-index");
    script.onload = function () {
      index = (window.HELP_INDEX || []).map(function (p) {
        return { p: p, title: fold(p.title), heads: fold(p.headings.join(" ")), text: fold(p.text) };
      });
      then();
    };
    document.head.appendChild(script);
  }

  // The folded text and, for each of its characters, the character of the original it comes
  // from: "Größe" folds to "groesse", which is longer, so a hit in the folded text is found
  // in the original this way.
  function folded(text) {
    var out = "", from = [];
    for (var i = 0; i < text.length; i++) {
      var f = fold(text.charAt(i));
      for (var j = 0; j < f.length; j++) { out += f.charAt(j); from.push(i); }
    }
    return { text: out, from: from };
  }

  // About 150 characters around the first hit, from word to word, with every hit marked.
  function excerpt(text, words) {
    var all = folded(text), at = -1;
    words.forEach(function (w) { var i = all.text.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; });
    var hit = at < 0 ? 0 : all.from[at];
    var from = Math.max(0, hit - 50), to = Math.min(text.length, from + 150);
    var space = text.indexOf(" ", from);
    if (from > 0 && space >= 0 && space < hit) from = space + 1;
    space = text.lastIndexOf(" ", to);
    if (to < text.length && space > hit) to = space;
    var piece = text.slice(from, to), part = folded(piece), on = [];
    words.forEach(function (w) {
      if (w.length < 2) return;
      for (var i = part.text.indexOf(w); i >= 0; i = part.text.indexOf(w, i + 1)) {
        for (var k = part.from[i]; k <= part.from[i + w.length - 1]; k++) on[k] = true;
      }
    });
    var out = from > 0 ? "…" : "", run = "", marked = false;
    for (var k = 0; k <= piece.length; k++) {
      var now = k < piece.length && on[k] === true;
      if (k === piece.length || now !== marked) {
        if (run) out += marked ? "<mark>" + escapeHTML(run) + "</mark>" : escapeHTML(run);
        run = "";
        marked = now;
      }
      if (k < piece.length) run += piece.charAt(k);
    }
    return out + (to < text.length ? "…" : "");
  }

  function search(query) {
    var words = fold(query).split(/\s+/).filter(Boolean);
    results.innerHTML = "";
    selected = -1;
    if (!words.length) { results.hidden = true; return; }
    var found = index.map(function (entry) {
      var score = 0;
      for (var i = 0; i < words.length; i++) {
        var w = words[i], s = 0;
        if (entry.title.indexOf(w) >= 0) s += 10;
        if (entry.heads.indexOf(w) >= 0) s += 4;
        if (entry.text.indexOf(w) >= 0) s += 1;
        if (!s) return null;
        score += s;
      }
      return { entry: entry, score: score };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
    if (!found.length) {
      results.appendChild(el("div", { "class": "empty", text: t("nothing", "Nothing found.") }));
    }
    found.forEach(function (f) {
      var a = el("a", { href: f.entry.p.url, role: "option" });
      a.appendChild(el("b", { text: f.entry.p.title }));
      a.appendChild(el("small", { html: excerpt(f.entry.p.text, words) }));
      results.appendChild(a);
    });
    results.hidden = false;
  }

  if (input && results) {
    input.addEventListener("input", function () {
      pending = input.value;
      load(function () { search(pending); });
    });
    input.addEventListener("focus", function () { load(function () { if (input.value) search(input.value); }); });
    input.addEventListener("keydown", function (e) {
      var links = results.querySelectorAll("a");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        if (!links.length) return;
        selected = (selected + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
        links.forEach(function (a, i) { a.setAttribute("aria-selected", i === selected ? "true" : "false"); });
        e.preventDefault();
      } else if (e.key === "Enter") {
        var go = links[selected >= 0 ? selected : 0];
        if (go) window.location.href = go.href;
      } else if (e.key === "Escape") {
        input.value = ""; results.hidden = true; input.blur();
      }
    });
    document.addEventListener("click", function (e) { if (!e.target.closest(".search")) results.hidden = true; });
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && !e.target.closest("input, textarea, [contenteditable], .desk")) { input.focus(); e.preventDefault(); }
    });
  }
})();

// Without JavaScript each screenshot and caption stays visible.
document.querySelectorAll("[data-gallery]").forEach(function (gallery) {
  var slides = Array.from(gallery.querySelectorAll("[data-choice], .looks figure"));
  var controls = document.createElement("div");
  controls.className = "gallery-choices";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", gallery.dataset.gallery);
  function select(index) {
    slides.forEach(function (slide, i) {
      slide.hidden = i !== index;
      controls.children[i].setAttribute("aria-pressed", String(i === index));
    });
  }
  slides.forEach(function (slide, index) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = slide.dataset.choice || slide.querySelector("figcaption").firstChild.textContent.trim();
    button.addEventListener("click", function () { select(index); });
    controls.appendChild(button);
  });
  gallery.prepend(controls);
  gallery.classList.add("is-ready");
  select(0);
});
