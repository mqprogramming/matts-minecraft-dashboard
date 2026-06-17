const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  // Window
  minimize: () => ipcRenderer.invoke('win-minimize'),
  maximize: () => ipcRenderer.invoke('win-maximize'),
  close:    () => ipcRenderer.invoke('win-close'),

  // Config
  configGet:  ()    => ipcRenderer.invoke('config-get'),
  configSave: (cfg) => ipcRenderer.invoke('config-save', cfg),

  // SSH
  sshConnect:    (cfg) => ipcRenderer.invoke('ssh-connect', cfg),
  sshDisconnect: ()    => ipcRenderer.invoke('ssh-disconnect'),
  sshStatus:     ()    => ipcRenderer.invoke('ssh-status'),

  // Minecraft
  mcStart:    (cfg)       => ipcRenderer.invoke('mc-start', cfg),
  mcStop:     (cfg)       => ipcRenderer.invoke('mc-stop', cfg),
  mcRestart:  (cfg)       => ipcRenderer.invoke('mc-restart', cfg),
  mcStatus:   (cfg)       => ipcRenderer.invoke('mc-status', cfg),
  mcLogs:     (cfg)       => ipcRenderer.invoke('mc-logs', cfg),
  mcCommand:  (cfg, cmd)  => ipcRenderer.invoke('mc-command', { cfg, cmd }),
  mcPing:     (host, port) => ipcRenderer.invoke('mc-ping', { host, port }),
  serverResources: ()     => ipcRenderer.invoke('server-resources'),

// Backup
  backupChooseDir:  ()                        => ipcRenderer.invoke('backup-choose-dir'),
  backupSaveWorld:  (cfg)                     => ipcRenderer.invoke('backup-save-world', cfg),
  backupStopServer: (cfg)                     => ipcRenderer.invoke('backup-stop-server', cfg),
  backupCompress:   (cfg, timestamp)          => ipcRenderer.invoke('backup-compress', { cfg, timestamp }),
  backupTransfer:   (localDir, remoteZip, timestamp) => ipcRenderer.invoke('backup-transfer', { localDir, remoteZip, timestamp }),
  backupCleanup:    (cfg, remoteZip)          => ipcRenderer.invoke('backup-cleanup', { cfg, remoteZip }),
  backupRestart:    (cfg)                     => ipcRenderer.invoke('backup-restart', cfg),

  // Mods
  modsList:       (cfg)              => ipcRenderer.invoke('mods-list', cfg),
  modsUpload:     (cfg, localPaths)  => ipcRenderer.invoke('mods-upload', { cfg, localPaths }),
  modsDelete:     (cfg, modName)     => ipcRenderer.invoke('mods-delete', { cfg, modName }),
  modsChooseFiles: ()                => ipcRenderer.invoke('mods-choose-files'),

  // Config files
  configFileRead:  (cfg, filename)          => ipcRenderer.invoke('config-file-read', { cfg, filename }),
  configFileWrite: (cfg, filename, content) => ipcRenderer.invoke('config-file-write', { cfg, filename, content }),

  // VM
  vmStatus: ()       => ipcRenderer.invoke('vm-status'),
  vmAction: (action) => ipcRenderer.invoke('vm-action', action),
});
