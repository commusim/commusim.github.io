/* Shared helpers for the project-page sample explorers (SIU2A, SIRA). No dependencies. */
(function () {
  "use strict";
  var VX = (window.VX = window.VX || {});
  VX.lang = document.documentElement.getAttribute("data-lang") === "zh" ? "zh" : "en";
  VX.t = function (en, zh) { return VX.lang === "zh" ? zh : en; };

  VX.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  /* h("div", {class:"a", onclick:fn, text:"x"}, child, "text", [children]) */
  VX.h = function (tag, attrs) {
    var el = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else if (k === "dataset") Object.keys(v).forEach(function (d) { el.dataset[d] = v[d]; });
      else el.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  };
  function append(el, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(function (k) { append(el, k); });
    else if (kid instanceof Node) el.appendChild(kid);
    else el.appendChild(document.createTextNode(String(kid)));
  }

  VX.pct = function (x, digits) {
    if (x == null || isNaN(x)) return "–";
    return (x * 100).toFixed(digits == null ? 1 : digits) + "%";
  };

  VX.fetchJSON = async function (url) {
    var res = await fetch(url);
    if (!res.ok) throw new Error(url + " → HTTP " + res.status);
    if (/\.gz($|\?)/.test(url)) {
      if (!window.DecompressionStream || !res.body) throw new Error("DecompressionStream unavailable");
      var stream = res.body.pipeThrough(new DecompressionStream("gzip"));
      return await new Response(stream).json();
    }
    return await res.json();
  };

  VX.debounce = function (fn, ms) {
    var timer = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  };

  /* ---- image lightbox ---------------------------------------------------- */
  var lightbox = null;
  VX.zoom = function (src) {
    if (!lightbox) {
      lightbox = VX.h("div", { class: "vx-lightbox", role: "dialog", "aria-modal": "true" },
        VX.h("img", { alt: "" }));
      lightbox.addEventListener("click", function () { lightbox.classList.remove("open"); });
      document.body.appendChild(lightbox);
    }
    lightbox.firstChild.src = src;
    lightbox.classList.add("open");
  };
  document.addEventListener("click", function (e) {
    var img = e.target;
    if (img && img.tagName === "IMG" && img.dataset.zoom !== "off" &&
        (img.closest(".vx-imgbox") || img.closest(".vx-upg-imgs") || img.closest(".vx-fig"))) {
      VX.zoom(img.currentSrc || img.src);
    }
  });

  /* ---- modal ------------------------------------------------------------- */
  var modal = null, handlers = {};
  function ensureModal() {
    if (modal) return modal;
    var title = VX.h("h3");
    var tags = VX.h("span", { class: "vx-tags" });
    var prev = VX.h("button", { class: "vx-btn", type: "button", "aria-label": "previous sample" }, "←");
    var next = VX.h("button", { class: "vx-btn", type: "button", "aria-label": "next sample" }, "→");
    var close = VX.h("button", { class: "vx-btn", type: "button", "aria-label": "close" }, "✕");
    var body = VX.h("div", { class: "vx-panel-body" });
    prev.addEventListener("click", function () { handlers.prev && handlers.prev(); });
    next.addEventListener("click", function () { handlers.next && handlers.next(); });
    close.addEventListener("click", VX.closeModal);
    modal = VX.h("div", { class: "vx-modal", role: "dialog", "aria-modal": "true", "aria-label": "sample detail" },
      VX.h("div", { class: "vx-panel" },
        VX.h("div", { class: "vx-panel-head" }, title, tags, VX.h("span", { class: "vx-spacer" }),
          prev, next, close),
        body));
    modal.addEventListener("click", function (e) { if (e.target === modal) VX.closeModal(); });
    document.body.appendChild(modal);
    modal._title = title; modal._tags = tags; modal._body = body; modal._prev = prev; modal._next = next;
    return modal;
  }

  VX.openModal = function (opts) {
    var m = ensureModal();
    m._title.textContent = opts.title || "";
    m._tags.innerHTML = "";
    (opts.tags || []).forEach(function (t) { m._tags.appendChild(t); });
    m._body.innerHTML = "";
    m._body.appendChild(opts.body);
    m._prev.disabled = !opts.onPrev;
    m._next.disabled = !opts.onNext;
    handlers = { prev: opts.onPrev, next: opts.onNext };
    m.classList.add("open");
    document.body.style.overflow = "hidden";
    m._body.scrollTop = 0;
    m.querySelector(".vx-panel").scrollTop = 0;
    if (opts.onOpen) opts.onOpen();
  };
  VX.closeModal = function () {
    if (!modal) return;
    modal.classList.remove("open");
    document.body.style.overflow = "";
    if (VX.onModalClose) VX.onModalClose();
  };
  document.addEventListener("keydown", function (e) {
    if (lightbox && lightbox.classList.contains("open")) {
      if (e.key === "Escape") lightbox.classList.remove("open");
      return;
    }
    if (!modal || !modal.classList.contains("open")) return;
    if (e.key === "Escape") VX.closeModal();
    else if (e.key === "ArrowLeft" && handlers.prev) handlers.prev();
    else if (e.key === "ArrowRight" && handlers.next) handlers.next();
  });

  /* ---- small building blocks --------------------------------------------- */
  VX.badge = function (text, kind) { return VX.h("span", { class: "vx-badge" + (kind ? " " + kind : ""), text: text }); };
  VX.tag = function (text, cls) { return VX.h("span", { class: "vx-tag" + (cls ? " " + cls : ""), text: text }); };
  VX.sq = function (code, title) {
    var cls = code === "1" ? "ok" : (code === "0" ? "bad" : "na");
    return VX.h("span", { class: "vx-sq " + cls, title: title || "" });
  };
  VX.block = function (title, children) {
    return VX.h("div", { class: "vx-block" }, title ? VX.h("h4", { text: title }) : null, children);
  };
  VX.details = function (summary, children, open) {
    return VX.h("details", { class: "vx-details" }, VX.h("summary", { text: summary }), children);
  };
  /* ---- fade images in once they are decoded ------------------------------ */
  document.addEventListener("load", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG") t.classList.add("vx-loaded");
  }, true);
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("img").forEach(function (im) {
      if (im.complete && im.naturalWidth > 0) im.classList.add("vx-loaded");
    });
  });

  /* ---- top navigation: repeat clicks scroll again, current section is highlighted */
  document.addEventListener("DOMContentLoaded", function () {
    var links = [].slice.call(document.querySelectorAll(".topbar nav a[href^='#']"));
    if (!links.length) return;
    var map = {};
    links.forEach(function (a) {
      var el = document.getElementById(a.getAttribute("href").slice(1));
      if (el) map[el.id] = a;
    });
    document.addEventListener("click", function (e) {
      var a = e.target.closest ? e.target.closest(".topbar nav a[href^='#']") : null;
      if (!a) return;
      var el = document.getElementById(a.getAttribute("href").slice(1));
      if (!el) return;
      e.preventDefault();
      if (history.replaceState) history.replaceState(null, "", "#" + el.id);
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove("current"); });
        if (map[en.target.id]) map[en.target.id].classList.add("current");
      });
    }, { rootMargin: "-35% 0px -55% 0px" });
    Object.keys(map).forEach(function (id) { io.observe(document.getElementById(id)); });
  });

  /* ---- sortable leaderboards (th.vx-sortable + data-col) ------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".vx-table").forEach(function (table) {
      var ths = table.querySelectorAll("th.vx-sortable");
      Array.prototype.forEach.call(ths, function (th) {
        th.addEventListener("click", function () {
          var col = parseInt(th.getAttribute("data-col"), 10);
          var asc = th.classList.contains("vx-sorted") && !th.classList.contains("vx-asc");
          Array.prototype.forEach.call(ths, function (x) { x.classList.remove("vx-sorted", "vx-asc"); });
          th.classList.add("vx-sorted");
          if (asc) th.classList.add("vx-asc");
          var tbody = table.tBodies[0];
          if (!tbody || isNaN(col)) return;
          var rows = Array.prototype.slice.call(tbody.rows);
          rows.sort(function (a, b) {
            var av = a.cells[col] ? a.cells[col].getAttribute("data-v") : null;
            var bv = b.cells[col] ? b.cells[col].getAttribute("data-v") : null;
            av = av == null ? "" : av;
            bv = bv == null ? "" : bv;
            var an = parseFloat(av), bn = parseFloat(bv);
            if (av !== "" && bv !== "" && !isNaN(an) && !isNaN(bn)) return asc ? an - bn : bn - an;
            if (av === "") return 1;
            if (bv === "") return -1;
            return asc ? av.localeCompare(bv) : bv.localeCompare(av);
          });
          rows.forEach(function (r) { tbody.appendChild(r); });
        });
      });
    });
  });

  VX.select = function (label, options, value, onChange) {
    var sel = VX.h("select", { "aria-label": label });
    options.forEach(function (o) {
      sel.appendChild(VX.h("option", { value: o[0], text: o[1], selected: o[0] === value }));
    });
    sel.addEventListener("change", function () { onChange(sel.value); });
    return VX.h("label", null, VX.t(label.en, label.zh), sel);
  };
  VX.search = function (label, value, onInput) {
    var input = VX.h("input", { type: "search", value: value || "", placeholder: VX.t(label.en, label.zh),
      "aria-label": VX.t(label.en, label.zh) });
    input.addEventListener("input", VX.debounce(function () { onInput(input.value.trim()); }, 180));
    return input;
  };

  /* ---- figure comparison: side by side / drag divider / pixel difference --- */
  VX.compareMode = VX.compareMode || "side";
  function cmpImage(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error("image load failed: " + src)); };
      im.src = src;
    });
  }
  /* VX.compare({orig, variant, origLabel, variantLabel, href, defaultMode}) -> element */
  VX.compare = function (o) {
    var hasBoth = !!(o.orig && o.variant);
    var HINTS = {
      side: ["Original and corrupted figure side by side. Click an image to enlarge it.",
             "原图与错误图并排显示，点击图片可放大。"],
      slide: ["Drag the divider: original on the left, corrupted on the right. Arrow keys also move it.",
              "拖动分隔线：左侧为原图，右侧为错误图，方向键也可微调。"],
      diff: ["Red marks where the corrupted figure was edited; dashed boxes outline each edited region.",
             "红色标出错误图被改动的位置，虚线框圈出每一处改动。"]
    };
    if (o.hints) {
      Object.keys(o.hints).forEach(function (k) { if (HINTS[k]) HINTS[k] = o.hints[k]; });
    }
    var MODES = [["side", ["Side by side", "并排"]], ["slide", ["Drag to compare", "拖动对比"]],
      ["diff", ["Difference", "差异"]]];
    var hint = VX.h("span", { class: "vx-compare-hint" });
    var stage = VX.h("div", { class: "vx-stage" });
    var seg = VX.h("div", { class: "vx-seg", role: "group", "aria-label": VX.t("Comparison mode", "对比方式") });
    var btns = {};
    MODES.forEach(function (m) {
      var b = VX.h("button", { type: "button", text: VX.t(m[1][0], m[1][1]) });
      b.addEventListener("click", function () { setMode(m[0]); });
      if (!hasBoth && m[0] !== "side") b.disabled = true;
      seg.appendChild(b);
      btns[m[0]] = b;
    });
    var root = VX.h("div", { class: "vx-cmp" },
      VX.h("div", { class: "vx-imgbar" }, seg, hint, VX.h("span", { class: "vx-spacer" }),
        o.href ? VX.h("a", { class: "vx-btn", href: o.href, target: "_blank", rel: "noopener", text: "HF ↗" }) : null),
      stage);

    function setMode(m) {
      if (!hasBoth) m = "side";
      VX.compareMode = m;
      MODES.forEach(function (x) { btns[x[0]].classList.toggle("on", x[0] === m); });
      hint.textContent = VX.t(HINTS[m][0], HINTS[m][1]);
      stage.innerHTML = "";
      stage.appendChild(m === "slide" ? slideView() : (m === "diff" ? diffView() : sideView()));
    }

    function fig(src, label) {
      if (!src) {
        return VX.h("figure", { class: "vx-compare-fig" },
          VX.h("div", { class: "vx-imgbox vx-missing" }),
          VX.h("figcaption", { text: label + " — " + VX.t("not in the repository", "仓库中缺少该文件") }));
      }
      return VX.h("figure", { class: "vx-compare-fig" },
        VX.h("div", { class: "vx-imgbox" }, VX.h("img", { src: src, alt: label })),
        VX.h("figcaption", { text: label }));
    }
    function sideView() {
      return VX.h("div", { class: "vx-compare" }, fig(o.orig, o.origLabel), fig(o.variant, o.variantLabel));
    }

    function slideView() {
      var wrap = VX.h("div", { class: "vx-slide-wrap" });
      var base = VX.h("img", { src: o.variant, alt: o.variantLabel, draggable: "false" });
      var top = VX.h("img", { src: o.orig, alt: o.origLabel, draggable: "false" });
      var handle = VX.h("div", { class: "vx-slide-handle", role: "slider", tabindex: "0",
        "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "50",
        "aria-label": VX.t("Comparison divider", "对比分隔线") });
      var box = VX.h("div", { class: "vx-slide" }, base,
        VX.h("div", { class: "vx-slide-top" }, top), handle,
        VX.h("span", { class: "vx-slide-tag left", text: o.origLabel }),
        VX.h("span", { class: "vx-slide-tag right", text: o.variantLabel }));
      wrap.appendChild(box);
      var pos = 50, dragging = false;
      function setPos(p) {
        pos = Math.max(0, Math.min(100, p));
        box.style.setProperty("--pos", pos + "%");
        handle.setAttribute("aria-valuenow", String(Math.round(pos)));
      }
      function fit() {
        var nw = base.naturalWidth, nh = base.naturalHeight;
        if (!nw || !nh) return;
        var avail = wrap.clientWidth - 16;
        if (avail < 160) avail = 160;
        var k = Math.min(1, avail / nw, 540 / nh);
        box.style.width = Math.round(nw * k) + "px";
        box.style.height = Math.round(nh * k) + "px";
      }
      function fromEvent(e) {
        var r = box.getBoundingClientRect();
        if (!r.width) return;
        setPos((e.clientX - r.left) / r.width * 100);
      }
      base.addEventListener("load", fit);
      if (base.complete) fit();
      if (window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
      box.addEventListener("pointerdown", function (e) {
        dragging = true;
        try { box.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        fromEvent(e);
        e.preventDefault();
      });
      box.addEventListener("pointermove", function (e) { if (dragging) fromEvent(e); });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (ev) {
        box.addEventListener(ev, function () { dragging = false; });
      });
      handle.addEventListener("keydown", function (e) {
        var step = e.shiftKey ? 10 : 2;
        if (e.key === "ArrowLeft") setPos(pos - step);
        else if (e.key === "ArrowRight") setPos(pos + step);
        else if (e.key === "Home") setPos(0);
        else if (e.key === "End") setPos(100);
        else return;
        e.preventDefault();
        e.stopPropagation();
      });
      setPos(50);
      return wrap;
    }

    function diffView() {
      var wrap = VX.h("div", { class: "vx-diff" });
      var canvas = VX.h("canvas", { "aria-label": VX.t("Difference map", "差异图") });
      var stat = VX.h("span", { class: "vx-diff-line", text: VX.t("Computing the difference…", "正在计算差异…") });
      var thr = VX.h("input", { type: "range", min: "10", max: "120", step: "5", value: String(o.threshold || 40),
        "aria-label": VX.t("Difference threshold", "差异阈值") });
      var thrVal = VX.h("span", { class: "vx-diff-stat", text: thr.value });
      var bar = VX.h("div", { class: "vx-diff-bar" },
        VX.h("span", { class: "vx-diff-key" }),
        VX.h("span", { text: VX.t("edited regions", "被改动的区域") }),
        VX.h("span", { class: "vx-spacer" }),
        VX.h("span", { text: VX.t("threshold", "差异阈值") }), thr, thrVal);
      wrap.appendChild(canvas);
      wrap.appendChild(bar);
      wrap.appendChild(stat);
      var imgs = null, raf = 0;

      function fallback() {
        wrap.innerHTML = "";
        wrap.appendChild(VX.h("div", { class: "vx-diff-fallback" },
          VX.h("img", { src: o.variant, alt: o.variantLabel }),
          VX.h("img", { src: o.orig, alt: o.origLabel })));
        wrap.appendChild(VX.h("div", { class: "vx-note",
          text: VX.t("The image host blocked pixel read-back, so this is a CSS blend of the two figures instead.",
                     "图像站点阻止了像素读取，此处改用 CSS 叠加显示差异。") }));
      }

      /* separable min / max filter: keeps dense edits, drops thin anti-aliasing jitter */
      function filter(src, w, hgt, r, isMax) {
        var tmp = new Uint8Array(w * hgt), out = new Uint8Array(w * hgt), x, y, k, v, m;
        for (y = 0; y < hgt; y++) {
          for (x = 0; x < w; x++) {
            m = isMax ? 0 : 1;
            for (k = -r; k <= r; k++) {
              v = src[y * w + (x + k < 0 ? 0 : (x + k >= w ? w - 1 : x + k))];
              if (isMax ? v > m : v < m) m = v;
            }
            tmp[y * w + x] = m;
          }
        }
        for (y = 0; y < hgt; y++) {
          for (x = 0; x < w; x++) {
            m = isMax ? 0 : 1;
            for (k = -r; k <= r; k++) {
              v = tmp[(y + k < 0 ? 0 : (y + k >= hgt ? hgt - 1 : y + k)) * w + x];
              if (isMax ? v > m : v < m) m = v;
            }
            out[y * w + x] = m;
          }
        }
        return out;
      }

      /* 8-connected components with a label map, so the overlay and the boxes agree */
      function components(mask, w, hgt) {
        var n = w * hgt, lab = new Int32Array(n), stack = new Int32Array(n), list = [];
        for (var s = 0; s < n; s++) {
          if (!mask[s] || lab[s]) continue;
          var id = list.length + 1, sp = 0, top = 0, area = 0;
          var x0 = s % w, x1 = x0, y0 = (s / w) | 0, y1 = y0;
          stack[top++] = s;
          lab[s] = id;
          while (sp < top) {
            var c = stack[sp++], cx = c % w, cy = (c / w) | 0;
            area++;
            if (cx < x0) x0 = cx;
            if (cx > x1) x1 = cx;
            if (cy < y0) y0 = cy;
            if (cy > y1) y1 = cy;
            for (var dy = -1; dy <= 1; dy++) {
              var ny = cy + dy;
              if (ny < 0 || ny >= hgt) continue;
              for (var dx = -1; dx <= 1; dx++) {
                var nx = cx + dx;
                if (nx < 0 || nx >= w) continue;
                var ni = ny * w + nx;
                if (mask[ni] && !lab[ni]) { lab[ni] = id; stack[top++] = ni; }
              }
            }
          }
          list.push({ id: id, x0: x0, y0: y0, x1: x1, y1: y1, area: area });
        }
        return { list: list, lab: lab };
      }

      function draw() {
        if (!imgs) return;
        var a = imgs[0], b = imgs[1];
        var w = b.naturalWidth, hgt = b.naturalHeight;
        if (!w || !hgt) { fallback(); return; }
        var k = Math.min(1, 1100 / w);
        w = Math.max(1, Math.round(w * k));
        hgt = Math.max(1, Math.round(hgt * k));
        canvas.width = w;
        canvas.height = hgt;
        var ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(a, 0, 0, w, hgt);
        var da = ctx.getImageData(0, 0, w, hgt).data;
        ctx.drawImage(b, 0, 0, w, hgt);
        var db = ctx.getImageData(0, 0, w, hgt).data;
        var n = w * hgt, limit = +thr.value;
        var mask = new Uint8Array(n);
        for (var i = 0, p = 0; i < n; i++, p += 4) {
          var d = Math.abs(da[p] - db[p]);
          var d2 = Math.abs(da[p + 1] - db[p + 1]);
          var d3 = Math.abs(da[p + 2] - db[p + 2]);
          if (d2 > d) d = d2;
          if (d3 > d) d = d3;
          mask[i] = d > limit ? 1 : 0;
        }
        var r = Math.max(1, Math.round(w / 520));
        var grown = filter(filter(mask, w, hgt, r, false), w, hgt, r + 1, true);
        var found = components(grown, w, hgt);
        var minArea = Math.max(30, Math.round(n * 0.0002));
        var comps = found.list.filter(function (c) { return c.area >= minArea; })
          .sort(function (p, q) { return q.area - p.area; });
        var keepId = new Uint8Array(found.list.length + 1);
        comps.forEach(function (c) { keepId[c.id] = 1; });
        var shown = new Uint8Array(n), marked = 0, j;
        for (j = 0; j < n; j++) {
          if (grown[j] && keepId[found.lab[j]]) { shown[j] = 1; marked++; }
        }
        var loose = false;
        if (!marked) {
          loose = true;
          for (j = 0; j < n; j++) { if (mask[j]) { shown[j] = 1; marked++; } }
          comps = [];
        }
        var out = ctx.createImageData(w, hgt), od = out.data;
        for (i = 0, p = 0; i < n; i++, p += 4) {
          var g = db[p] * 0.299 + db[p + 1] * 0.587 + db[p + 2] * 0.114;
          var bg = 255 - (255 - g) * 0.42;
          if (shown[i]) {
            od[p] = bg + (239 - bg) * 0.86;
            od[p + 1] = bg + (68 - bg) * 0.86;
            od[p + 2] = bg + (68 - bg) * 0.86;
          } else {
            od[p] = od[p + 1] = od[p + 2] = bg;
          }
          od[p + 3] = 255;
        }
        ctx.putImageData(out, 0, 0);
        ctx.setLineDash([7, 5]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(15,23,42,.62)";
        var boxed = Math.min(comps.length, 16);
        comps.slice(0, boxed).forEach(function (c) {
          ctx.strokeRect(Math.max(0, c.x0 - 6), Math.max(0, c.y0 - 6),
            Math.min(w, c.x1 - c.x0 + 12), Math.min(hgt, c.y1 - c.y0 + 12));
        });
        ctx.setLineDash([]);
        var pct = (marked / n * 100).toFixed(2) + "%";
        var sizeNote = (a.naturalWidth !== b.naturalWidth || a.naturalHeight !== b.naturalHeight)
          ? VX.t(" · the two figures differ in size, so the overlay is approximate",
                 " · 两张图尺寸不同，叠加结果仅供参考")
          : "";
        var looseNote = loose
          ? VX.t(" · no solid region survived, showing the raw pixel difference",
                 " · 未检出成片改动，退回逐像素差异")
          : "";
        var capNote = comps.length > boxed
          ? VX.t(" (boxing the " + boxed + " largest)", "（仅框出最大的 " + boxed + " 处）")
          : "";
        stat.textContent = VX.t("edited pixels ", "改动像素 ") + pct +
          VX.t(" · ", " · ") + comps.length + VX.t(" regions", " 处区域") + capNote + looseNote + sizeNote;
      }

      thr.addEventListener("input", function () {
        thrVal.textContent = thr.value;
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () { raf = 0; draw(); });
      });
      Promise.all([cmpImage(o.orig), cmpImage(o.variant)]).then(function (res) {
        imgs = res;
        try { draw(); } catch (err) { fallback(); }
      }).catch(function () { fallback(); });
      return wrap;
    }
    setMode(o.defaultMode || VX.compareMode);
    return root;
  };
})();
