const families = new Map([["4c Affinity", "Affinity"], ["Azorius Affinity", "Affinity"], ["Camel Squad", "White Aggro"], ["Cascade Tron", "Tron"], ["Dimir Affinity", "Affinity"], ["Eggs Tron", "Tron"], ["Esper Affinity", "Affinity"], ["Flicker Tron", "Tron"], ["Grixis Affinity", "Affinity"], ["Mono-Red Axe", "Red Deck Wins"], ["Mono-Red Rally", "Red Deck Wins"], ["Monster Tron", "Tron"], ["Persist Elves", "Elves"], ["Pinger Tron", "Tron"], ["Red Burn", "Red Deck Wins"], ["White Weenie", "White Aggro"]]);
const familyArt = {"Affinity": {"artist": "Jim Murray", "card": "Myr Enforcer", "source": "https://scryfall.com/card/mm2/224/myr-enforcer?utm_source=api", "url": "https://cards.scryfall.io/art_crop/front/d/f/dff51ae7-4b68-4770-915b-fb6bcf9ca1ed.jpg?1783938381"}, "Elves": {"artist": "Allen Williams", "card": "Quirion Ranger", "source": "https://scryfall.com/card/mh2/285/quirion-ranger?utm_source=api", "url": "https://cards.scryfall.io/art_crop/front/3/2/320fdf89-e158-41c5-b0bf-fee9dec36a75.jpg?1783926781"}, "Rainbow Elves": {"artist": "Brian Sn\u00f5ddy", "card": "Carrion Feeder", "source": "https://scryfall.com/card/scg/59/carrion-feeder?utm_source=api", "url": "https://cards.scryfall.io/art_crop/front/8/8/88042031-64af-4f84-85d5-95992b43aa6c.jpg?1783944881"}, "Red Deck Wins": {"artist": "Christopher Rush", "card": "Lightning Bolt", "source": "https://scryfall.com/card/lea/161/lightning-bolt?utm_source=api", "url": "https://cards.scryfall.io/art_crop/front/d/5/d573ef03-4730-45aa-93dd-e45ac1dbaf4a.jpg?1783948684"}, "Tron": {"artist": "Brian Sn\u00f5ddy", "card": "Urza's Tower", "source": "https://scryfall.com/card/cmm/1053/urzas-tower?utm_source=api", "url": "https://cards.scryfall.io/art_crop/front/1/e/1e9f09b3-dd2d-4ba9-a57e-4f3c1793f752.jpg?1783915371"}};
// Personal preview only. Staging supplies families and familyArt from the catalog.
import { loadLeagueData as loadData, loadDeckImages as loadArt } from "./ui.mjs";
export * from "./ui.mjs";

function previewEntry(entry) {
  // These two labels used to be their own subtype. Do not reclassify 5c Elves
  // or assume that a generic Elves report meant Rainbow Elves.
  if (entry.archetype === "Elves" && ["Rainbow Elves", "Rainbow Elves?"].includes(entry.deck)) {
    return { ...entry, archetype: "Rainbow Elves", parentArchetype: "Elves" };
  }
  const parentArchetype = families.get(entry.archetype);
  return parentArchetype ? { ...entry, parentArchetype } : entry;
}

// Opponents, pilots, and the linked profiles need the same classifications.
export async function loadLeagueData() {
  const data = await loadData();
  return { ...data, results: data.results.map(previewEntry) };
}

export async function loadDeckImages() {
  return { ...familyArt, ...await loadArt() };
}
