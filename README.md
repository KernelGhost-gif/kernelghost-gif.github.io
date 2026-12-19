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


## Account and encrypted vault

The `account.html` page provides a browser-local encrypted vault using the Web Crypto API. Usernames, passphrase-derived keys, profiles and private notes are stored only in that browser. The vault is not a server-side identity system and does not sync across devices.

GitHub Pages is static hosting. Secure GitHub/Google OAuth requires a trusted token-exchange and identity-verification endpoint; GitHub Actions only runs jobs and cannot act as a live OAuth callback server. No broken or pretend social-login controls are shown in the no-backend configuration.
