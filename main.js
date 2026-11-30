// TechGestão Pro — janela do Windows. Abre o sistema online dentro de um programa.
const { app, BrowserWindow, Menu, shell, session, dialog } = require("electron");
const path = require("path");

// Endereço do sistema. Para testar em outro endereço: TECHGESTAO_URL=http://localhost:3000 npm start
const URL_SISTEMA = process.env.TECHGESTAO_URL || "https://www.techgestaopro.com/login";

let janela;

const ORIGEM = new URL(URL_SISTEMA).origin;
// Equipamentos que o PDV usa: impressora térmica/gaveta (USB), balança (serial), câmera (leitor de código).
const PERMISSOES = new Set(["serial", "usb", "media", "clipboard-sanitized-write", "notifications"]);

function origemConfiavel(url) {
  try { return new URL(url).origin === ORIGEM; } catch { return false; }
}

// Escolhe o equipamento: se só há um, usa direto; se há vários, pergunta.
async function escolher(lista, titulo, nomeDe, idDe) {
  if (lista.length === 0) return "";
  if (lista.length === 1) return idDe(lista[0]);
  const nomes = lista.map(nomeDe).slice(0, 8);
  const r = await dialog.showMessageBox(janela, {
    type: "question",
    title: titulo,
    message: titulo,
    buttons: [...nomes, "Cancelar"],
    cancelId: nomes.length,
  });
  return r.response >= nomes.length ? "" : idDe(lista[r.response]);
}

function configurarEquipamentos() {
  const ses = session.defaultSession;
  ses.setPermissionCheckHandler((_wc, permissao, origem) => PERMISSOES.has(permissao) && origemConfiavel(origem));
  ses.setPermissionRequestHandler((_wc, permissao, cb, detalhes) => cb(PERMISSOES.has(permissao) && origemConfiavel(detalhes.requestingUrl)));
  ses.setDevicePermissionHandler((d) => (d.deviceType === "serial" || d.deviceType === "usb") && origemConfiavel(d.origin));
  ses.on("select-serial-port", (event, portas, _wc, cb) => {
    event.preventDefault();
    escolher(portas, "Escolha a balança (porta serial)", (p) => `${p.displayName || p.portName} (${p.portName})`, (p) => p.portId).then(cb);
  });
  ses.on("select-usb-device", (event, dispositivos, _wc, cb) => {
    event.preventDefault();
    escolher(dispositivos, "Escolha a impressora", (d) => d.productName || `USB ${d.vendorId}:${d.productId}`, (d) => d.deviceId).then(cb);
  });
}

function criarJanela() {
  janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: "TechGestão Pro",
    icon: path.join(__dirname, "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  // Marca o programa: o sistema reconhece e mostra o menu em barra no topo.
  janela.webContents.setUserAgent(`${janela.webContents.getUserAgent()} TechGestaoDesktop`);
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
  app.whenReady().then(() => { configurarEquipamentos(); criarJanela(); });
  app.on("window-all-closed", () => app.quit());
}
