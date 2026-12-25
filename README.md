# Wandering Fist — Fighting

Independent fighting development and release history.

## Current development baseline: v0.392

- Original HTML: `wandering-fist-fighting-v0.392.html`
- Size: 127194005 bytes
- SHA-256: `356495f52dc977fe7a81124e84ee05b7a98d326eb821b1b0f0a2f80d12309012`
- Status: the verified v0.392 web build is stored in this repository; live deployment verification pending.

## Release policy

Maintain independent version numbers. Preserve immutable versioned builds and checksums. Never replace a release with different bytes under the same version. Keep the stable play URL independent from the archive. Large artifacts belong in GitHub Releases or object storage, not a single oversized Pages asset. Never commit signing keys, credentials or save data.

## Cloudflare Workers deployment

- Worker name: `wandering-fist`
- Production branch: `main`
- Root directory: repository root
- Build command: leave blank
- Deploy command: `npx wrangler deploy`

The original game HTML is stored byte-for-byte as sixteen binary chunks under `assets/_chunks/`. `manifest.json` records the original and chunk hashes. Run `node verify.mjs` from the repository root to verify the reconstructed HTTP response locally. Wrangler uses the static assets binding configured in `wrangler.jsonc`; it serves the original HTML without altering gameplay.

Expected play URL: https://wandering-fist.sjanke1108.workers.dev/ (live deployment still requires verification). The first game load is large; Wi-Fi is recommended.

