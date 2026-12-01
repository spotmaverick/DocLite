const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
app.setPath('userData', path.join(root, '.icon-render-cache'));
const svgPath = path.join(root, 'build', 'icons', 'icon.svg');
const pngPath = path.join(root, 'build', 'icons', 'icon.png');
const icoPath = path.join(root, 'build', 'icons', 'icon.ico');
const htmlPath = path.join(root, 'build', 'icons', 'preview.html');

function buildIco(images) {
  const count = images.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);
  let offset = 6 + 16 * count;
  const entries = [];
  const payloads = [];
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    entries.push(entry);
    payloads.push(png);
  }
  return Buffer.concat([header, ...entries, ...payloads]);
}

async function main() {
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:transparent;overflow:hidden">
    <img src="icon.svg" width="672" height="672" style="display:block;width:672px;height:672px" />
  </body></html>`;
  fs.writeFileSync(htmlPath, html);
  const win = new BrowserWindow({
    width: 672,
    height: 672,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: { offscreen: true }
  });
  await win.loadFile(htmlPath);
  await new Promise((resolve) => setTimeout(resolve, 800));
  const shot = await win.webContents.capturePage({ x: 0, y: 0, width: 672, height: 672 });
  const square = shot.resize({ width: 1024, height: 1024, quality: 'best' });
  fs.writeFileSync(pngPath, square.toPNG());
  console.log('png', shot.getSize(), pngPath);
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const images = sizes.map((size) => {
    const resized = square.resize({ width: size, height: size, quality: 'best' });
    fs.writeFileSync(path.join(root, 'build', 'icons', `icon-${size}.png`), resized.toPNG());
    return { size, png: resized.toPNG() };
  });
  fs.writeFileSync(icoPath, buildIco(images));
  console.log('ico', icoPath);
  win.destroy();
}

app.disableHardwareAcceleration();
app.whenReady().then(main).then(() => app.quit()).catch((error) => {
  console.error(error);
  app.quit();
});
