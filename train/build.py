"""First collection of texts: DergiPark abstracts, Bilkent essays, CHEAT, FAID, Pratama, PeerRead, vernsy and M4 -> data/base.json. The sources are listed in DATA.md."""

import json, csv, re, random, glob, collections, sys, hashlib, ast

csv.field_size_limit(10**9)
R = "raw/repos/"
random.seed(7)
out = []


def add(lang, label, gen, src, genre, group, text, yr=None):
    if not text:
        return
    t = re.sub(r"\s+", " ", text).strip()
    n = len(t.split())
    if n < 50:
        return
    out.append(dict(lang=lang, label=label, gen=gen, src=src, genre=genre, group=f"{src}:{group}", text=t, n=n))


# TR/EN DergiPark
for f, l in (("TRAll.txt", "tr"), ("EnAll.txt", "en")):
    for i, line in enumerate(csv.reader(open(R + "humakilicunlu_DergiParkEn/" + f, encoding="utf-8"), delimiter="\t")):
        if len(line) >= 3:
            add(l, "human", "human", "dergipark_" + l, "abstract", line[0], line[2])
# TR Ahmet
for p in glob.glob(R + "Ahmet-45_AI-detect/data/ai/*.txt"):
    b = p.split("/")[-1]
    add("tr", "ai", b.split("_")[0] + "-2026", "iz", "general", b, open(p, encoding="utf-8").read())
# TR Bilkent student essays 2014-17
rows = list(
    csv.DictReader(open(R + "selimfirat_bilkent-turkish-writings-dataset/versions/v2/texts.csv", encoding="utf-8"))
)
random.shuffle(rows)
for i, r in enumerate(rows[:3000]):
    w = re.sub(r"\s+", " ", r["text"]).split()
    if len(w) < 260:
        continue
    s = 60
    seg = " ".join(w[s : s + 190])
    m = re.search(r"[.!?] ", seg)
    seg = seg[m.end() :] if m else seg
    k = max(seg.rfind(". "), seg.rfind("? "))
    add("tr", "human", "human", "bilkent", "student", i, seg[: k + 1])
# EN CHEAT
C = R + "botianzhe_CHEAT/data/ieee-"
for f, lab, g in (
    ("init", "human", "human"),
    ("chatgpt-generation", "ai", "chatgpt-3.5"),
    ("chatgpt-polish", "mixed", "chatgpt-3.5-polish"),
    ("chatgpt-fusion", "mixed", "chatgpt-3.5-fusion"),
):
    for l in open(C + f + ".jsonl"):
        r = json.loads(l)
        add("en", lab, g, "cheat", "abstract", r["id"], r["abstract"])
# EN FAID
VI = re.compile("[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]", re.I)
for g in (
    "human",
    "gpt",
    "gemini",
    "deepseek",
    "llama",
    "human---gpt",
    "human---gemini",
    "human---deepseek",
    "human---llama",
):
    for sp in ("train", "valid", "test"):
        for i, l in enumerate(open(f"{R}mbzuai-nlp_FAID/data/FAIDSet/{g}-text/{sp}.jsonl")):
            t = json.loads(l)["text"]
            if len(VI.findall(t)) > 3:
                continue
            lab = "human" if g == "human" else "mixed" if "---" in g else "ai"
            add("en", lab, g, "faid", "abstract", f"{g}{sp}{i}", t)
# EN ahmadr (test only)
for r in csv.DictReader(open(R + "ahmadrpratama_ai-text-detection-bias/abstracts.csv", encoding="utf-8-sig")):
    if not r["Status"]:
        continue
    add("en", "human", "human-" + r["Status"], "pratama", "abstract", r["No"], r["Abstract"])
    add("en", "ai", "chatgpt-o1", "pratama", "abstract", r["No"], r["AI-Generated ChatGPT"])
    add("en", "ai", "gemini-2.0-pro", "pratama", "abstract", r["No"], r["AI-Generated Gemini"])
    add("en", "mixed", "chatgpt-o1-polish", "pratama", "abstract", r["No"], r["AI-Assisted ChatGPT"])
    add("en", "mixed", "gemini-2-polish", "pratama", "abstract", r["No"], r["AI-Assisted Gemini"])
# EN PeerRead body text 2007-2017
fs = sorted(
    glob.glob(R + "allenai_PeerRead/data/arxiv.*/*/parsed_pdfs/*.json")
    + glob.glob(R + "allenai_PeerRead/data/iclr_2017/*/parsed_pdfs/*.json")
    + glob.glob(R + "allenai_PeerRead/data/conll_2016/*/parsed_pdfs/*.json")
)
random.shuffle(fs)
for p in fs[:3500]:
    try:
        m = json.load(open(p))["metadata"]
    except Exception:
        continue
    S = [s for s in (m.get("sections") or []) if s.get("text") and len(s["text"].split()) > 150]
    for s in random.sample(S, min(4, len(S))):
        x = [a + "." for a in re.sub(r"(\w)-\n(\w)", r"\1\2", s["text"]).replace("\n", " ").split(". ")]
        if len(x) < 8:
            continue
        k = random.randrange(0, len(x) - 6)
        seg = ""
        j = k
        while j < len(x) and len(seg.split()) < random.randint(80, 200):
            seg += " " + x[j]
            j += 1
        if sum(c.isalpha() or c == " " for c in seg) / max(1, len(seg)) < 0.88:
            continue
        add("en", "human", "human", "peerread", "body", p.split("/")[-1], seg)


# DE vernsy
def tsv(p):
    for r in csv.reader(open(p, encoding="utf-8"), delimiter="\t"):
        yield r


V = R + "vernsy_generated_text_detector/data/"
for f in ("hw", "mg_llama", "mg_mixed"):
    fn = {
        "hw": "veronika_hw_with_origin_and_genre.tsv",
        "mg_llama": "veronika_mg_with_origin_and_genre_llama.tsv",
        "mg_mixed": "veronika_mg_with_origin_and_genre_mixed.tsv",
    }[f]
    for i, l in enumerate(open(V + "i_traindata_combined_and_labeled/output/" + fn, encoding="utf-8")):
        l = l.rstrip("\n").strip('"')
        p = re.split(r"\\t|\t", l)
        if len(p) < 3:
            continue
        t, o, g = "\t".join(p[:-2]), p[-2].strip(), p[-1].strip().strip('"')
        if f == "hw":
            add("de", "human", "human", "vernsy_" + g, "academic" if "springer" in g else g, i, t)
        else:
            add("de", "ai", o, "vernsy_" + g, "academic" if "springer" in g else g, f"{f}{i}", t)
for l in open(R + "mbzuai-nlp_M4/data/germanwikipedia_chatgpt.jsonl"):
    r = json.loads(l)
    add("de", "human", "human", "m4_dewiki", "wiki", r["source_ID"], r["human_text"])
    add("de", "ai", "gpt-3.5", "m4_dewiki", "wiki", r["source_ID"], r["machine_text"])
seen = set()
o2 = []
for r in out:
    h = hashlib.md5(r["text"].lower().encode()).hexdigest()
    if h in seen:
        continue
    seen.add(h)
    o2.append(r)
json.dump(o2, open("data/base.json", "w"), ensure_ascii=False)
c = collections.Counter((r["lang"], r["label"], r["src"], r["gen"]) for r in o2)
for k, v in sorted(c.items()):
    print(v, k)
