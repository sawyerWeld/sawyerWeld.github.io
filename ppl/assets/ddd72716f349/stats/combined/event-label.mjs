export function tournamentLabel(slot) {
  if (String(slot.eventId) === "12115056") return "Gamers’ Haunt $1K";
  return slot.eventTitle.includes("Win-a-Box") ? "Win-a-Box" : "";
}
