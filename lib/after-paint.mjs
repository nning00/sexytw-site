// A frame callback runs before layout. Queue its task after the rendering
// opportunity so hydration writes don't force an immediate layout read.
/** @param {Window} win @param {() => void} run */
export function afterPaint(win, run) {
  let task;
  const frame = win.requestAnimationFrame(() => { task = win.setTimeout(run, 0); });
  return () => {
    win.cancelAnimationFrame(frame);
    win.clearTimeout(task);
  };
}

/** @param {Window} win @param {number} threshold @param {(past: boolean) => void} publish */
export function watchScrollThreshold(win, threshold, publish) {
  let previous;
  let cancel;
  function measure() {
    cancel = undefined;
    const past = win.scrollY > threshold;
    if (past !== previous) publish(past);
    previous = past;
  }
  const schedule = () => { cancel ??= afterPaint(win, measure); };
  schedule();
  win.addEventListener("scroll", schedule, { passive: true });
  return () => {
    win.removeEventListener("scroll", schedule);
    cancel?.();
  };
}
