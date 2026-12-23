# AutoClicker website

From this directory, run `npm run dev`. Open `http://127.0.0.1:3000`. The command builds the site before starting the preview. Restart it after editing the website or extension to see your changes.

Run `npm run build` to generate `dist/` without starting the preview server.

## Deploy on Vercel

Import the Git repository, set **Root Directory** to `website`, and keep **Include source files outside of the Root Directory in the Build Step** enabled. The build reads the sibling `extension/` directory for the manifest version, design tokens, and icon. `vercel.json` selects the static build and publishes `dist/`.

## Chrome Web Store

Prominently disclose product analytics in the store listing before installation, link the deployed privacy policy, and declare user data practices accurately. Suggested disclosure: AutoClicker shares basic usage and activity counts with PostHog using a random installation ID. Analytics are enabled by default and can be turned off in Settings > Privacy.

The installation button in `public/index.html` links to the published Chrome Web Store listing.
