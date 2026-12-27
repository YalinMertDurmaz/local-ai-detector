# Data sources

The two small layers in `model.json` were trained on 30,233 paragraphs: 16,546 written by humans and 13,687 written by AI. **The texts themselves are not in this repository**, because many of them belong to their authors and publishers. This page lists where they come from, so that you can check the choice or rebuild the set.

The human texts date from before ChatGPT (November 2022), with one exception: the 290 paragraphs from Turkish Wikipedia come from its version of November 2023, so some of them may contain machine-translated or AI-written text. Most sources give a date. Articles without one were dated by the latest year they mention. For 2,808 paragraphs there is no date at all: the human texts in DetectRL-X, slopbench, `acmc/multi_domain_ai_human_text` and `aycabostancioglu/Arabic-English-Turkish-AI-Human-Text`, and those from the newspaper taz. The latest past year mentioned in them is 2022.

The licence column repeats what each source stated in December 2026.

> **Before commercial use:** the code is under the MIT licence, but some of the training texts are only for academic or non-commercial use. If you want to use the trained layers in a commercial product, check these terms first or retrain without those sources.

## Used for training

| Source | What it is used for here | Paragraphs | Licence |
|---|---|---|---|
| [musapeker/dergipark-tr-en-abstracts](https://huggingface.co/datasets/musapeker/dergipark-tr-en-abstracts) | Human: abstracts from journals in Türkiye | 1,942 Turkish, 1,175 English | CC BY-NC-SA 4.0 |
| [altaidevorg/dergipark-pdfs-zip](https://huggingface.co/datasets/altaidevorg/dergipark-pdfs-zip) | Human: full articles from journals in Türkiye | 2,168 Turkish, 1,687 English | not stated |
| [humakilicunlu/DergiParkEn](https://github.com/humakilicunlu/DergiParkEn) | Human: Turkish abstracts | 60 Turkish | not stated |
| [allenai/PeerRead](https://github.com/allenai/PeerRead) | Human: computer science papers, 2007–2017 | 1,515 English | not stated |
| [coral-nlp/german-commons](https://huggingface.co/datasets/coral-nlp/german-commons) | Human: German open-access articles and books | 1,763 German | ODC-By, each text under its own open licence |
| [vernsy/generated_text_detector](https://github.com/vernsy/generated_text_detector) | Human: German journals, newspapers and Wikipedia; a few AI texts | 1,639 German | not stated |
| [WUJUNCHAO/DetectRL-X](https://huggingface.co/datasets/WUJUNCHAO/DetectRL-X) | AI (GPT-4o, Gemini 2.5, DeepSeek, Qwen) and human academic text | 1,766 German, 580 English | MIT |
| [rishanthrajendhran/IdeaShift-X](https://huggingface.co/datasets/rishanthrajendhran/IdeaShift-X) | AI (Gemini 3.7) and human German web pages | 777 German | MIT |
| [sloptotal/slopbench](https://huggingface.co/datasets/sloptotal/slopbench) | AI (nine model families) and human text of many kinds | 2,124 English, 113 Turkish, 154 German | per text, some for non-commercial research only |
| [allenai/WildChat-4.8M](https://huggingface.co/datasets/allenai/WildChat-4.8M) | AI: answers ChatGPT gave to real users | 860 German, 756 Turkish | ODC-By |
| [lmarena-ai/arena-human-preference-140k](https://huggingface.co/datasets/lmarena-ai/arena-human-preference-140k) | AI: chat answers by many models | 1,494 German, 441 English, 139 Turkish | CC BY 4.0 |
| [ytu-ce-cosmos/CulTURLU-Corpus](https://huggingface.co/datasets/ytu-ce-cosmos/CulTURLU-Corpus) | AI: encyclopedic Turkish by a recent Gemini | 1,529 Turkish | not stated |
| [aycabostancioglu/Arabic-English-Turkish-AI-Human-Text](https://huggingface.co/datasets/aycabostancioglu/Arabic-English-Turkish-AI-Human-Text) | AI and human Turkish text | 900 Turkish | GPL-3.0 |
| [JanSchachtschabel/synthetic-german-educational-materials-university-100k](https://huggingface.co/datasets/JanSchachtschabel/synthetic-german-educational-materials-university-100k) | AI: university teaching material by Claude Haiku | 745 German | CC BY 4.0 |
| [cturan/turkish-synthetic-corpus](https://huggingface.co/datasets/cturan/turkish-synthetic-corpus) | AI: Turkish text by an unnamed model | 668 Turkish | ODC-By |
| [mbzuai-nlp/FAID](https://github.com/mbzuai-nlp/FAID) | AI: English abstracts by four model families | 520 English | MIT |
| [mbzuai-nlp/M4](https://github.com/mbzuai-nlp/M4) | AI (GPT-3.5) and human German Wikipedia text | 500 German | not stated |
| [acmc/multi_domain_ai_human_text](https://huggingface.co/datasets/acmc/multi_domain_ai_human_text) | AI abstracts, human PubMed abstracts | 458 English | CC BY 4.0 |
| [selimc/InstructPapers-TR](https://huggingface.co/datasets/selimc/InstructPapers-TR) | AI: answers by Gemini 1.5 about Turkish journal articles | 415 Turkish | Apache-2.0 |
| [Uunan/turkish-synthetic-corpus](https://huggingface.co/datasets/Uunan/turkish-synthetic-corpus) | AI: academic Turkish by open models from OpenAI and Google | 398 Turkish | own terms |
| [textsightai/ai-text-detection-benchmark-2026](https://huggingface.co/datasets/textsightai/ai-text-detection-benchmark-2026) | Human: papers by non-native authors, Wikipedia; AI text | 394 English | CC BY-SA 4.0 |
| [allenai/c4](https://huggingface.co/datasets/allenai/c4) | Human: Turkish web pages | 331 Turkish | ODC-By |
| [botianzhe/CHEAT](https://github.com/botianzhe/CHEAT) | AI and human IEEE abstracts | 320 English | MIT |
| [wikimedia/wikipedia](https://huggingface.co/datasets/wikimedia/wikipedia) | Human: Turkish Wikipedia | 290 Turkish | CC BY-SA 3.0, GFDL |
| [ahmadrpratama/ai-text-detection-bias](https://github.com/ahmadrpratama/ai-text-detection-bias) | AI and human abstracts | 215 English | MIT |
| [selimfirat/bilkent-turkish-writings-dataset](https://github.com/selimfirat/bilkent-turkish-writings-dataset) | Human: student essays, 2014–2017 | 200 Turkish | academic use only |
| [Ahmet-45/AI-detect](https://github.com/Ahmet-45/AI-detect) | AI: Turkish text by Gemini, ChatGPT and Claude | 150 Turkish | MIT |
| [Quardo/Turkish-Chat_GPT-4O](https://huggingface.co/datasets/Quardo/Turkish-Chat_GPT-4O) | AI: chats with GPT-4o | 109 Turkish | WTFPL |
| Written for this project by Claude (Haiku, Sonnet, Opus) | AI: academic paragraphs on real article topics | 403 Turkish, 400 German, 135 English | the texts are not published |

## Used only for testing

| Source | What it is used for here | Licence |
|---|---|---|
| Other articles from the DergiPark, PeerRead and German Commons collections above | 319 full articles from the time before ChatGPT, read from start to finish, to count false alarms | as above |
| [google/wiki40b](https://huggingface.co/datasets/google/wiki40b) | 290 paragraphs from Turkish Wikipedia as it was around 2020, to count false alarms on text from before ChatGPT | not stated; Wikipedia text is CC BY-SA |
| [HanxiGuo/LensCT_Dataset](https://huggingface.co/datasets/HanxiGuo/LensCT_Dataset) | English essays and peer reviews by the newest models | CC BY-SA 4.0 |
| [wasitaigeneratedcom/ai-detector-benchmark-2026-09](https://huggingface.co/datasets/wasitaigeneratedcom/ai-detector-benchmark-2026-09) | English and German texts with the published verdicts of GPTZero, Pangram and ZeroGPT | per text; verdicts CC BY 4.0 |

[train/articles.csv](train/articles.csv) lists the 319 articles and the 566 other documents behind the false-alarm figures in the README, with the number of paragraphs and marks in each. All of them are from before ChatGPT, so every mark there is a mistake of the tool.

For the comparison with GPTZero and ZeroGPT on abstracts, the texts from `ahmadrpratama/ai-text-detection-bias` were left out of training.
