"""Rebuild the Winter 2026 recap. Pass a directory for the public source cache."""
import argparse
import csv
import html
import io
import json
import re
import subprocess
import sys
import unicodedata
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import parse_qsl, quote, urlencode

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent / "paupergenesis2026" / "scripts"))
from build_data import standings_form

EVENT = "https://melee.gg/Tournament/View/494986"
OFFICIAL = "https://paupergeddon.com/Stats/Paupergeddon_1226/"
DAY_ONE_CUT = 18


def cached(path, url, form=None):
    if not path.exists():
        args = ["curl", "-fsSL", "--retry", "3", "--max-time", "60", url]
        if form:
            args += ["-H", f"Referer: {EVENT}", "-H", "X-Requested-With: XMLHttpRequest",
                     "--data", urlencode(form)]
        data = subprocess.check_output(args)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    return path.read_bytes()


def table(cache, name, url, form, primary_key):
    file = cache / (name + "-all.json")
    if file.exists():
        return json.loads(file.read_bytes())
    rows = []
    while True:
        form.update(start=len(rows), length=500)
        page = json.loads(cached(cache / f"{name}-{len(rows)}.json", url, form))
        if not page["data"] and len(rows) < page["recordsTotal"]:
            raise ValueError(f"Incomplete Melee page for {name}")
        rows.extend(page["data"])
        if len(rows) >= page["recordsTotal"]:
            break
    assert len({r[primary_key] for r in rows}) == len(rows) == page["recordsTotal"]
    file.write_text(json.dumps(rows, ensure_ascii=False))
    return rows


def norm(name):
    return unicodedata.normalize("NFKC", html.unescape(name)).casefold().replace("’", "'").strip().split(" // ")[0]


def signature(boards):
    return tuple(sorted((section, norm(name), quantity) for section, board in boards.items()
                        for name, quantity in board.items()))


def archive_groups(cache):
    data = cached(cache / "official-decks.zip", OFFICIAL + quote("Paupergeddon Eternal2026 - Decklists - Day1.zip.zip"))
    groups = {}
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for path in archive.namelist():
            if not path.endswith(".csv"):
                continue
            boards = {"main": {}, "side": {}}
            rows = csv.DictReader(io.StringIO(archive.read(path).decode("utf-8-sig")))
            for row in rows:
                section = {"mainboard": "main", "sideboard": "side"}[row["section"]]
                boards[section][row["card_name"]] = int(row["quantity"])
            key = signature(boards)
            group = path.split("/")[1].replace("_", " ")
            assert groups.setdefault(key, group) == group
    return groups


def deck(cache, deck_id):
    page = cached(cache / "decks" / (deck_id + ".html"), "https://melee.gg/Decklist/View/" + deck_id).decode()
    boards = {"main": {}, "side": {}}
    types = {}
    parts = re.split(r'<div class="decklist-category-title">([^<]+)</div>', page)
    for heading, section in zip(parts[1::2], parts[2::2]):
        kind = heading.split(" (")[0]
        side = kind == "Sideboard"
        for qty, raw in re.findall(r'class="decklist-record-quantity">(\d+)</span>\s*<[^>]+class="decklist-record-name"[^>]*>([^<]+)<', section):
            name = html.unescape(raw)
            boards["side" if side else "main"][name] = int(qty)
            if not side:
                types[name] = kind
    return boards, types


def build(cache):
    page = cached(cache / "event.html", EVENT).decode()
    rounds = re.findall(r'round-selector" data-id="(\d+)" data-name="([^"]+)" data-is-completed="True"', page)
    assert [r[1] for r in rounds] == [f"Round {i}" for i in range(1, 15)] + ["Quarterfinals", "Semifinals", "Finals"]
    swiss, matches = [], []
    for i, (rid, _) in enumerate(rounds, 1):
        if i <= 14:
            rows = table(cache, f"s{i}", "https://melee.gg/Standing/GetRoundStandings",
                         dict(parse_qsl(standings_form(rid))), "TeamId")
            swiss.append({row["TeamId"]: row for row in rows})
        matches.append(table(cache, f"m{i}", "https://melee.gg/Match/GetRoundMatches/" + rid, {"draw": 1}, "Guid"))

    last = sorted(swiss[-1].values(), key=lambda r: r["Rank"])
    ranks = {r["TeamId"]: r["Rank"] for r in last}
    assert list(ranks.values()) == list(range(1, len(last) + 1))
    pairs = [{c["TeamId"] for m in rr for c in m["Competitors"]} for rr in matches]
    assert set(ranks) == pairs[0]
    qualified = {k for k in pairs[7] if swiss[7][k]["Points"] >= DAY_ONE_CUT}
    assert pairs[8] <= qualified
    top = {ranks[k] for k in pairs[14]}
    assert top == set(range(1, 9))
    cutoff = last[7]["Points"]
    groups = archive_groups(cache)
    top_page = cached(cache / "top.html", OFFICIAL + "Paupergeddon_Eternal2026_Top64.html").decode()
    top_info = [html.unescape(t).split(". ", 1)[1].rsplit(" - ", 1) for t in re.findall(r"<h2>([^<]+)</h2>", top_page)]
    assert len(top_info) == 64
    # The organizer lists elimination finishes, then orders ties by Swiss seed.
    winners = [ranks[c["TeamId"]] for m in matches[16] for c in sorted(m["Competitors"], key=lambda c: -c["GameWinsAndGameByes"])]
    final_order = winners + sorted({ranks[k] for k in pairs[15]} - set(winners)) + sorted(top - {ranks[k] for k in pairs[15]})
    published = dict(zip(final_order + list(range(9, 65)), top_info))
    deck_ids = [d["DecklistId"] for r in last for d in r["Decklists"]]
    with ThreadPoolExecutor(max_workers=4) as pool:
        decks = dict(zip(deck_ids, pool.map(lambda k: deck(cache, k), deck_ids)))

    card_types, players = {}, []
    for r in last:
        seed, team = r["Rank"], r["TeamId"]
        entry = next(iter(r["Decklists"]), {})
        key, submitted = entry.get("DecklistId"), entry.get("DecklistName")
        boards, types = decks.get(key, ({"main": {}, "side": {}}, {}))
        assert not boards["main"] or (sum(boards["main"].values()) >= 60 and sum(boards["side"].values()) <= 15)
        card_types.update(types)
        group = groups.get(signature(boards))
        if group == "Gates Soup" and submitted == "Sultai Turbofog":
            group = "Sultai Fog"
        if seed in published:
            group, name = published[seed]
        else:
            name = r["Team"]["Players"][0]["DisplayName"]
        assert group or not boards["main"], (seed, submitted)
        player = dict(seed=seed, name=name, group=group or "Unreported", record=r["MatchRecord"],
                      points=r["Points"], omw=r["OpponentMatchWinPercentage"], deck=key if boards["main"] else None,
                      submitted=submitted, **boards)
        players.append(player)

    # Standings include dropped players. Membership requires an actual pairing in that round.
    survivors = [sorted(ranks.values())]
    for n, rnd in enumerate(swiss, 1):
        target, end = (DAY_ONE_CUT, 8) if n <= 8 else (cutoff, 14)
        survivors.append(sorted(ranks[k] for k in pairs[n-1] if rnd[k]["Points"] + 3 * (end-n) >= target))
    assert all(set(b) <= set(a) for a, b in zip(survivors, survivors[1:]))
    assert set(survivors[8]) == {ranks[k] for k in qualified}
    assert top <= set(survivors[14])
    paths = []
    for n, rr in enumerate(matches):
        stage = []
        for match in rr:
            assert match["HasResult"] and not match["GhostMatch"]
            ids = [c["TeamId"] for c in match["Competitors"]]
            games = [c["GameWinsAndGameByes"] or 0 for c in match["Competitors"]]
            if n < 14:
                earned = [swiss[n][k]["Points"] - (swiss[n-1][k]["Points"] if n else 0) for k in ids]
                assert sorted(earned) in ([0,3], [1,1], [0], [3])
                result = "".join({3: "W", 1: "D", 0: "L"}[val] for val in earned)
            else:
                assert len(ids) == 2 and games[0] != games[1]
                result = "WL" if games[0] > games[1] else "LW"
            stage.append(dict(seeds=[ranks[k] for k in ids], games=games, draws=match["GameDraws"] or 0, result=result))
        paths.append(stage)
    return dict(players=players, cardTypes=card_types, survival=survivors, day2=sorted(ranks[k] for k in pairs[8]),
                cuts=[DAY_ONE_CUT, cutoff], finishes=final_order, matches=paths)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    data = build(parser.parse_args().cache)
    # A script tag also works when a reader opens the report directly from disk.
    (ROOT / "results.js").write_text("const eventData = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c") + ";\n")
