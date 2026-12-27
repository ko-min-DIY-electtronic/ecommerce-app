const validId = value => typeof value === 'string' && !!value.trim();
const validMessage = message => validId(message?._id) && typeof message.message === 'string' &&
  (message.createdAt == null || typeof message.createdAt === 'string') &&
  [message.senderId?.name, message.senderId?.userName].every(name => name == null || typeof name === 'string');

export function mergeMessages(previous, incoming) {
  const rows = new Map(previous.map(row => [row._id, row]));
  for (const row of incoming) if (validMessage(row)) rows.set(row._id, row);
  return [...rows.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

// One instance per focused screen and account. The API returns newest-first
// pages and does not include the conversation ID in every socket event.
export function startChat({ owner, active, socket, connect, release, fetchPage, post, update }) {
  const controller = new AbortController();
  const { signal } = controller;
  let room, joined, reading, refreshQueued = false, sending = false;
  let page = 0, more = true, rows = [];
  const current = () => !signal.aborted && active();
  const change = patch => { if (current()) update(patch); };

  function join() {
    if (!current() || !socket.connected || !room || joined) return;
    joined = true;
    socket.emit('chat:join', room);
  }
  function accept(data) {
    const conversation = data?.conversation;
    const id = conversation?._id;
    const account = conversation?.userId?._id ?? conversation?.userId;
    if ((account != null && account !== owner) || !validId(id) || (room && room !== id)) {
      throw Error('Invalid conversation');
    }
    room = id;
    join();
  }
  function merge(incoming) {
    rows = mergeMessages(rows, incoming);
    change({ messages: rows });
  }
  function onMessage(message) {
    if (!current() || !joined || !validMessage(message) ||
        (message.conversationId && message.conversationId !== room)) return;
    merge([message]);
  }
  function onConnect() {
    if (!current()) return;
    change({ online: true });
    join();
    // Also cover the gap between the initial HTTP response and a slow connection.
    if (room || page) void read(1);
  }
  function offline() {
    joined = false;
    change({ online: false });
  }

  async function read(number) {
    if (!current() || (number > 1 && !more)) return;
    if (reading) {
      if (number === 1) refreshQueued = true;
      return;
    }
    reading = true;
    change({ loading: !page, fetchingMore: number > 1, failed: false });
    try {
      const response = await fetchPage(number, 20, { signal });
      if (!current()) return;
      const data = response?.data;
      if (!response?.success || !Array.isArray(data?.messages) ||
          !data.messages.every(validMessage)) throw Error('Invalid history');
      if (data.conversation || data.messages.length) accept(data);
      if (number >= page) more = data.pagination?.hasMore ?? data.messages.length === 20;
      page = Math.max(number, page);
      merge([...data.messages].reverse());
      change({ page });
    } catch {
      change({ failed: number });
    } finally {
      reading = false;
      change({ loading: false, fetchingMore: false });
      if (refreshQueued && current()) {
        refreshQueued = false;
        void read(1);
      }
    }
  }

  async function send(body) {
    if (!current() || sending) return 'busy';
    sending = true;
    change({ sending: true });
    try {
      const response = await post(body, { signal });
      if (!current()) return 'stale';
      const data = response?.data;
      if (!response?.success || !validMessage(data?.message)) throw Error('Invalid message');
      accept(data);
      merge([data.message]);
      return 'sent';
    } catch {
      return current() ? 'failed' : 'stale';
    } finally {
      sending = false;
      change({ sending: false });
    }
  }

  socket.on('connect', onConnect);
  socket.on('disconnect', offline);
  socket.on('connect_error', offline);
  socket.on('chat:message', onMessage);
  const open = () => Promise.resolve(connect(socket, current)).catch(offline);
  void open();
  void read(1);
  return {
    send,
    more: () => page && !reading && read(page + 1),
    retry: number => {
      if (!current()) return;
      if (!socket.connected) void open();
      return read(number || 1);
    },
    close() {
      if (signal.aborted) return;
      controller.abort();
      if (joined && socket.connected) socket.emit('chat:leave', room);
      socket.off('connect', onConnect);
      socket.off('disconnect', offline);
      socket.off('connect_error', offline);
      socket.off('chat:message', onMessage);
      release(socket);
    },
  };
}
