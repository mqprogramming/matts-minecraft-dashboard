const noop = async () => ({ ok: false, error: 'Not running in Electron' });
const noopFalse = async () => ({ connected: false });

const stub = {
  // Window
  minimize: noop,
  maximize: noop,
  close: noop,

  // Config
  configGet: async () => ({ activeProfile: 'default', profiles: { default: {} } }),
  configSave: async () => ({ ok: true }),

  // SSH
  sshConnect: noop,
  sshDisconnect: noop,
  sshStatus: noopFalse,

  // Minecraft
  mcStart: noop,
  mcStop: noop,
  mcRestart: noop,
  mcStatus: async () => ({ ok: true, running: false }),
  mcLogs: async () => ({ ok: true, stdout: '[Running in browser — no SSH available]' }),
  mcCommand: noop,
  mcPing: async () => ({ online: false }),
  serverResources: async () => ({ ok: false }),

  // VM
  vmStatus: async () => ({ ok: false, error: 'Not in Electron' }),
  vmAction: async () => ({ ok: false, error: 'Not in Electron' }),

// Backup
  backupChooseDir:  async () => null,
  backupSaveWorld:  async () => ({ ok: false, error: 'Not in Electron' }),
  backupStopServer: async () => ({ ok: false, error: 'Not in Electron' }),
  backupCompress:   async () => ({ ok: false, error: 'Not in Electron' }),
  backupTransfer:   async () => ({ ok: false, error: 'Not in Electron' }),
  backupCleanup:    async () => ({ ok: false, error: 'Not in Electron' }),
  backupRestart:    async () => ({ ok: false, error: 'Not in Electron' }),

  // Mods
  modsList: async () => ({ ok: true, mods: [] }),
  modsUpload: noop,
  modsDelete: noop,
  modsChooseFiles: async () => [],

  // Config files
  configFileRead: async () => ({ ok: false, error: 'Not in Electron' }),
  configFileWrite: noop,
};

if (!window.electron) {
  window.electron = stub;
}