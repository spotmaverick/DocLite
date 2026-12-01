const port = process.env.CDP_PORT || '9225';
const expression = process.argv.slice(2).join(' ');

const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = targets.find((item) => item.type === 'page');
if (!page) throw new Error('no page target');

const socket = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (!message.id || !pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  if (message.error) reject(new Error(JSON.stringify(message.error)));
  else resolve(message.result);
});

socket.addEventListener('open', async () => {
  try {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true
    });
    const remote = result.result;
    if (remote.subtype === 'error') {
      console.error(remote.description || JSON.stringify(remote));
      process.exitCode = 1;
    } else {
      console.log(JSON.stringify(remote.value ?? remote.description ?? remote, null, 2));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    socket.close();
  }
});

socket.addEventListener('error', (error) => {
  console.error(error.message || String(error));
  process.exitCode = 1;
});
