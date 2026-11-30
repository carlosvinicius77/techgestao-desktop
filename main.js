// TechGestão Pro — janela do Windows. Abre o sistema online dentro de um programa.
const { app, BrowserWindow, Menu, shell } = require("electron");
const path = require("path");

// Endereço do sistema. Para testar em outro endereço: TECHGESTAO_URL=http://localhost:3000 npm start
const URL_SISTEMA = process.env.TECHGESTAO_URL || "https://www.techgestaopro.com/login";

let janela;

function criarJanela() {
  janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "TechGestão Pro",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  Menu.setApplicationMenu(null);
  janela.maximize();
  janela.loadURL(URL_SISTEMA);

  // Sem internet: mostra página de aviso com botão "tentar de novo"
  janela.webContents.on("did-fail-load", (_e, codigo, _d, _u, principal) => {
    if (principal && codigo !== -3) janela.loadFile(path.join(__dirname, "offline.html"));
  });

  // Links externos abrem no navegador, não dentro do programa
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(new URL(URL_SISTEMA).origin)) {
      shell.openExternal(url);
      return { action: "deny" };
    }
    return { action: "allow" };
  });
}

// Só uma cópia do programa aberta por vez
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (janela) { if (janela.isMinimized()) janela.restore(); janela.focus(); }
  });
  app.whenReady().then(criarJanela);
  app.on("window-all-closed", () => app.quit());
}
