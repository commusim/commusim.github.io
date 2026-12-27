/* SIU2A (SIUA) sample explorer: every corrupted figure, the expert annotation,
   what each of the 11 diagnostic models wrote, and what each of the 9 editors restored. */
(function () {
  "use strict";
  var VX = window.VX, h = VX.h, t = VX.t;
  var mount = document.getElementById("siua-explorer");
  if (!mount) return;
  var base = mount.dataset.base || "data/";
  var thumbs = mount.dataset.thumbs || "thumbs/";
  var idx = null, samples = [], byId = {}, shardCache = {};
  var PER = 48;
  var state = { op: "", diff: "", domain: "", model: "", outcome: "", q: "", upgOnly: false, page: 0 };
  var OPS = ["ADD", "MODIFY", "REMOVE", "SWAP"];

  var OUTCOMES_U = [
    ["", ["All outcomes", "全部结果"]],
    ["e1", ["Error detection correct", "错误检测正确"]],
    ["e0", ["Error detection wrong", "错误检测错误"]],
    ["p1", ["Own repair instruction correct", "自拟修复指令正确"]],
    ["p0", ["Own repair instruction wrong", "自拟修复指令错误"]],
    ["flip", ["Detected, but own instruction wrong", "检出但自拟指令错误"]],
    ["g1", ["Instruction from expert description correct", "基于专家描述的指令正确"]],
    ["g0", ["Instruction from expert description wrong", "基于专家描述的指令错误"]]
  ];
  var OUTCOMES_G = [
    ["", ["All outcomes", "全部结果"]],
    ["gt1", ["Restored under expert instruction", "专家指令下修复成功"]],
    ["gt0", ["Not restored under expert instruction", "专家指令下未修复"]],
    ["pred1", ["Restored under predicted instruction", "预测指令下修复成功"]],
    ["pred0", ["Not restored under predicted instruction", "预测指令下未修复"]]
  ];

  function isEditor(name) {
    return idx.upgradability_models.some(function (m) { return m.name === name; });
  }
  function codeAt(kind, model, col, i) {
    var bag = idx.acc[kind][model];
    if (!bag || !bag[col]) return "-";
    return bag[col].charAt(i) || "-";
  }
  function detectedCount(i) {
    var n = 0;
    idx.utility_models.forEach(function (m) { if (codeAt("utility", m.name, "e", i) === "1") n++; });
    return n;
  }

  function matches(s, i) {
    if (state.op && s.op !== state.op) return false;
    if (state.diff && s.diff !== state.diff) return false;
    if (state.domain && s.domain !== state.domain) return false;
    if (state.upgOnly && !s.has_upg) return false;
    if (state.q && s.id.toLowerCase().indexOf(state.q.toLowerCase()) < 0 &&
        s.fig.toLowerCase().indexOf(state.q.toLowerCase()) < 0) return false;
    if (state.outcome && state.model) {
      var editor = isEditor(state.model);
      var e = codeAt("utility", state.model, "e", i), p = codeAt("utility", state.model, "p", i),
          g = codeAt("utility", state.model, "g", i);
      var gt = codeAt("upgradability", state.model, "gt", i), pr = codeAt("upgradability", state.model, "pred", i);
      var ok = editor
        ? { gt1: gt === "1", gt0: gt === "0", pred1: pr === "1", pred0: pr === "0" }[state.outcome]
        : { e1: e === "1", e0: e === "0", p1: p === "1", p0: p === "0", g1: g === "1", g0: g === "0",
            flip: e === "1" && p === "0" }[state.outcome];
      if (!ok) return false;
    }
    return true;
  }

  function filtered() {
    var out = [];
    samples.forEach(function (s, i) { if (matches(s, i)) out.push(s); });
    return out;
  }

  /* ---- rendering ---------------------------------------------------------- */
  var grid, countEl, pagerEl, resetBtn = null, outcomeSel = null, modelSel = null;

  function thumb(s) { return idx.hf.bench + s.deg; }

  function card(s, i) {
    var strip = h("div", { class: "vx-strip" });
    if (isEditor(state.model)) {
      ["gt", "pred"].forEach(function (c) { strip.appendChild(VX.sq(codeAt("upgradability", state.model, c, i))); });
    } else {
      ["e", "p", "g"].forEach(function (c) { strip.appendChild(VX.sq(codeAt("utility", state.model, c, i))); });
    }
    var n = detectedCount(i);
    var img = h("img", { class: "vx-thumb", loading: "lazy", decoding: "async",
      src: thumbs + s.id + ".webp", alt: s.id });
    img.addEventListener("error", function () {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "1";
      img.src = thumb(s);
    });
    var el = h("div", { class: "vx-card", tabindex: "0", role: "button", "aria-label": s.id },
      img,
      h("div", { class: "vx-meta" },
        h("div", { class: "vx-id", text: s.id }),
        h("div", { class: "vx-tags" }, VX.tag(s.op, "vx-op"), VX.tag(s.diff), VX.tag(s.domain)),
        strip,
        h("div", { class: "vx-striplabel", text: t("detected by " + n + "/" + idx.utility_models.length + " models",
          "被 " + n + "/" + idx.utility_models.length + " 个模型检出") })));
    el.addEventListener("click", function () { open(s.id); });
    el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(s.id); } });
    return el;
  }

  function render() {
    var list = filtered();
    var pages = Math.max(1, Math.ceil(list.length / PER));
    if (state.page >= pages) state.page = pages - 1;
    grid.innerHTML = "";
    if (!list.length) {
      grid.appendChild(h("div", { class: "vx-empty", text: t("No sample matches these filters.", "没有符合筛选条件的样本。") }));
    } else {
      list.slice(state.page * PER, (state.page + 1) * PER).forEach(function (s) {
        grid.appendChild(card(s, samples.indexOf(s)));
      });
    }
    if (resetBtn) {
      var active = !!(state.op || state.diff || state.domain || state.form || state.outcome || state.q ||
                      state.upgOnly || state.variantOnly);
      resetBtn.hidden = !active;
    }
    countEl.textContent = t(list.length + " / " + samples.length + " samples", list.length + " / " + samples.length + " 个样本");
    pagerEl.innerHTML = "";
    if (pages > 1) {
      var prev = h("button", { class: "vx-btn", type: "button", disabled: state.page === 0 }, "← " + t("Prev", "上一页"));
      var next = h("button", { class: "vx-btn", type: "button", disabled: state.page >= pages - 1 }, t("Next", "下一页") + " →");
      prev.addEventListener("click", function () { state.page--; render(); scrollToGrid(); });
      next.addEventListener("click", function () { state.page++; render(); scrollToGrid(); });
      pagerEl.appendChild(prev);
      pagerEl.appendChild(h("span", { class: "vx-count", text: (state.page + 1) + " / " + pages }));
      pagerEl.appendChild(next);
    }
  }
  function scrollToGrid() {
    var y = grid.getBoundingClientRect().top + window.scrollY - 90;
    window.scrollTo({ top: y, behavior: "smooth" });
  }

  function buildControls() {
    var bar = h("div", { class: "vx-bar" });
    var opSel = VX.select({ en: "Operation", zh: "操作" },
      [["", t("All", "全部")]].concat(OPS.map(function (o) { return [o, o]; })), state.op,
      function (v) { state.op = v; state.page = 0; render(); });
    var diffSel = VX.select({ en: "Difficulty", zh: "难度" },
      [["", t("All", "全部")], ["simple", t("Simple", "基础")], ["advanced", t("Advanced", "进阶")]], state.diff,
      function (v) { state.diff = v; state.page = 0; render(); });
    var domains = [];
    samples.forEach(function (s) { if (domains.indexOf(s.domain) < 0) domains.push(s.domain); });
    domains.sort();
    var domSel = VX.select({ en: "Domain", zh: "学科" },
      [["", t("All", "全部")]].concat(domains.map(function (d) { return [d, d]; })), state.domain,
      function (v) { state.domain = v; state.page = 0; render(); });

    var modelOptions = [];
    idx.utility_models.forEach(function (m) { modelOptions.push([m.name, m.name]); });
    idx.upgradability_models.forEach(function (m) { modelOptions.push([m.name, m.name + " ✎"]); });
    modelSel = VX.select({ en: "Model", zh: "模型" }, modelOptions, state.model, function (v) {
      state.model = v; state.outcome = ""; state.page = 0;
      rebuildOutcome(); render();
    });
    outcomeSel = h("span");
    var check = h("input", { type: "checkbox" });
    check.addEventListener("change", function () { state.upgOnly = check.checked; state.page = 0; render(); });
    bar.appendChild(opSel); bar.appendChild(diffSel); bar.appendChild(domSel); bar.appendChild(modelSel);
    bar.appendChild(outcomeSel);
    bar.appendChild(h("label", { class: "vx-check" }, check, t("only with restored images", "仅看有修复图的样本")));
    bar.appendChild(VX.search({ en: "Search sample id", zh: "搜索样本 ID" }, state.q, function (v) {
      state.q = v; state.page = 0; render();
    }));
    countEl = h("span", { class: "vx-count" });
    bar.appendChild(countEl);
    resetBtn = h("button", { class: "vx-btn vx-reset", type: "button", hidden: true },
      t("Reset filters", "重置筛选"));
    resetBtn.addEventListener("click", function () {
      state.op = ""; state.diff = ""; state.domain = ""; state.form = ""; state.outcome = ""; state.q = "";
      state.upgOnly = false; state.page = 0;
      var old = mount.querySelector(".vx-bar");
      if (old) old.replaceWith(buildControls());
      rebuildOutcome();
      render();
    });
    bar.appendChild(resetBtn);
    return bar;
  }
  function rebuildOutcome() {
    var opts = (isEditor(state.model) ? OUTCOMES_G : OUTCOMES_U).map(function (o) { return [o[0], t(o[1][0], o[1][1])]; });
    var sel = VX.select({ en: "Outcome", zh: "结果" }, opts, state.outcome, function (v) {
      state.outcome = v; state.page = 0; render();
    });
    outcomeSel.innerHTML = "";
    outcomeSel.appendChild(sel);
  }

  /* ---- detail ------------------------------------------------------------- */
  function loadShard(n) {
    if (!shardCache[n]) shardCache[n] = VX.fetchJSON(base + idx.shards[n]);
    return shardCache[n];
  }

  function tri(val, yes, no) {
    if (val == null) return VX.badge(t("no output", "无输出"), "warn");
    return val ? VX.badge(yes, "ok") : VX.badge(no, "bad");
  }

  function utilityTab(rec) {
    var wrap = h("div");
    var matrix = h("div", { class: "vx-matrix" });
    var head = h("tr", null, h("th", { text: t("Model", "模型") }),
      h("th", { text: t("Error detection", "错误检测") }),
      h("th", { text: t("Own instruction", "自拟指令") }),
      h("th", { text: t("Instruction from expert description", "基于专家描述的指令") }));
    var rows = idx.utility_models.map(function (m, mi) {
      var u = rec.u[mi];
      var cell = function (part) {
        if (!part) return h("span", { class: "vx-cell na", text: "–" });
        return h("span", { class: "vx-cell " + (part[1] ? "ok" : "bad"), text: part[1] ? "✓" : "✗" });
      };
      return h("tr", null, h("td", { text: m.name }), h("td", null, cell(u && u[0])),
        h("td", null, cell(u && u[1])), h("td", null, cell(u && u[2])));
    });
    matrix.appendChild(h("table", null, h("thead", null, head), h("tbody", null, rows)));
    wrap.appendChild(VX.block(t("Who got it right", "哪些模型做对了"), matrix));

    idx.utility_models.forEach(function (m, mi) {
      var u = rec.u[mi];
      var head2 = h("div", { class: "vx-model-head" }, h("b", { text: m.name }), h("span", { class: "vx-spacer" }));
      if (!u) {
        head2.appendChild(VX.badge(t("no record", "无记录"), "warn"));
        wrap.appendChild(h("div", { class: "vx-model" }, head2));
        return;
      }
      var labels = [t("Error detection", "错误检测"), t("Own instruction", "自拟指令"),
        t("Instruction from expert description", "基于专家描述的指令")];
      var texts = [t("Error description", "错误描述"), t("Repair instruction (own prediction)", "修复指令（基于自身预测）"),
        t("Repair instruction (expert description)", "修复指令（基于专家描述）")];
      var body = h("div");
      u.forEach(function (part, k) {
        if (!part) {
          body.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: labels[k] }),
            h("div", { class: "vx-text vx-muted", text: t("no output", "无输出") })));
          return;
        }
        head2.appendChild(tri(part[0], t("found", "检出"), t("no error", "未检出")));
        head2.appendChild(VX.badge(t("acc", "准确") + " " + (part[1] ? "✓" : "✗"), part[1] ? "ok" : "bad"));
        head2.appendChild(VX.badge("text " + (part[2] == null ? "–" : part[2].toFixed(1))));
        body.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: texts[k] }),
          h("div", { class: "vx-text", text: part[3] || "—" })));
      });
      wrap.appendChild(h("div", { class: "vx-model" }, head2, VX.details(t("show texts", "查看文本"), body)));
    });
    return wrap;
  }

  function upgTab(rec) {
    var wrap = h("div");
    if (!rec.g.some(function (x) { return x; })) {
      wrap.appendChild(h("div", { class: "vx-empty", text: t(
        "Upgradability is evaluated on the Advanced subset only; this sample has no restored images.",
        "可升级性只在进阶子集上评测，该样本没有修复图。") }));
      return wrap;
    }
    var grid2 = h("div", { class: "vx-upg" });
    idx.upgradability_models.forEach(function (m, mi) {
      var row = rec.g[mi];
      if (!row) return;
      var cardEl = h("div", { class: "vx-upg-card" }, h("div", { class: "vx-model-head" }, h("b", { text: m.name })));
      var imgs = h("div", { class: "vx-upg-imgs" });
      [["gt", t("Expert instruction", "专家指令")], ["pred", t("Predicted instruction", "模型预测指令")]].forEach(function (pair, k) {
        var part = row[k];
        if (!part) {
          imgs.appendChild(h("figure", null, h("div", { class: "vx-thumb vx-missing" }),
            h("figcaption", { text: pair[1] + " — " + t("no image", "无修复图") })));
          return;
        }
        var cap = pair[1] + " · sim " + (part[0] == null ? "–" : part[0].toFixed(2)) +
          " · " + (part[1] ? t("fixed", "已修复") : t("not fixed", "未修复")) +
          " · VQA " + (part[2] == null ? "–" : part[2].toFixed(0));
        imgs.appendChild(h("figure", null,
          h("img", { loading: "lazy", decoding: "async", src: idx.hf.results + part[3], alt: m.name + " " + pair[0] }),
          h("figcaption", { text: cap })));
      });
      cardEl.appendChild(imgs);
      grid2.appendChild(cardEl);
    });
    wrap.appendChild(grid2);
    return wrap;
  }

  function open(id, push) {
    var s = byId[id];
    if (!s) return;
    var i = samples.indexOf(s);
    var list = filtered();
    var pos = list.indexOf(s);
    var body = h("div", { class: "vx-loading", text: t("Loading sample…", "正在加载样本…") });
    VX.openModal({
      title: s.id,
      tags: [VX.tag(s.op, "vx-op"), VX.tag(s.diff), VX.tag(s.domain)],
      body: body,
      onPrev: pos > 0 ? function () { open(list[pos - 1].id, true); } : null,
      onNext: pos >= 0 && pos < list.length - 1 ? function () { open(list[pos + 1].id, true); } : null,
      onOpen: function () { if (push !== false) history.replaceState(null, "", "#s=" + encodeURIComponent(id)); }
    });
    loadShard(s.shard).then(function (shard) {
      var rec = shard[id];
      if (!rec) { body.textContent = t("Sample not found in shard.", "分片中找不到该样本。"); return; }
      body.innerHTML = "";
      // original vs corrupted: side by side, drag divider, or pixel difference
      body.appendChild(VX.compare({
        orig: rec.orig ? idx.hf.bench + rec.orig : null,
        variant: idx.hf.bench + rec.deg,
        origLabel: t("Original", "原图"),
        variantLabel: t("Corrupted", "错误图"),
        href: idx.hf.bench_repo
      }));

      var gt = rec.gt;
      var kv = h("div", { class: "vx-kv" },
        VX.badge(gt.has_error ? t("error present", "图中存在错误") : t("no error", "图中无错误"), gt.has_error ? "ok" : "warn"),
        VX.badge(gt.can_instruct ? t("instruction inferable", "可推断修复指令") : t("instruction not inferable", "无法推断修复指令"),
          gt.can_instruct ? "ok" : "warn"));
      var annCol = h("div", null,
        VX.block(t("Expert annotation", "专家标注"), [
          kv,
          h("div", { class: "vx-sub" }, h("h5", { class: "vx-block-h", text: t("Error description", "错误描述") }),
            h("div", { class: "vx-text", text: gt.desc || "—" })),
          h("div", { class: "vx-sub" }, h("h5", { text: t("Repair instruction", "修复指令") }),
            h("div", { class: "vx-text", text: gt.instr || "—" }))]));
      var vqaCol = h("div");
      (gt.vqa || []).forEach(function (q) {
        var opts = h("div");
        Object.keys(q.o || {}).forEach(function (k) {
          opts.appendChild(h("div", { class: "vx-opt" + (k === q.a ? " correct" : "") }, h("b", { text: k }),
            h("span", { text: q.o[k] })));
        });
        vqaCol.appendChild(VX.block(t("VQA probe on the restored figure", "修复图上的 VQA 探针"), [
          h("div", { class: "vx-text", text: q.q || "" }), opts]));
      });
      body.appendChild(h("div", { class: "vx-cols" }, annCol, vqaCol));

      var tabs = h("div", { class: "vx-tabs" });
      var pane = h("div");
      var names = [t("Utility · " + idx.utility_models.length + " models", "可用性 · " + idx.utility_models.length + " 个模型"),
        t("Upgradability · " + idx.upgradability_models.length + " editors", "可升级性 · " + idx.upgradability_models.length + " 个编辑模型")];
      var panes = [utilityTab, upgTab];
      var btns = names.map(function (nm, k) {
        var b = h("button", { type: "button", class: "vx-tab" + (k === 0 ? " on" : ""), text: nm });
        b.addEventListener("click", function () {
          btns.forEach(function (x) { x.classList.remove("on"); });
          b.classList.add("on");
          pane.innerHTML = "";
          pane.appendChild(panes[k](rec));
        });
        tabs.appendChild(b);
        return b;
      });
      body.appendChild(tabs);
      body.appendChild(pane);
      pane.appendChild(panes[0](rec));
    }).catch(function (err) {
      body.textContent = t("Failed to load: ", "加载失败：") + err.message;
    });
  }
  VX.onModalClose = function () { history.replaceState(null, "", location.pathname + location.search); };

  /* ---- boot --------------------------------------------------------------- */
  mount.appendChild(h("div", { class: "vx-loading", text: t("Loading index…", "正在加载索引…") }));
  VX.fetchJSON(base + "index.json").then(function (data) {
    idx = data;
    var f = idx.fields;
    samples = idx.samples.map(function (r) {
      var o = {};
      f.forEach(function (name, k) { o[name] = r[k]; });
      return o;
    });
    samples.forEach(function (s) { byId[s.id] = s; });
    state.model = idx.utility_models[0].name;
    mount.innerHTML = "";
    mount.appendChild(buildControls());
    rebuildOutcome();
    grid = h("div", { class: "vx-grid" });
    mount.appendChild(grid);
    pagerEl = h("div", { class: "vx-pager" });
    mount.appendChild(pagerEl);
    render();
    var m = /[#&]s=([^&]+)/.exec(location.hash);
    if (m) open(decodeURIComponent(m[1]), false);
    window.addEventListener("hashchange", function () {
      var mm = /[#&]s=([^&]+)/.exec(location.hash);
      if (!mm || document.querySelector(".vx-modal.open")) return;
      var id = decodeURIComponent(mm[1]);
      if (byId[id]) open(id, false);
    });
  }).catch(function (err) {
    mount.innerHTML = "";
    mount.appendChild(h("div", { class: "vx-err" },
      t("The explorer data could not be loaded (", "样本浏览器数据加载失败（") + err.message + t("). ", "）。"),
      h("a", { href: "https://huggingface.co/datasets/commusim-hf/SIUA-Results", target: "_blank", rel: "noopener",
        text: t("Browse the results on Hugging Face instead.", "请直接在 Hugging Face 上查看评测结果。") })));
  });
})();
