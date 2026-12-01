const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

app.commandLine.appendSwitch('disable-gpu');

async function main() {
  const win = new BrowserWindow({
    width: 1280,
    height: 900,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'electron', 'preload.js'),
      contextIsolation: true,
      sandbox: true
    }
  });

  await win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  await new Promise((resolve) => setTimeout(resolve, 1200));

  const info = await win.webContents.executeJavaScript(`(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const tab = [...document.querySelectorAll('.tab')].find((x) => x.textContent.trim() === '视图');
    tab && tab.click();
    await sleep(250);
    const reading = [...document.querySelectorAll('.rbtn')].find((x) => x.textContent.trim() === '阅读');
    reading && reading.click();
    await sleep(900);
    const preview = [...document.querySelectorAll('.rbtn')].find((x) => x.textContent.trim() === '打印预览');
    preview && preview.click();
    await sleep(1400);
    const stack = document.querySelector('.print-paged .page-stack');
    return {
      cards: document.querySelectorAll('.print-paged .page-card').length,
      ready: stack && stack.dataset.ready
    };
  })()`);

  const pdf = await win.webContents.printToPDF({
    printBackground: true,
    pageSize: 'A4',
    landscape: false,
    preferCSSPageSize: true,
    margins: { marginType: 'none' }
  });

  const out = path.join(__dirname, '..', 'check-print-pdf-probe.pdf');
  fs.writeFileSync(out, pdf);
  const raw = pdf.toString('latin1');
  const pages = (raw.match(/\/Type\s*\/Page\b/g) || []).length;
  console.log(JSON.stringify({ info, bytes: pdf.length, pdfPageObjects: pages, out }, null, 2));
  win.destroy();
  app.quit();
}

app.whenReady().then(main).catch((error) => {
  console.error(error);
  app.quit();
});
