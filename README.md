# zealatan.github.io

Personal portfolio site (static HTML + a little vanilla JS, no build framework).

## Prerendered body

`index.html` and `demos.html` carry their body content as **static HTML** so
non-JS crawlers (and link-preview bots) see the real text, not an empty shell.
The content is generated from `assets/js/data.js` via `assets/js/render.js`.

**After editing `assets/js/data.js`, regenerate the static body:**

```
node scripts/prerender.mjs
```

The script is idempotent (re-running yields the same output); the browser JS
skips client-side rendering when the static content is already present.
