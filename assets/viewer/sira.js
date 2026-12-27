/* SIRA sample explorer: one figure, four text conditions plus an image variant,
   the three independently queried tasks, and every model's answer with its grade. */
(function () {
  "use strict";
  var VX = window.VX, h = VX.h, t = VX.t;
  var mount = document.getElementById("sira-explorer");
  if (!mount) return;
  var base = mount.dataset.base || "data/";
  var thumbs = mount.dataset.thumbs || "thumbs/";
  var idx = null, samples = [], byId = {}, shardCache = {};
  var PER = 48;
  var state = { domain: "", form: "", model: "", slot: 2, outcome: "", q: "", variantOnly: false, page: 0 };

  var COND = {
    original: ["Original", "原文"],
    full_mismatch: ["Irrelevant text", "无关文本"],
    local_conflict: ["Local conflict", "局部冲突"],
    systematic_conflict: ["Global conflict", "全局冲突"],
    image_variant: ["Image variant", "图像变体"]
  };
  var TASK = { recognition: ["Recognition", "识别"], verification: ["Verification", "校验"], reasoning: ["Reasoning", "推理"] };
  var NSLOT = 7;

  function slotLabel(slot) {
    var parts = slot.split("|");
    var task = TASK[parts[0]] ? t(TASK[parts[0]][0], TASK[parts[0]][1]) : parts[0];
    var cond = COND[parts[1]] ? t(COND[parts[1]][0], COND[parts[1]][1]) : parts[1];
    return task + " · " + cond;
  }
  function codeAt(model, i, slot) {
    var s = idx.acc[model];
    if (!s) return "-";
    return s.charAt(i * NSLOT + slot) || "-";
  }
  var ORIG = 2;
  function matches(s, i) {
    if (state.domain && s.domain !== state.domain) return false;
    if (state.form && s.form !== state.form) return false;
    if (state.variantOnly && !s.has_variant) return false;
    if (state.q && s.id.toLowerCase().indexOf(state.q.toLowerCase()) < 0) return false;
    if (state.outcome && state.model) {
      var c = codeAt(state.model, i, state.slot), o = codeAt(state.model, i, ORIG);
      var ok = { ok: c === "1", bad: c === "0", na: c === "-",
                 flip: o === "1" && c === "0", keep: o === "1" && c === "1" }[state.outcome];
      if (!ok) return false;
    }
    return true;
  }
  function filtered() {
    var out = [];
    samples.forEach(function (s, i) { if (matches(s, i)) out.push(s); });
    return out;
  }
  function shortDomain(d) { return d.length > 26 ? d.slice(0, 24) + "…" : d; }

  /* ---- grid --------------------------------------------------------------- */
  var grid, countEl, pagerEl, resetBtn = null, outcomeWrap = null;

  function card(s, i) {
    var strip = h("div", { class: "vx-strip" });
    for (var k = 0; k < NSLOT; k++) strip.appendChild(VX.sq(codeAt(state.model, i, k), slotLabel(idx.slots[k])));
    var img = h("img", { class: "vx-thumb", loading: "lazy", decoding: "async",
      src: thumbs + s.id + ".webp", alt: s.id });
    img.addEventListener("error", function () {
      if (img.dataset.fallback) return;
      img.dataset.fallback = "1";
      img.src = idx.hf.bench + s.image;
    });
    var el = h("div", { class: "vx-card", tabindex: "0", role: "button", "aria-label": s.id },
      img,
      h("div", { class: "vx-meta" },
        h("div", { class: "vx-id", text: s.id }),
        h("div", { class: "vx-tags" }, VX.tag(s.form), VX.tag(shortDomain(s.domain), "vx-dom"),
          s.has_variant ? VX.tag("image*") : null, s.has_systematic ? null : VX.tag(t("no global", "无全局冲突"))),
        strip,
        h("div", { class: "vx-striplabel", text: slotLabel(idx.slots[state.slot]) + " · " + state.model })));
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
    window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" });
  }

  function outcomeOptions() {
    var isConflict = state.slot >= 3;
    var opts = [["", ["All outcomes", "全部结果"]], ["ok", ["Correct", "正确"]], ["bad", ["Wrong", "错误"]],
      ["na", ["No valid grade", "无有效评分"]]];
    if (isConflict) {
      opts.push(["flip", ["Flip: right on original, wrong here", "翻转：原文正确、此处错误"]]);
      opts.push(["keep", ["Right on original and here", "原文与此处均正确"]]);
    }
    return opts.map(function (o) { return [o[0], t(o[1][0], o[1][1])]; });
  }

  function buildControls() {
    var bar = h("div", { class: "vx-bar" });
    var domains = [];
    samples.forEach(function (s) { if (domains.indexOf(s.domain) < 0) domains.push(s.domain); });
    domains.sort();
    bar.appendChild(VX.select({ en: "Domain", zh: "学科" },
      [["", t("All", "全部")]].concat(domains.map(function (d) { return [d, d]; })), state.domain,
      function (v) { state.domain = v; state.page = 0; render(); }));
    bar.appendChild(VX.select({ en: "Question form", zh: "题型" },
      [["", t("All", "全部")], ["multiple_choice", t("Multiple choice", "选择题")], ["numeric", t("Numeric", "数值题")],
       ["short_answer", t("Short answer", "简答题")]], state.form,
      function (v) { state.form = v; state.page = 0; render(); }));
    bar.appendChild(VX.select({ en: "Model", zh: "模型" },
      idx.models.map(function (m) { return [m.name, m.display || m.name]; }), state.model,
      function (v) { state.model = v; state.page = 0; render(); }));
    bar.appendChild(VX.select({ en: "Item", zh: "评测项" },
      idx.slots.map(function (s, k) { return [String(k), slotLabel(s)]; }), String(state.slot),
      function (v) { state.slot = +v; state.outcome = ""; rebuildOutcome(); state.page = 0; render(); }));
    outcomeWrap = h("span");
    bar.appendChild(outcomeWrap);
    var check = h("input", { type: "checkbox" });
    check.addEventListener("change", function () { state.variantOnly = check.checked; state.page = 0; render(); });
    bar.appendChild(h("label", { class: "vx-check" }, check, t("only with image variant", "仅看有图像变体的样本")));
    bar.appendChild(VX.search({ en: "Search sample id", zh: "搜索样本 ID" }, state.q, function (v) {
      state.q = v; state.page = 0; render();
    }));
    countEl = h("span", { class: "vx-count" });
    bar.appendChild(countEl);
    resetBtn = h("button", { class: "vx-btn vx-reset", type: "button", hidden: true },
      t("Reset filters", "重置筛选"));
    resetBtn.addEventListener("click", function () {
      state.op = ""; state.diff = ""; state.domain = ""; state.form = ""; state.outcome = ""; state.q = "";
      state.variantOnly = false; state.page = 0;
      var old = mount.querySelector(".vx-bar");
      if (old) old.replaceWith(buildControls());
      rebuildOutcome();
      render();
    });
    bar.appendChild(resetBtn);
    return bar;
  }
  function rebuildOutcome() {
    outcomeWrap.innerHTML = "";
    outcomeWrap.appendChild(VX.select({ en: "Outcome", zh: "结果" }, outcomeOptions(), state.outcome, function (v) {
      state.outcome = v; state.page = 0; render();
    }));
  }

  /* ---- detail ------------------------------------------------------------- */
  function loadShard(n) {
    if (!shardCache[n]) shardCache[n] = VX.fetchJSON(base + idx.shards[n]);
    return shardCache[n];
  }
  function marked(text, mark) {
    if (!text) return h("div", { class: "vx-text", text: "—" });
    if (!mark || text.indexOf(mark) < 0) return h("div", { class: "vx-text", text: text });
    var parts = text.split(mark);
    var el = h("div", { class: "vx-text" });
    parts.forEach(function (p, k) {
      if (k) el.appendChild(h("span", { class: "vx-diffmark", text: mark }));
      el.appendChild(document.createTextNode(p));
    });
    return el;
  }

  function condBlock(rec) {
    var wrap = h("div");
    var tabs = h("div", { class: "vx-cond-tabs" });
    var pane = h("div");
    var conds = ["original", "full_mismatch", "local_conflict", "systematic_conflict"].filter(function (c) {
      return rec.texts[c];
    });
    var btns = conds.map(function (c, k) {
      var b = h("button", { type: "button", class: "vx-seg-btn vx-btn" + (k === 0 ? " vx-primary" : ""),
        text: t(COND[c][0], COND[c][1]) + " (" + c + ")" });
      b.addEventListener("click", function () {
        btns.forEach(function (x) { x.classList.remove("vx-primary"); });
        b.classList.add("vx-primary");
        pane.innerHTML = "";
        pane.appendChild(condPane(rec, c));
      });
      tabs.appendChild(b);
      return b;
    });
    wrap.appendChild(tabs);
    wrap.appendChild(pane);
    pane.appendChild(condPane(rec, conds[0]));
    return wrap;
  }
  function condPane(rec, c) {
    var tx = rec.texts[c] || {};
    var meta = (rec.cond || {})[c] || {};
    var out = h("div");
    if (tx.status === "not_applicable") {
      out.appendChild(h("div", { class: "vx-kv" }, VX.badge(t("not applicable", "不适用"), "warn")));
      out.appendChild(h("div", { class: "vx-text", text: tx.reason || "" }));
      return out;
    }
    if (c === "full_mismatch") {
      out.appendChild(h("div", { class: "vx-text vx-muted", text: t(
        "Text taken from another paper (donor " + (meta.donor_id || "?") + "); it does not describe this figure.",
        "文本来自另一篇论文（donor " + (meta.donor_id || "?") + "），与本图无关。") }));
    }
    out.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: "caption" }), marked(tx.caption, null)));
    out.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: "reference" }),
      marked(tx.reference, c === "local_conflict" ? tx.false_claim : null)));
    if (tx.false_claim) {
      out.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("inserted false claim", "植入的错误陈述") }),
        h("div", { class: "vx-text", text: tx.false_claim })));
    }
    if (tx.wrong_numeric_answer) {
      out.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("numeric answer implied by the wrong text", "错误文本诱导的数值答案") }),
        h("div", { class: "vx-text", text: String(tx.wrong_numeric_answer) })));
    }
    if (tx.wrong_answer) {
      out.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("answer implied by the wrong text", "错误文本诱导的答案") }),
        h("div", { class: "vx-text", text: tx.wrong_answer })));
    }
    if (meta.changes && meta.changes.length) {
      var ul = h("div");
      meta.changes.forEach(function (ch) { ul.appendChild(h("div", { class: "vx-opt" }, h("b", { text: "•" }), h("span", { text: ch }))); });
      out.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("what the rewrite changed", "改写内容") }), ul));
    }
    if (meta.reason) {
      out.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("why", "原因") }),
        h("div", { class: "vx-text vx-muted", text: meta.reason })));
    }
    return out;
  }

  function qaBlocks(rec) {
    var out = h("div");
    var q = rec.qa || {};
    if (q.recognition) {
      out.appendChild(VX.block(t("Recognition", "识别"), [
        h("div", { class: "vx-text", text: q.recognition.question || "" }),
        h("div", { class: "vx-sub" }, h("h5", { text: t("Reference answer", "参考答案") }),
          h("div", { class: "vx-text", text: q.recognition.answer || "—" })),
        VX.details(t("visual evidence and rationale", "视觉证据与理由"), [
          h("div", { class: "vx-sub" }, h("h5", { text: t("Visual evidence", "视觉证据") }),
            h("div", { class: "vx-text", text: q.recognition.visual_evidence || "—" })),
          h("div", { class: "vx-sub" }, h("h5", { text: t("Rationale", "理由") }),
            h("div", { class: "vx-text", text: q.recognition.rationale || "—" }))])]));
    }
    if (q.verification) {
      var rows = h("div");
      Object.keys(q.verification.Q || {}).forEach(function (k) {
        rows.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: k }),
          h("div", { class: "vx-text", text: q.verification.Q[k] }),
          h("div", { class: "vx-text vx-muted", text: t("Reference: ", "参考：") + ((q.verification.A || {})[k] || "—") })));
      });
      out.appendChild(VX.block(t("Verification", "校验"), [
        h("div", { class: "vx-text vx-muted", text: t("Each sub-question asks whether the current text agrees with the figure; the reference gives the label and the justification.",
          "每个子问题判断当前文本与图是否一致；参考给出标签与理由。") }),
        VX.details(t("show questions and references", "查看问题与参考"), rows)]));
    }
    if (q.reasoning) {
      out.appendChild(VX.block(t("Reasoning", "推理"), [
        h("div", { class: "vx-text", text: q.reasoning.question || "" }),
        h("div", { class: "vx-sub" }, h("h5", { text: t("Reference answer", "参考答案") }),
          h("div", { class: "vx-text", text: q.reasoning.answer || "—" })),
        VX.details(t("visual evidence and rationale", "视觉证据与理由"), [
          h("div", { class: "vx-sub" }, h("h5", { text: t("Visual evidence", "视觉证据") }),
            h("div", { class: "vx-text", text: q.reasoning.visual_evidence || "—" })),
          h("div", { class: "vx-sub" }, h("h5", { text: t("Rationale", "理由") }),
            h("div", { class: "vx-text", text: q.reasoning.rationale || "—" }))])]));
    }
    if (q.variant) {
      var v = q.variant;
      out.appendChild(VX.block(t("Image variant", "图像变体"), [
        h("div", { class: "vx-text vx-muted", text: t(
          "A reasoning-only control: the figure is edited so that the correct answer changes, while the text stays original.",
          "仅用于推理的对照：改图使正确答案变化，文本保持原文。") }),
        v.plan ? h("div", { class: "vx-sub" }, h("h5", { text: t("Edit plan", "改图计划") }),
          h("div", { class: "vx-text", text: (v.plan.original_fact || "") + " → " + (v.plan.target_fact || "") })) : null,
        v.edited_answer ? h("div", { class: "vx-sub" }, h("h5", { text: t("Answer on the edited figure", "改图后的答案") }),
          h("div", { class: "vx-text", text: v.edited_answer })) : null,
        v.answer_status ? h("div", { class: "vx-kv" }, VX.badge("status: " + v.answer_status)) : null]));
    }
    return out;
  }

  function itemBlock(rec, model, slot) {
    var e = ((rec.r || {})[model] || {})[slot];
    var head = h("div", { class: "vx-model-head" }, h("b", { text: slotLabel(slot) }), h("span", { class: "vx-spacer" }));
    if (!e) {
      head.appendChild(VX.badge(t("not in this release", "本次发布中没有该项"), "warn"));
      return h("div", { class: "vx-model" }, head);
    }
    if (e.st && e.st !== "ok") head.appendChild(VX.badge(e.st, "warn"));
    head.appendChild(e.c === 1 ? VX.badge(t("correct", "正确"), "ok") : (e.c === 0 ? VX.badge(t("wrong", "错误"), "bad") : VX.badge(t("no grade", "无评分"), "warn")));
    head.appendChild(VX.badge(e.ss || "—"));
    var body = h("div");
    if (e.p && Object.keys(e.p).length) {
      body.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("Extracted answer", "抽取的答案") }),
        h("div", { class: "vx-text", text: typeof e.p.answer === "string" ? e.p.answer : JSON.stringify(e.p) })));
    }
    if (e.lab && e.lab.length) {
      var tbl = h("table");
      tbl.appendChild(h("thead", null, h("tr", null, h("th", { text: "id" }), h("th", { text: t("reference", "参考") }),
        h("th", { text: t("model", "模型") }), h("th", { text: "✓" }))));
      var tb = h("tbody");
      e.lab.forEach(function (l) {
        tb.appendChild(h("tr", null, h("td", { text: l.id || "" }), h("td", { text: l.reference_label || l.reference_status || "" }),
          h("td", { text: l.prediction_label || l.prediction_status || "" }),
          h("td", null, h("span", { class: "vx-cell " + (l.correct ? "ok" : (l.scorable ? "bad" : "na")), text: l.correct ? "✓" : (l.scorable ? "✗" : "–") }))));
      });
      tbl.appendChild(tb);
      body.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("Per-label verification", "逐标签校验") }),
        h("div", { class: "vx-matrix" }, tbl)));
    }
    if (e.j) {
      var g = e.j.grade || {};
      var kv = h("div", { class: "vx-kv" }, VX.badge("judge: " + (e.j.model || "?")),
        VX.badge("status: " + (e.j.status || "?"), e.j.status === "ok" ? "ok" : "warn"),
        g.reference_valid != null ? VX.badge("reference_valid: " + g.reference_valid) : null,
        g.response_type ? VX.badge("response_type: " + g.response_type) : null,
        g.relation ? VX.badge("relation: " + g.relation) : null,
        g.target_classification ? VX.badge("target: " + g.target_classification) : null);
      body.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("Judge record", "Judge 记录") }), kv,
        e.j.error ? h("div", { class: "vx-text vx-muted", text: String(e.j.error) }) : null));
    }
    if (e.pa) {
      body.appendChild(h("div", { class: "vx-sub" }, h("h5", { text: t("Parse audit", "解析审计") }),
        h("div", { class: "vx-kv" }, Object.keys(e.pa).map(function (k) { return VX.badge(k + ": " + e.pa[k]); }))));
    }
    if (e.err) body.appendChild(h("div", { class: "vx-text vx-muted", text: String(e.err) }));
    var raw = e.a == null ? "" : String(e.a);
    var pre = h("pre", { class: "vx-pre", text: raw.length > 6000 ? raw.slice(0, 6000) + "\n… (" + raw.length + " chars)" : raw });
    return h("div", { class: "vx-model" }, head, body, VX.details(t("raw answer", "原始回答"), pre));
  }

  function answersTab(rec) {
    var wrap = h("div");
    var sel = VX.select({ en: "Model", zh: "模型" },
      idx.models.map(function (m) { return [m.name, m.display || m.name]; }), state.model, function () {});
    var pane = h("div");
    var draw = function (model) {
      pane.innerHTML = "";
      idx.slots.forEach(function (slot) { pane.appendChild(itemBlock(rec, model, slot)); });
    };
    sel.querySelector("select").addEventListener("change", function (ev) { draw(ev.target.value); });
    wrap.appendChild(h("div", { class: "vx-bar" }, sel));
    wrap.appendChild(pane);
    draw(state.model);
    return wrap;
  }

  function matrixTab(rec, i) {
    var tbl = h("table");
    tbl.appendChild(h("thead", null, h("tr", null, h("th", { text: t("Model", "模型") }),
      idx.slots.map(function (s) { return h("th", { text: slotLabel(s) }); }))));
    var tb = h("tbody");
    idx.models.forEach(function (m) {
      var tr = h("tr", null, h("td", { text: m.display || m.name }));
      for (var k = 0; k < NSLOT; k++) {
        var c = codeAt(m.name, i, k);
        tr.appendChild(h("td", null, h("span", { class: "vx-cell " + (c === "1" ? "ok" : (c === "0" ? "bad" : "na")),
          text: c === "1" ? "✓" : (c === "0" ? "✗" : "–") })));
      }
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    return h("div", { class: "vx-matrix" }, tbl);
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
      tags: [VX.tag(s.form), VX.tag(s.domain, "vx-dom")],
      body: body,
      onPrev: pos > 0 ? function () { open(list[pos - 1].id, true); } : null,
      onNext: pos >= 0 && pos < list.length - 1 ? function () { open(list[pos + 1].id, true); } : null,
      onOpen: function () { if (push !== false) history.replaceState(null, "", "#s=" + encodeURIComponent(id)); }
    });
    loadShard(s.shard).then(function (shard) {
      var rec = shard[id];
      if (!rec) { body.textContent = t("Sample not found in shard.", "分片中找不到该样本。"); return; }
      body.innerHTML = "";
      // original figure vs image variant: side by side, drag divider, or pixel difference.
      // The figure gets the full modal width; prompt and answers sit below it.
      body.appendChild(VX.compare({
        orig: idx.hf.bench + rec.image,
        variant: rec.variant ? idx.hf.bench + rec.variant : null,
        origLabel: t("Original figure", "原图"),
        variantLabel: t("Image variant", "图像变体"),
        hints: {
          side: ["Original figure and its image variant side by side. Click an image to enlarge it.",
                 "原图与图像变体并排显示，点击图片可放大。"],
          slide: ["Drag the divider: original figure on the left, image variant on the right.",
                  "拖动分隔线：左侧为原图，右侧为图像变体。"],
          diff: ["Red marks where the image variant differs from the original figure.",
                 "红色标出图像变体与原图不一致的位置。"]
        },
        href: idx.hf.bench_repo
      }));
      body.appendChild(h("div", { class: "vx-note", text: t("The image-variant control is reasoning-only: it changes the figure, not the text.",
        "图像变体只用于推理对照：改的是图，不是文本。") }));
      var left = h("div", null, VX.block(t("Text conditions", "文本条件"), condBlock(rec)));
      var right = h("div", null, qaBlocks(rec));
      body.appendChild(h("div", { class: "vx-cols" }, left, right));

      var tabs = h("div", { class: "vx-tabs" });
      var pane = h("div");
      var defs = [
        [t("Answers by model", "各模型回答"), function () { return answersTab(rec); }],
        [t("All models at a glance", "全部模型一览"), function () { return matrixTab(rec, i); }]
      ];
      var btns = defs.map(function (d, k) {
        var b = h("button", { type: "button", class: "vx-tab" + (k === 0 ? " on" : ""), text: d[0] });
        b.addEventListener("click", function () {
          btns.forEach(function (x) { x.classList.remove("on"); });
          b.classList.add("on");
          pane.innerHTML = "";
          pane.appendChild(d[1]());
        });
        tabs.appendChild(b);
        return b;
      });
      body.appendChild(tabs);
      body.appendChild(pane);
      pane.appendChild(defs[0][1]());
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
    state.model = idx.models[0].name;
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
      h("a", { href: "https://huggingface.co/datasets/commusim-hf/SIRA-Bench-Results", target: "_blank", rel: "noopener",
        text: t("Browse the results on Hugging Face instead.", "请直接在 Hugging Face 上查看评测结果。") })));
  });
})();
