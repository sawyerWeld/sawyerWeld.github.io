"""Render the champion's run from the same snapshot as the interactive report."""
import json
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "results.js").read_text().removeprefix("const eventData = ").removesuffix(";\n"))
seed = data["finishes"][0]
players = data["players"]
champion = players[seed-1]
path = []
for rr in data["matches"]:
    match = next(m for m in rr if seed in m["seeds"])
    seat = match["seeds"].index(seed)
    path.append((match["result"][seat], match, seat))

ink, muted, rule, blue = "#182231", "#536577", "#d9e1e7", "#2167ae"
plt.rcParams.update({"font.family":"DejaVu Sans", "font.size":12, "text.color":ink, "axes.labelcolor":muted})
fig = plt.figure(figsize=(10, 8.45), dpi=150, facecolor="#ffffff")
def label(x,y,t,size,**kw):
    fig.text(x,y,t,fontsize=size,va="top",**kw)
label(.065,.951,"4–5 December 2026 in Lucca, Italy",11,color=muted)
label(.065,.906,"Paupergeddon Winter 2026",26,weight="bold")
label(.065,.839,"Jakub Puzio won twelve straight with Altar Tron.",14)
art = fig.add_axes([.785,.81,.15,.145])
art.imshow(ImageOps.fit(Image.open(ROOT / "altar.webp"), (420,335)))
art.axis("off")
fig.add_artist(plt.Line2D([.065,.935],[.775,.775],transform=fig.transFigure,color=rule,lw=1))
label(.065,.746,"Puzio’s path through Swiss",17,weight="bold")
ax = fig.add_axes([.115,.355,.758,.287])
points = np.cumsum([{"W":3,"D":1,"L":0}[res] for res,_,_ in path[:14]])
rounds = np.arange(1,15)
minimum = [max(0, data["cuts"][0]-3*(8-r)) if r<=8 else data["cuts"][1]-3*(14-r) for r in rounds]
ax.axvline(8,color="#a5b2bd",ls=":",lw=1)
ax.plot(rounds, minimum, color="#9c6d42", lw=2.5, ls=(0,(3,3)),label="Points needed to stay alive", zorder=4)
ax.plot(rounds, points, color=blue,lw=2.4,marker="o",ms=4.7,mfc=blue,mec="white",mew=.65,label="Puzio’s match points",zorder=3)
ax.set(xlim=(.8,14.3),ylim=(-1.5,40.5),xticks=rounds,yticks=range(0,37,6))
ax.grid(axis="y",color=rule,lw=.7)
ax.spines[["top","right","left"]].set_visible(False)
ax.spines["bottom"].set_color(rule)
ax.tick_params(length=0,labelsize=10,colors=muted,pad=5)
ax.set_xlabel("Swiss round",fontsize=10,labelpad=7)
ax.legend(loc="lower right",bbox_to_anchor=(1.03,.01),fontsize=9,frameon=False)
ax.annotate("3–2",xy=(5,points[4]),xytext=(5,15),ha="center",fontsize=11,weight="bold",arrowprops=dict(arrowstyle="-",color=muted,shrinkA=1,shrinkB=3))
ax.annotate("Day 2 at 18",xy=(8,18),xytext=(7.85,26.7),ha="right",fontsize=11,weight="bold",arrowprops=dict(arrowstyle="-",color=muted,shrinkA=1,shrinkB=4))
ax.annotate("36 points",xy=(14,36),xytext=(14,39),ha="center",fontsize=11,weight="bold",color=blue)
ax.annotate("34",xy=(14,34),xytext=(14.24,31.8),ha="left",fontsize=10,color="#86613f")
label(.065,.272,"18 points qualified 165 players for Day 2. Three finished Swiss at 34 points",11,color=muted)
label(.065,.246,"for the last playoff seat. Puzio finished sixth at 12–2.",11,color=muted)
fig.add_artist(plt.Line2D([.065,.935],[.207,.207],transform=fig.transFigure,color=rule,lw=1))
for index,(rnd,x) in enumerate(zip(["Quarterfinal","Semifinal","Final"],[.065,.375,.684])):
    _,m,seat=path[14+index]
    p=players[m["seeds"][1-seat]-1]
    label(x,.181,rnd,10,color=muted)
    label(x,.154,p["group"],15,weight="bold")
    label(x,.118,f'{p["name"]}   {m["games"][seat]}–{m["games"][1-seat]}',10)
label(.065,.054,"Melee standings and Paupergeddon decklists",8.5,color=muted)
label(.935,.054,"Ashnod’s Altar art by Greg Staples © Wizards of the Coast",7.5,ha="right",color=muted)
fig.savefig(ROOT / "champions-run.png",facecolor="white")
