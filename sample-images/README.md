# Sample images

SAMPLE DATA. The first three pictures were made with AI for the client preview, the last one is a drawing. They are not photos of the masjid.

- `sample-courtyard.jpg`
- `sample-prayer-hall.jpg`
- `sample-madrasa.jpg`
- `sample-foundation-stone.jpg`

They are not part of the site: this folder is outside `public/`. The Vercel **Preview** build and `npm run dev:memory` copy them to `public/sample/` (ignored by git). A Production build removes that folder, so there the address `/sample/...` does not exist. They are never sent to Cloudinary.

While a page shows one of them, a small note in English or Urdu says that real photos will replace it. An admin replaces a picture by editing the sample record under Gallery or Projects and uploading a photo; the note then disappears.
