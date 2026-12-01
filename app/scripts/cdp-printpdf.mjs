import fs from 'node:fs';

const port = process.env.CDP_PORT || '9225';
const out = process.argv[2] || 'print-test.pdf';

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
    const result = await send('Page.printToPDF', {
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: false
    });
    fs.writeFileSync(out, Buffer.from(result.data, 'base64'));
    console.log(out, fs.statSync(out).size);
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
