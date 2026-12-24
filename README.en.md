<img src="docs/readme/banner_en.png" width="100%" alt="ArchPulse — an architecture simulator that runs traffic through your diagram. Solo project, 3 days in December 2026, built with an AI coding tool, runs in the browser with no server or API key. 17 node types and 12 lint rules, 56 tests pass (96.9% statement coverage on the core logic), CI 16 of 16 and deploy 5 of 5 runs succeeded (2026-12-24). On the right, the canvas running with traffic raised to five times">

<div align="center">

[![CI](https://github.com/MoriochoRadio/ArchPulse/actions/workflows/ci.yml/badge.svg)](https://github.com/MoriochoRadio/ArchPulse/actions/workflows/ci.yml) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white) ![Vitest](https://img.shields.io/badge/Vitest-3-6E9F18?logo=vitest&logoColor=white)

**Live site → [moriochoradio.github.io/ArchPulse](https://moriochoradio.github.io/ArchPulse/)**

[한국어](README.md) | **English**

</div>

> [!IMPORTANT]
> A solo personal project. The latency, error rate and cost shown on screen are estimates from a simplified model, not measurements of a real system or a basis for capacity planning. The design docs, code and tests were made with an AI coding tool; what I did and what AI did are listed [below](#work-split-with-ai).

## At a glance

<table>
<tr><th width="130" align="left">Intent</th><td>Do not stop at drawing the diagram: run traffic through it on the spot and see the bottlenecks, how far a failure spreads, and the cost</td></tr>
<tr><th align="left">Period · Team</th><td>2026-12-20 ~ 12-22 (3 calendar days, about 40 hours from first to last commit) · solo · personal project</td></tr>
<tr><th align="left">Stack</th><td>TypeScript · React 19 · Vite 6 · HTML5 Canvas 2D · Zustand · Tailwind CSS 4 · Vitest · GitHub Actions · GitHub Pages</td></tr>
<tr><th align="left">My role</th><td><b>Set the topic and handed the build to an AI coding tool · the commits, the merges of the 9 PRs (change sets) into the default branch and the releases are all recorded under my account (the record does not separate what I ran myself from what the AI tool ran)</b></td></tr>
<tr><th align="left">Key results</th><td>A simulator with <b>17</b> node types (components such as servers, caches and databases), <b>12</b> lint rules that point out problems in a design and 7 example designs, deployed on GitHub Pages<br><b>56</b> automated tests pass; the tests execute 96.9% of the statements (statement coverage) in the core logic (<code>src/core</code>) (re-run 2026-12-24)<br>GitHub Actions: the automated checks on every push (CI) <b>16 of 16</b> runs · deploy 5 of 5 runs succeeded (as of 2026-12-24)</td></tr>
</table>

<p align="center">
<a href="#1-why-i-built-it">Why I built it</a> ·
<a href="#2-what-it-does">What it does</a> ·
<a href="#3-how-i-built-it">How I built it</a> ·
<a href="#4-results-and-limits">Results and limits</a> ·
<a href="#5-review">Review</a> ·
<a href="#code-and-running-it">Code and running it</a>
</p>

## 1. Why I built it

An architecture diagram shows boxes, arrows and how they connect. It does not show which part clogs first under heavy traffic, how far one failure spreads, or when an LLM (large language model) rate limit is hit, so those have to be guessed.

| Problem | Today | This project |
|---|---|---|
| **Still&nbsp;picture** | A diagram shows no latency, errors or bottlenecks at run time | Runs virtual traffic through the drawn design and shows throughput, latency and error rate per node |
| **Comparing&nbsp;two&nbsp;designs** | Hard to compare two designs, such as before and after a cache, under the same conditions | Runs two designs side by side on the same seed (the starting value of the random numbers) and traffic, and compares them on a scoreboard (the A/B race) |
| **Failure&nbsp;cases** | Behavior under a traffic surge, a slow external API or an LLM rate limit can only be guessed | Lets you inject 5x traffic, a node outage or added latency while it runs. Runs in the browser with no server, login or API key |

## 2. What it does

Drag nodes, connect them and press run: requests flow along the edges, each node's throughput, latency and error rate change, and charts are drawn below. While it runs you can raise traffic to five times or switch a node off to see what clogs first, and the lint tab lists the rules that were hit with a fix button for each.

<img src="docs/readme/screens_en.png" width="100%" alt="Three real screens from the deployed site (captured 2026-12-24). 1, run · inject failure · lint: a design that goes from User Traffic through API Gateway and API Server, then splits to Redis Cache · RDBMS and to Semantic Cache · LLM Gateway, is running with the Spike x5 button on, and five nodes are shown in red. The lint tab on the right shows architecture health 58/100 and 3 errors: two AP-010 bottleneck saturated cards, each with an Auto-Scale Instances button, and one AP-011 card cut off at its header. Below are latency and throughput charts and an event timeline. 2, A/B race scoreboard (top of the screen only): variant A calling the LLM directly and variant B with a semantic cache and circuit breaker run side by side on seed 512; P99 latency 30000ms → 2158ms, error rate 100.0% → 0.6%, lint score (labelled Linter Score on screen) 58/100 → 100/100. 3, auto builder (dialog only): a 3-step dialog to pick one of 4 service types, one of 3 expected traffic scales, and goals">

<p align="center"><sub>Screens captured from the deployed site on 2026-12-24. The users in the table below are the target users written in the requirements spec, not the result of user research.</sub></p>

| Who uses it | What they can do |
|---|---|
| **Backend developers** | See what clogs first under heavy traffic, then change caches, queues or instance counts and run again |
| **People building LLM services** | See where the rate limit (429) is hit and the estimated monthly token cost, and compare against a design with a cache |
| **People studying or presenting system design** | Open the 7 example designs, inject failures, and export as a link, Mermaid (a text syntax for diagrams), SVG (a vector image) or a Markdown report |

## 3. How I built it

The computing part (`src/core`) is kept apart from the screen code, so it is tested without a browser. If `src/core` imports React or the screen folders, or touches browser globals such as `window`, a rule in ESLint (a tool that checks code rules) reports an error, and CI checks that rule on every run. The simulation advances time in fixed 50 ms steps and uses seeded random numbers, so the same design and the same seed give the same result.

```mermaid
flowchart LR
    A[Topic] --> B[Design docs<br/>requirements spec · 4 decision records]
    B --> C[Graph model · editing<br/>17 node types]
    C --> D[Simulation engine<br/>fixed 50 ms step · seeded random]
    D --> E[Lint · cost estimate<br/>12 rules]
    D --> F[Screen<br/>Canvas 2D · React 19]
    E --> F
    F --> G[Checks<br/>56 Vitest tests · CI]
    G --> I[Merge PR<br/>default branch]
    I --> H[Deploy<br/>GitHub Pages]
    classDef mine fill:#FFFFFF,stroke:#C8322B,stroke-width:3px,color:#C8322B
    classDef plain fill:#FFFFFF,stroke:#9AA0A8,stroke-width:1px,color:#2B3038
    class A mine
    class B,C,D,E,F,G,H,I plain
```

<p align="center"><sub>Thick red border = the step I set · gray = steps carried out with the AI coding tool (merges and deploys are recorded under my account, but the record does not show whether I ran them myself)</sub></p>

### Work split with AI

| | Work |
|---|---|
| **AI&nbsp;coding&nbsp;tools** | 6 design docs · 1 QA report · 4 decision records, the editor · simulation engine · lint rules · screen code, 56 tests, the CI and deploy workflows |
| **Me** | Set the topic and handed the build to an AI coding tool · the commits, the merges of the 9 PRs (change sets) into the default branch and the releases are all recorded under my account (the record does not separate what I ran myself from what the AI tool ran) |

<table>
<tr><th width="90" align="left">Situation</th><td>v1.0.0 passed all 49 automated tests and the requirements checklist, but a screen check of the deployed site after that found text that was hard to read in the light theme, state that went out of sync after applying variant B in the A/B race, and an import that did not read plural labels (users · clients) as a traffic source (<a href="https://github.com/MoriochoRadio/ArchPulse/issues/23">issue #23</a>).</td></tr>
<tr><th align="left">Action</th><td>Fixed 15 files with the AI coding tool, mostly screen and state code (plus one import-inference fix in the core logic), and released v1.0.1. After v1.2.0, a check across 2 window sizes · 2 languages · 2 themes turned up <b>8</b> defects such as overlaps and clipping, which were fixed in v1.2.1 (<a href="https://github.com/MoriochoRadio/ArchPulse/pull/30">PR #30</a>).</td></tr>
<tr><th align="left">Result</th><td>CI kept passing after both patches, and the deployed version is now <b>v1.2.1</b>. These defects came from checking the deployed screens, not from the automated tests, and there are still no automated tests for the screens.</td></tr>
</table>

## 4. Results and limits

| Item | Result |
|---|---|
| Deployment | Opens on GitHub Pages (checked 2026-12-24). Build size 168.5 kB (gzip-compressed, as sent over the network; JS 159.1 + CSS 9.4); the target written in the docs is 300 kB or less |
| Automated tests | 10 test files · **56** tests pass. `src/core` coverage: statements 96.9% · branches 83.2% · functions 98.3% (thresholds 85 · 80 · 85) |
| Reproducibility | Running the same design with the same seed for 200 ticks (10 simulated seconds) twice gives the same result (test `UT-SIM-001`) |
| A/B example | In the built-in example (seed 512), variant A calling the LLM directly shows P99 latency (the latency of the slowest 1% of requests) 30,000 ms · error rate 100%; variant B with a cache and a circuit breaker (which pauses calls after repeated errors) shows **2,158 ms · 0.6%** (values inside the model) |
| Automation | CI (type check · lint · tests with coverage thresholds · build) **16 of 16** runs, deploy 5 of 5 runs succeeded (as of 2026-12-24) |

> [!WARNING]
> **Limits** — Latency, error rate and cost are estimates from a simplified model and have never been compared with a real system. The node defaults (throughput, latency, unit price) have no source written in the docs, and 30,000 ms is the cap where the model cuts latency off. Automated tests exist only for the computing code (`src/core` and the canvas coordinate conversion), so screen behavior is recorded only as check notes in PR descriptions. Fonts are loaded from Google Fonts, only desktop screens of 1280×720 or larger are covered, and all 21 issues came from my own account, so there is no record of anyone else using it.

## 5. Review

The design docs were made first, eight versions followed over 3 calendar days, and the computing code has 56 tests. Defects still appeared after v1.0.0 and v1.2.0 and took two patch releases (one after v1.0.0 was in the import inference of the core logic, which had tests; the rest were in screens and state), and **both times they came from checking the deployed screens, not from the automated tests**.

**If I did it again**, I would not stop the automated tests at `src/core` and would add tests that open the screens in a browser to CI.

## Code and running it

| Location | Contents |
|---|---|
| [`src/core/`](src/core/) | The computing part, kept apart from the screen — simulation engine · lint rules · cost estimate · import and export · auto builder |
| [`src/canvas/`](src/canvas/) · [`src/features/`](src/features/) | Canvas 2D drawing · screen components |
| [`src/store/`](src/store/) · [`src/presets/`](src/presets/) | State and the run loop · 7 example designs |
| [`docs/`](docs/) | 6 design docs · 1 QA report · 4 decision records (in Korean) |
| [`.github/workflows/`](.github/workflows/) | CI · GitHub Pages deploy |

```bash
npm ci
npm run dev            # dev server (the address is printed in the terminal)
npm run test:coverage  # 56 tests + coverage thresholds
npm run build          # writes static files to dist/
```

Checked on Node.js 24 (the same version as CI). No API key or server is needed.

## More

| Document | Contents |
|---|---|
| [Full&nbsp;project&nbsp;notes](docs/프로젝트_기록.md) | The entire previous README (feature list · check commands · progress table by version, in Korean) |
| [Charter](docs/00-project-charter-and-sdlc.md) · [Requirements&nbsp;spec](docs/01-prd-srs.md) | Background · scope · requirement IDs and the traceability table (in Korean) |
| [Architecture](docs/02-system-architecture.md) · [Simulation&nbsp;spec](docs/03-domain-and-simulation-spec.md) | Layers · defaults of the 17 node types · formulas · the 12 lint rules (in Korean) |
| [Decision&nbsp;records](docs/adr/) | Why Canvas 2D, a fixed-step engine, a design with no server and the state management were chosen, 4 records (in Korean) |
| [Screen&nbsp;design](docs/04-ui-ux-and-visual-spec.md) | Layout · shortcuts · colors (in Korean) |
| [Test&nbsp;plan](docs/05-test-and-quality-plan.md) · [v1.0.0&nbsp;QA&nbsp;report](docs/06-v1-release-qa-report.md) | Test structure · check results at v1.0.0, when there were 49 tests (in Korean) |

<sub>MIT License · the numbers on screen are simulation estimates and do not guarantee real performance or cost · no external data used</sub>
