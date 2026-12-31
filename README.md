# Heroes — Personal Finance Dashboard

Dibuat oleh [Lalu Arif Trasna Ashari](https://github.com/LALUARIFTA) · [Portofolio](https://porto.laluarif.site/)

[Open the live demo](https://laluarifta.github.io/heroes_personal_finance_dashboard-/)

![Heroes dashboard in dark mode showing balance, money flow, budget, recent transactions, and savings goals](docs/images/dashboard-preview.png)

Heroes is a responsive, frontend-only website template for personal finance dashboards. Explore sample data without an account, API key, or backend.

- View cash flow, budgets, and saving goals in interactive charts.
- Search and filter transactions, manage sample wallets, and record contributions to goals.
- Switch between dark and light themes, customize dashboard widgets, and export local data.

The demo starts with fictional data. Edits are saved in the current browser, not sent to a server. There is no bank connection or authentication. Use sample data only.

## Run locally

Requires Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. For a production build:

```sh
npm run build
npm run preview
```

## Project structure

```text
index.html                     App shell and responsive navigation
src/
  data/demo.js                 Sample profile, transactions, budgets, and goals
  styles/main.css              Tailwind entry and dashboard styles
  main.js                      Dashboard views and interactions
  icons.js                     Lucide icons used in the interface
docs/images/                   README preview image
.github/workflows/pages.yml    Build and deploy to GitHub Pages
```

## Make it yours

1. Fork or copy this repository.
2. Replace the sample dataset in `src/data/demo.js` and adjust colors and typography in `src/styles/main.css` and `tailwind.config.js`.
3. On GitHub, select **Settings → Pages → Build and deployment → Source → GitHub Actions**. Push to `main` or run **Deploy GitHub Pages** manually from the **Actions** tab. The same `dist/` output works on any static host.
