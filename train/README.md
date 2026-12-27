# Training and measuring

These are the scripts behind the numbers in the README and on the "Accuracy" tab. They are published so that the method can be checked. The training texts are not included (see [DATA.md](../DATA.md)), so the scripts will not run as they are. `raw/` stands for the folder with the downloaded sources and `data/` for intermediate results. Names and comments in the scripts are mostly Turkish.

## Order

| Step | Scripts |
|---|---|
| Collect texts | `build.py`, `pick.py`, `extra*.py`, `docs.py`, `docs3.py`; `tasks*.py` and `gen3.py` prepare and collect the paragraphs that Claude wrote |
| Shrink the network | `vocab_used.py`, `trim_tok.py` (vocabulary), `build_model.py` (layers, 8 bits), `yama.py` (token-level output), `pack_model.py` (parts for the page) |
| Compute features | `embed_ov.py`, `belirtec.py`, `cumle_cikar.py` |
| Paragraph layer | `core.py` (sources and folds), `final.py` |
| Section marks | `bolum.py`, `bol4.py` |
| Sentence layer and percentage | `cumle_girdi.py`, `cumle.py` |
| Decision rules | `kural.py`, the same rules as in `app/engine.js` |
| Comparisons | `kiyas.py` (GPTZero and ZeroGPT on the same abstracts), `sinav7.py` (test-only benchmarks), `base_model.py` (the original network without the added layer), `wiki_old.py` (Turkish Wikipedia from before ChatGPT) |
| Checks | `parity.py` (browser against full precision), `ortak.py` (shared text between training and test), `kal.py`, `glitch.py` |

## How the measurements work

- **New source.** The score of a text comes from a layer that has never seen the collection the text is from, in any language. Sibling collections made with the same prompts are always left out together. The threshold is also set without the human texts of that collection.
- **Familiar text.** Five folds by document. The collection is known, the document is not.
- **Unknown AI family.** All texts by one family, for example Claude, are left out in all three languages.
- **Real articles.** Complete articles from before ChatGPT are read from start to finish, exactly as the page does it. They are not used for training. Articles that share text with the training set are removed.
- **Test-only sets** are never used for training or for choosing settings.
- **What is left out.** AI texts by GPT-3.5 and other models of its time are used for training but not counted in the share of AI text found (`MODERN` in `final.py`).

## Test sets

The scripts read these files. Some were put together with one-off scripts that are not included, so here is what they contain.

| File | Contents |
|---|---|
| `docs4.json` | The 319 complete articles from before ChatGPT (set `main` in [articles.csv](articles.csv)) and 36 from 2024 and later, drawn at random (`docs3.py`; the computer science papers in the same way). Articles that share text with the training set were removed (`ortak.py`) |
| `kal.json`, `kal_en.json` | The 566 documents of the set `other` in [articles.csv](articles.csv) (`kal.py`) |
| `taze.json` | Abstracts from DergiPark up to 2025 with at least 60 words, and paragraphs from German open-access books, journals and Wikiversity. At most 2% of their eight-word sequences occur in the training texts |
| `bag.json` | 40 paragraphs by Claude Opus 5.6, written to other prompts than the training texts |
| `bench4.json` | All 312 English and German texts of the WasItAIGenerated benchmark whose wording is public and for which it gives verdicts by GPTZero, Pangram and ZeroGPT |
| `wiki_eski.json` | 290 paragraphs of Turkish Wikipedia from `google/wiki40b` (`wiki_old.py`) |

## Rebuilding

After changing the layers, measure the offset between the browser and full precision (`parity.py`), score the known texts of the self-test again (`tests/testler.sh`), and write the report with `final.py rapor`. It fills `app/model.json` and the tables in the two README files.
