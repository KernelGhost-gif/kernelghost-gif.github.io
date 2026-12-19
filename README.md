# KernelGhost-gif — personal site

A responsive portfolio for **KernelGhost-gif**, with project showcases, an interactive Bug Lab, a debugging game, a portfolio command shell and engineering field notes.

## SZH / Toybox Linux lab

Open [szh.html](szh.html) for a source-grounded interactive tour of the `KernelGhost-gif/szh` repository. It includes an architecture explorer, a read-only startup-config walkthrough, a source inspector, a component inventory, TinyWL notes and the documented archive-assembly workflow.

The SZH page is an educational browser presentation. It does not boot or emulate the Linux kernel. Status descriptions distinguish files present in the repository from features that are not yet verified as integrated or bootable.

## Run locally

Open `index.html` in a browser, or serve the repository root with any static HTTP server.

## Deploy

GitHub Pages is deployed with `.github/workflows/deploy.yml` whenever `main` changes. The repository's Pages source is configured for GitHub Actions.

## Assets and implementation

- `profile.webp` — locally hosted cropped profile picture.
- Project photography on the portfolio page is hosted by Unsplash.
- Pages use semantic HTML, custom CSS and vanilla JavaScript. No build step is required.


## Writing and publishing blog posts

Open the [Author Studio](https://kernelghost-gif.github.io/write.html) to draft an article and preview the Markdown locally. Copy the body, then open the **Publish a blog post** workflow while signed in to GitHub as **KernelGhost-gif**. Enter the title, summary, category, optional tags and Markdown body. The workflow validates the content, adds a record to `posts/index.json`, commits it, and deploys the Pages artifact.

The publish job checks `github.actor == 'KernelGhost-gif'` on the server. This is an identity gate, not a client-side button hide; the browser contains no publishing token. Other accounts cannot publish through this workflow.

The Pages deployment workflow has been run successfully. Keep **Settings → Pages → Build and deployment → Source** set to **GitHub Actions**. The publish workflow deploys directly after committing the post; the standard deploy workflow handles normal pushes to `main`.


## Account system setup

The `account.html` page supports direct GitHub and Google OAuth through a Cloudflare Worker in `auth-worker/`. The GitHub Actions workflow deploys the Worker, provisions its encrypted secrets, updates `auth-config.js` from the deployment URL, and triggers the Pages deployment. Add the three Cloudflare/session secrets and run [Deploy OAuth Worker](https://github.com/KernelGhost-gif/kernelghost-gif.github.io/actions/workflows/deploy-oauth-worker.yml) once to obtain its callback URL. Then create the GitHub and Google OAuth apps, add their four credentials as repository secrets, and rerun the workflow. Full instructions are in [auth/SETUP.md](auth/SETUP.md).

OAuth identifies the signed-in website account; it does not provide server-side profile storage or cross-device sync. The separate private-notes vault remains browser-local and encrypted with the Web Crypto API. Social sign-in does not unlock that vault or grant owner publishing permissions. Public blog publishing remains restricted by the GitHub Actions workflow.
