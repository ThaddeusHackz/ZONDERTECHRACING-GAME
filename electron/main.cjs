const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
function create() {
  const icon = path.join(__dirname, '..', 'build', 'icon.png');
  const win = new BrowserWindow({ width: 1600, height: 900, backgroundColor: '#0b0f1a', autoHideMenuBar: true, title: 'ZonderTech Racing', icon: fs.existsSync(icon) ? icon : undefined, webPreferences: { contextIsolation: true } });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.webContents.on('before-input-event', (e, input) => { if (input.key === 'F11' && input.type === 'keyDown') win.setFullScreen(!win.isFullScreen()); });
}
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());
