# Fieldwork

Four browser-based portfolio apps for business reporting, academy administration, career preparation and chart auditing.

| Project | Live demo | Source | What it does |
| --- | --- | --- | --- |
| Business Intelligence Dashboard | [Open dashboard](https://zeyanahmadbutt.github.io/fieldwork/#business) | [Business](src/business.js) | Import Excel or CSV sales, filter revenue and profit, explore forecasts and export the filtered data. |
| Smart Academy Management System | [Open academy](https://zeyanahmadbutt.github.io/fieldwork/#academy) | [Academy](src/academy.js) | Add and edit students, record daily attendance and fee payments, maintain grades and export reports. |
| AI Career Assistant | [Open career assistant](https://zeyanahmadbutt.github.io/fieldwork/#career) | [Career](src/career.js) | Import a text PDF or paste a CV, compare it with a job description, identify skills to review and practice interview answers. |
| VizGuard AI | [Open chart auditor](https://zeyanahmadbutt.github.io/fieldwork/#vizguard) | [VizGuard](src/vizguard.js) | Audit bar and line charts, compare plotted numbers and claims to a source, and preview or export corrected data. |

## Run locally

Use Node.js 24 or later.

```sh
npm ci
npm test
npm run dev
```

For a static build, run `npm run build` and serve the resulting `dist/` over HTTP. For a production build included in a downloaded ZIP, use `node serve.mjs` from its extracted directory and open the address printed in the terminal.

## Repository guide

The [app entry point](src/main.js) handles navigation. The four project modules share [UI and CSV utilities](src/ui.js), a [stylesheet](src/style.css), and [browser AI helpers](src/ai.js). The [analysis tests](test/analysis.test.js) cover forecasting, CSV validation, résumé matching, and chart auditing.

[GitHub Actions](.github/workflows/checks.yml) installs the locked dependencies, runs the tests, and checks the production build on pushes and pull requests to `main`. GitHub Pages serves compiled files from `gh-pages`. Make source changes on `main` and publish the rebuilt contents of `dist/` to `gh-pages` after the checks pass.

## Data and feature scope

- The business dashboard accepts `Date,Category,Sales,Cost` headers in the first row. Enter dates as Excel date cells or `YYYY-MM-DD` strings. Currency settings change the display label. The forecast fits a linear trend to up to 12 months of totals and treats missing months as zero.
- Academy records persist in local browser storage. The included records are fictional. Use fictional data for demonstrations. The app covers administration workflows for a single browser and has no shared accounts or server backup.
- Career analysis uses a skills dictionary and custom keywords. CV uploads support text PDFs, TXT and Markdown. You can paste text from scanned documents after extracting it separately.
- VizGuard audits the supplied chart values, settings and structured numerical claims. It checks for issues such as a truncated bar baseline, clipped values, source mismatches and unsupported numbers. Its checks depend on the source data supplied. It does not inspect chart screenshots or arbitrary prose.
- Optional AI coaching and explanations use a compatible browser’s on-device Prompt API. The calculation, matching and audit workflows work independently of that feature. Spreadsheet, CV and audit data are processed in the browser.

## References

The interfaces use an original shared visual system. The initial project references were the [Store Inventory Dashboard](https://dribbble.com/shots/26095079-Store-Inventory-Dashboard), [School Management Dashboard UI](https://dribbble.com/shots/26276433-School-Management-Dashboard-UI), [Mock AI](https://me.muz.li/sleeko-studio/mock-ai-ai-resume-analyzer-saas-design-2) and [MisVisFix](https://doi.org/10.1109/TVCG.2025.3633884). VizGuard is an independent implementation with its own rules.
