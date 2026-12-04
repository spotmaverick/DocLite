export interface FileInfo {
  path: string;
  name: string;
  text: string;
  encoding: string;
  bom: boolean;
  eol: string;
  size?: number;
  error?: string;
}

interface SavePayload {
  path?: string;
  text: string;
  encoding: string;
  eol: string;
  bom: boolean;
  suggestedName?: string;
}

interface SaveResult {
  ok: boolean;
  path?: string;
  filePath?: string;
  name?: string;
  error?: string;
}

interface PrintResult {
  ok: boolean;
  error?: string;
}

interface PagePrintPayload {
  pageSize: 'A4' | 'A5' | 'Letter';
  landscape: boolean;
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
}

interface ExportResult {
  ok: boolean;
  canceled?: boolean;
  path?: string;
  error?: string;
}

interface DocLiteAPI {
  openFile(): Promise<FileInfo[] | null>;
  readFile(path: string): Promise<FileInfo>;
  saveFile(payload: SavePayload): Promise<SaveResult>;
  saveFileAs(payload: SavePayload): Promise<SaveResult | null>;
  getVersion(): Promise<string>;
  getLocale(): Promise<string>;
  setLanguage(value: 'zh' | 'en'): void;
  setDirty(value: boolean): void;
  confirmClose(): void;
  onSaveBeforeClose(callback: () => void): () => void;
  onRequestOpen(callback: () => void): () => void;
  print(payload?: PagePrintPayload): Promise<PrintResult>;
  exportDocx(payload: { html: string; suggestedName: string }): Promise<ExportResult | null>;
  exportRtf(payload: { format: 'doc' | 'wps'; html: string; suggestedName: string }): Promise<ExportResult | null>;
  exportPdf(payload: { suggestedName: string } & PagePrintPayload): Promise<ExportResult | null>;
  exportText(payload: { text: string; suggestedName: string }): Promise<ExportResult | null>;
  exportHtml(payload: { html: string; suggestedName: string }): Promise<ExportResult | null>;
  onOpenPath(callback: (path: string) => void): () => void;
  minimize(): void;
  maximize(): void;
  close(): void;
}

declare global {
  interface Window {
    doclite?: DocLiteAPI;
  }
}

export {};
