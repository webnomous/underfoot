"""Build the small four-head arranger. Local, deterministic corpus, no prompts logged.

Python 3.12 and numpy 2.3.5. Run from any directory. This is a narrow intent
classifier with a constrained OpenUI decoder in src/arranger.mjs, not an LLM.
Combinations are drawn independently. Blank heads mean keep the current value.
"""
from pathlib import Path
import json, re
import numpy as np

routes = {
    "voice": {
        "Brass": "brass|brassy|shiny metal|bright bells|bell|chime|chimes|brass comb|sparkle|music box|classic|bright|tines|metallic|music-box|sparkling|tinny|tiny bells|steel|bell tones",
        "Cedar": "warm|wooden|wood|cedar|hollow|marimba|mellow|dry|muffled|muted|kalimba|xylophone|walnut|woody|bamboo|wood blocks|woodwind|short plucks|warm wood|soft wood",
        "Glass": "glass|glassy|crystal|crystalline|water|droplets|raindrops|rain|ice|icy|snow|frozen|water drops|shimmer|shimmering|sunlight|raining|liquid|mist|drops|ocean|waves",
    },
    "order": {
        "Calendar": "by date|time order|chronological|in sequence|original timeline|month|calendar|through june|as they happened|time|on a clock|in order of time|daily|chronologically|day after day|by time|date order|oldest first",
        "Meridian": "west to east|across the island|sweep east|eastward|west first|west coast first|west east|travel east|from the west|across hawaii|cross the island|scan across|move east|play west through east|travel west to east|follow the coast|go east",
        "Descent": "shallow to deep|dive|dive down|descending|sink|from the surface|surface first|descend|deepest last|shallow first|a descent|shallowest first|go underground|go down|start at the surface|plunge|shallow down to deep|go deeper",
    },
    "pitch": {
        "Depth": "depth sets pitch|depth|deeper is lower|deep bass|use depth for pitch|tune by depth|deeper lower|deeper notes lower|map depth|depth controls pitch|low notes for deep events|deep ones play low|by depth|deeper quakes sound lower|let depth set the notes",
        "Longitude": "longitude|longitude makes the tune|tune by longitude|east is higher|higher in the east|eastern ones higher|farther east higher|eastern notes high|east is high|longitude sets pitch|raise eastern notes|map longitude|pitch by longitude|higher notes in the east|raise pitch toward the east",
        "Magnitude": "magnitude|strength|big events high|tune by magnitude|stronger quakes higher|larger higher|size|stronger higher|bigger ones play higher|by power|big quakes higher|stronger notes higher|louder higher|intensity|strength sets pitch|let size set the pitch|the bigger the higher",
    },
    "pace": {
        "Drift": "slow|slowly|lullaby|sleepy|calm|gentle|relaxed|slower|soft|quiet|slow motion|largo|drift|night|softly|hush|gently|lazy|still|rest|dreamy|dream|unhurried|very slow|soothing|tender|peaceful|sleep|bedtime|80",
        "Walk": "walking|medium|normal speed|default pace|steady|walk|regular|120|walking pace|moderate|even|ordinary|constant|evenly|medium tempo|middle speed|even pace|stride|at a walk",
        "Sprint": "fast|quick|sprint|quickly|racing|race|dance|run|rush|faster|speed up|brisk|speedy|storm|energetic|excited|upbeat|presto|lively|happy|up tempo|double time|rapid|hurry|bounce|bouncy|168|swift|briskly",
    },
}
common = set("a an as at by for from in is let make map of the they then this to use with and on through it or me ones quakes events sound play notes for tune more like some my out i you it them do can want go a".split())
def tokens(s):
    t = re.findall(r"[a-z]+|[0-9]+",s.lower())
    return {x for x in t if x not in common} | {a+" "+b for a,b in zip(t,t[1:])}

rand = np.random.default_rng(1823)
options = [["Hold",*choices] for choices in routes.values()]
texts = [[[""]]+[items.split("|") for items in choices.values()] for choices in routes.values()]
words = sorted(set().union(*(tokens(s) for head in texts for choices in head for s in choices)))
ids = {s:i for i,s in enumerate(words)}

def pick(n):
    y=rand.integers(0,4,(n,4))
    y[rand.random(y.shape)<.27]=0
    x=np.zeros((n,len(words)))
    for i,entries in enumerate(y):
        chunks=[rand.choice(texts[h][j]) for h,j in enumerate(entries) if j]
        rand.shuffle(chunks)
        for term in tokens(" ".join(chunks)):
            if term in ids: x[i,ids[term]]=1
    return x,y

def predict(x):
    z=np.tanh(x@W+b)
    t=(z@V+c).reshape(-1,4,4)
    exp=np.exp(t-t.max(axis=-1,keepdims=True))
    return z,exp/exp.sum(axis=-1,keepdims=True)

h=32
W=rand.normal(0,.12,(len(words),h))
V=rand.normal(0,.12,(h,16))
b=np.zeros(h)
c=np.zeros(16)
weights=[W,b,V,c]
first=[np.zeros_like(p) for p in weights]
second=[np.zeros_like(p) for p in weights]
X,Y=pick(10000)
for step in range(1,651):
    take=rand.integers(0,len(X),96)
    x=X[take]
    z,prob=predict(x)
    d=(prob-np.eye(4)[Y[take]]).reshape(-1,16)/len(take)
    dz=(d@V.T)*(1-z*z)
    for i,(param,g) in enumerate(zip(weights,[x.T@dz,dz.sum(0),z.T@d,d.sum(0)])):
        first[i]=.9*first[i]+.1*g
        second[i]=.999*second[i]+.001*g*g
        param-=.015*(first[i]/(1-.9**step))/(np.sqrt(second[i]/(1-.999**step))+1e-8)
X,Y=pick(500)
matches=(predict(X)[1].argmax(-1)==Y)
print("Held-out combinations of training phrases, 4/4 slots", int(matches.all(axis=1).sum()),"/ 500")
packed=[]
for w in weights:
    factor=np.abs(w).max()/126
    packed.append({"scale":float(factor),"bytes":np.round(w/factor).astype(int).flatten().tolist()})
destination=Path(__file__).resolve().parent.parent/"data"/"arranger.json"
model=dict(terms=words,labels=dict(zip(routes,options)),width=h,layers=packed)
destination.write_text(json.dumps(model,separators=(",",":"))+"\n")
print(len(words),"terms,",sum(w.size for w in weights),"parameters")
