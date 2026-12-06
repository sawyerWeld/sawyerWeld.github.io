"use strict";
{
  const $ = (selector) => document.querySelector(selector);
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
    );
  const fmt = (n) => n.toLocaleString("en-US");
  const pct = (n, total) => ((100 * n) / total).toFixed(1) + "%";
  const record = (s) => s.replaceAll("-", "–");
  const { players, matches, finishes, survival, day2, cuts, cardTypes } = eventData;
  const person = (seed) => players[seed - 1];
  const full = survival[0];
  const alpha = (a, b) => a.localeCompare(b, "en");
  const byGroup = new Map();
  for (const p of players) {
    if (!byGroup.has(p.group)) byGroup.set(p.group, []);
    byGroup.get(p.group).push(p);
  }
  const countOrder = (a, b) => byGroup.get(b).length - byGroup.get(a).length || alpha(a, b);
  const groups = [...byGroup.keys()].sort(countOrder);
  const listed = players.filter((p) => p.deck);
  const stages = [full, day2, full.slice(0, 64), full.slice(0, 32), finishes];
  const stageLabels = ["Day 1", "Day 2", "Top 64", "Top 32", "Top 8"];
  function counts(seeds) {
    const result = new Map();
    for (const seed of seeds) {
      const g = person(seed).group;
      result.set(g, (result.get(g) || 0) + 1);
    }
    return result;
  }
  const stageCounts = stages.map(counts);
  const palette = {
    "Mono Red Madness": "#b96557",
    "Spy Combo": "#7e9257",
    "Dimir Faeries": "#75698d",
    "Grixis Affinity": "#976b81",
    "Mono Blue Terror": "#618db7",
    "Dimir Control": "#495d7f",
    "Boros Moxite": "#c68a62",
    "Mono Red Rally": "#a64f4c",
    Elves: "#4c845d",
    "Gruul Storm": "#ae8156",
    "Altar Tron": "#596f72",
    "Naya Gates": "#a38c57",
    "Sultai Fog": "#49877e",
    Unreported: "#bdc8ce",
    Others: "#9c9ea8",
  };
  groups.forEach((g, i) => {
    if (!palette[g]) palette[g] = `hsl(${(i * 137.5) % 360} 28% ${48 + (i % 4) * 5}%)`;
  });
  const mana = {
    "Mono Red Madness": "R",
    "Spy Combo": "BG",
    "Dimir Faeries": "UB",
    "Grixis Affinity": "UBR",
    "Mono Blue Terror": "U",
    "Dimir Control": "UB",
    "Boros Moxite": "WR",
    "Mono Red Rally": "R",
    Elves: "G",
    "Gruul Storm": "RG",
    "Altar Tron": "C",
    "Naya Gates": "WRG",
    "Sultai Fog": "UBG",
    Bogles: "WG",
    "Eldrazi Tron": "C",
    "Esper Affinity": "WUB",
  };
  const pipURL = (code) => window.manaImages?.[code] || `../paupergeddon2026/mana/${code}.svg`;
  const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
  const swatch = (g) => `<i class="swatch" aria-hidden="true" style="--swatch:${palette[g]}"></i>`;
  const playerBtn = (p, label = p.name) =>
    `<button type="button" class="text-button" data-player="${p.seed}">${esc(label)}</button>`;
  const matchLog = new Map(full.map((seed) => [seed, []]));
  matches.forEach((round, i) =>
    round.forEach((match) => {
      match.seeds.forEach((seed, slot) => {
        const opp = match.seeds[1 - slot];
        matchLog.get(seed).push({
          round: i + 1,
          opp,
          outcome: match.result[slot],
          games: opp ? [match.games[slot], match.games[1 - slot], match.draws] : null,
        });
      });
    }),
  );
  const roundName = (n) => (n <= 14 ? `Round ${n}` : ["Quarterfinal", "Semifinal", "Final"][n - 15]);
  const standingRecord = (seed, n) => {
    const results = matchLog.get(seed).filter((m) => m.round <= n);
    return ["W", "L", "D"].map((outcome) => results.filter((m) => m.outcome === outcome).length).join("–");
  };

  // The spring report re-ranks decks in each column and colors links by share change.
  const featured = new Set([
    ...groups.filter((g) => g !== "Unreported").slice(0, 10),
    ...finishes.map((s) => person(s).group),
  ]);
  let trace = "";
  $("#trace").innerHTML =
    option("", "Featured decks") +
    [...groups]
      .sort(alpha)
      .map((g) => option(g, g))
      .join("");
  function selectTrace(g) {
    trace = g;
    $("#trace").value = g;
    drawFunnel();
  }
  function drawFunnel() {
    const w = $("#funnel").clientWidth;
    if (!w) return;
    const phone = w < 530;
    const visible = [...new Set([...featured, ...(trace ? [trace] : [])])];
    const measure = document.createElement("canvas").getContext("2d");
    measure.font = `535 ${phone ? 10 : 12}px ${getComputedStyle(document.body).fontFamily}`;
    const labelWidth = Math.max(
      ...visible.map((g) => measure.measureText(g).width + (phone ? 0 : (mana[g]?.length || 0) * 14)),
    );
    const left = Math.max(Math.ceil(labelWidth) + 13, phone ? 95 : Math.min(215, Math.max(145, w * 0.18)));
    const right = phone ? 17 : 128;
    const x = (i) => left + (i * (w - left - right)) / 4;
    const top = 63,
      row = phone ? 20 : 23,
      bottom = top + row * visible.length;
    const h = bottom + 9;
    const positions = stageCounts.map((counts) => {
      const active = visible
        .filter((g) => counts.has(g))
        .sort((a, b) => counts.get(b) - counts.get(a) || alpha(a, b));
      return new Map(active.map((g, i) => [g, top + ((i + 0.5) * (bottom - top)) / active.length]));
    });
    const changeColor = (g, i) => {
      if (!i) return "#87959e";
      const delta =
        100 *
        ((stageCounts[i].get(g) || 0) / stages[i].length -
          (stageCounts[i - 1].get(g) || 0) / stages[i - 1].length);
      return delta > 0.3 ? "#228457" : delta < -0.3 ? "#b45b4c" : "#94a0a4";
    };
    const grid = stages
      .map(
        (s, i) =>
          `<line x1="${x(i)}" y1="50" x2="${x(i)}" y2="${bottom}" stroke="#e5eaed" stroke-dasharray="2 4"/>
     <text class="axis-title" x="${x(i)}" y="18" text-anchor="middle">${stageLabels[i]}</text>
     <text class="axis" x="${x(i)}" y="34" text-anchor="middle">${fmt(s.length)}${phone ? "" : " players"}</text>${i === 4 ? `<text class="axis" x="${x(i)}" y="47" text-anchor="middle">1 each</text>` : ""}`,
      )
      .join("");
    const paths = [...visible]
      .sort((a, b) => Number(a === trace) - Number(b === trace))
      .map((g) => {
        let marks = "";
        for (let i = 0; i < 5; i++) {
          if (!positions[i].has(g)) continue;
          const y = positions[i].get(g),
            px = x(i),
            next = positions[i + 1]?.get(g);
          const color = changeColor(g, i),
            selected = g === trace;
          if (next !== undefined) {
            const seg = `M ${px + 4} ${y} L ${x(i + 1) - 4} ${next}`;
            marks += `<path d="${seg}" fill="none" stroke="transparent" stroke-width="12"/><path d="${seg}" fill="none" stroke="${changeColor(g, i + 1)}" stroke-opacity=".77" stroke-width="${selected ? 3.6 : 2.5}"/>`;
          }
          marks +=
            next === undefined && i < 4
              ? `<path d="M${px - 3.5} ${y - 3.5}l7 7m-7 0l7 -7" stroke="${color}" stroke-width="2" fill="none"/>`
              : `<circle cx="${px}" cy="${y}" r="${selected ? 4.8 : 3.4}" fill="${color}" stroke="#fff" stroke-width="1"/>`;
          if (!i) {
            const pips = !phone && mana[g] ? [...mana[g]] : [];
            const end = px - 10 - pips.length * 14;
            marks += `<text class="chart-name" x="${end}" y="${y + 4}" text-anchor="end">${esc(g)}</text>`;
            pips.forEach((code, j) => {
              marks += `<image href="${pipURL(code)}" x="${end + 3 + j * 14}" y="${y - 6}" width="12" height="12"/>`;
            });
          }
          if (i === 4 && !phone)
            marks += `<text class="chart-name" x="${px + 11}" y="${y + 4}">${esc(g)}</text>`;
          if (selected && !phone) {
            const caption = `${stageCounts[i].get(g)} (${pct(stageCounts[i].get(g), stages[i].length)})`;
            marks += `<text class="trace-value" text-anchor="middle" x="${px}" y="${y - 9}">${caption}</text>`;
          }
          marks += `<circle cx="${px}" cy="${y}" r="7" fill="transparent"><title>${esc(g)} · ${stageLabels[i]} · ${stageCounts[i].get(g)} of ${fmt(stages[i].length)} (${pct(stageCounts[i].get(g), stages[i].length)})</title></circle>`;
        }
        return `<g class="trace-path" data-path="${esc(g)}" opacity="${trace && g !== trace ? 0.38 : 1}">${marks}</g>`;
      })
      .join("");
    $("#funnel").innerHTML =
      `<svg class="${phone ? "funnel-narrow" : ""}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Archetype ranks across Day 1, Day 2, Top 64, Top 32 and Top 8. Exact counts are in All archetypes by stage.">${grid}${paths}</svg>`;
    $("#trace-readout").innerHTML = trace
      ? `<div class="trace-stats"><strong>${esc(trace)}</strong>${stages.map((s, i) => `<span>${stageLabels[i]} <b>${stageCounts[i].get(trace) || 0}</b> (${pct(stageCounts[i].get(trace) || 0, s.length)})</span>`).join("")}</div>`
      : "";
  }
  $("#trace").addEventListener("change", (e) => selectTrace(e.target.value));
  $("#funnel").addEventListener("click", (e) => {
    const target = e.target.closest("[data-path]");
    if (target) selectTrace(trace === target.dataset.path ? "" : target.dataset.path);
  });
  $("#conversion").innerHTML =
    `<table><thead><tr><th>Archetype</th>${stageLabels.map((t) => `<th>${t}</th>`).join("")}<th>Day 2 rate</th></tr></thead><tbody>${groups
      .map(
        (g) =>
          `<tr><td><button class="text-button" data-trace="${esc(g)}">${esc(g)}</button></td>${stageCounts.map((c) => `<td>${c.get(g) || 0}</td>`).join("")}<td>${pct(stageCounts[1].get(g) || 0, stageCounts[0].get(g))}</td></tr>`,
      )
      .join("")}</tbody></table>`;
  $("#conversion").addEventListener("click", (e) => {
    const target = e.target.closest("[data-trace]");
    if (target) {
      selectTrace(target.dataset.trace);
      $("#all-decks").open = false;
      $("#trace").focus();
    }
  });

  const stage = (label, seeds, min, round) => ({ label, seeds, min, round, counts: counts(seeds) });
  const phases = {
    1: [
      stage("Start", full, 0, 0),
      ...Array.from({ length: 8 }, (_, i) =>
        stage(`R${i + 1}`, survival[i + 1], Math.max(0, cuts[0] - 3 * (7 - i)), i + 1),
      ),
    ],
    2: [
      stage("Day 2", day2, cuts[0], 8),
      ...Array.from({ length: 6 }, (_, i) =>
        stage(`R${i + 9}`, survival[i + 9], cuts[1] - 3 * (5 - i), i + 9),
      ),
      stage("Top 8", finishes, cuts[1], 14),
    ],
  };
  let phase = 1,
    at = 8;
  function activatePhase(number) {
    phase = number;
    at = phases[phase].length - 1;
    document
      .querySelectorAll("[data-phase]")
      .forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.phase) === phase));
    $("#cut-line").innerHTML =
      phase === 1
        ? "<strong>18 points after eight rounds.</strong> 6–2 qualified, as did one 5–0–3. Of 165 qualifiers, 164 played round nine."
        : "<strong>34 points after fourteen rounds.</strong> Seven players finished above the line. Three went 11–2–1 for the last seat.";
    $("#round").innerHTML = phases[phase]
      .map((s, i) =>
        option(
          i,
          s.label.startsWith("R")
            ? `After round ${s.round}`
            : s.label === "Start"
              ? "Starting field"
              : s.label === "Day 2"
                ? "Day 2 field"
                : "Top 8",
        ),
      )
      .join("");
    selectRound(at);
  }
  function selectRound(i) {
    at = i;
    const s = phases[phase][at];
    $("#round").value = String(i);
    $("#round-info").innerHTML =
      `<strong>${fmt(s.seeds.length)} players</strong><span class="small">${s.label === "Top 8" ? "After tiebreakers" : s.label === "Start" ? "Opening field" : `${s.min} points or more`}</span>`;
    $("#cohorts").innerHTML = [...s.counts]
      .sort((a, b) => b[1] - a[1] || alpha(a[0], b[0]))
      .map(
        ([g, n]) =>
          `<button type="button" class="cohort-row" data-cohort="${esc(g)}">${swatch(g)}${esc(g)}<b>${n}</b></button>`,
      )
      .join("");
    drawSurvival();
  }
  function drawSurvival() {
    const w = $("#survival").clientWidth;
    if (!w) return;
    const ss = phases[phase],
      phone = w < 510,
      h = phone ? 252 : 343;
    const labeled = w >= 660;
    const top = 32,
      bottom = h - 28,
      left = labeled ? 132 : phone ? 18 : 28,
      right = w - (labeled ? 133 : phone ? 17 : 24);
    const x = (i) => left + (i * (right - left)) / (ss.length - 1);
    const baseline = ss.map(() => 0);
    const labelGroups = [ss[0], ss.at(-1)].map(
      (s) =>
        new Set(
          [...s.counts]
            .sort((a, b) => b[1] - a[1] || alpha(a[0], b[0]))
            .slice(0, 8)
            .map(([g]) => g),
        ),
    );
    const edges = [[], []];
    const bands = groups
      .map((g) => {
        const upper = baseline.map((n, i) => [x(i), top + ((bottom - top) * n) / ss[i].seeds.length]);
        const lower = baseline.map((n, i) => {
          baseline[i] += ss[i].counts.get(g) || 0;
          return [x(i), top + ((bottom - top) * baseline[i]) / ss[i].seeds.length];
        });
        if (labeled)
          [0, ss.length - 1].forEach((i, k) => {
            if (labelGroups[k].has(g)) edges[k].push({ g, middle: (upper[i][1] + lower[i][1]) / 2 });
          });
        return `<path class="survival-band" data-band="${esc(g)}" fill="${palette[g]}" d="M${[...upper, ...lower.reverse()].map((p) => p.map((k) => k.toFixed(2)).join(",")).join(" L")}Z"><title>${esc(g)}</title></path>`;
      })
      .join("");
    const edgeText = edges
      .map((labels, k) => {
        const side = k === 0 ? -1 : 1,
          px = k === 0 ? left : right;
        let next = top + 4;
        labels.forEach((d) => {
          d.y = Math.max(next, d.middle);
          next = d.y + 16;
        });
        next = bottom - 4;
        for (const d of [...labels].reverse()) {
          d.y = Math.min(next, d.y);
          next = d.y - 16;
        }
        return labels
          .map(
            (d) =>
              `<g data-edge="${esc(d.g)}" data-at="${k === 0 ? 0 : ss.length - 1}" class="edge-label"><path d="M${px} ${d.middle} L${px + side * 14} ${d.y}" stroke="${palette[d.g]}" fill="none"/><text x="${px + side * 17}" y="${d.y + 3}" text-anchor="${k === 0 ? "end" : "start"}">${esc(d.g)}</text></g>`,
          )
          .join("");
      })
      .join("");
    const ticks = ss
      .map(
        (s, i) =>
          `<text class="axis" x="${x(i)}" y="19" text-anchor="middle">${fmt(s.seeds.length)}</text>
     <text class="axis" x="${x(i)}" y="${h - 7}" text-anchor="middle">${s.label}</text>`,
      )
      .join("");
    $("#survival").innerHTML =
      `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Archetype share among players who can still reach the ${phase === 1 ? "Day 2" : "Top 8"} cut. Use the round selector for counts.">
    ${bands}<g pointer-events="none">${[0.25, 0.5, 0.75].map((f) => `<path d="M${left} ${top + (bottom - top) * f}H${right}" stroke="#fff" stroke-dasharray="2 4" opacity=".55"/>`).join("")}<path d="M${x(at)} ${top - 5}V${bottom + 4}" stroke="#182231" stroke-width="1.5" stroke-dasharray="3 3"/>${ticks}</g>${edgeText}</svg>`;
    const svg = $("#survival svg");
    svg.addEventListener("click", (e) => {
      const label = e.target.closest("[data-edge]");
      if (label) {
        selectRound(Number(label.dataset.at));
        showCohort(label.dataset.edge);
        return;
      }
      const px = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
      const i = Math.max(
        0,
        Math.min(ss.length - 1, Math.round(((px - left) / (right - left)) * (ss.length - 1))),
      );
      const g = e.target.closest("[data-band]")?.dataset.band;
      selectRound(i);
      if (g && ss[i].counts.has(g)) showCohort(g);
    });
  }
  function highlight(g) {
    document
      .querySelectorAll(".survival-band")
      .forEach((b) => b.classList.toggle("is-muted", Boolean(g) && b.dataset.band !== g));
  }
  for (const ev of ["pointerover", "focusin"])
    $(".survival-layout").addEventListener(ev, (e) =>
      highlight(
        e.target.closest("[data-band],[data-cohort]")?.dataset.band ||
          e.target.closest("[data-cohort]")?.dataset.cohort ||
          e.target.closest("[data-edge]")?.dataset.edge,
      ),
    );
  $(".survival-layout").addEventListener("pointerleave", () => highlight(null));
  $(".survival-layout").addEventListener("focusout", () => highlight(null));
  $("#cohorts").addEventListener("click", (e) => {
    const g = e.target.closest("[data-cohort]")?.dataset.cohort;
    if (g) showCohort(g);
  });
  $("#round").addEventListener("change", (e) => selectRound(Number(e.target.value)));
  document
    .querySelectorAll("[data-phase]")
    .forEach((b) => b.addEventListener("click", () => activatePhase(Number(b.dataset.phase))));

  const overnight = new Map();
  const returning = new Set(day2);
  const playoffSeeds = new Set(finishes);
  for (const seed of survival[8]) {
    const rec = standingRecord(seed, 8);
    const [wins, , draws] = rec.split("–").map(Number);
    const row = overnight.get(rec) || {
      rec,
      points: 3 * wins + draws,
      qualified: 0,
      returned: 0,
      playoff: [],
    };
    row.qualified++;
    if (returning.has(seed)) row.returned++;
    if (playoffSeeds.has(seed)) row.playoff.push(person(seed));
    overnight.set(rec, row);
  }
  $("#overnight").innerHTML =
    `<table><thead><tr><th>Round 8 record</th><th>Qualified</th><th>Returned</th><th>Top 8</th><th class="left">Playoff players</th></tr></thead><tbody>${[
      ...overnight.values(),
    ]
      .sort((a, b) => b.points - a.points || b.returned - a.returned)
      .map(
        (r) =>
          `<tr><td class="nowrap">${r.rec}</td><td>${r.qualified}</td><td>${r.returned}</td><td>${r.playoff.length}</td><td class="left">${r.playoff.map((p) => playerBtn(p)).join(", ") || "—"}</td></tr>`,
      )
      .join("")}</tbody></table>`;

  function finishName(seed) {
    const i = finishes.indexOf(seed);
    if (i < 0) return "—";
    return i === 0 ? "Champion" : i === 1 ? "Finalist" : i < 4 ? "Semifinalist" : "Quarterfinalist";
  }
  $("#bubble").innerHTML =
    `<table class="bubble-table"><thead><tr><th>Seed</th><th class="left">Player</th><th class="left wide-only">Deck</th><th>Record</th><th>Pts</th><th><abbr title="Opponents’ match-win percentage">OMW%</abbr></th><th class="left no-phone">Playoffs</th></tr></thead><tbody>${players
      .filter((p) => p.points >= cuts[1])
      .map(
        (p) =>
          `<tr class="${p.seed === 9 ? "bubble-line" : ""}"><td>${p.seed}</td><td class="left">${playerBtn(p)}<span class="mobile-only sub">${esc(p.group)}${p.seed <= 8 ? ", " + finishName(p.seed).toLowerCase() : ""}</span></td><td class="left wide-only">${esc(p.group)}${p.seed <= 8 ? `<small class="mid-only sub">${finishName(p.seed)}</small>` : ""}</td><td class="nowrap">${record(p.record)}</td><td>${p.points}</td><td>${(p.omw * 100).toFixed(2)}</td><td class="left no-phone ${p.seed === finishes[0] ? "champion" : ""}">${finishName(p.seed)}</td></tr>`,
      )
      .join("")}</tbody></table>
  <p class="cut-note">Vladimir Bulanov took eighth on opponents’ match-win percentage, then reached the final.</p>`;

  function openDetail(title, contents) {
    $("#detail-title").textContent = title;
    $("#detail-body").innerHTML = contents;
    if (!$("#detail").open) $("#detail").showModal();
    $("#detail").scrollTop = 0;
  }
  function showCohort(g) {
    const s = phases[phase][at];
    const rows = s.seeds
      .map(person)
      .filter((p) => p.group === g)
      .sort((a, b) => a.seed - b.seed);
    openDetail(
      g,
      `<p class="small">${s.label === "Day 2" ? "Day 2 field" : s.label === "Start" ? "Starting field" : s.label === "Top 8" ? "Top 8" : `After round ${s.round}`}, ${rows.length} of ${fmt(s.seeds.length)} (${pct(rows.length, s.seeds.length)})</p><div class="table-wrap"><table><thead><tr><th>Player</th><th>Record then</th><th>Swiss seed</th></tr></thead><tbody>${rows.map((p) => `<tr><td>${playerBtn(p)}</td><td>${standingRecord(p.seed, s.round)}</td><td>${p.seed}</td></tr>`).join("")}</tbody></table></div>`,
    );
  }
  function showPlayer(p) {
    const path = matchLog.get(p.seed),
      tally = { W: 0, L: 0, D: 0 };
    const rows = path
      .map((m) => {
        tally[m.outcome]++;
        const opp = m.opp ? person(m.opp) : null;
        const label = !opp ? (m.outcome === "W" ? "Bye" : "Forfeit") : esc(opp.name);
        const score = m.games ? m.games.slice(0, m.games[2] ? 3 : 2).join("–") : "";
        return `<tr><td>${roundName(m.round)}</td><td class="left">${label}${opp ? `<small class="sub">${esc(opp.group)}</small>` : ""}</td><td class="nowrap tag-${m.outcome.toLowerCase()}">${m.outcome} ${score}</td><td class="nowrap">${tally.W}–${tally.L}–${tally.D}</td></tr>`;
      })
      .join("");
    openDetail(
      p.name,
      `<p>${esc(p.group)} <span class="small">Swiss seed ${p.seed}, ${record(p.record)}</span></p>${p.deck ? `<p><button class="plain-button" data-open-deck="${p.seed}">View decklist</button></p>` : ""}
  <div class="table-wrap"><table><thead><tr><th>Round</th><th class="left">Opponent</th><th>Result</th><th>Record</th></tr></thead><tbody>${rows}</tbody></table></div>`,
    );
  }
  $("#close").addEventListener("click", () => $("#detail").close());
  $("#detail").addEventListener("click", (e) => {
    if (e.target !== $("#detail")) return;
    const r = e.target.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      $("#detail").close();
  });

  function cardStats(people, board) {
    const totals = new Map();
    for (const p of people) {
      for (const [name, qty] of Object.entries(p[board])) {
        const row = totals.get(name) || { name, copies: 0, lists: 0 };
        row.copies += qty;
        row.lists++;
        totals.set(name, row);
      }
    }
    return [...totals.values()].sort(
      (a, b) => b.copies - a.copies || b.lists - a.lists || alpha(a.name, b.name),
    );
  }
  const cardOrder = ["Creature", "Sorcery", "Instant", "Artifact", "Enchantment", "Land", "Other"];
  const boardName = { main: "Main deck", side: "Sideboard" };
  const basic = new Set(
    ["Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes"].flatMap((n) => [n, "Snow-Covered " + n]),
  );
  const groupSelect = $("#group"),
    pilotSelect = $("#pilot");
  const groupsWithLists = groups.filter((g) => byGroup.get(g).some((p) => p.deck));
  groupSelect.innerHTML = [...groupsWithLists]
    .sort(alpha)
    .map((g) => option(g, g))
    .join("");
  function setDeckGroup(g, seed = 0) {
    groupSelect.value = g;
    const lists = byGroup.get(g).filter((p) => p.deck);
    pilotSelect.innerHTML =
      option(0, `Archetype average (${lists.length} ${lists.length === 1 ? "list" : "lists"})`) +
      lists.map((p) => option(p.seed, `#${p.seed}  ${p.name}  (${record(p.record)})`)).join("");
    pilotSelect.value = String(seed);
    showBoards();
    if ($("#matchups").open) showMatchups();
  }
  function showBoards() {
    const g = groupSelect.value,
      seed = Number(pilotSelect.value);
    const people = seed ? [person(seed)] : byGroup.get(g).filter((p) => p.deck);
    const p = people[0];
    $("#list-meta").innerHTML = seed
      ? `<strong>${esc(p.name)}</strong><span>Swiss #${p.seed}, ${record(p.record)}</span><button class="text-button" data-player="${seed}">Match history</button><a href="https://melee.gg/Decklist/View/${esc(p.deck)}">Melee decklist</a>`
      : `<span class="small">Average copies across ${people.length} published ${people.length === 1 ? "list" : "lists"}, including lists with zero copies.</span>`;
    const sourceNote = {
      7: "Melee lists three Red Elemental Blast in the sideboard. The organizer’s Top 64 lists three Pyroblast.",
      44: "Melee lists four Contaminated Aquifer and one Ice Tunnel. The organizer’s Top 64 reverses those counts.",
    }[seed];
    if (sourceNote) {
      const comparison = document.createElement("p");
      comparison.className = "source-note";
      comparison.append(sourceNote + " ");
      const link = document.createElement("a");
      link.href = "https://paupergeddon.com/Stats/Paupergeddon_1226/Paupergeddon_Eternal2026_Top64.html";
      link.textContent = "Organizer’s lists";
      comparison.append(link);
      $("#list-meta").append(comparison);
    }
    $("#boards").innerHTML =
      '<div class="boards">' +
      Object.entries(boardName)
        .map(([board, label]) => {
          const stats = cardStats(people, board),
            cols = seed ? 2 : 3;
          const buckets = new Map();
          for (const card of stats) {
            const type = board === "main" ? cardTypes[card.name] || "Other" : "Sideboard";
            if (!buckets.has(type)) buckets.set(type, []);
            buckets.get(type).push(card);
          }
          const order = board === "main" ? cardOrder : ["Sideboard"];
          const rows = order
            .filter((type) => buckets.has(type))
            .map((type) => {
              const cards = buckets.get(type);
              const section =
                board === "main"
                  ? `<tr class="card-type"><td colspan="${cols}">${type}${seed ? ` (${cards.reduce((n, c) => n + c.copies, 0)})` : ""}</td></tr>`
                  : "";
              return (
                section +
                cards
                  .map(
                    (c) =>
                      `<tr><td>${esc(c.name)}</td><td>${seed ? c.copies : (c.copies / people.length).toFixed(1)}</td>${seed ? "" : `<td>${Math.round((100 * c.lists) / people.length)}%</td>`}</tr>`,
                  )
                  .join("")
              );
            })
            .join("");
          const total = stats.reduce((n, c) => n + c.copies, 0);
          return `<div><h3>${label}${seed ? ` (${total})` : ""}</h3><table><thead><tr><th>Card</th><th>${seed ? "Copies" : "Avg."}</th>${seed ? "" : "<th>In lists</th>"}</tr></thead><tbody>${rows}</tbody></table></div>`;
        })
        .join("") +
      "</div>";
  }
  groupSelect.addEventListener("change", () => setDeckGroup(groupSelect.value));
  pilotSelect.addEventListener("change", showBoards);

  function showMatchups() {
    const g = groupSelect.value,
      rows = new Map();
    for (const pilot of byGroup.get(g)) {
      for (const match of matchLog.get(pilot.seed)) {
        if (match.round > 14 || !match.opp) continue;
        const other = person(match.opp).group;
        const r = rows.get(other) || { W: 0, L: 0, D: 0 };
        r[match.outcome]++;
        rows.set(other, r);
      }
    }
    const total = (r) => r.W + r.L + r.D;
    const ordered = [...rows].sort((a, b) => total(b[1]) - total(a[1]) || alpha(a[0], b[0]));
    $("#matchup-table").innerHTML =
      `<p class="small">All ${esc(g)} pilots. Draws appear in the record. Win rate uses decided matches.</p><table><thead><tr><th>Opponent</th><th>Matches</th><th>W–L–D</th><th>Win rate</th></tr></thead><tbody>${ordered.map(([other, r]) => `<tr><td>${esc(other)}</td><td>${total(r)}</td><td>${r.W}–${r.L}–${r.D}</td><td>${r.W + r.L ? pct(r.W, r.W + r.L) : "—"}</td></tr>`).join("")}</tbody></table>`;
  }
  $("#matchups").addEventListener("toggle", () => {
    if ($("#matchups").open) showMatchups();
  });

  let board = "main";
  function usage() {
    const ranked = cardStats(listed, board)
      .filter((c) => !basic.has(c.name))
      .slice(0, 15);
    $("#cards").innerHTML =
      `<table><thead><tr><th>Nonbasic card</th><th>Copies</th><th>Lists</th><th>Of ${fmt(listed.length)} lists</th></tr></thead><tbody>${ranked
        .map(
          (c) =>
            `<tr><td><button type="button" class="text-button" data-card="${esc(c.name)}">${esc(c.name)}</button></td><td>${fmt(c.copies)}</td><td>${fmt(c.lists)}</td><td><span class="usage-bar" aria-hidden="true"><i style="width:${pct(c.lists, listed.length)}"></i></span>${pct(c.lists, listed.length)}</td></tr>`,
        )
        .join("")}</tbody></table>`;
  }
  function cardDetail(name) {
    const rows = groupsWithLists
      .map((g) => {
        const withList = byGroup.get(g).filter((p) => p.deck);
        const playing = withList.filter((p) => p[board][name]);
        return {
          g,
          total: withList.length,
          n: playing.length,
          copies: playing.reduce((n, p) => n + p[board][name], 0),
        };
      })
      .filter((row) => row.n)
      .sort((a, b) => b.copies - a.copies || alpha(a.g, b.g));
    openDetail(
      name,
      `<p class="small">${boardName[board]} usage</p><div class="table-wrap"><table><thead><tr><th>Archetype</th><th>Copies</th><th>Lists with card</th><th>In archetype</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.g)}</td><td>${fmt(r.copies)}</td><td>${r.n} / ${r.total}</td><td>${pct(r.n, r.total)}</td></tr>`).join("")}</tbody></table></div>`,
    );
  }
  document.querySelectorAll("[data-board]").forEach((b) =>
    b.addEventListener("click", () => {
      board = b.dataset.board;
      document
        .querySelectorAll("[data-board]")
        .forEach((other) => other.setAttribute("aria-pressed", other === b));
      usage();
    }),
  );
  document.addEventListener("click", (e) => {
    const target = e.target.closest("[data-player],[data-open-deck],[data-card]");
    if (!target) return;
    if (target.dataset.player) showPlayer(person(Number(target.dataset.player)));
    if (target.dataset.openDeck) {
      const p = person(Number(target.dataset.openDeck));
      $("#detail").close();
      setDeckGroup(p.group, p.seed);
      groupSelect.focus({ preventScroll: true });
      $("#decklists").scrollIntoView({ block: "start" });
    }
    if (target.dataset.card) cardDetail(target.dataset.card);
  });

  setDeckGroup(person(finishes[0]).group, finishes[0]);
  activatePhase(1);
  usage();
  drawFunnel();
  let previousWidth = 0;
  const observer = new ResizeObserver(() => {
    const width = $("main").clientWidth;
    if (width === previousWidth) return;
    previousWidth = width;
    drawFunnel();
    drawSurvival();
  });
  observer.observe($("main"));
}
