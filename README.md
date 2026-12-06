# KernelGhost-gif — personal site

A responsive portfolio for **KernelGhost-gif**, with project showcases, an interactive Bug Lab, a debugging game, a portfolio command shell and engineering field notes.

## SZH / Toybox Linux lab

Open [szh.html](szh.html) for a source-grounded interactive tour of the `KernelGhost-gif/szh` repository. It includes an architecture explorer, a read-only startup-config walkthrough, a source inspector, a component inventory, TinyWL notes and the documented archive-assembly workflow.

The SZH page is an educational browser presentation. It does not boot or emulate the Linux kernel. Status descriptions distinguish files present in the repository from features that are not yet verified as integrated or bootable.

## Run locally

Open `index.html` in a browser, or serve the repository root with any static HTTP server.

## Deploy

Publish this repository with GitHub Pages from the `main` branch, root directory.

## Assets and implementation

- `profile.webp` — locally hosted cropped profile picture.
- Project photography on the portfolio page is hosted by Unsplash.
- Pages use semantic HTML, custom CSS and vanilla JavaScript. No build step is required.


## Writing and publishing blog posts

Use the [Author Studio](https://kernelghost-gif.github.io/write.html), sign in to GitHub as **KernelGhost-gif**, and open the **Publish a blog post** workflow. The workflow accepts a title, summary, category, optional tags and a Markdown article body. It validates the content, adds a record to `posts/index.json`, commits it, then deploys the Pages artifact.

The publish job checks `github.actor == 'KernelGhost-gif'` on the server. This is an identity gate, not a client-side button hide; the browser contains no publishing token. Other accounts cannot publish through this workflow.

### One-time Pages configuration

In repository **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**. The previous site used branch publishing; the new author workflow deploys a Pages artifact directly. Once changed, normal pushes to `main` deploy through `.github/workflows/deploy.yml`.
