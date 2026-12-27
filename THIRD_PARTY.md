# Third-party software and models

## Neural network

The files in `docs/model/` are derived from [sloptotal/multilingual-fast-ai-detector](https://huggingface.co/sloptotal/multilingual-fast-ai-detector) (revision `c097a4ca9f515ab6df517685765437ba5d97e03e`, MIT), which is built on [jhu-clsp/mmBERT-base](https://huggingface.co/jhu-clsp/mmBERT-base) (MIT).

What was changed: the first 18 layers were kept, the vocabulary was reduced to the tokens that occur in English, Turkish and German, the weights were converted to 8 bits, and the output is the average of layers 14 and 18. The two linear layers in `model.json` were trained for this project.

    MIT License

    Copyright (c) sloptotal (multilingual-fast-ai-detector)
    Copyright (c) Johns Hopkins University CLSP (mmBERT)
    Copyright (c) Microsoft Corporation (ONNX Runtime Web)

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

## Libraries and fonts

All of them are in `docs/lib/` in the repository and in `lib/` on the page. The licence texts are in the folder `licences` there; those of the PDF fonts and character maps are next to the files.

| Component | Version | Licence |
|---|---|---|
| ONNX Runtime Web | 1.31.1 | MIT, text above |
| @huggingface/tokenizers | 0.2.0 | Apache-2.0 |
| PDF.js | 6.5.438 | Apache-2.0 |
| Mammoth | 1.13.1 | BSD-2-Clause |
| Libraries inside the Mammoth file: @xmldom/xmldom, base64-js, buffer, dingbat-to-unicode, ieee754, isarray, JSZip with pako and others, lop, option, underscore, xmlbuilder | | MIT, BSD-2-Clause, BSD-3-Clause, ISC and Zlib, texts in `mammoth-libraries.txt` |
| Adobe CMaps, in `cmaps/` | | BSD-3-Clause |
| Foxit fonts, in `standard_fonts/` | | BSD-3-Clause |
| Liberation Sans, in `standard_fonts/` | | GPL-2.0 with font exceptions |
| Literata, Hanken Grotesk | | SIL Open Font License 1.1 |

ONNX Runtime contains further libraries. Microsoft lists them in its [third-party notices](https://github.com/microsoft/onnxruntime/blob/main/ThirdPartyNotices.txt).

## Example texts

The examples in the tool start with a paragraph by a human author:

- **English:** Charles Darwin, *On the Origin of Species*, 1859, beginning of the introduction. Public domain.
- **German:** Albert Einstein, *Zur Elektrodynamik bewegter Körper*, 1905. Public domain.
- **Turkish:** from the abstract of N. Çelik, C. Biçer, O. Çelik, A. Çarlıoğlu and M. Alışık, *Thiol/disulfide homeostasis in patients with chronic hepatitis B*, Ortadoğu Tıp Dergisi 2020, 12(2), 279–287, <https://doi.org/10.21601/ortadogutipdergisi.752362>, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Shortened, without the section labels.

The second paragraph of each example was written by Claude (Anthropic).
