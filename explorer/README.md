# SignalMap Explorer
Independent deployment of the updated SignalMap campus explorer UI. This project does not modify the original deployment or its data. It embeds a snapshot of the original public building index and reads UNC's public Localist calendar directly from the browser. If the source is temporarily unavailable, the screen retains the last successful result; it checks every five minutes while the tab is visible. Other sources used by the legacy site, including Heel Life and separate athletics feeds, are not independently ingested here. Events without an unambiguous building match still appear in the agenda.

Local build: `npm install && npm run build && node test.mjs`. Worker output: `dist/server/index.js`.

Public website: https://signalmap-explorer.bingxi424286.chatgpt.site/
