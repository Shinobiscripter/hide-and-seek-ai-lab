# Deployment

## Netlify

The complete site is static. No environment variables or paid add-ons are required.

- Build command: `npm run build`
- Publish directory: `dist`
- Node version: 24
- Configuration: root `netlify.toml`

To deploy from a connected account, import this GitHub repository into Netlify and accept the detected settings above. Alternatively build locally and upload the contents of `dist` with Netlify's manual deployment interface. Do not upload the source directory as a static site.

Optional CLI workflow after authenticating:

```sh
npm ci
npm run build
npx netlify-cli deploy --dir=dist --prod
```

Do not purchase a domain or plan. A standard free Netlify subdomain is sufficient. Keep ONNX runtime assets with the build; all models run locally. The SPA fallback is included. No COOP/COEP headers are needed because WASM inference uses one thread.

## GitHub

Repository: https://github.com/Shinobiscripter/hide-and-seek-ai-lab

This repository was checked for existence before creation. Source, lockfile, tests, training bridge and documentation are intended to be committed. Generated builds, node_modules and copied runtime vendor files are excluded. Vite bundles ONNX runtime assets from the installed version. Public dependencies retain their original licenses.

See the development report for the actual deployment and upload state; a prepared configuration is not proof of a live deployment.
