const $ = (selector) => document.querySelector(selector);
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch],
  );
const colors = new Map([
  ["Mono-Green Elves", "#418358"],
  ["Esper Affinity", "#8395b7"],
  ["Gruul Ruby Storm", "#b36b4a"],
  ["Dimir Control", "#555d81"],
  ["Naya Gates", "#cfad6e"],
  ["Grixis Affinity", "#86697c"],
  ["Temur Skred", "#568b91"],
  ["Mono-Blue Terror", "#648eb7"],
  ["Mono-Red Madness", "#c87b78"],
  ["Golgari Spy", "#899a64"],
  ["White Weenie", "#cfbb78"],
  ["Dimir Faeries", "#786e9b"],
  ["Mono-Red Rally", "#b05b4f"],
  ["Mono-Blue Faeries", "#729db4"],
  ["Azorius Familiars", "#6b9c9a"],
  ["Unreported", "#cdd6dc"],
]);
const top8Mana = {
  "Mono-Green Elves": "G",
  "Esper Affinity": "WUB",
  "Gruul Ruby Storm": "RG",
  "Dimir Control": "UB",
  "Naya Gates": "WRG",
  "Grixis Affinity": "UBR",
  "Temur Skred": "URG",
};
function manaPips(group) {
  const images = [...top8Mana[group]]
    .map((symbol) => `<img src="/paupergenesis2026/survivorship/mana/${symbol}.svg" alt="">`)
    .join("");
  return `<span class="deck-pips" aria-hidden="true">${images}</span>`;
}
const color = (name) => colors.get(name);
const swatch = (name) => `<i class="swatch" aria-hidden="true" style="--swatch:${color(name)}"></i>`;
const stageName = (n) => (n ? `After round ${n}` : "Starting field");
const compareCards = (a, b) => b.copies - a.copies || b.lists - a.lists || a.name.localeCompare(b.name);
const byName = (a, b) => a.localeCompare(b, "en");
const basic = new Set([
  "Plains",
  "Island",
  "Swamp",
  "Mountain",
  "Forest",
  "Wastes",
  ...["Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes"].map((name) => "Snow-Covered " + name),
]);
const boardNames = { main: "Main deck", side: "Sideboard" };

function countGroups(players) {
  const groups = new Map();
  for (const player of players) {
    if (!groups.has(player.group)) groups.set(player.group, []);
    groups.get(player.group).push(player);
  }
  return [...groups].sort(([a, pa], [b, pb]) => pb.length - pa.length || byName(a, b));
}

function cardStats(players, board) {
  const counts = new Map();
  for (const player of players) {
    for (const [name, quantity] of Object.entries(player[board])) {
      const entry = counts.get(name) || { name, copies: 0, lists: 0 };
      entry.copies += quantity;
      entry.lists++;
      counts.set(name, entry);
    }
  }
  return [...counts.values()].sort(compareCards);
}

function deckBoards(players, consensus) {
  return (
    '<div class="boards">' +
    Object.entries(boardNames)
      .map(([board, label]) => {
        const stats = consensus
          ? cardStats(players, board)
          : Object.entries(players[0][board]).map(([name, copies]) => ({ name, copies }));
        const total = stats.reduce((sum, card) => sum + card.copies, 0);
        const rows = stats
          .map((card) => {
            const values = consensus
              ? `<td>${(card.copies / players.length).toFixed(1)}</td><td>${Math.round((100 * card.lists) / players.length)}%</td>`
              : `<td>${card.copies}</td>`;
            return `<tr><td>${esc(card.name)}</td>${values}</tr>`;
          })
          .join("");
        return `<section class="board"><h3>${label}${consensus ? "" : ` (${total})`}</h3><table><thead><tr><th scope="col">Card</th>${consensus ? '<th scope="col">Avg. copies</th><th scope="col">In lists</th>' : '<th scope="col">Copies</th>'}</tr></thead><tbody>${rows}</tbody></table></section>`;
      })
      .join("") +
    "</div>"
  );
}

function openingLabels(bands, left, top, bottom) {
  // Thin bands still need a full line of type. Keep leaders in the same order as the stack.
  const gap = 18;
  bands.sort((a, b) => a.middle - b.middle);
  let next = top + 6;
  for (const band of bands) {
    band.labelY = Math.max(band.middle, next);
    next = band.labelY + gap;
  }
  let last = bottom - 6;
  for (const band of [...bands].reverse()) {
    band.labelY = Math.min(band.labelY, last);
    last = band.labelY - gap;
  }
  return bands
    .map(
      ({ name, middle, labelY }) =>
        `<g data-opening="${esc(name)}"><path d="M${left - 26} ${labelY} L${left - 5} ${middle} H${left}" fill="none" stroke="${color(name)}"/>
     <text class="band-label" text-anchor="end" x="${left - 30}" y="${labelY + 4}">${esc(name)}</text></g>`,
    )
    .join("");
}

async function init() {
  $("#status").textContent = "Loading results…";
  $("#status").hidden = false;
  const response = await fetch("./report.json");
  if (!response.ok) throw new Error("Report data unavailable");
  const { players, contenders, rounds } = await response.json();
  const bySeed = new Map(players.map((p) => [p.seed, p]));
  const listed = players.filter((p) => p.deck);
  const groups = new Map(countGroups(listed));
  const cohorts = contenders.map((seeds) => seeds.map((seed) => bySeed.get(seed)));
  const stages = cohorts.map((cohort) => new Map(countGroups(cohort)));
  const field = stages[0];
  const series = [...field.keys()];
  series.forEach((name, i) => {
    if (!colors.has(name)) colors.set(name, `hsl(${Math.round(i * 137.508) % 360} 32% ${47 + (i % 3) * 7}%)`);
  });
  const finalists = stages[stages.length - 1];
  // Only the printed labels are thinned; every field entry gets its own band.
  const printed = new Set(
    series.filter((name) => field.get(name).length >= 3 || finalists.has(name) || name === "Unreported"),
  );
  let stage = 0;
  let mode = "share";
  const roundSelect = $("#round");
  roundSelect.innerHTML = stages.map((_, i) => `<option value="${i}">${stageName(i)}</option>`).join("");
  function drawChart() {
    const width = Math.max(300, $("#chart").clientWidth);
    const small = width < 520;
    const labelBands = width >= 680;
    const height = small ? 250 : labelBands ? Math.max(370, printed.size * 18 + 72) : 305;
    const left = labelBands ? 157 : small ? 32 : 40,
      right = labelBands ? 43 : 15,
      top = 30,
      bottom = height - 25;
    const x = (i) => left + ((width - left - right) * i) / 8;
    const max = mode === "share" ? 100 : Math.ceil(players.length / 20) * 20;
    const y = (v) => top + ((bottom - top) * v) / max;
    const baseline = stages.map(() => 0);
    const starts = [];
    const curves = series
      .map((name) => {
        const upper = baseline.map((v, i) => [x(i), y(v)]);
        const lower = baseline.map((v, i) => {
          const n = stages[i].get(name)?.length || 0;
          baseline[i] = v + (mode === "share" ? (100 * n) / cohorts[i].length : n);
          return [x(i), y(baseline[i])];
        });
        const middle = (upper[0][1] + lower[0][1]) / 2;
        if (printed.has(name))
          starts.push({ name, middle: mode === "share" ? middle : top + bottom - middle });
        const path = [...upper, ...lower.reverse()]
          .map(([px, py]) => px.toFixed(1) + "," + py.toFixed(1))
          .join(" L");
        return `<path class="band" data-band="${esc(name)}" d="M${path} Z" fill="${color(name)}"><title>${esc(name)}</title></path>`;
      })
      .join("");
    // Bands are stacked from the top in share mode. In count mode, anchor the shrinking field to zero.
    const transform = mode === "count" ? `translate(0 ${top + bottom}) scale(1 -1)` : "";
    const ticks = mode === "share" ? [0, 25, 50, 75, 100] : [0, 60, 120, 180];
    const grid = ticks
      .map((v) => {
        const py = mode === "share" ? y(100 - v) : y(max - v);
        return `<path d="M${left} ${py}H${width - right}" stroke="#344452" stroke-opacity=".16" stroke-width=".8" stroke-dasharray="2 4"/><text class="chart-text" x="${labelBands ? width - right + 6 : left - 6}" y="${py + 4}" text-anchor="${labelBands ? "start" : "end"}">${v}${mode === "share" ? "%" : ""}</text>`;
      })
      .join("");
    const step = x(1) - x(0);
    const labels = stages
      .map((_, i) => {
        const px = x(i);
        return `<text class="chart-text ${i === stage ? "axis-em" : ""}" x="${px}" y="${top - 10}" text-anchor="middle">${cohorts[i].length}</text>
        <text class="chart-text ${i === stage ? "axis-em" : ""}" x="${px}" y="${bottom + 19}" text-anchor="middle">${i ? "R" + i : "Field"}</text>
        <rect class="round-hit" data-stage="${i}" x="${Math.max(left, px - step / 2)}" y="0" width="${i === 0 || i === 8 ? step / 2 : step}" height="${height}" fill="transparent"><title>${cohorts[i].length} players ${i ? "after round " + i : "in the starting field"}</title></rect>`;
      })
      .join("");
    const bandLabels = labelBands ? openingLabels(starts, left, top, bottom) : "";
    $("#chart").innerHTML =
      `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Archetype ${mode === "share" ? "share" : "counts"} through eight Swiss rounds. Counts above each round show the qualifying players. Use the round selector for exact values.">
      ${labels}<g transform="${transform}">${curves}</g><g pointer-events="none">${grid}<path d="M${x(stage)} ${top - 3}V${bottom + 3}" stroke="#253848" stroke-width="1.3" stroke-dasharray="3 3"/></g>${bandLabels}</svg>`;
    const svg = $("#chart svg");
    svg.addEventListener("click", (event) => {
      const opening = event.target.closest("[data-opening]");
      if (opening) {
        selectStage(0);
        showCohort(opening.dataset.opening);
        return;
      }
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const nearest = Math.max(0, Math.min(stages.length - 1, Math.round((point.x - left) / step)));
      const hit = event.target.closest("[data-band], [data-stage]");
      if (!hit) return;
      selectStage(nearest);
      if (hit.hasAttribute("data-band")) showCohort(hit.dataset.band);
    });
  }
  function selectStage(value) {
    stage = value;
    roundSelect.value = String(stage);
    const rows = [...stages[stage]];
    $("#cohort").innerHTML =
      `<div class="cohort-head"><strong>${cohorts[stage].length} players</strong></div><div class="cohort-list">${rows
        .map(
          ([name, people]) =>
            `<button class="cohort-btn" type="button" data-cohort="${esc(name)}"><span class="key">${swatch(name)}${esc(name)}</span><b>${people.length}</b></button>`,
        )
        .join("")}</div>`;
    drawChart();
  }
  const chartPanel = $(".chart-panel");
  function highlight(target) {
    const key = target?.closest?.("[data-band], [data-cohort], [data-opening]")?.dataset;
    const name = key?.band ?? key?.cohort ?? key?.opening;
    const svg = $("#chart svg");
    svg.querySelector(".band.active")?.classList.remove("active");
    svg.classList.toggle("highlighted", name !== undefined);
    if (name !== undefined) svg.querySelector(`[data-band="${CSS.escape(name)}"]`).classList.add("active");
  }
  chartPanel.addEventListener("pointerover", (event) => highlight(event.target));
  chartPanel.addEventListener("pointerleave", () => highlight(null));
  chartPanel.addEventListener("focusin", (event) => highlight(event.target));
  chartPanel.addEventListener("focusout", () => highlight(null));
  roundSelect.addEventListener("change", () => selectStage(Number(roundSelect.value)));
  document.querySelectorAll("[data-mode]").forEach((button) =>
    button.addEventListener("click", () => {
      mode = button.dataset.mode;
      document
        .querySelectorAll("[data-mode]")
        .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      drawChart();
    }),
  );

  const dialog = $("#detail");
  function openDetail(title, body) {
    $("#detail-title").textContent = title;
    $("#detail-body").innerHTML = body;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    $(".close").focus({ preventScroll: true });
  }
  $(".close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        dialog.close();
    }
  });
  function showCohort(name) {
    const people = stages[stage].get(name) || [];
    openDetail(
      name,
      `<div class="dialog-body"><p>${people.length} of ${cohorts[stage].length} players ${stage ? "after round " + stage : "in the starting field"} (${((100 * people.length) / cohorts[stage].length).toFixed(1)}%)</p></div>
      <ul class="roster">${people.map((p) => `<li><button type="button" data-seed="${p.seed}"><strong>${esc(p.name)}</strong><small>Swiss finish #${p.seed}</small></button></li>`).join("")}</ul>`,
    );
  }
  function showPlayer(seed, openHistory) {
    const p = bySeed.get(seed);
    const path = rounds
      .map((matches, i) => {
        const match = matches.find((m) => m.seeds.includes(seed));
        if (!match) return "";
        const opponent = bySeed.get(match.seeds.find((s) => s !== seed));
        const label = i < 8 ? "R" + (i + 1) : ["QF", "SF", "Final"][i - 8];
        const won = match.games[match.seeds.indexOf(seed)],
          against = match.games[1 - match.seeds.indexOf(seed)];
        const result = !opponent
          ? "Bye"
          : (won === against ? "D" : won > against ? "W" : "L") + " " + won + "–" + against;
        return `<tr><td>${label}</td><td>${opponent ? esc(opponent.name) : "—"}</td><td>${opponent ? esc(opponent.group) : "—"}</td><td title="${esc(match.result)}">${esc(result)}</td></tr>`;
      })
      .join("");
    openDetail(
      p.name,
      `<div class="dialog-body"><p><strong>${esc(p.group)}</strong></p>
      <p>Swiss finish #${p.seed} (${esc(p.record)})</p>
      ${p.submitted && p.submitted !== p.group ? `<p>Submitted as ${esc(p.submitted)}</p>` : ""}
      ${p.deck ? `<p><a href="https://melee.gg/Decklist/View/${p.deck}">Melee decklist</a></p>` : "<p>No published decklist.</p>"}
      <details${openHistory ? " open" : ""}><summary>Match history</summary><table class="path-table"><thead><tr><th>Round</th><th>Opponent</th><th>Archetype</th><th>Result</th></tr></thead><tbody>${path}</tbody></table></details>
      ${p.deck ? deckBoards([p], false) : ""}</div>`,
    );
  }
  document.addEventListener("click", (event) => {
    const seedButton = event.target.closest("[data-seed]"),
      groupButton = event.target.closest("[data-cohort]");
    if (seedButton) showPlayer(Number(seedButton.dataset.seed), seedButton.hasAttribute("data-history"));
    else if (groupButton) showCohort(groupButton.dataset.cohort);
  });

  // Trace the elimination tree from the final so each connector follows an actual winner.
  const final = rounds[10][0];
  const previous = (match, round) =>
    match.seeds.map((seed) => rounds[round].find((m) => m.seeds.includes(seed)));
  const semis = previous(final, 9),
    quarters = semis.flatMap((match) => previous(match, 8));
  $("#bracket-grid").innerHTML = [quarters, semis, [final]]
    .map((matches, col) => {
      const span = 2 ** (col + 1);
      const html = matches
        .map((m, row) => {
          const champ = col === 2 ? " fchamp" : "";
          return `<div class="match${champ}" style="grid-row:${2 + span * row}/span ${span};--reach:${26 * span}px">${m.seeds
            .map((seed, i) => {
              const p = bySeed.get(seed),
                winner = m.games[i] > m.games[1 - i];
              return `<button type="button" class="player ${winner ? "winner" : ""}" data-seed="${seed}" aria-label="Swiss seed ${seed}, ${esc(p.name)}, ${esc(p.group)}, ${m.games[i]} games${winner ? ", winner" : ""}. View player"><span class="seed" title="Swiss seed">#${seed}</span><span><span class="name">${esc(p.name)}</span><small>${manaPips(p.group)}${esc(p.group)}</small></span><span class="games" title="Games won">${m.games[i]}</span></button>`;
            })
            .join("")}</div>`;
        })
        .join("");
      return `<div class="bracket-col"><h3>${["Quarterfinals", "Semifinals", "Final"][col]}</h3>${html}</div>`;
    })
    .join("");

  const archetype = $("#archetype"),
    deck = $("#deck");
  archetype.innerHTML = [...groups]
    .map(([name, people]) => `<option value="${esc(name)}">${esc(name)} (${people.length})</option>`)
    .join("");
  archetype.value = "Mono-Green Elves";
  function showBoards() {
    const consensus = deck.value === "all";
    const selection = consensus ? groups.get(archetype.value) : [bySeed.get(Number(deck.value))];
    const p = selection[0];
    const note = consensus
      ? ""
      : `<p class="board-info"><span>Swiss record ${esc(p.record)}</span><button type="button" data-seed="${p.seed}" data-history>Match history</button><a href="https://melee.gg/Decklist/View/${p.deck}">Melee decklist</a></p>`;
    $("#boards").innerHTML = note + deckBoards(selection, consensus);
  }
  function selectArchetype() {
    deck.innerHTML =
      '<option value="all">Archetype consensus</option>' +
      groups
        .get(archetype.value)
        .map((p) => `<option value="${p.seed}">${esc(p.name)} (Swiss #${p.seed})</option>`)
        .join("");
    showBoards();
  }
  archetype.addEventListener("change", selectArchetype);
  deck.addEventListener("change", showBoards);
  selectArchetype();

  function usage(board) {
    const stats = cardStats(listed, board)
      .filter((c) => !basic.has(c.name))
      .slice(0, 10);
    const rows = stats
      .map(
        (c, i) =>
          `<tr><td>${i + 1}</td><td>${esc(c.name)}</td><td class="bar-cell"><span class="usage-bar" style="width:${(100 * c.copies) / stats[0].copies}%"></span></td><td>${c.copies}</td><td>${c.lists}</td></tr>`,
      )
      .join("");
    $("#card-table").innerHTML =
      `<table class="usage-table" aria-label="Most played cards, ${boardNames[board]}"><thead><tr><th scope="col">#</th><th class="usage-name" scope="col">Card</th><th aria-label="Relative copies"></th><th scope="col">Copies</th><th scope="col">Lists</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
  document.querySelectorAll("[data-board]").forEach((button) =>
    button.addEventListener("click", () => {
      document
        .querySelectorAll("[data-board]")
        .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
      usage(button.dataset.board);
    }),
  );
  usage("main");
  $("#report").hidden = false;
  $("#status").hidden = true;
  selectStage(stage);
  new ResizeObserver(drawChart).observe($("#chart"));
}

init().catch((error) => {
  console.error(error);
  $("#status").hidden = false;
  $("#status").innerHTML =
    'The report could not load. Reload the page or <a href="https://melee.gg/Tournament/View/439161">view the results on Melee</a>.';
});
