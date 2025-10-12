const { app, BrowserWindow, ipcMain, dialog, Notification, Menu, Tray, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs').promises;

let mainWindow;
let tray = null;

// ===== CREATE WINDOW =====
function createWindow() {
  console.log('🚀 [MAIN] สร้าง window...');
  
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');
  mainWindow.webContents.openDevTools();

  console.log('✅ [MAIN] Window พร้อมแล้ว');

  // สร้าง System Tray
  createTray();

  // ซ่อน window แทนการปิดเมื่อกด X
  mainWindow.on('close', (event) => {
    if (!app.isQuiting) {
      event.preventDefault();
      mainWindow.hide();

      new Notification({
        title: 'Agent Wallboard',
        body: 'แอปยังทำงานอยู่ใน system tray\nคลิกขวาที่ icon เพื่อเปิดเมนู'
      }).show();
    }
  });
}

// ===== SYSTEM TRAY =====
function createTray() {
  console.log('🖱️ [MAIN] สร้าง system tray...');
  try {
    let trayIcon;
    try {
      trayIcon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png'));
      if (trayIcon.isEmpty()) throw new Error('Icon file not found');
    } catch {
      trayIcon = nativeImage.createEmpty();
    }

    if (process.platform === 'darwin') {
      trayIcon = trayIcon.resize({ width: 16, height: 16 });
      trayIcon.setTemplateImage(true);
    }

    tray = new Tray(trayIcon);

    const contextMenu = Menu.buildFromTemplate([
      {
        label: '📊 แสดง Wallboard',
        click: () => {
          mainWindow.show();
          mainWindow.focus();
        }
      },
      {
        label: '🔄 เปลี่ยนสถานะ',
        submenu: [
          { label: '🟢 Available', click: () => changeAgentStatusFromTray('Available') },
          { label: '🔴 Busy', click: () => changeAgentStatusFromTray('Busy') },
          { label: '🟡 Break', click: () => changeAgentStatusFromTray('Break') }
        ]
      },
      { type: 'separator' },
      { label: '⚙️ ตั้งค่า', click: () => console.log('⚙️ [TRAY] เปิดตั้งค่า') },
      { label: '❌ ออกจากโปรแกรม', click: () => { app.isQuiting = true; app.quit(); } }
    ]);

    tray.setContextMenu(contextMenu);
    tray.setToolTip('Agent Wallboard - Desktop App');

    tray.on('click', () => {
      if (mainWindow.isVisible()) mainWindow.hide();
      else {
        mainWindow.show();
        mainWindow.focus();
      }
    });

    console.log('✅ [MAIN] System tray พร้อมแล้ว');

  } catch (error) {
    console.error('❌ [MAIN] Error สร้าง tray:', error);
  }
}

// เปลี่ยนสถานะจาก tray
function changeAgentStatusFromTray(status) {
  console.log('🔄 [TRAY] เปลี่ยนสถานะเป็น:', status);

  mainWindow.webContents.send('status-changed-from-tray', {
    newStatus: status,
    timestamp: new Date().toISOString()
  });

  new Notification({
    title: 'สถานะเปลี่ยนแล้ว',
    body: `เปลี่ยนสถานะเป็น ${status} แล้ว`,
    icon: path.join(__dirname, 'assets', 'notification.png')
  }).show();
}

// ===== FILE SYSTEM APIS =====
ipcMain.handle('open-file', async () => { /* ... โค้ดเดิม ... */ });
ipcMain.handle('save-file', async (event, { content, fileName = 'export.txt' }) => { /* ... โค้ดเดิม ... */ });

// ===== NOTIFICATION APIS =====
ipcMain.handle('show-notification', (event, { title, body, urgent = false }) => { /* ... โค้ดเดิม ... */ });
ipcMain.handle('notify-agent-event', (event, { agentName, eventType, details }) => { /* ... โค้ดเดิม ... */ });

// ===== APP EVENTS =====
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (mainWindow === null) createWindow();
    else mainWindow.show();
  });
});

app.on('window-all-closed', () => {
  // ไม่ quit เพื่อให้ app ทำงานต่อใน tray
});

app.on('before-quit', () => {
  app.isQuiting = true;
});

// ===== IPC TRAY EVENTS (ถ้าต้องการ Renderer ควบคุม tray) =====
ipcMain.on('hide-to-tray', () => {
  if (mainWindow) mainWindow.hide();
});
ipcMain.on('show-app', () => {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
});
