# Local AI Detector

Estimates how much of a text is AI-written and marks the paragraphs and sentences that look AI-written. It runs entirely in your browser, so your text never leaves your computer. For English, Turkish and German.

**[Open the tool](https://yalinmertdurmaz.github.io/local-ai-detector/)** · [Türkçe açıklama](README.tr.md)

![The result page: a percentage at the top, a map of the document, and the text with AI-written sentences marked](assets/screenshot.png)

- **Private.** Everything is computed in the browser. The page connects to no address but its own.
- **Made for academic texts.** It reads PDF, Word and TXT, including theses with more than 50 pages, and leaves out references, footnotes, tables and equations.
- **Shows where, not only how much.** Each paragraph gets a verdict together with the error rate measured for that language and length. Paragraphs in a row that look AI-written are marked as a section.
- **Adjusts to your own style.** Add papers you wrote before ChatGPT. If the tool often gets your writing wrong, it raises its threshold for you.
- **Helps with the paperwork.** It drafts a statement on AI use for journals, and a letter for the day your own text gets flagged.

The first check downloads a model of 218 MB, which the browser keeps.

> **A result is not proof.** The tool marks some human text by mistake and misses some AI text. Please do not use it as the only evidence against anyone. Drafts, version history and a conversation say more.

## How accurate is it?

<!--TABLO-->
| | English | Turkish | German |
|---|---|---|---|
| Human paragraphs marked by mistake, in complete articles from before ChatGPT | 2.0% and 0.5% | 2.0% | 2.6% |
| The same in other documents that played no part in choosing the thresholds | 8.3% and 0.2% | 2.6% | 3.5% |
| Human paragraphs marked by mistake, average over sources the tool has never seen | 4.4% | 4.5% | 4.4% |
| AI paragraphs found, familiar kind of text | 94% | 92% | 93% |
| AI paragraphs found, source never seen | 92% | 77% | 87% |
| AI paragraphs found when five stand in a row, source never seen (simulation) | 96% | 89% | 93% |

The first row was measured on 319 articles read from start to finish, none of them used for training: 68 computer science papers and 107 articles in journals from Türkiye for English, 104 for Turkish and 40 for German. In 9 of the 319 articles, a whole section was marked by mistake. The thresholds were chosen with these articles in view, so the second row is the stricter test: 108 computer science papers from a collection the tool had never seen and 148 journal articles for English, 150 documents for Turkish and 160 for German.

“Never seen” refers to the two layers trained for this project. The network underneath is an AI detector itself, and its authors do not name the sources it was trained on. It may know some of these texts.

**Where it is weak**

- **Turkish by recent Gemini models.** Without such texts in its training data, the tool finds 50% of the paragraphs.
- **Models it does not know.** Without texts by Claude in the training data, it finds 44% of Claude's academic paragraphs in Turkish. A new model can behave like this.
- **Text that is not academic.** It wrongly marks 47% of American college application essays, 27% of paragraphs from the German newspaper taz and 11% of those from Turkish Wikipedia.
- **English by non-native writers.** It wrongly marks 13% of TOEFL essays.
- **Human text polished with AI.** Between 22% and 82% of such English texts are marked as a whole, depending on the collection. Counting partial marks, it was 96% in one of them.
- **Short texts.** A verdict needs at least 60 words of running text. Shorter paragraphs are read together with their neighbours.
- **Theses.** They can be checked, but the error rates were measured on articles, not on whole theses.

**Compared with GPTZero and Pangram.** For English, those two are safer for human authors. In a public benchmark from September 2026, neither marked any of 72 human texts, while this tool marked 3 as AI and 3 more in part. On 152 AI texts, mostly by the newest models, this tool marked 75% (84% with partial marks), GPTZero 62% (85%) and Pangram 44% (82%). The benchmark comes from another detector company, and [other tests](https://epoch.ai/data-insights/ai-text-detection-challenges) rate both tools higher. No independent test of the two on Turkish or German academic text was found, so it is open which tool is better there. Use this one when a text must not be uploaded or when you want to see how a verdict comes about.
<!--/TABLO-->

The "Accuracy" tab of the tool has all measurements, including those that turned out badly.

## How it works

1. `extract.js` turns the file into paragraphs and removes what is not running text.
2. A multilingual neural network turns each paragraph into 1,536 numbers. It is [sloptotal/multilingual-fast-ai-detector](https://huggingface.co/sloptotal/multilingual-fast-ai-detector), cut down to 18 layers, the vocabulary of three languages and 8-bit weights so that it fits into a browser.
3. A small layer trained for this project turns those numbers into a score. A second one does the same for sentences. <!--TABAN-->For Turkish and German, this layer makes the difference: at the same rate of false alarms, the original network alone finds 47% and 39% of the AI paragraphs, with the layer it is 77% and 89%. For English, the original alone does at least as well (99% against 91%), although it may have seen some of the texts before.<!--/TABAN-->
4. The score is compared with a threshold for that language and length. The thresholds were set so that on average fewer than 5% of human academic paragraphs are marked, also in sources the tool has never seen. A single source can be worse, as the table shows.

It uses the graphics card if there is one (WebGPU) and the processor otherwise. Before the first text is checked, the page scores a few known texts. If the results are off, it refuses to give verdicts. A 5,300-word text took about 2 seconds on a desktop with a graphics card and about 40 seconds on two processor cores.

## Run it on your own computer

The page is a set of static files. Any web server will do:

```bash
git clone https://github.com/YalinMertDurmaz/local-ai-detector.git
cd local-ai-detector
python3 -m http.server --directory docs 8000
```

Then open <http://localhost:8000>. Opening `index.html` with a double click does not work, because browsers block the parts it needs.

## Build and test

```bash
npm install
npm run build    # rebuilds docs/ from app/ and keeps docs/model/
npm test         # file reading and interface tests, needs Google Chrome and qpdf
```

The tests look for Chrome at `/usr/bin/google-chrome`. Set `CHROME` to use another path. Both were only run on Linux so far.

| Folder | Contents |
|---|---|
| `app/` | Source of the page |
| `docs/` | The built page, served by GitHub Pages, with the model in `docs/model/` |
| `train/` | Scripts for training and measuring, see [train/README.md](train/README.md) |
| `tests/` | Tests for reading files, for the interface and for the real model |

Reports of wrong results help most when they say the language, the kind of text and the verdict. Please do not post text that is not yours to publish.

## Licence

The code is under the [MIT licence](LICENSE). The model and the libraries have their own licences, listed in [THIRD_PARTY.md](THIRD_PARTY.md). The training texts are not included. [DATA.md](DATA.md) lists them, and some are for academic or non-commercial use only, which matters if you want to use the trained layers commercially.

Built by [Yalın Mert Durmaz](https://github.com/YalinMertDurmaz).
