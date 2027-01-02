// Shared by the server-rendered player page and the browser.
export function archetypeUrl(name, { direct = false } = {}) {
  const params = new URLSearchParams({ archetype: name });
  if (direct) params.set("scope", "direct");
  return `/ppl/archetype.html?${params}`;
}

export function hasArchetypeProfile(name) {
  return Boolean(name && !/^(?:unknown|\?+|—|-)$/i.test(name.trim()));
}
