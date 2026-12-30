# Install as an app, and use without a connection

- Phones and computers can install the site. Android and Windows show a button "Install the app" at the bottom of every public page; on an iPhone the button explains the steps in Safari.
- Without a connection every public page shows "You are offline" with the last prayer times this visitor saw and the day they are from. Maghrib is worked out for today on the device, unless it is set by hand.
- Only that one page is stored on the visitor's device. Admin pages, records and API answers never are (`public/sw.js`).
- The icons are drawn by `scripts/make-icons.ts`.

A new version of `sw.js`, or the copy for the other language, starts when every open tab of the site has been closed and it is opened again. Until then the offline page can be in the earlier language. Do not add `skipWaiting`: about 2 of 100 fast page changes then stayed without any answer.
