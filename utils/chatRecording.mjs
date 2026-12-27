// Serialize permission, prepare, stop and send for one long-press gesture.
export function createRecording({ recorder, permission, mode, send, denied, onStart, onStop, now = Date.now }) {
  let task;
  let disposed = false;
  const valid = token => !disposed && task === token && !token.cancelled;

  async function stop(token, submit) {
    if (token.stopping) return;
    token.stopping = true;
    const duration = now() - token.started;
    if (!disposed) onStop();
    let uri;
    try {
      if (token.prepared) {
        await recorder.stop();
        uri = recorder.uri;
      }
    } catch {
      // A failed or aborted capture must never be sent.
    } finally {
      if (token.audio) await mode({ allowsRecording: false }).catch(() => {});
      if (valid(token) && submit && uri && duration >= 500) send(uri);
      if (task === token) task = null;
    }
  }

  async function start() {
    if (task || disposed) return;
    const token = {};
    task = token;
    try {
      const status = await permission();
      if (!valid(token)) return;
      if (!status.granted) {
        denied();
        return;
      }
      await mode({ allowsRecording: true, playsInSilentMode: true });
      token.audio = true;
      if (!valid(token)) return;
      await recorder.prepareToRecordAsync();
      token.prepared = true;
      if (!valid(token)) return;
      await recorder.record();
      if (!valid(token)) return;
      token.started = now();
      onStart();
    } catch {
      if (valid(token)) denied();
      token.cancelled = true;
    } finally {
      if (token.started == null || token.cancelled) await stop(token, false);
    }
  }

  function finish(submit) {
    if (!task) return;
    if (!submit || task.started == null) task.cancelled = true;
    if (task.started != null) return stop(task, submit);
  }

  return { start, finish, close() { disposed = true; return finish(false); } };
}
