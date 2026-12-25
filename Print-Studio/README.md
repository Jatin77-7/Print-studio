# Print Studio 2.0

An offline-capable static PDF printing utility with folded-booklet imposition, sequential cut-and-stack, and N-up layouts. Uses compact packing for partially occupied sheets and never automatically duplicates source pages.

## Run

Open `index.html` in Chrome, Edge, or another modern browser. Keep the files and `libs` folder together. No npm install, build step, backend, API key, database, or internet connection is required for local use.

## Files

- `index.html` — interface
- `style.css` — responsive styling
- `script.js` — file input, settings, page-number preview, export
- `imposition.js` — page selection, compact packing, cut order, front/back mapping, PDF rendering
- `libs/pdf-lib.js` — bundled PDF-lib and its dependencies
- `libs/THIRD_PARTY_NOTICES.txt` — third-party license notices
- `tests/layout.test.cjs` — automated layout and synthetic PDF export checks
- `.nojekyll` — serve static files as-is on GitHub Pages

## Deploy

### GitHub Pages
Create a public repository and upload the contents of this folder (not the enclosing folder). In repository Settings → Pages choose Deploy from a branch, then main and /(root), then Save. The resulting URL normally looks like `https://USERNAME.github.io/REPOSITORY/`. No build command is needed.

### Netlify
Sign in to the Netlify Free plan and visit https://app.netlify.com/drop. Drag this extracted folder, with index.html at its root, into the upload area. Use the generated netlify.app URL. You can rename the project if the requested name is available; free hosting has usage limits.

### Custom domain
Add a registered domain in the hosting service's domain settings, then follow its DNS verification instructions. Enable or verify HTTPS. A free hosting subdomain does not require purchasing a separate domain.

## Tests

With Node.js installed, run from this folder:

```sh
node tests/layout.test.cjs
```

There are no third-party test dependencies. This verifies the imposition logic and synthetic PDF output, not real printer alignment. No personal PDF is included.

## Privacy and publishing

PDF processing takes place locally in the browser. This version sends no PDF contents to an application server, loads no external libraries, and includes no analytics or advertising code. Hosting providers may log ordinary web requests. Before publishing, verify the public URL, test representative PDFs, printer duplex settings, and mobile layout. Add an appropriate project license if you want to allow others to reuse your own source code. Keep third-party license notices intact. Never upload personal PDFs, passwords, or API tokens into a public repository.

## Limitations

The preview shows page numbers and placement, not rendered PDF artwork. Encrypted PDFs may fail; interactive forms and annotations may not be embedded. Large files may use significant browser memory. Printer margins and duplex alignment vary; test a sheet first. Offline use is supported by local files, not by a service worker or guaranteed offline caching of the hosted website.

Third-party code is provided with its existing license notices in `libs/THIRD_PARTY_NOTICES.txt`. No license for the project's own code has been selected here.
