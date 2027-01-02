import { esc } from "../combined/format.mjs";

// Shared by the server-rendered player page and the browser.
export function archetypeUrl(name, { direct = false } = {}) {
  const params = new URLSearchParams({ archetype: name });
  if (direct) params.set("scope", "direct");
  return `/ppl/archetype.html?${params}`;
}

export function hasArchetypeProfile(name) {
  return Boolean(name && !/^(?:unknown|\?+|—|-)$/i.test(name.trim()));
}

export function deckArt(images, name, className = "personal-deck-art") {
  const image = Object.hasOwn(images, name) ? images[name] : null;
  if (!image?.url?.startsWith("https://")) {
    return `<svg class="${esc(className)} deck-art-fallback" aria-hidden="true" viewBox="0 0 32 26"
        fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round">
      <path d="M11 20 7 19l4-14 7 2"/><rect x="13" y="8" width="11" height="14" rx="1.5"/>
      <path d="M16 12h5m-5 3h5"/>
    </svg>`;
  }
  return `<img class="${esc(className)}" src="${esc(image.url)}" alt="" loading="lazy"
    title="${esc(image.card)} · ${esc(image.artist)}" width="44" height="34">`;
}
