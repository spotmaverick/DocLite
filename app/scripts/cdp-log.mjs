const port = process.env.CDP_PORT || '9225';
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = targets.find((item) => item.type === 'page');
if (!page) throw new Error('no page target');

const socket = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();
const events = [];

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(JSON.stringify(message.error)));
    else resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.exceptionThrown') {
    events.push({ type: 'exception', text: message.params.exceptionDetails?.text, description: message.params.exceptionDetails?.exception?.description });
  }
  if (message.method === 'Runtime.consoleAPICalled') {
    events.push({ type: 'console', level: message.params.type, text: message.params.args?.map((arg) => arg.value ?? arg.description).join(' ') });
  }
  if (message.method === 'Log.entryAdded') {
    events.push({ type: 'log', level: message.params.entry?.level, text: message.params.entry?.text });
  }
});

socket.addEventListener('open', async () => {
  try {
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Runtime.evaluate', {
      expression: `(async () => {
        const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const render = [...document.querySelectorAll('.rbtn')].find((x) => x.textContent.trim() === '渲染');
        render && render.click();
        await sleep(400);
        const reading = [...document.querySelectorAll('.rbtn')].find((x) => x.textContent.trim() === '阅读');
        reading && reading.click();
        await sleep(2200);
        return {
          cards: document.querySelectorAll('.page-card').length,
          ready: document.querySelector('.page-stack')?.dataset.ready,
          loading: document.querySelector('.page-loading')?.textContent
        };
      })()`,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true
    });
    console.log(JSON.stringify({ events, count: events.length }, null, 2));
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
