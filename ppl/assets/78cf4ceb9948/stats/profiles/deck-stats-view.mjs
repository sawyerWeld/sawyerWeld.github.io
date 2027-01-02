import { esc } from "../combined/format.mjs";
import { archetypeUrl, deckArt, hasArchetypeProfile } from "./archetype-links.mjs";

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
