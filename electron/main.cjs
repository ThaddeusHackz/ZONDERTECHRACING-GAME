const { app, BrowserWindow } = require('electron');
const path = require('path');
function create() {
  const win = new BrowserWindow({ width: 1600, height: 900, backgroundColor: '#000', autoHideMenuBar: true, webPreferences: { contextIsolation: true } });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
