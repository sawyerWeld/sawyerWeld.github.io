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
const other = "Other archetypes";
const color = (name) => colors.get(name) || "#cdd6dc";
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
        return `<section class="board"><h3>${label}${consensus ? "" : " · " + total}</h3><table><thead><tr><th scope="col">Card</th>${consensus ? '<th scope="col">Avg.</th><th scope="col">In lists</th>' : '<th scope="col">Copies</th>'}</tr></thead><tbody>${rows}</tbody></table></section>`;
      })
      .join("") +
    "</div>"
  );
}

async function init() {
  const response = await fetch("./report.json");
  if (!response.ok) throw new Error("Report data unavailable");
  const { players, contenders, rounds } = await response.json();
  const bySeed = new Map(players.map((p) => [p.seed, p]));
  const listed = players.filter((p) => p.deck);
  const groups = new Map(countGroups(listed));
  const cohorts = contenders.map((seeds) => seeds.map((seed) => bySeed.get(seed)));
  const stages = cohorts.map((cohort) => new Map(countGroups(cohort)));
  const series = [...colors.keys(), other];
  const bandCounts = stages.map((groups, i) => {
    const counts = [...colors.keys()].map((name) => groups.get(name)?.length || 0);
    return [...counts, cohorts[i].length - counts.reduce((a, b) => a + b, 0)];
  });
  let stage = 8;
  let mode = "share";
  const roundSelect = $("#round");
  roundSelect.innerHTML = stages.map((_, i) => `<option value="${i}">${stageName(i)}</option>`).join("");
  $("#legend").innerHTML = series.map((name) => `<span>${swatch(name)}${esc(name)}</span>`).join("");
  function drawChart() {
    const width = Math.max(300, $("#chart").clientWidth);
    const small = width < 520;
    const height = small ? 225 : 278;
    const left = small ? 32 : 40,
      right = 15,
      top = 30,
      bottom = height - 25;
    const x = (i) => left + ((width - left - right) * i) / 8;
    const max = mode === "share" ? 100 : Math.ceil(players.length / 20) * 20;
    const y = (v) => top + ((bottom - top) * v) / max;
    const baseline = stages.map(() => 0);
    const curves = series
      .map((name, idx) => {
        const upper = baseline.map((v, i) => [x(i), y(v)]);
        const lower = baseline.map((v, i) => {
          const n = bandCounts[i][idx];
          baseline[i] = v + (mode === "share" ? (100 * n) / cohorts[i].length : n);
          return [x(i), y(baseline[i])];
        });
        const path = [...upper, ...lower.reverse()]
          .map(([px, py]) => px.toFixed(1) + "," + py.toFixed(1))
          .join(" L");
        return `<path d="M${path} Z" fill="${color(name)}" stroke="white" stroke-width=".7" stroke-linejoin="round"/>`;
      })
      .join("");
    // Bands are stacked from the top in share mode. In count mode, anchor the shrinking field to zero.
    const transform = mode === "count" ? `translate(0 ${top + bottom}) scale(1 -1)` : "";
    const ticks = mode === "share" ? [0, 25, 50, 75, 100] : [0, 60, 120, 180];
    const grid = ticks
      .map((v) => {
        const py = mode === "share" ? y(100 - v) : y(max - v);
        return `<path d="M${left - 3} ${py}H${width - right}" stroke="#344452" stroke-opacity=".16" stroke-width=".8" stroke-dasharray="2 4"/><text class="chart-text" font-size="11" x="${left - 6}" y="${py + 4}" text-anchor="end">${v}${mode === "share" ? "%" : ""}</text>`;
      })
      .join("");
    const step = x(1) - x(0);
    const labels = stages
      .map((_, i) => {
        const px = x(i);
        return `<text class="chart-text ${i === stage ? "axis-em" : ""}" x="${px}" y="${top - 10}" text-anchor="middle">${cohorts[i].length}</text>
        <text class="chart-text ${i === stage ? "axis-em" : ""}" x="${px}" y="${bottom + 19}" text-anchor="middle">${i ? "R" + i : "Field"}</text>
        <rect class="round-hit" data-stage="${i}" x="${Math.max(left - step / 2, px - step / 2)}" y="0" width="${step}" height="${height}" fill="transparent"><title>${stageName(i)} · ${cohorts[i].length} players</title></rect>`;
      })
      .join("");
    $("#chart").innerHTML =
      `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Archetype ${mode === "share" ? "share" : "counts"} through eight Swiss rounds. Counts above each round show the qualifying players. Use the round selector for exact values.">
      <g transform="${transform}">${curves}</g>${grid}<path d="M${x(stage)} ${top - 3}V${bottom + 3}" stroke="#253848" stroke-width="1.3" stroke-dasharray="3 3"/>${labels}</svg>`;
  }
  function selectStage(value) {
    stage = value;
    roundSelect.value = String(stage);
    const rows = [...stages[stage]];
    $("#cohort").innerHTML =
      `<div class="cohort-head"><strong>${cohorts[stage].length} players</strong><span>Decks</span></div><div class="cohort-list">${rows
        .map(
          ([name, people]) =>
            `<button class="cohort-btn" type="button" data-cohort="${esc(name)}"><span class="key">${swatch(name)}${esc(name)}</span><b>${people.length}</b></button>`,
        )
        .join("")}</div>`;
    drawChart();
  }
  $("#chart").addEventListener("click", (event) => {
    const hit = event.target.closest("[data-stage]");
    if (hit) selectStage(Number(hit.dataset.stage));
  });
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
    const people = stages[stage].get(name);
    openDetail(
      name,
      `<div class="dialog-body"><p>${stageName(stage)} · ${people.length} of ${cohorts[stage].length} players (${((100 * people.length) / cohorts[stage].length).toFixed(1)}%)</p></div>
      <ul class="roster">${people.map((p) => `<li><button type="button" data-seed="${p.seed}"><strong>${esc(p.name)}</strong><small>Swiss finish #${p.seed}</small></button></li>`).join("")}</ul>`,
    );
  }
  function showPlayer(seed) {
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
      `<div class="dialog-body"><p><strong>${esc(p.group)}</strong> · Swiss #${p.seed} · ${esc(p.record)}</p>
      ${p.deck ? `<p>Submitted as ${esc(p.submitted)} · <a href="https://melee.gg/Decklist/View/${p.deck}">Original Melee list</a></p>` : "<p>No published decklist.</p>"}
      <details><summary>Match history</summary><table class="path-table"><thead><tr><th>Round</th><th>Opponent</th><th>Archetype</th><th>Result</th></tr></thead><tbody>${path}</tbody></table></details>
      ${p.deck ? deckBoards([p], false) : ""}</div>`,
    );
  }
  document.addEventListener("click", (event) => {
    const seedButton = event.target.closest("[data-seed]"),
      groupButton = event.target.closest("[data-cohort]");
    if (seedButton) showPlayer(Number(seedButton.dataset.seed));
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
              return `<button type="button" class="player ${winner ? "winner" : ""}" data-seed="${seed}" aria-label="${esc(p.name)}, ${esc(p.group)}, ${m.games[i]} games${winner ? ", winner" : ""}. View player"><span class="seed">${seed}</span><span><span class="name">${esc(p.name)}</span><small>${manaPips(p.group)}${esc(p.group)}</small></span><span class="games">${m.games[i]}</span></button>`;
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
    const p = selection[0],
      n = selection.length;
    const note = consensus
      ? `Average copies and inclusion across ${n} published ${n === 1 ? "list" : "lists"}.`
      : `Swiss #${p.seed} · ${esc(p.record)} · <button type="button" data-seed="${p.seed}">Player details</button> · <a href="https://melee.gg/Decklist/View/${p.deck}">Melee list</a>`;
    $("#boards").innerHTML = '<p class="board-info">' + note + "</p>" + deckBoards(selection, consensus);
  }
  function selectArchetype() {
    deck.innerHTML =
      '<option value="all">Archetype consensus</option>' +
      groups
        .get(archetype.value)
        .map((p) => `<option value="${p.seed}">#${p.seed} · ${esc(p.name)}</option>`)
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
