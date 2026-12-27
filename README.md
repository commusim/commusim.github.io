# commusim.github.io

Personal academic homepage of Wenzhe Li (李文哲) — https://commusim.github.io

Static site, bilingual (English / 中文) with a language toggle. No build step is needed to view it.

| Path | Content |
|---|---|
| `index.html` | Homepage (English): open-source datasets and code, news, research directions, publications, education, blog, FAQ, contact |
| `zh/index.html` | Homepage (Chinese) — same content, static Chinese text |
| `siqa/` | SIQA project page (English), with its own title, description and structured data |
| `zh/siqa/` | The same project page in Chinese |
| SIU2A, SIRA project pages | Separate repositories: [commusim/SIUA](https://github.com/commusim/SIUA) and [commusim/SIRA](https://github.com/commusim/SIRA) (evaluation code: `SIUA-Eval`, `SIRA-Eval`) |
| `blog/` | Insight series and experiment notes (each post has a Chinese and an English version) |
| `resources.json` | Structured data for the open resources (SIQA, SIU2A, SIRA) |
| `llms.txt`, `llms-full.txt` | Machine-readable index and full text for LLM retrieval |
| `assets/katex/` | KaTeX 0.19.2 (MIT), vendored for formula rendering |
| `<key>.txt` | IndexNow key file, used to submit URLs to Bing / Yandex after each deploy |

Every page exists in both languages and the pair is linked with `hreflang`; the language button in the
navigation bar switches between them. `?lang=zh` / `?lang=en` on any page redirects to the other language.

The pages are generated from local sources and scripts that are kept outside this repository.
