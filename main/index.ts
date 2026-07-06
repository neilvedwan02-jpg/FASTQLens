import { app, BrowserWindow, ipcMain, dialog, protocol } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { parseFastqFile } from './fastq-parser';
import { runQcAnalysis, QcResult } from './qc-engine';
import { aiInterpretQc, aiRecommendNextSteps, aiCompareSamples, aiExplainWarning } from './ai-service';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'FastQ Lens',
    backgroundColor: '#FAFBFC',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'hiddenInset',
    frame: process.platform === 'darwin' ? true : false,
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  if (process.platform !== 'darwin') {
    mainWindow.setMenu(null);
  }
}

app.whenReady().then(() => {
  protocol.registerFileProtocol('local-file', (request, callback) => {
    const filePath = request.url.replace('local-file://', '');
    callback({ path: filePath });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('open-file-dialog', async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'FASTQ Files', extensions: ['fastq', 'fq', 'fastq.gz', 'fq.gz'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  return result.filePaths;
});

ipcMain.handle('read-file-stats', async (_event, filePath: string) => {
  try {
    const stats = fs.statSync(filePath);
    return { size: stats.size, mtime: stats.mtimeMs };
  } catch {
    return null;
  }
});

ipcMain.handle('analyze-fastq', async (_event, filePath: string) => {
  try {
    const reads = await parseFastqFile(filePath, (progress) => {
      mainWindow?.webContents.send('analysis-progress', { filePath, progress });
    });
    const result = runQcAnalysis(reads, filePath);
    return { success: true, data: result };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('save-session', async (_event, data: string) => {
  const userDataPath = app.getPath('userData');
  const sessionPath = path.join(userDataPath, 'session.json');
  fs.writeFileSync(sessionPath, data);
  return true;
});

ipcMain.handle('load-session', async () => {
  const userDataPath = app.getPath('userData');
  const sessionPath = path.join(userDataPath, 'session.json');
  if (fs.existsSync(sessionPath)) {
    return fs.readFileSync(sessionPath, 'utf-8');
  }
  return null;
});

ipcMain.handle('ai-interpret-qc', async (_event, result: QcResult) => {
  try {
    const text = await aiInterpretQc(result);
    return { success: true, text };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('ai-recommend-next-steps', async (_event, result: QcResult) => {
  try {
    const text = await aiRecommendNextSteps(result);
    return { success: true, text };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('ai-compare-samples', async (_event, results: QcResult[]) => {
  try {
    const text = await aiCompareSamples(results);
    return { success: true, text };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('ai-explain-warning', async (_event, warning: string, context: string) => {
  try {
    const text = await aiExplainWarning(warning, context);
    return { success: true, text };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});