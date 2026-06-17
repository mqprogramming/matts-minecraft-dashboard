# ⬛ MC Dashboard

A Minecraft launcher–styled Electron + React desktop app for managing your Oracle Cloud Minecraft server.

---

## Features

| Page | What it does |
|---|---|
| **Overview** | Live server ping, player count, CPU/RAM/disk usage |
| **Server Control** | Start, stop, restart via `screen`, live log tail |
| **Console** | Send commands directly to the running server, command history |
| **Backup** | Stop → compress world → transfer to your PC → restart (you pick the folder each time) |
| **Mods** | Upload `.jar` files via SFTP, view and remove existing mods |
| **Server Files** | Edit `server.properties`, `ops.json`, `whitelist.json` directly |
| **Settings** | SSH credentials, screen session name, server paths |

---

## Prerequisites

Install these before anything else:

1. **Node.js 18+** — https://nodejs.org (choose LTS)
2. **Git** (optional, for cloning) — https://git-scm.com

---

## Running in Development

```bash
# 1. Install dependencies
npm install

# 2. Start in dev mode (opens React + Electron together)
npm run dev
```

---

## Building a Windows Installer (.exe)

This creates a proper Windows installer in the `dist/` folder that anyone can run — no Node.js needed.

### Step 1 — Install dependencies
```bash
npm install
```

### Step 2 — Build the React app
```bash
npm run build
```
This creates an optimised production build in the `build/` folder.

### Step 3 — Package as Windows installer
```bash
npm run dist
```

This will create:
```
dist/
  MC Dashboard Setup 1.0.0.exe   ← Windows NSIS installer
```

Double-click the installer, choose an install directory, and you're done. It will:
- Create a Start Menu shortcut
- Create a Desktop shortcut
- Allow you to uninstall from Add/Remove Programs

### Optional: Portable .exe (no installer)

Add `"portable"` to the win targets in `package.json`:
```json
"win": {
  "target": [
    { "target": "nsis",     "arch": ["x64"] },
    { "target": "portable", "arch": ["x64"] }
  ]
}
```
Then run `npm run dist` again.

---

## First-Time Setup (in the app)

### 1. Open Settings and fill in:

**SSH Connection**
- **VM Public IP** — Found in OCI Console → Compute → Instances
- **SSH Username** — `ubuntu` for Ubuntu images, `opc` for Oracle Linux
- **SSH Private Key Path** — e.g. `C:\Users\you\.ssh\id_rsa` (the key you used when creating the VM)

**Minecraft Server**
- **Screen Session Name** — The name you use for your screen session (default: `minecraft`)
- **Server Directory** — Full path on the VM, e.g. `/home/ubuntu/minecraft`
- **Start Command** — e.g. `java -Xmx8G -Xms2G -jar server.jar nogui`
- **Server Port** — Default `25565`

### 2. Click **Save Settings**

### 3. Click **Connect SSH** in the sidebar

---

## Setting up Minecraft as a screen session on your VM

If you're not already running the server via screen, SSH into your VM and do:

```bash
# Install screen if not present
sudo apt install screen -y

# Start the server in a named screen session
cd /home/ubuntu/minecraft
screen -dmS minecraft java -Xmx8G -Xms2G -jar server.jar nogui

# Verify it's running
screen -list
```

To attach to the session manually:
```bash
screen -r minecraft
# Detach with Ctrl+A then D
```

---

## Backup Notes

- Backups compress the `world/` folder only (not configs or mods)
- The server will be offline for ~10-15 seconds during backup
- Files are named `mc-backup-YYYY-MM-DDTHH-MM-SS.tar.gz`
- To restore: copy the file to your VM and run `tar -xzf mc-backup-*.tar.gz`

---

## SSH Key Setup (if you don't have one)

```powershell
# In PowerShell or Git Bash on Windows
ssh-keygen -t rsa -b 4096 -f C:\Users\YourName\.ssh\id_rsa

# Copy the public key to your VM
type C:\Users\YourName\.ssh\id_rsa.pub
# Add the contents of this to ~/.ssh/authorized_keys on your VM
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| SSH fails "Key rejected" | Make sure the public key is in `~/.ssh/authorized_keys` on the VM |
| SSH fails "Connection timed out" | Check the VM's Security List in OCI allows port 22 inbound |
| MC ping shows offline but server is running | Check the Security List allows port 25565 inbound |
| Screen session not found | Check the session name matches exactly in Settings |
| Mods folder not found | Set the full path in Settings → Mods Directory |
| Build fails on Windows | Make sure you have Visual Studio Build Tools installed, or run `npm install --global windows-build-tools` |
