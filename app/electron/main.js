const { app, BrowserWindow, ipcMain, dialog, shell, Menu, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const iconv = require('iconv-lite');
const writeFileAtomic = require('write-file-atomic');
const htmlToDocx = require('html-to-docx');
const htmlToRtf = require('html-to-rtf');

const isDev = !!process.env.VITE_DEV_SERVER_URL;
const MAX_READ_BYTES = 20 * 1024 * 1024;
const PRINT_PAGE_SIZES = new Set(['A4', 'A5', 'Letter']);

// The portable build keeps its settings and caches next to the executable.
// Installed builds never set PORTABLE_EXECUTABLE_DIR, so their userData path is unchanged.
const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
if (portableDir && app.isPackaged) {
  try {
    const portableData = path.join(portableDir, 'DocLiteData');
    fs.mkdirSync(portableData, { recursive: true });
    app.setPath('userData', portableData);
    app.setPath('sessionData', portableData);
  } catch {
    // Fall back to Electron's default userData path if the folder is read-only.
  }
}

function normalizePrintPageSize(value) {
  const name = String(value || '');
  return PRINT_PAGE_SIZES.has(name) ? name : 'A4';
}

let mainWindow = null;
let hasUnsavedChanges = false;
let closeConfirmed = false;
let closePromptOpen = false;

function decodeBuffer(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return { text: buffer.slice(3).toString('utf8'), encoding: 'utf-8', bom: true };
  }
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return { text: iconv.decode(buffer.slice(2), 'utf-16le'), encoding: 'utf-16le', bom: true };
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    return { text: iconv.decode(buffer.slice(2), 'utf-16be'), encoding: 'utf-16be', bom: true };
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return { text, encoding: 'utf-8', bom: false };
  } catch {
    return { text: iconv.decode(buffer, 'gb18030'), encoding: 'gb18030', bom: false };
  }
}

function detectEol(text) {
  const crlf = (text.match(/\r\n/g) || []).length;
  const lf = (text.match(/(^|[^\r])\n/g) || []).length;
  const cr = (text.match(/\r(?!\n)/g) || []).length;
  if (crlf >= lf && crlf >= cr && crlf > 0) return 'CRLF';
  if (cr > lf && cr > crlf) return 'CR';
  return 'LF';
}

function detectUiLanguage(locale) {
  const value = String(locale || '').replace(/_/g, '-').trim().toLowerCase();
  if (!value) return 'en';
  const [language, region] = value.split('-');
  if (language === 'zh') return 'zh';
  return ['cn', 'hk', 'mo', 'tw'].includes(region || '') ? 'zh' : 'en';
}

let uiLanguage = 'zh';

function tr(zh, en) {
  return uiLanguage === 'en' ? en : zh;
}

function readFileInfo(filePath) {
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) throw new Error(tr('只能打开文件，不能打开文件夹。', 'Only files can be opened, not folders.'));
  if (stat.size > MAX_READ_BYTES) {
    const sizeMb = (stat.size / 1024 / 1024).toFixed(1);
    throw new Error(
      tr(
        `文件过大（${sizeMb} MB），当前上限为 20 MB。`,
        `The file is too large (${sizeMb} MB). The current limit is 20 MB.`
      )
    );
  }
  const buffer = fs.readFileSync(filePath);
  const decoded = decodeBuffer(buffer);
  return {
    path: filePath,
    name: path.basename(filePath),
    text: decoded.text,
    encoding: decoded.encoding,
    bom: decoded.bom,
    eol: detectEol(decoded.text),
    size: stat.size
  };
}

function encodeForSave(text, encoding, bom) {
  let body;
  switch (encoding) {
    case 'utf-16le':
    case 'utf-16be':
      body = iconv.encode(text, encoding);
      break;
    case 'gb18030':
      body = iconv.encode(text, 'gb18030');
      break;
    default:
      body = Buffer.from(text, 'utf8');
  }
  if (!bom) return body;
  if (encoding === 'utf-8') return Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), body]);
  if (encoding === 'utf-16le') return Buffer.concat([Buffer.from([0xff, 0xfe]), body]);
  if (encoding === 'utf-16be') return Buffer.concat([Buffer.from([0xfe, 0xff]), body]);
  return body;
}

async function writeDocument(payload) {
  const { path: filePath, text, encoding = 'utf-8', eol = 'LF', bom = false } = payload;
  let normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (eol === 'CRLF') normalized = normalized.replace(/\n/g, '\r\n');
  else if (eol === 'CR') normalized = normalized.replace(/\n/g, '\r');
  const buffer = encodeForSave(normalized, encoding, bom);
  await writeFileAtomic(filePath, buffer);
  return { ok: true, path: filePath, name: path.basename(filePath) };
}

function exportFileName(suggestedName, extension) {
  const fallback = `${tr('未命名', 'Untitled')}.${extension}`;
  const name = String(suggestedName || '').trim() || fallback;
  return name.toLowerCase().endsWith(`.${extension}`) ? name : `${name}.${extension}`;
}

async function chooseExportPath(suggestedName, extension, filterName) {
  if (!mainWindow) return null;
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: exportFileName(suggestedName, extension),
    filters: [
      { name: filterName, extensions: [extension] },
      { name: tr('全部文件', 'All files'), extensions: ['*'] }
    ]
  });
  if (result.canceled || !result.filePath) return null;
  return result.filePath;
}

function rtfUnicodeEscape(rtf) {
  let out = '';
  for (const char of rtf) {
    const code = char.codePointAt(0);
    if (code < 128) {
      out += char;
      continue;
    }
    if (code <= 0xffff) {
      out += `\\u${code > 32767 ? code - 65536 : code}?`;
      continue;
    }
    const value = code - 0x10000;
    const high = 0xd800 + Math.floor(value / 0x400);
    const low = 0xdc00 + (value % 0x400);
    out += `\\u${high - 65536}?\\u${low - 65536}?`;
  }
  return out.replace('{\\rtf1\\ansi', '{\\rtf1\\ansi\\uc1');
}

const iconPng = path.join(__dirname, '..', 'build', 'icons', 'icon.png');
const iconIco = path.join(__dirname, '..', 'build', 'icons', 'icon.ico');

app.setName('小文 Doc Lite');
app.setAppUserModelId('com.doclite.app');

function createWindow() {
  const workArea = screen.getPrimaryDisplay().workArea;
  hasUnsavedChanges = false;
  closeConfirmed = false;
  closePromptOpen = false;
  mainWindow = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: Math.min(1440, workArea.width),
    height: Math.min(900, workArea.height),
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#ffffff',
    title: uiLanguage === 'en' ? 'Doc Lite' : '小文 Doc Lite',
    icon: process.platform === 'win32' ? iconIco : iconPng,
    frame: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (closeConfirmed || !hasUnsavedChanges) return;
    event.preventDefault();
    if (closePromptOpen) return;
    closePromptOpen = true;
    const target = mainWindow;
    void dialog
      .showMessageBox(target, {
        type: 'warning',
        buttons: [
          tr('全部保存并关闭', 'Save all and close'),
          tr('不保存', "Don't save"),
          tr('取消', 'Cancel')
        ],
        defaultId: 0,
        cancelId: 2,
        title: tr('未保存的文档', 'Unsaved documents'),
        message: tr('有文档尚未保存。', 'Some documents have unsaved changes.'),
        detail: tr('关闭前要保存所有未保存的文档吗？', 'Do you want to save all unsaved documents before closing?')
      })
      .then(({ response }) => {
        closePromptOpen = false;
        if (!mainWindow || mainWindow !== target) return;
        if (response === 2) return;
        if (response === 0) {
          mainWindow.webContents.send('app:save-before-close');
          return;
        }
        closeConfirmed = true;
        hasUnsavedChanges = false;
        mainWindow.close();
      })
      .catch(() => {
        closePromptOpen = false;
      });
  });

  mainWindow.webContents.on('did-fail-load', (_event, code, description, validatedURL) => {
    console.error('[renderer] failed to load', code, description, validatedURL);
  });
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('[renderer] did-finish-load', mainWindow.webContents.getURL());
  });

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isDev && !url.startsWith('file://')) {
      event.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendOpenPath(filePath) {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
  mainWindow.webContents.send('file:open-path', filePath);
}

function extractFileArg(argv) {
  const args = argv || [];
  for (const arg of args) {
    if (/\.(md|markdown|mdown|txt)$/i.test(arg) && fs.existsSync(arg)) return path.resolve(arg);
  }
  return null;
}

function buildMenu() {
  const template = [
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    {
      label: tr('文件', 'File'),
      submenu: [
        {
          label: tr('打开…', 'Open…'),
          accelerator: 'CmdOrCtrl+O',
          click: () => {
            mainWindow?.webContents.send('app:request-open');
          }
        },
        { type: 'separator' },
        {
          role: process.platform === 'darwin' ? 'close' : 'quit',
          label: process.platform === 'darwin' ? tr('关闭窗口', 'Close window') : tr('退出', 'Quit')
        }
      ]
    },
    { role: 'editMenu', label: tr('编辑', 'Edit') },
    { role: 'viewMenu', label: tr('视图', 'View') },
    { role: 'windowMenu', label: tr('窗口', 'Window') }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const filePath = extractFileArg(argv);
    if (filePath && mainWindow) sendOpenPath(filePath);
    else if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    uiLanguage = detectUiLanguage(app.getLocale() || process.env.LANG);
    buildMenu();
    createWindow();
    const filePath = extractFileArg(process.argv.slice(1));
    if (filePath) {
      mainWindow.webContents.once('did-finish-load', () => sendOpenPath(filePath));
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}

ipcMain.handle('dialog:open', async () => {
  if (!mainWindow) return null;
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Markdown', extensions: ['md', 'markdown', 'mdown', 'txt'] },
        { name: tr('全部文件', 'All files'), extensions: ['*'] }
      ]
    });
    if (result.canceled || !result.filePaths.length) return null;
    return result.filePaths.map((filePath) => {
      try {
        return readFileInfo(filePath);
      } catch (error) {
        return {
          path: filePath,
          name: path.basename(filePath),
          text: '',
          encoding: 'utf-8',
          bom: false,
          eol: 'LF',
          error: String(error && error.message ? error.message : error)
        };
      }
    });
  } catch (error) {
    return [{ path: '', name: '', text: '', encoding: 'utf-8', bom: false, eol: 'LF', error: String(error && error.message ? error.message : error) }];
  }
});

ipcMain.handle('file:read', async (_event, filePath) => {
  try {
    return readFileInfo(filePath);
  } catch (error) {
    return { error: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('file:save', async (_event, payload) => {
  try {
    return await writeDocument(payload);
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('dialog:save-as', async (_event, payload) => {
  if (!mainWindow) return null;
  try {
    const defaultPath = payload && payload.suggestedName ? payload.suggestedName : `${tr('未命名', 'Untitled')}.md`;
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath,
      filters: [
        { name: 'Markdown', extensions: ['md'] },
        { name: tr('全部文件', 'All files'), extensions: ['*'] }
      ]
    });
    if (result.canceled || !result.filePath) return null;
    const saved = await writeDocument({ ...payload, path: result.filePath });
    return { ...saved, filePath: result.filePath };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('app:version', () => app.getVersion());

ipcMain.handle('app:locale', () => {
  try {
    // app.getLocale() follows the OS language by default and also honours an
    // explicit --lang switch, which keeps locale testing straightforward.
    return app.getLocale() || app.getSystemLocale?.() || process.env.LANG || '';
  } catch {
    return '';
  }
});

ipcMain.on('app:set-language', (_event, value) => {
  const next = value === 'en' ? 'en' : 'zh';
  if (next === uiLanguage) return;
  uiLanguage = next;
  buildMenu();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setTitle(next === 'en' ? 'Doc Lite' : '小文 Doc Lite');
  }
});

ipcMain.handle('export:docx', async (_event, payload) => {
  try {
    const filePath = await chooseExportPath(payload?.suggestedName, 'docx', tr('Word 文档', 'Word document'));
    if (!filePath) return { ok: false, canceled: true };
    const buffer = await htmlToDocx(String(payload?.html || ''), null, {
      orientation: 'portrait',
      margins: { top: 720, right: 760, bottom: 720, left: 760 },
      font: 'Microsoft YaHei',
      fontSize: 11,
      title: path.basename(filePath, '.docx')
    });
    await writeFileAtomic(filePath, Buffer.from(buffer));
    return { ok: true, path: filePath };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('export:rtf', async (_event, payload) => {
  try {
    const format = payload?.format === 'wps' ? 'wps' : 'doc';
    const filePath = await chooseExportPath(
      payload?.suggestedName,
      format,
      format === 'wps' ? tr('WPS 文档', 'WPS document') : tr('Word 97-2003 文档', 'Word 97-2003 document')
    );
    if (!filePath) return { ok: false, canceled: true };
    const rtf = rtfUnicodeEscape(htmlToRtf.convertHtmlToRtf(String(payload?.html || '')));
    await writeFileAtomic(filePath, Buffer.from(rtf, 'utf8'));
    return { ok: true, path: filePath };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('export:text', async (_event, payload) => {
  try {
    const filePath = await chooseExportPath(payload?.suggestedName, 'txt', tr('纯文本', 'Plain text'));
    if (!filePath) return { ok: false, canceled: true };
    await writeFileAtomic(filePath, Buffer.from(String(payload?.text || ''), 'utf8'));
    return { ok: true, path: filePath };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('export:html', async (_event, payload) => {
  try {
    const filePath = await chooseExportPath(payload?.suggestedName, 'html', tr('HTML 网页', 'HTML page'));
    if (!filePath) return { ok: false, canceled: true };
    await writeFileAtomic(filePath, Buffer.from(String(payload?.html || ''), 'utf8'));
    return { ok: true, path: filePath };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('export:pdf', async (event, payload) => {
  try {
    const filePath = await chooseExportPath(payload?.suggestedName, 'pdf', tr('PDF 文档', 'PDF document'));
    if (!filePath) return { ok: false, canceled: true };
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) return { ok: false, error: tr('窗口不可用', 'Window is unavailable') };
    const pageSize = normalizePrintPageSize(payload?.pageSize);
    const buffer = await window.webContents.printToPDF({
      printBackground: true,
      pageSize,
      landscape: Boolean(payload?.landscape),
      preferCSSPageSize: true,
      margins: { marginType: 'none' }
    });
    await writeFileAtomic(filePath, buffer);
    return { ok: true, path: filePath };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
});

ipcMain.handle('window:print', async (event, payload) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window) return { ok: false, error: tr('窗口不可用', 'Window is unavailable') };
  const pageSize = normalizePrintPageSize(payload?.pageSize);
  return new Promise((resolve) => {
    window.webContents.print(
      {
        silent: false,
        printBackground: true,
        pageSize,
        landscape: Boolean(payload?.landscape),
        margins: { marginType: 'none' }
      },
      (success, failureReason) => resolve({ ok: success, error: failureReason || '' })
    );
  });
});

ipcMain.on('window:dirty', (event, value) => {
  if (BrowserWindow.fromWebContents(event.sender) === mainWindow) {
    hasUnsavedChanges = Boolean(value);
  }
});

ipcMain.on('window:close-confirmed', (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window || window !== mainWindow) return;
  closeConfirmed = true;
  hasUnsavedChanges = false;
  window.close();
});

ipcMain.on('window:minimize', (event) => {
  BrowserWindow.fromWebContents(event.sender)?.minimize();
});

ipcMain.on('window:maximize', (event) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window) return;
  if (window.isMaximized()) window.unmaximize();
  else window.maximize();
});

ipcMain.on('window:close', (event) => {
  BrowserWindow.fromWebContents(event.sender)?.close();
});
