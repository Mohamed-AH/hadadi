# الموقع الرسمي لفضيلة الشيخ حسن بن علي بن حسن حدادي

The official website of الشيخ حسن بن علي حدادي حفظه الله: his lessons, khutab and lectures, at **https://h-haddadi.com**.

The site is in Arabic (right to left), with an English edition at https://h-haddadi.com/en/. Its design is called "Roshan",
after the carved wooden windows of old Jeddah.

## What is on the site

- **Audio lessons** from his public Telegram channels, grouped into series: each book he explains, khutab, lectures and more.
- **Videos** in «المرئيات», from public YouTube channels.
- **English translations** of some of his Friday khutab, each with a PDF.
- A weekly schedule of lessons, and a contact form.

Only the Sheikh's own recordings are published. Nothing about him is written without his side's approval.

## How it works

The site is static. A build script reads the lesson data in `site/data/` and pre-renders every page into `dist/`. The data
comes from the public channels, through import scripts in `tools/`. Manual corrections go into the files in `data/`. A
scheduled job keeps the content up to date.

| Path | What |
|---|---|
| `site/` | page shell, styles, scripts and generated data |
| `scripts/` | the build (`build.mjs`) and its helpers |
| `tools/` | import and maintenance scripts |
| `data/` | source data and manual corrections |
| `worker/` | the server-side code |
| `tests/` | automated checks |

## Run it locally

No npm dependencies are needed to build:

```bash
node scripts/build.mjs && (cd dist && python3 -m http.server 8000)    # http://localhost:8000
```

The browser tests use Playwright and axe-core:

```bash
node tests/e2e.mjs http://localhost:8000
node tests/xss_check.mjs http://localhost:8000
node tests/a11y_check.mjs http://localhost:8000
node tests/english_check.mjs http://localhost:8000
```

## Operations

Deployment, hosting, accounts and admin access are documented privately for the team. They are not in this repository.
