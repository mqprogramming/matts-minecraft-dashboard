import React, { useState, useEffect, useCallback } from 'react';
import { ToastProvider, useToast } from './ToastContext';
import TitleBar from './TitleBar';
import Sidebar from './Sidebar';
import Overview from './Overview';
import ServerControl from './ServerControl';
import VMControl from './VMControl';
import Backup from './Backup';
import Mods from './Mods';
import ServerConfigs from './ServerConfigs';
import Settings from './Settings';

function AppInner() {
  const toast = useToast();
  const [page, setPage] = useState('overview');
  const [profiles, setProfiles] = useState({ default: {} });
  const [activeProfile, setActiveProfile] = useState('default');
  const [cfg, setCfg] = useState({});
  const [sshConnected, setSSHConnected] = useState(false);
  const [sshLoading, setSSHLoading] = useState(false);

  const normalizeStore = (data) => {
    if (data && typeof data === 'object') {
      if (data.activeProfile && data.profiles && typeof data.profiles === 'object') {
        const active = typeof data.activeProfile === 'string' && data.profiles[data.activeProfile]
          ? data.activeProfile
          : Object.keys(data.profiles)[0] || 'default';
        return { activeProfile: active, profiles: data.profiles };
      }
      if (Object.keys(data).length) {
        return { activeProfile: 'default', profiles: { default: data } };
      }
    }
    return { activeProfile: 'default', profiles: { default: {} } };
  };

  useEffect(() => {
    window.electron.configGet().then((store) => {
      const normalized = normalizeStore(store);
      setProfiles(normalized.profiles);
      setActiveProfile(normalized.activeProfile);
      setCfg(normalized.profiles[normalized.activeProfile] || {});
    });
  }, []);

  const toggleSSH = useCallback(async () => {
    setSSHLoading(true);
    if (sshConnected) {
      await window.electron.sshDisconnect();
      setSSHConnected(false);
      toast('SSH disconnected', 'info');
    } else {
      if (!cfg.vmIp) {
        toast('Set VM IP in Settings first', 'warning');
        setSSHLoading(false);
        setPage('settings');
        return;
      }
      toast('Connecting via SSH...', 'info');
      const r = await window.electron.sshConnect(cfg);
      if (r.ok) {
        setSSHConnected(true);
        toast('SSH connected!', 'success');
      } else {
        toast('SSH failed: ' + r.error, 'error');
      }
    }
    setSSHLoading(false);
  }, [cfg, sshConnected, toast]);

  const handleSettingsSave = (store) => {
    const normalized = normalizeStore(store);
    setProfiles(normalized.profiles);
    setActiveProfile(normalized.activeProfile);
    setCfg(normalized.profiles[normalized.activeProfile] || {});
    if (sshConnected) {
      window.electron.sshDisconnect();
      setSSHConnected(false);
      toast('SSH disconnected — reconnect with new settings', 'info');
    }
  };

  const pageProps = { cfg, sshConnected };

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100vh', overflow:'hidden' }}>
      <TitleBar sshConnected={sshConnected} activeProfile={activeProfile} />
      <div style={{ display:'flex', flex:1, overflow:'hidden' }}>
        <Sidebar
          active={page}
          onNav={setPage}
          sshConnected={sshConnected}
          onSSHToggle={toggleSSH}
          sshLoading={sshLoading}
        />
        <div style={{ flex:1, overflow:'hidden', position:'relative' }}>
          <div style={{
            position:'absolute', inset:0,
            backgroundImage:'radial-gradient(ellipse at 20% 50%, rgba(74,144,217,0.03) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(90,170,60,0.02) 0%, transparent 50%)',
            pointerEvents:'none',
          }} />
          <div style={{ position:'relative', height:'100%', overflow:'hidden' }}>
            {page === 'overview'  && <Overview      {...pageProps} />}
            {page === 'server'    && <ServerControl {...pageProps} />}
            {page === 'vm'        && <VMControl     {...pageProps} />}
            {page === 'backup'    && <Backup        {...pageProps} />}
            {page === 'mods'      && <Mods          {...pageProps} />}
            {page === 'configs'   && <ServerConfigs {...pageProps} />}
            {page === 'settings'  && <Settings      onSave={handleSettingsSave} />}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}