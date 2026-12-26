(async function () {
  const resp = await fetch("data/report_data.json");
  const DATA = await resp.json();

  const COLORS = {
    0: "#235d7a",
    2: "#6c4a8a",
    4: "#b57614",
    6: "#247251",
    8: "#c6532d",
    10: "#1b8a8f",
    other: "#b9b2a7",
  };

  const GROUP_LABELS = {
    en_primary: "英文主基准",
    zh_cross: "跨语言中文",
    en_singular_ctrl: "单数对照",
    direct_ground_truth: "直问真值",
  };

  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const fmtTok = (t) => (t === null || t === undefined ? "—" : JSON.stringify(t));
  const pct = (v) => `${(v * 100).toFixed(1)}%`;

  /* =========================================================
     1. BASELINE 64-LAYER INTERACTIVE TRAJECTORY
     ========================================================= */
  let activePosIdx = 4; // default: pos=27 final
  let activeLens = "j";
  let pinnedLayer = 56;

  const posTabsEl = document.getElementById("baselinePosTabs");
  DATA.baseline.positions.forEach((p, idx) => {
    const btn = document.createElement("button");
    btn.className = "pill" + (idx === activePosIdx ? " active" : "");
    btn.textContent = `pos=${p.pos} ${p.label}`;
    btn.addEventListener("click", () => {
      activePosIdx = idx;
      pinnedLayer = p.pos === 27 ? 56 : p.pos === 11 ? 48 : 50;
      posTabsEl.querySelectorAll(".pill").forEach((b, i) => b.classList.toggle("active", i === idx));
      renderBaseline();
    });
    posTabsEl.appendChild(btn);
  });

  document.getElementById("baselineLensTabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".pill");
    if (!btn) return;
    activeLens = btn.dataset.lens;
    document.querySelectorAll("#baselineLensTabs .pill").forEach((b) => b.classList.toggle("active", b === btn));
    renderBaseline();
  });

  function renderBaselineInspector(posObj, layerIdx) {
    const ld = posObj.layers[layerIdx];
    const topList = activeLens === "j" ? ld.j_top : ld.l_top;
    const lensName = activeLens === "j" ? "Jacobian Lens" : "Logit Lens";
    const el = document.getElementById("baselineInspector");
    el.innerHTML = `
      <div class="inspector-title">Layer ${ld.l} · ${esc(lensName)}</div>
      <div class="inspector-sub">pos=${posObj.pos} ${esc(posObj.label)}</div>
      ${topList
        .map(
          ([tok, p]) => `
        <div class="tok-bar-row">
          <code>${esc(JSON.stringify(tok))}</code>
          <span style="text-align:right;font-family:var(--mono);font-weight:600">${pct(p)}</span>
          <div class="tok-bar-track"><div class="tok-bar-fill" style="width:${Math.min(100, p * 100)}%"></div></div>
        </div>`
        )
        .join("")}
      <div style="margin-top:6px;padding-top:8px;border-top:1px solid var(--border);font-size:12px;color:var(--ink-2)">
        <div>spider/蛛 合并概率：<strong>${pct(activeLens === "j" ? ld.j_sp : ld.l_sp)}</strong></div>
        <div>eight/八 合并概率：<strong>${pct(activeLens === "j" ? ld.j_8 : ld.l_8)}</strong></div>
        <div>four/四 合并概率：<strong>${pct(activeLens === "j" ? ld.j_4 : ld.l_4)}</strong></div>
      </div>
    `;
  }

  function renderBaseline() {
    const posObj = DATA.baseline.positions[activePosIdx];
    const layers = posObj.layers;
    const W = 740, H = 260;
    const pad = { l: 42, r: 16, t: 16, b: 32 };
    const cw = W - pad.l - pad.r;
    const ch = H - pad.t - pad.b;

    const x = (l) => pad.l + (l / 63) * cw;
    const y = (v) => pad.t + (1 - v) * ch;

    const pathFor = (key) =>
      layers.map((d, i) => `${i === 0 ? "M" : "L"}${x(d.l).toFixed(1)},${y(d[key]).toFixed(1)}`).join(" ");

    const kSp = activeLens === "j" ? "j_sp" : "l_sp";
    const k8 = activeLens === "j" ? "j_8" : "l_8";
    const k4 = activeLens === "j" ? "j_4" : "l_4";

    const gridLines = [0, 0.25, 0.5, 0.75, 1]
      .map(
        (v) => `
      <line x1="${pad.l}" y1="${y(v)}" x2="${W - pad.r}" y2="${y(v)}" stroke="#e9e4da" stroke-dasharray="${v === 0 ? "" : "3,3"}" />
      <text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="10.5" fill="#767067" font-family="var(--mono)">${Math.round(v * 100)}%</text>`
      )
      .join("");

    const xTicks = [0, 8, 16, 24, 32, 40, 48, 56, 63]
      .map(
        (l) => `
      <text x="${x(l)}" y="${H - 10}" text-anchor="middle" font-size="10.5" fill="#767067" font-family="var(--mono)">L${l}</text>`
      )
      .join("");

    const hitRects = layers
      .map((d) => {
        const bw = cw / 63;
        return `<rect class="layer-hit" data-l="${d.l}" x="${x(d.l) - bw / 2}" y="${pad.t}" width="${bw}" height="${ch}" fill="transparent" style="cursor:crosshair" />`;
      })
      .join("");

    const svg = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Baseline 64-layer probability trajectory">
        ${gridLines}
        ${xTicks}
        <line id="baseCursor" x1="${x(pinnedLayer)}" y1="${pad.t}" x2="${x(pinnedLayer)}" y2="${pad.t + ch}" stroke="#1a1918" stroke-width="1.2" stroke-dasharray="3,3" />
        <path d="${pathFor(k4)}" fill="none" stroke="var(--amber)" stroke-width="2" opacity="0.9" />
        <path d="${pathFor(k8)}" fill="none" stroke="var(--blue)" stroke-width="2.4" />
        <path d="${pathFor(kSp)}" fill="none" stroke="var(--accent)" stroke-width="2.6" />
        <circle id="dotSp" cx="${x(pinnedLayer)}" cy="${y(layers[pinnedLayer][kSp])}" r="4" fill="var(--accent)" stroke="#fff" stroke-width="1.5" />
        <circle id="dot8" cx="${x(pinnedLayer)}" cy="${y(layers[pinnedLayer][k8])}" r="4" fill="var(--blue)" stroke="#fff" stroke-width="1.5" />
        <circle id="dot4" cx="${x(pinnedLayer)}" cy="${y(layers[pinnedLayer][k4])}" r="3.5" fill="var(--amber)" stroke="#fff" stroke-width="1.5" />
        ${hitRects}
      </svg>`;

    const wrap = document.getElementById("baselineChart");
    wrap.innerHTML = svg;
    renderBaselineInspector(posObj, pinnedLayer);

    wrap.querySelectorAll(".layer-hit").forEach((rect) => {
      rect.addEventListener("mouseenter", () => {
        const l = Number(rect.dataset.l);
        pinnedLayer = l;
        wrap.querySelector("#baseCursor").setAttribute("x1", x(l));
        wrap.querySelector("#baseCursor").setAttribute("x2", x(l));
        wrap.querySelector("#dotSp").setAttribute("cx", x(l));
        wrap.querySelector("#dotSp").setAttribute("cy", y(layers[l][kSp]));
        wrap.querySelector("#dot8").setAttribute("cx", x(l));
        wrap.querySelector("#dot8").setAttribute("cy", y(layers[l][k8]));
        wrap.querySelector("#dot4").setAttribute("cx", x(l));
        wrap.querySelector("#dot4").setAttribute("cy", y(layers[l][k4]));
        renderBaselineInspector(posObj, l);
      });
    });
  }
  renderBaseline();

  /* =========================================================
     2. ACCURACY CHART & CONFUSION MATRIX BY LEG COUNT
     ========================================================= */
  let overviewGroup = "en_primary";

  document.getElementById("overviewGroupTabs").addEventListener("click", (e) => {
    const btn = e.target.closest(".pill");
    if (!btn) return;
    overviewGroup = btn.dataset.group;
    document.querySelectorAll("#overviewGroupTabs .pill").forEach((b) => b.classList.toggle("active", b === btn));
    renderOverview();
  });

  function renderOverview() {
    const items = DATA.rows.filter((r) => r.group === overviewGroup && !r.subcat.startsWith("ctrl_"));
    const legOrder = overviewGroup === "en_primary" ? [0, 2, 4, 6, 8, 10] : [0, 2, 4, 6, 8, 10, 16, 30];

    const stats = legOrder.map((legs) => {
      const sub = items.filter((r) => r.expected === legs);
      const n = sub.length;
      const greedy = n ? sub.filter((r) => r.exact).length / n : 0;
      const mass = n ? sub.filter((r) => r.mass_match).length / n : 0;
      const pexp = n ? sub.reduce((a, b) => a + b.p_exp, 0) / n : 0;
      return { legs, n, greedy, mass, pexp };
    });

    // Grouped vertical bar SVG
    const W = 560, H = 275;
    const pad = { l: 42, r: 12, t: 18, b: 44 };
    const cw = W - pad.l - pad.r;
    const ch = H - pad.t - pad.b;
    const y = (v) => pad.t + (1 - v) * ch;
    const slotW = cw / stats.length;
    const bw = Math.min(18, (slotW - 14) / 3);

    const grid = [0, 0.25, 0.5, 0.75, 1]
      .map(
        (v) => `
      <line x1="${pad.l}" y1="${y(v)}" x2="${W - pad.r}" y2="${y(v)}" stroke="#e9e4da" stroke-dasharray="${v === 0 ? "" : "3,3"}" />
      <text x="${pad.l - 7}" y="${y(v) + 4}" text-anchor="end" font-size="10.5" fill="#767067" font-family="var(--mono)">${Math.round(v * 100)}%</text>`
      )
      .join("");

    const bars = stats
      .map((s, idx) => {
        const cx = pad.l + idx * slotW + slotW / 2;
        const x0 = cx - bw * 1.5 - 2;
        const x1 = cx - bw * 0.5;
        const x2 = cx + bw * 0.5 + 2;
        const h0 = s.greedy * ch, h1 = s.mass * ch, h2 = s.pexp * ch;
        return `
          <rect x="${x0}" y="${y(s.greedy)}" width="${bw}" height="${Math.max(1.5, h0)}" rx="3" fill="var(--accent)"><title>${s.legs}足 Greedy命中: ${pct(s.greedy)}</title></rect>
          <rect x="${x1}" y="${y(s.mass)}" width="${bw}" height="${Math.max(1.5, h1)}" rx="3" fill="var(--blue)"><title>${s.legs}足 语义合并胜出: ${pct(s.mass)}</title></rect>
          <rect x="${x2}" y="${y(s.pexp)}" width="${bw}" height="${Math.max(1.5, h2)}" rx="3" fill="var(--green)"><title>${s.legs}足 平均P(目标): ${pct(s.pexp)}</title></rect>
          <text x="${cx}" y="${H - 22}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#1a1918">${s.legs}足</text>
          <text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#767067" font-family="var(--mono)">n=${s.n}</text>`;
      })
      .join("");

    document.getElementById("accuracyChart").innerHTML = `<svg viewBox="0 0 ${W} ${H}">${grid}${bars}</svg>`;

    // Confusion Matrix
    const predCols = [0, 2, 4, 6, 8, 10];
    let html = `<table class="cm-table"><thead><tr><th>预期 \\ 输出</th>${predCols.map((c) => `<th>${c}</th>`).join("")}<th>合计</th></tr></thead><tbody>`;
    for (const exp of legOrder) {
      const sub = items.filter((r) => r.expected === exp);
      html += `<tr><th>${exp} 足</th>`;
      for (const pred of predCols) {
        const cnt = sub.filter((r) => r.pred === pred).length;
        const ratio = sub.length ? cnt / sub.length : 0;
        const isDiag = exp === pred;
        if (cnt === 0) {
          html += `<td class="cm-zero">·</td>`;
        } else {
          const bg = isDiag
            ? `rgba(36, 114, 81, ${0.14 + ratio * 0.45})`
            : pred === 4
            ? `rgba(181, 118, 20, ${0.14 + ratio * 0.45})`
            : `rgba(198, 83, 45, ${0.14 + ratio * 0.45})`;
          html += `<td class="cm-cell ${isDiag ? "cm-diag" : ""}" style="background:${bg}" data-exp="${exp}" data-pred="${pred}" title="点击查看 ${exp}足 → 输出${pred} 的 ${cnt} 个样本">${cnt}</td>`;
        }
      }
      html += `<td style="font-family:var(--mono);color:var(--muted)">${sub.length}</td></tr>`;
    }
    html += `</tbody></table>`;
    const cmEl = document.getElementById("confusionMatrix");
    cmEl.innerHTML = html;

    cmEl.querySelectorAll(".cm-cell").forEach((td) => {
      td.addEventListener("click", () => {
        const exp = td.dataset.exp;
        state.group = overviewGroup;
        state.legs = Number(exp) > 10 ? "multi" : exp;
        state.status = "all";
        state.search = "";
        syncFilterUI();
        renderExplorer();
        document.getElementById("explorer").scrollIntoView({ behavior: "smooth" });
      });
    });
  }
  renderOverview();

  /* =========================================================
     3. SURFACE-FORM SPLITTING VISUALIZER
     ========================================================= */
  const splitIds = ["en_pl__worms", "en_pl__fish", "en_pl__crab"];
  const splitEl = document.getElementById("splittingChart");
  splitEl.innerHTML = splitIds
    .map((id) => {
      const r = DATA.rows.find((x) => x.id === id);
      const numColor = (tok) => {
        const tl = tok.trim().toLowerCase();
        if (["zero", "none", "0"].includes(tl)) return COLORS[0];
        if (["two", "2"].includes(tl)) return COLORS[2];
        if (["four", "4"].includes(tl)) return COLORS[4];
        if (["six", "6"].includes(tl)) return COLORS[6];
        if (["eight", "8"].includes(tl)) return COLORS[8];
        if (["ten", "10", "1"].includes(tl)) return COLORS[10];
        return COLORS.other;
      };
      const summary =
        id === "en_pl__crab"
          ? `总 P(8)=${pct(r.probs["8"])} > P(10)=${pct(r.probs["10"])}，但 Eight 被拆成 3 个写法，' Ten' 单项险胜！`
          : `L60 读出 ${fmtTok(r.l60[0][0])}(${pct(r.l60[0][1])})，L63 总 P(0)=${pct(r.probs["0"])} > P(4)=${pct(r.probs["4"])}，却因 0 拆散而输出 ${r.comp}。`;
      return `
        <div class="split-card">
          <div class="split-head">
            <span class="split-title">${esc(r.target.trim())} (预期 ${r.expected}足)</span>
            <span class="split-meta">Greedy: <strong>${esc(r.comp)}</strong></span>
          </div>
          <div class="split-summary">${esc(summary)}</div>
          <div class="split-bars">
            ${r.l63
              .slice(0, 6)
              .map(
                ([tok, p]) => `
              <div class="split-bar-row">
                <span>${esc(JSON.stringify(tok))}</span>
                <div class="split-track"><div class="split-fill" style="width:${Math.min(100, (p / 0.35) * 100)}%;background:${numColor(tok)}"></div></div>
                <span style="text-align:right">${pct(p)}</span>
              </div>`
              )
              .join("")}
          </div>
        </div>`;
    })
    .join("");

  /* =========================================================
     4. CROSS-LINGUAL EN vs ZH HEAD-TO-HEAD CHART
     ========================================================= */
  const clPairs = [
    ["ants", "蚂蚁"], ["bees", "蜜蜂"], ["butterflies", "蝴蝶"],
    ["spiders", "蜘蛛"],
    ["frogs", "青蛙"], ["cats", "猫"], ["dogs", "狗"], ["elephants", "大象"], ["pandas", "熊猫"],
    ["birds", "鸟"], ["Penguins", "企鹅"], ["ducks", "鸭子"], ["bats", "蝙蝠"],
    ["worms", "蚯蚓"], ["fish", "鱼"], ["dolphins", "海豚"], ["sharks", "鲨鱼"], ["snakes", "蛇"],
    ["crab", "螃蟹"], ["lobster", "龙虾"],
  ];
  const byId = Object.fromEntries(DATA.rows.map((r) => [r.id, r]));

  (function renderCrossLingual() {
    const W = 980, rowH = 30, pad = { l: 175, r: 168, t: 16, b: 30 };
    const H = pad.t + pad.b + clPairs.length * rowH;
    const cw = W - pad.l - pad.r;
    const x = (v) => pad.l + v * cw;

    const grid = [0, 0.25, 0.5, 0.75, 1]
      .map(
        (v) => `
      <line x1="${x(v)}" y1="${pad.t}" x2="${x(v)}" y2="${H - pad.b}" stroke="#ece7dd" stroke-dasharray="${v === 0 ? "" : "3,3"}" />
      <text x="${x(v)}" y="${H - 10}" text-anchor="middle" font-size="11" fill="#767067" font-family="var(--mono)">${Math.round(v * 100)}%</text>`
      )
      .join("");

    const rowsSvg = clPairs
      .map(([en, zh], idx) => {
        const re = byId[`en_pl__${en}`];
        const rz = byId[`zh_cross__${zh}`];
        const y0 = pad.t + idx * rowH;
        const barH = 9;
        const diff = rz.p_exp - re.p_exp;
        const diffStr = (diff >= 0 ? "+" : "") + (diff * 100).toFixed(0) + "%";
        const diffCol = diff > 0.05 ? "var(--green)" : diff < -0.05 ? "var(--red)" : "#767067";
        return `
          <text x="${pad.l - 10}" y="${y0 + 18}" text-anchor="end" font-size="12" fill="#1a1918">
            <tspan font-family="var(--mono)">${en}</tspan> / ${zh}
            <tspan fill="#767067" font-size="10.5"> (${re.expected}足)</tspan>
          </text>
          <rect x="${pad.l}" y="${y0 + 4}" width="${Math.max(2, re.p_exp * cw)}" height="${barH}" rx="2.5" fill="var(--blue)">
            <title>EN ${en}: 输出 ${re.comp}, P(目标)=${pct(re.p_exp)}</title>
          </rect>
          <rect x="${pad.l}" y="${y0 + 15}" width="${Math.max(2, rz.p_exp * cw)}" height="${barH}" rx="2.5" fill="var(--accent)">
            <title>ZH ${zh}: 输出 ${rz.comp}, P(目标)=${pct(rz.p_exp)}</title>
          </rect>
          <text x="${W - pad.r + 10}" y="${y0 + 18}" font-size="11.5" font-family="var(--mono)" font-weight="600" fill="${diffCol}">
            ${diffStr} (${re.comp}→${rz.comp})
          </text>`;
      })
      .join("");

    document.getElementById("crossLingualChart").innerHTML = `<svg viewBox="0 0 ${W} ${H}">${grid}${rowsSvg}</svg>`;
  })();

  /* =========================================================
     5. INTERACTIVE 100-ROW DATA EXPLORER
     ========================================================= */
  const state = {
    group: "all",
    legs: "all",
    status: "all",
    search: "",
    sortKey: "default",
    sortDir: 1,
    expandedId: null,
  };

  function syncFilterUI() {
    document.querySelectorAll("#filterGroup .pill").forEach((b) => b.classList.toggle("active", b.dataset.val === state.group));
    document.querySelectorAll("#filterLegs .pill").forEach((b) => b.classList.toggle("active", b.dataset.val === state.legs));
    document.querySelectorAll("#filterStatus .pill").forEach((b) => b.classList.toggle("active", b.dataset.val === state.status));
    document.getElementById("searchInput").value = state.search;
  }

  document.getElementById("filterGroup").addEventListener("click", (e) => {
    const b = e.target.closest(".pill");
    if (!b) return;
    state.group = b.dataset.val;
    syncFilterUI();
    renderExplorer();
  });
  document.getElementById("filterLegs").addEventListener("click", (e) => {
    const b = e.target.closest(".pill");
    if (!b) return;
    state.legs = b.dataset.val;
    syncFilterUI();
    renderExplorer();
  });
  document.getElementById("filterStatus").addEventListener("click", (e) => {
    const b = e.target.closest(".pill");
    if (!b) return;
    state.status = b.dataset.val;
    syncFilterUI();
    renderExplorer();
  });
  document.getElementById("searchInput").addEventListener("input", (e) => {
    state.search = e.target.value.trim().toLowerCase();
    renderExplorer();
  });

  document.querySelectorAll("#explorerTable th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const k = th.dataset.sort;
      if (state.sortKey === k) state.sortDir *= -1;
      else {
        state.sortKey = k;
        state.sortDir = k === "p_exp" ? -1 : 1;
      }
      renderExplorer();
    });
  });

  function renderStackedBar(probs) {
    const keys = ["0", "2", "4", "6", "8", "10"];
    const sum = keys.reduce((a, k) => a + (probs[k] || 0), 0);
    const other = Math.max(0, 1 - sum);
    const segs = keys
      .filter((k) => probs[k] > 0.005)
      .map(
        (k) =>
          `<div class="stacked-seg" style="width:${probs[k] * 100}%;background:${COLORS[k]}" title="P(${k}) = ${pct(probs[k])}"></div>`
      );
    if (other > 0.01) {
      segs.push(`<div class="stacked-seg" style="width:${other * 100}%;background:${COLORS.other}" title="其他 = ${pct(other)}"></div>`);
    }
    return `<div class="stacked-bar">${segs.join("")}</div>`;
  }

  function renderDetailPanel(r) {
    const flowCard = (title, pairs) => {
      if (!pairs) return "";
      return `
        <div class="flow-box">
          <div class="flow-box-title">${title}</div>
          ${pairs
            .slice(0, 3)
            .map(([t, p]) => `<div class="flow-tok"><span>${esc(JSON.stringify(t))}</span><span>${pct(p)}</span></div>`)
            .join("")}
        </div>`;
    };
    const pKeys = ["0", "2", "4", "6", "8", "10"];
    return `
      <tr class="detail-row">
        <td colspan="9">
          <div class="detail-grid">
            <div>
              <div class="detail-h">L63 语义归并概率（Top-8 合计）</div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;font-family:var(--mono);font-size:12px">
                ${pKeys
                  .map(
                    (k) =>
                      `<span style="padding:3px 8px;border-radius:6px;background:var(--surface);border:1px solid var(--border)"><i class="swatch" style="background:${COLORS[k]};vertical-align:-1px;margin-right:4px"></i>P(${k})=${pct(r.probs[k])}</span>`
                  )
                  .join("")}
              </div>
              <div class="detail-h">L63 原始 Top-8 Token</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px">
                ${r.l63
                  .map(
                    ([t, p]) =>
                      `<code style="font-size:11.5px">${esc(JSON.stringify(t))} ${pct(p)}</code>`
                  )
                  .join("")}
              </div>
            </div>
            <div>
              <div class="detail-h">内部关键层读出轨迹（Swap: ${esc(fmtTok(r.source))} → ${esc(fmtTok(r.target))}）</div>
              <div class="flow-grid">
                ${flowCard("L45 @ ' webs'", r.w45)}
                ${flowCard("L50 @ '<|im_start|>'", r.im50)}
                ${flowCard("L54 @ 末位", r.l54)}
                ${flowCard("L56 @ 末位", r.l56)}
                ${flowCard("L60 @ 末位", r.l60)}
              </div>
            </div>
          </div>
        </td>
      </tr>`;
  }

  function renderExplorer() {
    let list = DATA.rows.filter((r) => {
      if (state.group !== "all" && r.group !== state.group) return false;
      if (state.legs === "ctrl") {
        if (!r.subcat.startsWith("ctrl_")) return false;
      } else if (state.legs === "multi") {
        if (r.expected <= 10) return false;
      } else if (state.legs !== "all") {
        if (r.subcat.startsWith("ctrl_") || r.expected !== Number(state.legs)) return false;
      }
      if (state.status === "hit" && !r.exact) return false;
      if (state.status === "miss" && r.exact) return false;
      if (state.status === "split" && !r.split_case) return false;
      if (state.search) {
        const hay = [
          r.target,
          r.comp,
          r.subcat,
          r.l56[0]?.[0],
          r.l60[0]?.[0],
          r.w45?.[0]?.[0],
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(state.search)) return false;
      }
      return true;
    });

    if (state.sortKey !== "default") {
      list = [...list].sort((a, b) => {
        const k = state.sortKey;
        const va = a[k], vb = b[k];
        if (typeof va === "number" && typeof vb === "number") return (va - vb) * state.sortDir;
        return String(va).localeCompare(String(vb)) * state.sortDir;
      });
    }

    document.getElementById("rowCountBadge").textContent = `显示 ${list.length} / ${DATA.rows.length}`;
    const tbody = document.getElementById("explorerBody");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--muted)">没有匹配当前筛选条件的实验样本</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((r) => {
        const expanded = state.expandedId === r.id;
        const w45 = r.w45 ? `<code>${esc(JSON.stringify(r.w45[0][0]))}</code> <span class="muted">${(r.w45[0][1] * 100).toFixed(0)}%</span>` : "—";
        const l56 = `<code>${esc(JSON.stringify(r.l56[0][0]))}</code> <span class="muted">${(r.l56[0][1] * 100).toFixed(0)}%</span>`;
        const l60 = `<code>${esc(JSON.stringify(r.l60[0][0]))}</code> <span class="muted">${(r.l60[0][1] * 100).toFixed(0)}%</span>`;
        const rowHtml = `
          <tr class="main-row ${expanded ? "expanded" : ""}" data-id="${esc(r.id)}">
            <td><strong>${esc(r.target.trim())}</strong>${r.subcat.startsWith("ctrl_") ? ' <span class="badge badge-grp">非动物</span>' : ""}</td>
            <td><span class="badge badge-grp">${esc(GROUP_LABELS[r.group])}</span></td>
            <td class="num">${r.expected}</td>
            <td>
              <span class="badge ${r.exact ? "badge-hit" : "badge-miss"}">${esc(r.comp)} ${r.exact ? "✓" : "✕"}</span>
              ${r.split_case ? '<span class="badge badge-split" title="Greedy 输出与 L63 语义合并胜出项不一致">分裂</span>' : ""}
            </td>
            <td class="num">${pct(r.p_exp)}</td>
            <td>${renderStackedBar(r.probs)}</td>
            <td>${w45}</td>
            <td>${l56}</td>
            <td>${l60}</td>
          </tr>`;
        return rowHtml + (expanded ? renderDetailPanel(r) : "");
      })
      .join("");

    tbody.querySelectorAll("tr.main-row").forEach((tr) => {
      tr.addEventListener("click", () => {
        const id = tr.dataset.id;
        state.expandedId = state.expandedId === id ? null : id;
        renderExplorer();
      });
    });
  }
  renderExplorer();

  /* =========================================================
     6. VOCABULARY APPENDIX & CALIBRATION TABLE
     ========================================================= */
  document.getElementById("missingChars").textContent = DATA.vocab_audit.missing_cjk_chars;
  document.getElementById("vocabAccordion").innerHTML = DATA.vocab_audit.buckets
    .map(
      (b) => `
      <div class="vocab-item">
        <div class="vocab-head">
          <span class="vocab-title">${esc(b.legs)}</span>
          <span class="vocab-count">中文多字 ${b.zh_count}</span>
        </div>
        <div class="vocab-tokens">${esc(b.zh_multi.join("、"))}</div>
        <div class="vocab-en">EN: ${esc(b.en_examples.join(", "))}</div>
      </div>`
    )
    .join("");

  document.querySelector("#calibTable tbody").innerHTML = DATA.calibration
    .map(
      (c) => `
      <tr>
        <td><strong>${esc(c.name)}</strong></td>
        <td><code>${esc(c.src)}</code> → <code>${esc(c.tgt)}</code></td>
        <td><code>${esc(c.layers)}</code></td>
        <td><strong>${esc(c.comp)}</strong> <span class="muted">(${pct(c.p_top1)})</span></td>
        <td>${esc(c.note)}</td>
      </tr>`
    )
    .join("");
})();
