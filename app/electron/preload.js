const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('doclite', {
  openFile: () => ipcRenderer.invoke('dialog:open'),
  readFile: (filePath) => ipcRenderer.invoke('file:read', filePath),
  saveFile: (payload) => ipcRenderer.invoke('file:save', payload),
  saveFileAs: (payload) => ipcRenderer.invoke('dialog:save-as', payload),
  getVersion: () => ipcRenderer.invoke('app:version'),
  getLocale: () => ipcRenderer.invoke('app:locale'),
  setLanguage: (value) => ipcRenderer.send('app:set-language', value),
  setDirty: (value) => ipcRenderer.send('window:dirty', Boolean(value)),
  confirmClose: () => ipcRenderer.send('window:close-confirmed'),
  onSaveBeforeClose: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('app:save-before-close', listener);
    return () => ipcRenderer.removeListener('app:save-before-close', listener);
  },
  onRequestOpen: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('app:request-open', listener);
    return () => ipcRenderer.removeListener('app:request-open', listener);
  },
  print: (payload) => ipcRenderer.invoke('window:print', payload),
  exportDocx: (payload) => ipcRenderer.invoke('export:docx', payload),
  exportRtf: (payload) => ipcRenderer.invoke('export:rtf', payload),
  exportPdf: (payload) => ipcRenderer.invoke('export:pdf', payload),
  exportText: (payload) => ipcRenderer.invoke('export:text', payload),
  exportHtml: (payload) => ipcRenderer.invoke('export:html', payload),
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close'),
  onOpenPath: (callback) => {
    const handler = (_event, filePath) => callback(filePath);
    ipcRenderer.on('file:open-path', handler);
    return () => ipcRenderer.removeListener('file:open-path', handler);
  }
});
