import { esc } from "../combined/format.mjs";
import { archetypeUrl, hasArchetypeProfile } from "./archetype-links.mjs";

const percent = (rate) => rate == null ? "—" : `${(rate * 100).toFixed(1)}%`;
const record = ({ wins, losses, draws }) => `${wins}–${losses}–${draws}`;
const eventCount = (count) => `${count} ${count === 1 ? "event" : "events"}`;

function rateCell(rate, results, label, title, className = "") {
  return `<td${className ? ` class="${className}"` : ""} title="${esc(title)}">
    ${percent(rate)}${rate == null ? "" : `<span class="deck-rate-record"><span class="sr-only">${label} record: </span>${record(results)}</span>`}
  </td>`;
}

function rateCells(period, recent = false) {
  if (!period) {
    return `<td class="recent-start" title="No events with this archetype in the last 30 days">—</td>
      <td title="No events with this archetype in the last 30 days">—</td>`;
  }
  const matchCount = period.matchRecord.wins + period.matchRecord.losses + period.matchRecord.draws;
  const matchTitle = `${eventCount(period.eventCount)}; byes, intentional draws, and administrative results excluded`;
  const gameTitle = `Recorded games from ${period.scoredMatches} of ${matchCount} played matches; missing or inferred scores excluded`;
  return rateCell(period.mw, period.matchRecord, "Match", matchTitle, recent ? "recent-start" : "")
    + rateCell(period.gw, period.gameRecord, "Game", gameTitle);
}

function deckArt(images, name) {
  const image = Object.hasOwn(images, name) ? images[name] : null;
  if (!image?.url?.startsWith("https://")) {
    return `<svg class="personal-deck-art deck-art-fallback" aria-hidden="true" viewBox="0 0 32 26"
        fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
      <path d="M11 20 7 19l4-14 7 2"/><rect x="13" y="8" width="11" height="14" rx="1.5"/>
      <path d="M16 12h5m-5 3h5"/>
    </svg>`;
  }
  return `<img class="personal-deck-art" src="${esc(image.url)}" alt="" loading="lazy"
    title="${esc(image.card)} · ${esc(image.artist)}" width="44" height="34">`;
}

function deckRow(row, images, { controls, parent } = {}) {
  const name = row.archetype;
  const label = parent === name ? `Other ${name}` : name;
  const content = `${deckArt(images, name)}
    <span class="deck-name"><span>${esc(label)}</span>
      <span class="personal-deck-events">${eventCount(row.all.eventCount)}</span>
    </span>`;
  const heading = hasArchetypeProfile(name)
    ? `<a class="personal-deck-label" href="${esc(archetypeUrl(name, { direct: parent === name }))}">${content}</a>`
    : `<span class="personal-deck-label">${content}</span>`;
  const toggle = controls
    ? `<button type="button" class="deck-group-toggle" aria-label="${esc(name)} subcategories"
        aria-expanded="false" aria-controls="${controls}"></button>`
    : "";
  return `<tr${controls ? ' class="deck-group-row"' : ""}>
    <th scope="row"><div class="personal-deck-heading">${heading}${toggle}</div></th>
    ${rateCells(row.all)}${rateCells(row.recent, true)}
  </tr>`;
}

function deckGroup(row, index, images) {
  if (!row.variants) return `<tbody>${deckRow(row, images)}</tbody>`;
  const controls = `deck-variants-${index}`;
  return `<tbody>${deckRow(row, images, { controls })}</tbody>
    <tbody id="${controls}" class="deck-variants" aria-label="${esc(row.archetype)} subcategories" hidden>
      ${row.variants.map(child => deckRow(child, images, { parent: row.archetype })).join("")}
    </tbody>`;
}

// Delegate to the persistent section so switching players never stacks handlers.
export function bindDeckGroups(section) {
  section.addEventListener("click", event => {
    const button = event.target.closest(".deck-group-toggle");
    if (!button) return;
    const variants = section.querySelector(`#${button.getAttribute("aria-controls")}`);
    const expanded = variants.hidden;
    variants.hidden = !expanded;
    button.setAttribute("aria-expanded", String(expanded));
  });
}

export function renderDeckStats({ rows, from, to }, playerName, images = {}) {
  if (!rows.length) return "";
  return `<section class="personal-decks" aria-labelledby="personal-decks-heading">
    <h2 id="personal-decks-heading">Deck stats</h2>
    <div class="personal-decks-frame">
      <table class="personal-decks-table" aria-label="${esc(playerName)}'s stats by archetype">
        <colgroup><col class="deck-name-column"><col><col><col><col></colgroup>
        <thead>
          <tr>
            <th class="deck-heading" scope="col" rowspan="2">Archetype</th>
            <th class="deck-period" scope="colgroup" colspan="2">All events</th>
            <th class="deck-period recent-start" scope="colgroup" colspan="2" title="Last 30 days: ${esc(from)}–${esc(to)}">Last month</th>
          </tr>
          <tr>
            <th scope="col"><abbr title="Match win percentage">MW%</abbr></th>
            <th scope="col"><abbr title="Game win percentage">GW%</abbr></th>
            <th class="recent-start" scope="col"><abbr title="Match win percentage over the last 30 days">MW%</abbr></th>
            <th scope="col"><abbr title="Game win percentage over the last 30 days">GW%</abbr></th>
          </tr>
        </thead>
        ${rows.map((row, index) => deckGroup(row, index, images)).join("")}
      </table>
    </div>
  </section>`;
}
