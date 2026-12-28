const KEY = 'seen-announcements';
const KEEP = 50;

export function readSeen(): string[] {
  try {
    const seen: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(seen) ? seen : [];
  } catch {
    return [];
  }
}

export function markSeen(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...readSeen().filter((item) => item !== id), id].slice(-KEEP)));
  } catch {
    // Without storage it is simply shown again.
  }
}

/**
 * Runs right behind the banners, before the page is painted: shows the first
 * one this visitor has not closed. So nothing on the page moves later. The
 * same rules as in `showBanner`, which takes over after that.
 */
export const BANNER_SCRIPT = `(function(s){try{var c=JSON.parse(localStorage.getItem('${KEY}')||'[]'),d=new Date(Date.now()+18e6).toISOString().slice(0,10),b=s.previousElementSibling.children;for(var i=0;i<b.length;i++){var a=b[i].dataset;if(c.indexOf(a.id)<0&&a.from<=d&&d<=a.until){b[i].hidden=false;return}}}catch(e){}})(document.currentScript)`;
