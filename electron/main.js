const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const net = require('net');
const { NodeSSH } = require('node-ssh');

const isDev = !!process.env.ELECTRON_START_URL;
const CONFIG_PATH = path.join(os.homedir(), '.mc-dashboard.json');

let mainWindow;
let ssh = null;

// ── Window ─────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 1000,
    minHeight: 650,
    frame: false,
    backgroundColor: '#1a1a2e',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  const startUrl = isDev
    ? 'http://localhost:3000'
    : `file://${path.join(__dirname, '../build/index.html')}`;

  mainWindow.loadURL(startUrl);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// ── Window Controls ────────────────────────────────────────────
ipcMain.handle('win-minimize', () => mainWindow.minimize());
ipcMain.handle('win-maximize', () => mainWindow.isMaximized() ? mainWindow.unmaximize() : mainWindow.maximize());
ipcMain.handle('win-close', () => mainWindow.close());

// ── Config ─────────────────────────────────────────────────────
function normalizeConfigStore(data) {
  if (data && typeof data === 'object') {
    if (data.activeProfile && data.profiles && typeof data.profiles === 'object') {
      return {
        activeProfile: typeof data.activeProfile === 'string' ? data.activeProfile : 'default',
        profiles: data.profiles,
      };
    }
    if (Object.keys(data).length) {
      return { activeProfile: 'default', profiles: { default: data } };
    }
  }
  return { activeProfile: 'default', profiles: { default: {} } };
}

ipcMain.handle('config-get', () => {
  try {
    const raw = fs.existsSync(CONFIG_PATH) ? JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) : {};
    return normalizeConfigStore(raw);
  } catch {
    return { activeProfile: 'default', profiles: { default: {} } };
  }
});
ipcMain.handle('config-save', (_, cfg) => {
  try {
    const store = normalizeConfigStore(cfg);
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(store, null, 2));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// ── SSH ────────────────────────────────────────────────────────
ipcMain.handle('ssh-connect', async (_, cfg) => {
  try {
    if (ssh) { ssh.dispose(); ssh = null; }
    const s = new NodeSSH();
    const opts = { host: cfg.vmIp, username: cfg.sshUser, readyTimeout: 12000 };
    if (cfg.sshKeyPath && fs.existsSync(cfg.sshKeyPath)) opts.privateKeyPath = cfg.sshKeyPath;
    else if (cfg.sshPassword) opts.password = cfg.sshPassword;
    await s.connect(opts);
    ssh = s;
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; }
});

ipcMain.handle('ssh-disconnect', async () => {
  if (ssh) { ssh.dispose(); ssh = null; }
  return { ok: true };
});

ipcMain.handle('ssh-status', () => ({ connected: !!(ssh && ssh.isConnected()) }));

async function exec(cmd) {
  if (!ssh || !ssh.isConnected()) return { ok: false, error: 'SSH not connected' };
  try {
    const r = await ssh.execCommand(cmd);
    return { ok: true, stdout: r.stdout, stderr: r.stderr };
  } catch (e) { return { ok: false, error: e.message }; }
}

// ── Minecraft via screen ───────────────────────────────────────
ipcMain.handle('mc-start', async (_, cfg) => {
  const screen = cfg.screenName || 'minecraft';
  const startCmd = cfg.mcStartCmd || 'java -Xmx8G -Xms2G -jar server.jar nogui';
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';

  // Kill any dead/zombie session first
  await exec(`screen -S ${screen} -X quit 2>/dev/null; true`);
  await new Promise(r => setTimeout(r, 500));

  // Step 1: launch a bare screen session running bash
  await exec(`screen -dmS ${screen} bash`);
  await new Promise(r => setTimeout(r, 1000));

  // Step 2: cd into the server directory
  await exec(`screen -S ${screen} -X stuff "cd ${dir}\\n"`);
  await new Promise(r => setTimeout(r, 500));

  // Step 3: send the start command
  await exec(`screen -S ${screen} -X stuff "${startCmd}\\n"`);

  // Give it a moment then verify
  await new Promise(r => setTimeout(r, 2000));
  const check = await exec(`screen -list 2>/dev/null | grep -q ${screen}; echo $?`);
  const started = check.stdout.trim() === '0';
  return { ok: started, error: started ? undefined : 'Screen session not found — check screen is installed on the VM' };
});

ipcMain.handle('mc-restart', async (_, cfg) => {
  const screen = cfg.screenName || 'minecraft';
  const startCmd = cfg.mcStartCmd || 'java -Xmx8G -Xms2G -jar server.jar nogui';
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';

  // Graceful stop
  await exec(`screen -S ${screen} -X stuff "stop\\n"`);
  await new Promise(r => setTimeout(r, 8000));

  // Kill lingering session
  await exec(`screen -S ${screen} -X quit 2>/dev/null; true`);
  await new Promise(r => setTimeout(r, 500));

  // Step 1: launch a bare screen session running bash
  await exec(`screen -dmS ${screen} bash`);
  await new Promise(r => setTimeout(r, 1000));

  // Step 2: cd into the server directory
  await exec(`screen -S ${screen} -X stuff "cd ${dir}\\n"`);
  await new Promise(r => setTimeout(r, 500));

  // Step 3: send the start command
  await exec(`screen -S ${screen} -X stuff "${startCmd}\\n"`);

  // Verify
  await new Promise(r => setTimeout(r, 2000));
  const check = await exec(`screen -list 2>/dev/null | grep -q ${screen}; echo $?`);
  const started = check.stdout.trim() === '0';
  return { ok: started, error: started ? undefined : 'Screen session not found after restart' };
});

ipcMain.handle('mc-stop', async (_, cfg) => {
  const screen = cfg.screenName || 'minecraft';
  return exec(`screen -S ${screen} -X stuff "stop\\n"`);
});

ipcMain.handle('mc-status', async (_, cfg) => {
  const screen = cfg.screenName || 'minecraft';
  const r = await exec(`screen -list | grep ${screen}`);
  return { ok: true, running: r.ok && r.stdout.includes(screen) };
});

ipcMain.handle('mc-logs', async (_, cfg) => {
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';
  return exec(`tail -n 80 ${dir}/logs/latest.log 2>/dev/null || echo "[No log file found]"`);
});

ipcMain.handle('mc-command', async (_, { cfg, cmd }) => {
  const screen = cfg.screenName || 'minecraft';
  return exec(`screen -S ${screen} -X stuff "${cmd}\\n"`);
});

ipcMain.handle('mc-players', async (_, cfg) => {
  const screen = cfg.screenName || 'minecraft';
  // Write 'list' to console then grab last log line
  await exec(`screen -S ${screen} -X stuff "list\\n"`);
  await new Promise(r => setTimeout(r, 800));
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';
  return exec(`tail -n 5 ${dir}/logs/latest.log 2>/dev/null`);
});

// ── MC Ping (TCP status protocol) ─────────────────────────────
ipcMain.handle('mc-ping', async (_, { host, port = 25565 }) => {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(3000);
    socket.connect(port, host, () => {
      const buf = Buffer.alloc(7 + host.length);
      let i = 0;
      buf[i++] = 6 + host.length;
      buf[i++] = 0x00; buf[i++] = 0x00;
      buf[i++] = host.length;
      Buffer.from(host).copy(buf, i); i += host.length;
      buf.writeUInt16BE(port, i); i += 2;
      buf[i++] = 0x01;
      socket.write(buf);
      socket.write(Buffer.from([0x01, 0x00]));
    });
    let raw = Buffer.alloc(0);
    socket.on('data', d => {
      raw = Buffer.concat([raw, d]);
      try {
        const s = raw.indexOf('{'), e = raw.lastIndexOf('}');
        if (s !== -1 && e !== -1) {
          const info = JSON.parse(raw.slice(s, e + 1).toString());
          socket.destroy();
          resolve({ online: true, players: info.players || { online: 0, max: 0 }, version: info.version?.name || '', motd: info.description?.text || '' });
        }
      } catch {}
    });
    socket.on('timeout', () => { socket.destroy(); resolve({ online: false }); });
    socket.on('error', () => resolve({ online: false }));
  });
});

// ── Resources ──────────────────────────────────────────────────
ipcMain.handle('server-resources', async () => {
  const r = await exec(`echo "CPU:$(top -bn1 | grep 'Cpu(s)' | awk '{print $2}') MEM:$(free -m | awk 'NR==2{printf "%d/%d",$3,$2}') DISK:$(df -h / | awk 'NR==2{print $3"/"$2}')"`);
  return r;
});

// ── Backup ────────────────────────────────────────────────────
ipcMain.handle('backup-choose-dir', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose backup destination',
    properties: ['openDirectory', 'createDirectory'],
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('backup-save-world', async (_, cfg) => {
  const screen = cfg.screenName || 'minecraft';
  await exec(`screen -S ${screen} -X stuff "save-all\\n"`);
  await new Promise(r => setTimeout(r, 3000));
  return { ok: true };
});

ipcMain.handle('backup-stop-server', async (_, cfg) => {
  const screen = cfg.screenName || 'minecraft';
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';
  const logFile = `${dir}/logs/latest.log`;

  // Record log position before sending stop
  const logPos = await exec(`stat -c%s ${logFile} 2>/dev/null || echo 0`);
  const offset = parseInt(logPos.stdout.trim()) || 0;

  await exec(`screen -S ${screen} -X stuff "stop\\n"`);

  // Poll for shutdown completion
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 2000));
    const check = await exec(`tail -c +${offset} ${logFile} 2>/dev/null | grep -q "All dimensions are saved"; echo $?`);
    if (check.stdout.trim() === '0') {
      await new Promise(r => setTimeout(r, 2000));
      return { ok: true };
    }
  }
  return { ok: false, error: 'Server did not finish shutting down within 60 seconds' };
});

ipcMain.handle('backup-compress', async (_, { cfg, timestamp }) => {
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';
  const remoteZip = `/tmp/mc-backup-${timestamp}.tar.gz`;
  const zipResult = await exec(`tar -czf ${remoteZip} -C ${path.dirname(dir)} ${path.basename(dir)}`);
  if (!zipResult.ok || zipResult.stderr.includes('Error')) {
    return { ok: false, error: 'Compression failed: ' + (zipResult.stderr || zipResult.error) };
  }
  const sizeCheck = await exec(`stat -c%s ${remoteZip}`);
  const size = parseInt(sizeCheck.stdout.trim());
  if (!size || size < 1000) {
    await exec(`rm -f ${remoteZip}`);
    return { ok: false, error: `Archive too small (${size} bytes) — compression may have failed` };
  }
  return { ok: true, remoteZip, size };
});

ipcMain.handle('backup-transfer', async (_, { localDir, remoteZip, timestamp }) => {
  const localPath = path.join(localDir, `mc-backup-${timestamp}.tar.gz`);
  try {
    await ssh.getFile(localPath, remoteZip);
    return { ok: true, localPath, filename: path.basename(localPath) };
  } catch (e) {
    return { ok: false, error: 'Transfer failed: ' + e.message };
  }
});

ipcMain.handle('backup-cleanup', async (_, { cfg, remoteZip }) => {
  // Delete the zip from the server — verified with a follow-up check
  await exec(`rm -f ${remoteZip}`);
  const check = await exec(`test -f ${remoteZip}; echo $?`);
  const deleted = check.stdout.trim() === '1';
  return { ok: true, deleted };
});

ipcMain.handle('backup-restart', async (_, cfg) => {
  const screen = cfg.screenName || 'minecraft';
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';
  const startCmd = cfg.mcStartCmd || 'java -Xmx8G -Xms2G -jar server.jar nogui';
  await exec(`screen -S ${screen} -X stuff "cd ${dir}\\n"`);
  await new Promise(r => setTimeout(r, 500));
  await exec(`screen -S ${screen} -X stuff "${startCmd}\\n"`);
  return { ok: true };
});

// ── Mods ───────────────────────────────────────────────────────
ipcMain.handle('mods-list', async (_, cfg) => {
  const modsDir = cfg.modsDir || (cfg.mcDir || '/home/ubuntu/minecraft') + '/mods';
  const r = await exec(`ls -lh ${modsDir} 2>/dev/null | tail -n +2`);
  if (!r.ok) return { ok: false, error: r.error };
  const mods = r.stdout.trim().split('\n').filter(Boolean).map(line => {
    const parts = line.trim().split(/\s+/);
    return { name: parts[parts.length - 1], size: parts[4] || '?' };
  }).filter(m => m.name && m.name.endsWith('.jar'));
  return { ok: true, mods };
});

ipcMain.handle('mods-upload', async (_, { cfg, localPaths }) => {
  const modsDir = cfg.modsDir || (cfg.mcDir || '/home/ubuntu/minecraft') + '/mods';
  const results = [];
  for (const lp of localPaths) {
    try {
      const fname = path.basename(lp);
      await ssh.putFile(lp, `${modsDir}/${fname}`);
      results.push({ name: fname, ok: true });
    } catch (e) {
      results.push({ name: path.basename(lp), ok: false, error: e.message });
    }
  }
  return { ok: true, results };
});

ipcMain.handle('mods-delete', async (_, { cfg, modName }) => {
  const modsDir = cfg.modsDir || (cfg.mcDir || '/home/ubuntu/minecraft') + '/mods';
  // Sanitise - only allow .jar filenames
  if (!modName.endsWith('.jar') || modName.includes('/') || modName.includes('..')) {
    return { ok: false, error: 'Invalid mod filename' };
  }
  return exec(`rm -f "${modsDir}/${modName}"`);
});

ipcMain.handle('mods-choose-files', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select mod JARs to upload',
    filters: [{ name: 'Minecraft Mods', extensions: ['jar'] }],
    properties: ['openFile', 'multiSelections'],
  });
  return result.canceled ? [] : result.filePaths;
});

// ── Server Config Files ────────────────────────────────────────
ipcMain.handle('config-file-read', async (_, { cfg, filename }) => {
  const allowed = ['server.properties', 'ops.json', 'whitelist.json'];
  if (!allowed.includes(filename)) return { ok: false, error: 'File not allowed' };
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';
  return exec(`cat ${dir}/${filename}`);
});

ipcMain.handle('config-file-write', async (_, { cfg, filename, content }) => {
  const allowed = ['server.properties', 'ops.json', 'whitelist.json'];
  if (!allowed.includes(filename)) return { ok: false, error: 'File not allowed' };
  const dir = cfg.mcDir || '/home/ubuntu/minecraft';
  // Write via heredoc to avoid shell escaping issues
  const escaped = content.replace(/'/g, "'\\''");
  return exec(`cat > ${dir}/${filename} << 'MCEOF'\n${content}\nMCEOF`);
});

// ── OCI VM Status & Actions ────────────────────────────────────
async function ociRequest(method, cfg, action) {
  const https = require('https');
  const crypto = require('crypto');

  const host = `iaas.${cfg.ociRegion}.oraclecloud.com`;
  const basePath = `/20160918/instances/${cfg.ociInstanceId}`;
  const reqPath = method === 'POST' ? `${basePath}?action=${action}` : basePath;

  const date = new Date().toUTCString();

  let privateKey;
  try {
    privateKey = fs.readFileSync(cfg.ociKeyPath, 'utf8');
  } catch (e) {
    return { ok: false, error: 'Cannot read OCI key file: ' + e.message };
  }

  const keyId = `${cfg.ociTenancyId}/${cfg.ociUserId}/${cfg.ociFingerprint}`;

  let signingString;
  let authHeader;

  if (method === 'GET') {
    signingString = [
      `date: ${date}`,
      `(request-target): get ${reqPath}`,
      `host: ${host}`,
    ].join('\n');

    const sign = crypto.createSign('sha256');
    sign.update(signingString);
    const signature = sign.sign(privateKey, 'base64');

    authHeader = `Signature version="1",keyId="${keyId}",algorithm="rsa-sha256",` +
      `headers="date (request-target) host",signature="${signature}"`;
  } else {
    // POST requires content-type, content-length and x-content-sha256 in the signature
    const body = '';
    const contentLength = '0';
    const bodyHash = crypto.createHash('sha256').update(body).digest('base64');

    signingString = [
      `date: ${date}`,
      `(request-target): post ${reqPath}`,
      `host: ${host}`,
      `content-length: ${contentLength}`,
      `content-type: application/json`,
      `x-content-sha256: ${bodyHash}`,
    ].join('\n');

    const sign = crypto.createSign('sha256');
    sign.update(signingString);
    const signature = sign.sign(privateKey, 'base64');

    authHeader = `Signature version="1",keyId="${keyId}",algorithm="rsa-sha256",` +
      `headers="date (request-target) host content-length content-type x-content-sha256",` +
      `signature="${signature}"`;
  }

  return new Promise((resolve) => {
    const options = {
      hostname: host,
      path: reqPath,
      method,
      headers: {
        'Date': date,
        'Authorization': authHeader,
        'Content-Type': 'application/json',
        'Content-Length': '0',
        ...(method === 'POST' && {
          'x-content-sha256': crypto.createHash('sha256').update('').digest('base64'),
        }),
      },
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', c => data += c);
      res.on('end', () => {
        try {
          const body = JSON.parse(data);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({
              ok: true,
              state: body.lifecycleState,
              displayName: body.displayName,
              shape: body.shape,
              region: body.region,
            });
          } else {
            resolve({ ok: false, error: body.message || `HTTP ${res.statusCode}` });
          }
        } catch {
          resolve({ ok: false, error: `HTTP ${res.statusCode}: ${data}` });
        }
      });
    });

    req.on('error', e => resolve({ ok: false, error: e.message }));
    req.end();
  });
}

ipcMain.handle('vm-status', async () => {
  const raw = (() => {
    try { return fs.existsSync(CONFIG_PATH) ? JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) : {}; }
    catch { return {}; }
  })();
  const store = normalizeConfigStore(raw);
  const cfg = store.profiles[store.activeProfile] || {};
  if (!cfg.ociRegion || !cfg.ociInstanceId) return { ok: false, error: 'OCI not configured' };
  if (!cfg.ociTenancyId || !cfg.ociUserId || !cfg.ociFingerprint || !cfg.ociKeyPath) {
    return { ok: false, error: 'OCI credentials incomplete — check Settings' };
  }
  return ociRequest('GET', cfg);
});

ipcMain.handle('vm-action', async (_, action) => {
  const raw = (() => {
    try { return fs.existsSync(CONFIG_PATH) ? JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) : {}; }
    catch { return {}; }
  })();
  const store = normalizeConfigStore(raw);
  const cfg = store.profiles[store.activeProfile] || {};
  if (!cfg.ociRegion || !cfg.ociInstanceId) return { ok: false, error: 'OCI not configured' };
  if (!cfg.ociTenancyId || !cfg.ociUserId || !cfg.ociFingerprint || !cfg.ociKeyPath) {
    return { ok: false, error: 'OCI credentials incomplete — check Settings' };
  }

  const actionMap = {
    start: 'START',
    stop: 'SOFTSTOP',
    reboot: 'SOFTRESET',
    'force-stop': 'STOP',
    'force-reboot': 'RESET',
  };
  const ociAction = actionMap[action];
  if (!ociAction) return { ok: false, error: 'Unknown action: ' + action };

  return ociRequest('POST', cfg, ociAction);
});
