// Respond to an isolated input immediately. During a burst retain only the
// newest pending value for the next frame, including a release before paint.
export function slider(session, schedule = requestAnimationFrame, cancel = cancelAnimationFrame) {
  let pending, frame;
  function flush() {
    frame = undefined;
    if (!pending) return;
    const { update, value } = pending;
    pending = undefined;
    session.preview(update, value);
  }
  function tick() {
    if (!pending) {
      frame = undefined;
      return;
    }
    flush();
    frame = schedule(tick);
  }
  function stop() {
    if (frame !== undefined) cancel(frame);
    frame = undefined;
  }
  return {
    input(update, value) {
      pending = { update, value };
      if (frame === undefined) {
        flush();
        frame = schedule(tick);
      }
    },
    finish() {
      stop();
      flush();
      session.finish();
    },
    cancel() {
      stop();
      pending = undefined;
      session.cancel();
    },
  };
}
