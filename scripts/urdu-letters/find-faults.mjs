/** Softer differences are the smoothing of edges. */
const DIFFERENT = 90;
const FEWEST_DOTS = 3;

/** Compares two grey pictures of the same size and returns the groups of neighbouring dots that differ. */
export function findFaults(normal, whole, width) {
  const seen = new Uint8Array(normal.length);
  const isDifferent = (index) => Math.abs(normal[index] - whole[index]) > DIFFERENT;
  const faults = [];
  for (let start = 0; start < normal.length; start++) {
    if (seen[start] || !isDifferent(start)) continue;
    const fault = { dots: 0, cut: 0, left: width, right: 0, top: Infinity, bottom: 0 };
    const open = [start];
    seen[start] = 1;
    while (open.length) {
      const index = open.pop();
      const x = index % width;
      const y = (index - x) / width;
      fault.dots += 1;
      if (normal[index] > whole[index]) fault.cut += 1;
      fault.left = Math.min(fault.left, x);
      fault.right = Math.max(fault.right, x);
      fault.top = Math.min(fault.top, y);
      fault.bottom = Math.max(fault.bottom, y);
      for (let row = -2; row <= 2; row++) {
        for (let column = -2; column <= 2; column++) {
          const next = index + row * width + column;
          if (next >= 0 && next < normal.length && !seen[next] && isDifferent(next)) { seen[next] = 1; open.push(next); }
        }
      }
    }
    if (fault.dots >= FEWEST_DOTS) faults.push(fault);
  }
  return faults;
}
