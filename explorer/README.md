# SignalMap Explorer
Independent deployment of the updated SignalMap campus explorer UI. This project does not change the original deployment. It embeds a snapshot of the original public building index and uses the original site's read-only event feed to load the next 72 hours. The page rechecks every five minutes while visible, and keeps its last successful response on temporary failures. It does not run the upstream event ingestion job.
Build with `npm install && npm run build`. Worker output: `dist/server/index.js`.

Live deployment: https://signalmap-explorer.bingxi424286.chatgpt.site/
This standalone folder does not alter the legacy application or its deployment.
