# Pictures and videos in the admin panel

- Lists show a small picture of fixed size. Pressing it shows it large. View Details shows it large, or a player for a video.
- Every copy is made small first: by Cloudinary for files stored there, by Next.js for all others (`src/lib/picture-source.ts`, also used by the public site). If Next.js refuses a file, the browser tries its address once; after that a placeholder says that it cannot be shown.
- The still picture of a video comes from Cloudinary. Videos stored elsewhere show a video sign in the list.
- Print and Download PDF show the picture. One that cannot be loaded within four seconds is left out. The long address is only in the CSV export.

## Size of uploads

Vercel refuses a request of more than **4.5 MB** (error 413) before our code runs. The site therefore sends at most 4 MB (`src/features/uploads/limits.ts`).

- **Pictures** are made smaller in the browser: at most 1920 pixels long, upright, without freezing the page. The server checks again. A phone photo of any usual size works.
- **Transparent** pictures stay transparent. **Moving** GIF and WebP files are sent as they are, so they must be at most 4 MB.
- **HEIC** photos of an iPhone work where the browser can read them (Safari). Elsewhere a message says what to do.
- **Videos** cannot be made smaller here and must be at most 4 MB, which is only some seconds. A larger one can be put on Cloudinary by hand and entered with "Use a web address instead".

Vercel has a beta for requests up to 20 MB. It needs a paid plan with 4 GB of memory for functions.

## Larger videos later

The browser would send the file straight to Cloudinary, and our server would only sign the request:

1. A new route that checks the same permissions as `/api/upload` and signs the folder and the time with `CLOUDINARY_API_SECRET`. The secret stays on the server. A signature is valid for one hour.
2. The form sends file, API key, time, folder and signature to Cloudinary. No new setting is needed.
3. Cloudinary's free plan takes videos up to 100 MB. Its total space and traffic are limited too, so a limit of our own is wise.

## Tests

`tests/component/media-field.test.tsx` fills in the real form of every section with a picture: replacing, saving during an
upload, a failed upload and removing. A form must be ready to save the moment an upload ends.

`TEST_CLOCK=02:30 npm test` runs every test as if it were that time of today in Karachi. Use it for rules that depend on the
time of day, such as prayers still to come.
