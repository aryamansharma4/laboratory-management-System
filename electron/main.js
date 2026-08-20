const { app, BrowserWindow, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn, exec } = require("child_process");
const net = require("net");

const FLASK_HOST = "127.0.0.1";
const FLASK_PORT = 5000;
const MAX_WAIT_MS = 15000;
const POLL_INTERVAL_MS = 300;

let flaskProcess = null;
let mainWindow = null;
let backendLog = [];
let resolvedScriptPath = "";
let resolvedPythonCmd = "";

function logLine(line) {
  backendLog.push(String(line));
  if (backendLog.length > 60) backendLog.shift();
  console.log(line);
}

function getBackendScriptPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "backend", "app.py");
  }
  return path.join(__dirname, "..", "backend", "app.py");
}

function startFlask() {
  resolvedScriptPath = getBackendScriptPath();
  const scriptExists = fs.existsSync(resolvedScriptPath);

  logLine(`Backend script path: ${resolvedScriptPath}`);
  logLine(`Script exists on disk: ${scriptExists}`);

  if (!scriptExists) {
    logLine("app.py was NOT found at that path — this is a packaging problem, not Python.");
    return;
  }

  resolvedPythonCmd = process.platform === "win32" ? "python" : "python3";
  logLine(`Spawning: ${resolvedPythonCmd} "${resolvedScriptPath}"`);

  // IMPORTANT: shell: false (the default). When shell:true is used on
  // Windows, the command gets routed through cmd.exe, which can split
  // file paths containing spaces into pieces — exactly the bug we hit.
  // Spawning directly avoids any shell re-parsing of the path.
  flaskProcess = spawn(resolvedPythonCmd, [resolvedScriptPath], {
    cwd: path.dirname(resolvedScriptPath),
    shell: false,
    detached: false,
    stdio: ["ignore", "pipe", "pipe"],
  });

  flaskProcess.stdout.on("data", (data) => logLine(`[flask out] ${data}`.trim()));
  flaskProcess.stderr.on("data", (data) => logLine(`[flask err] ${data}`.trim()));

  flaskProcess.on("error", (err) => {
    logLine(`SPAWN ERROR: ${err.message}`);
  });

  flaskProcess.on("exit", (code, signal) => {
    logLine(`Flask process exited (code=${code}, signal=${signal})`);
  });
}

function waitForPort(port, host, timeoutMs) {
  return new Promise((resolve) => {
    const start = Date.now();
    const tryConnect = () => {
      const socket = net.createConnection({ port, host }, () => {
        socket.end();
        resolve(true);
      });
      socket.on("error", () => {
        socket.destroy();
        if (Date.now() - start >= timeoutMs) resolve(false);
        else setTimeout(tryConnect, POLL_INTERVAL_MS);
      });
    };
    tryConnect();
  });
}

function writeLogFile() {
  try {
    const logPath = path.join(app.getPath("userData"), "backend-debug.log");
    fs.writeFileSync(logPath, backendLog.join("\n"), "utf-8");
    return logPath;
  } catch (e) {
    return null;
  }
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const backendReady = await waitForPort(FLASK_PORT, FLASK_HOST, MAX_WAIT_MS);

  if (!backendReady) {
    const logPath = writeLogFile();
    const recentLog = backendLog.slice(-15).join("\n") || "(no output captured)";

    dialog.showErrorBox(
      "Backend not responding — diagnostic info",
      `Script path tried:\n${resolvedScriptPath}\n\n` +
        `Command tried:\n${resolvedPythonCmd}\n\n` +
        `Recent backend output:\n${recentLog}\n\n` +
        (logPath ? `Full log saved to:\n${logPath}` : "")
    );
  }

  const isDev = !app.isPackaged;
  if (isDev) {
    mainWindow.loadURL("http://localhost:5173");
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), "dist", "index.html"));
  }

  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.on("closed", () => (mainWindow = null));
}

function killFlask() {
  if (!flaskProcess || flaskProcess.killed) return;
  if (process.platform === "win32") {
    exec(`taskkill /PID ${flaskProcess.pid} /T /F`, () => {});
  } else {
    flaskProcess.kill("SIGTERM");
  }
}

app.whenReady().then(() => {
  startFlask();
  createWindow();
});

app.on("before-quit", killFlask);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});