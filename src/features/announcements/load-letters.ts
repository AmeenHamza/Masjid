const PATIENCE_MS = 2_500;

/** Fetches the letters a text needs before it is shown, so that it does not jump when they arrive. A slow connection does not hold it back for long. */
export async function loadLetters(text: string) {
  if (!document.fonts?.load) return;
  const load = document.fonts.load('1em "Noto Nastaliq Urdu"', text).catch(() => undefined);
  await Promise.race([load, new Promise((resolve) => setTimeout(resolve, PATIENCE_MS))]);
}
