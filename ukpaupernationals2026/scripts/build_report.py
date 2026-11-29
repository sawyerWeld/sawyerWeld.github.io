"""Rebuild this event from Melee's public standings, pairings and decklists."""
import argparse
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / "paupergenesis2026" / "scripts"))
from build_data import curl, fetch_deck, standings_form

EVENT = "https://melee.gg/Tournament/View/439161"
ALIASES = {
    "Mono-Red Madness Burn": "Mono-Red Madness", "Mono-Red Burn": "Mono-Red Madness",
    "Mono-Red Red Deck Wins": "Mono-Red Rally", "Mono-Red Aggro": "Mono-Red Rally",
    "Mono-Blue Delver": "Mono-Blue Terror", "Golgari Spy Combo": "Golgari Spy",
    "Mono-White White Weenie": "White Weenie", "Boros Inside Out Combo": "Boros Tribe",
    "Temur Monster Tron": "Monster Tron", "Selesnya Bogles": "Bogles",
    "W-U-R-G Flicker Tron": "Flicker Tron", "W-U-R-G Ephemerate Tron": "Flicker Tron",
    "U-B-R-G Walls Combo": "Walls Combo", "W-U-B-R-G Walls Combo": "Walls Combo",
    "W-U-B-R Affinity": "Four-Color Affinity", "W-U-B-R-G Gates Soup": "Five-Color Gates",
    "W-U-R-G Slivers": "Four-Color Slivers", "U-B-R-G Tron": "Four-Color Tron",
    "Naya Gates Soup": "Naya Gates", "Azorius Cawgate": "Azorius Caw-Gates",
}

def table(cache, name, url, form):
    path = cache / name
    if not path.exists():
        path.write_bytes(curl(url, "--retry", "2", "-H", f"Referer: {EVENT}",
                              "-H", "X-Requested-With: XMLHttpRequest", "--data", form))
    payload = json.loads(path.read_bytes())
    assert len(payload["data"]) == payload["recordsTotal"], name
    return payload["data"]

def build(cache):
    cache.mkdir(parents=True, exist_ok=True)
    page = curl(EVENT).decode()
    rounds = re.findall(r'class="btn btn-gray round-selector" data-id="(\d+)" data-name="([^"]+)" data-is-completed="True"', page)
    assert [name for _, name in rounds] == [f"Round {i}" for i in range(1,9)] + ["Quarterfinals", "Semifinals", "Finals"]
    standings = [table(cache, f"s{i}.json", "https://melee.gg/Standing/GetRoundStandings", standings_form(rid))
                 for i, (rid, _) in enumerate(rounds[:8], 1)]
    matches = [table(cache, f"m{i}.json", f"https://melee.gg/Match/GetRoundMatches/{rid}", "draw=1&start=0&length=400")
               for i, (rid, _) in enumerate(rounds, 1)]
    final_swiss = sorted(standings[-1], key=lambda row: row["Rank"])
    rank = {row["TeamId"]: row["Rank"] for row in final_swiss}
    overrides = json.loads((ROOT / "scripts/archetype-overrides.json").read_text())
    ids = [row["Decklists"][0]["DecklistId"] for row in final_swiss if row["Decklists"]]
    assert set(overrides) <= set(ids)
    with ThreadPoolExecutor(max_workers=4) as pool:
        decks = dict(zip(ids, pool.map(lambda key: fetch_deck(key, cache, False), ids)))
    players = []
    for row in final_swiss:
        deck = next(iter(row["Decklists"]), {})
        key, label = deck.get("DecklistId"), deck.get("DecklistName")
        boards = decks.get(key, {})
        cards = {board: {c["name"]: c["quantity"] for c in values} for board, values in boards.items()}
        if key:
            assert sum(cards["main"].values()) >= 60 and sum(cards["side"].values()) <= 15
        players.append(dict(seed=row["Rank"], name=row["Team"]["Players"][0]["DisplayName"],
                            group=overrides.get(key, ALIASES.get(label, label)) or "Unreported",
                            submitted=label, deck=key, record=row["MatchRecord"], **cards))
    stages = [sorted(rank.values())]
    for number, rows in enumerate(standings, 1):
        stages.append([rank[r["TeamId"]] for r in rows if r["MatchCount"] == number
                       and 3 * r["MatchLosses"] + 2 * r["MatchDraws"] <= 5])
    paths = []
    for rows in matches:
        result = []
        for m in rows:
            assert m["HasResult"] and not m["GhostMatch"]
            result.append(dict(seeds=[rank[c["TeamId"]] for c in m["Competitors"]],
                               games=[c["GameWinsAndGameByes"] for c in m["Competitors"]],
                               result=m["ResultString"]))
        paths.append(result)
    assert set(stages[-1]) == {seed for m in paths[8] for seed in m["seeds"]}
    return dict(players=players, contenders=stages, rounds=paths)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path, help="Directory for downloaded Melee pages")
    report = build(parser.parse_args().cache)
    (ROOT / "report.json").write_text(json.dumps(report, ensure_ascii=False, separators=(",", ":")) + "\n")
