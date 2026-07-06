import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
  readFileStats: (filePath: string) => ipcRenderer.invoke('read-file-stats', filePath),
  analyzeFastq: (filePath: string) => ipcRenderer.invoke('analyze-fastq', filePath),
  saveSession: (data: string) => ipcRenderer.invoke('save-session', data),
  loadSession: () => ipcRenderer.invoke('load-session'),
  interpretQc: (result: any) => ipcRenderer.invoke('ai-interpret-qc', result),
  recommendNextSteps: (result: any) => ipcRenderer.invoke('ai-recommend-next-steps', result),
  compareSamples: (results: any[]) => ipcRenderer.invoke('ai-compare-samples', results),
  explainWarning: (warning: string, context: string) => ipcRenderer.invoke('ai-explain-warning', warning, context),
  onAnalysisProgress: (callback: (data: { filePath: string; progress: number }) => void) => {
    ipcRenderer.on('analysis-progress', (_event, data) => callback(data));
  },
});