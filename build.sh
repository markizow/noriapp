set -e
npx esbuild client/ui.js --bundle --outfile=client/app/app.js --log-level=warning
npx esbuild client/main.js --bundle --platform=node --format=cjs --external:electron --external:pg --external:bufferutil --external:utf-8-validate --outfile=client/app/main.cjs --log-level=warning
