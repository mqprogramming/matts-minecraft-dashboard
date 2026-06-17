import React, { useState, useEffect } from 'react';
import { useToast } from './ToastContext';

function Field({ label, hint, children }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
      <label className="mc-label">{label}</label>
      {children}
      {hint && <span style={{ fontSize:11, color:'#444' }}>{hint}</span>}
    </div>
  );
}

export default function Settings({ onSave }) {
  const toast = useToast();
  const [profiles, setProfiles] = useState({ default: {} });
  const [activeProfile, setActiveProfile] = useState('default');
  const [profileName, setProfileName] = useState('');
  const [cfg, setCfg] = useState({});
  const [saved, setSaved] = useState(false);

  const normalizeStore = (data) => {
    if (data && typeof data === 'object') {
      if (data.profiles && typeof data.profiles === 'object' && Object.keys(data.profiles).length) {
        const active = typeof data.activeProfile === 'string' && data.profiles[data.activeProfile]
          ? data.activeProfile
          : Object.keys(data.profiles)[0];
        return { activeProfile: active || 'default', profiles: data.profiles };
      }
      if (Object.keys(data).length) {
        return { activeProfile: 'default', profiles: { default: data } };
      }
    }
    return { activeProfile: 'default', profiles: { default: {} } };
  };

  useEffect(() => {
    window.electron.configGet().then((data) => {
      const store = normalizeStore(data);
      setProfiles(store.profiles);
      setActiveProfile(store.activeProfile);
      setProfileName(store.activeProfile);
      setCfg(store.profiles[store.activeProfile] || {});
    });
  }, []);

  const getStore = (nextCfg = cfg, nextActive = activeProfile, nextProfiles = profiles) => {
    return {
      activeProfile: nextActive,
      profiles: {
        ...nextProfiles,
        [nextActive]: nextCfg,
      },
    };
  };

  const saveStore = async (store) => {
    const r = await window.electron.configSave(store);
    if (!r.ok) {
      toast('Save failed: ' + r.error, 'error');
      return false;
    }
    setProfiles(store.profiles);
    setActiveProfile(store.activeProfile);
    return true;
  };

  const set = (key, val) => setCfg((current) => ({ ...current, [key]: val }));

  const selectProfile = async (profileName) => {
    const nextStore = { activeProfile: profileName, profiles };
    if (await saveStore(nextStore)) {
      setProfileName(profileName);
      setCfg(profiles[profileName] || {});
    }
  };

  const createProfile = async () => {
    const trimmed = profileName.trim();
    if (!trimmed) {
      toast('Enter a profile name.', 'error');
      return;
    }
    if (profiles[trimmed]) {
      toast('A profile with that name already exists.', 'error');
      return;
    }
    const nextProfiles = { ...profiles, [trimmed]: { ...cfg } };
    const nextStore = { activeProfile: trimmed, profiles: nextProfiles };
    if (!(await saveStore(nextStore))) return;
    setCfg({ ...cfg });
    setProfileName('');
    toast(`Profile "${trimmed}" created.`, 'success');
  };

  const renameProfile = async () => {
    const trimmed = profileName.trim();
    if (!trimmed) {
      toast('Enter a profile name.', 'error');
      return;
    }
    if (trimmed === activeProfile) {
      toast('Choose a different name to rename.', 'error');
      return;
    }
    if (profiles[trimmed]) {
      toast('A profile with that name already exists.', 'error');
      return;
    }
    const nextProfiles = { ...profiles };
    nextProfiles[trimmed] = nextProfiles[activeProfile];
    delete nextProfiles[activeProfile];
    const nextStore = { activeProfile: trimmed, profiles: nextProfiles };
    if (!(await saveStore(nextStore))) return;
    setProfileName(trimmed);
    toast(`Profile renamed to "${trimmed}".`, 'success');
  };

  const deleteProfile = async () => {
    if (Object.keys(profiles).length <= 1) {
      toast('You must keep at least one profile.', 'error');
      return;
    }
    if (!window.confirm(`Delete profile "${activeProfile}"?`)) return;
    const nextProfiles = { ...profiles };
    delete nextProfiles[activeProfile];
    const nextActive = Object.keys(nextProfiles)[0];
    const nextStore = { activeProfile: nextActive, profiles: nextProfiles };
    if (!(await saveStore(nextStore))) return;
    setCfg(nextProfiles[nextActive] || {});
    setProfileName(nextActive);
    toast(`Profile "${activeProfile}" deleted.`, 'info');
  };

  const save = async () => {
    const store = getStore();
    const r = await window.electron.configSave(store);
    if (r.ok) {
      toast('Settings saved!', 'success');
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      setProfiles(store.profiles);
      setActiveProfile(store.activeProfile);
      if (onSave) onSave(store);
    } else {
      toast('Save failed: ' + r.error, 'error');
    }
  };

  const reset = async () => {
    const data = await window.electron.configGet();
    const store = normalizeStore(data);
    setProfiles(store.profiles);
    setActiveProfile(store.activeProfile);
    setCfg(store.profiles[store.activeProfile] || {});
  };

  const inp = (key, placeholder, type='text') => (
    <input
      className="mc-input"
      type={type}
      value={cfg[key] || ''}
      onChange={e => set(key, e.target.value)}
      placeholder={placeholder}
    />
  );

  return (
    <div style={{ padding:28, overflowY:'auto', height:'100%' }}>
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontWeight:800, fontSize:22, letterSpacing:3, textTransform:'uppercase', textShadow:'2px 2px 0 #000' }}>
          Settings
        </h1>
        <p style={{ color:'#555', fontSize:13, marginTop:4 }}>Configure SSH access and server paths</p>
        <div style={{ marginTop:8, fontSize:12, color:'#8aa' }}>
          Active profile: <strong style={{ color:'#fff' }}>{activeProfile}</strong>
        </div>
      </div>

      <div className="mc-panel" style={{ padding:'20px 24px', marginBottom:18 }}>
        <div className="mc-section-title">Profile</div>
        <div style={{ display:'flex', gap:12, flexWrap:'wrap', alignItems:'center' }}>
          <select
            className="mc-input"
            value={activeProfile}
            onChange={(e) => selectProfile(e.target.value)}
            style={{ minWidth:220, maxWidth:320, width:'100%' }}
          >
            {Object.keys(profiles).map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <input
            className="mc-input"
            type="text"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            placeholder="Profile name"
            style={{ minWidth:220, maxWidth:320, flex:1 }}
          />
          <button className="mc-btn mc-btn-gray" onClick={createProfile} style={{ fontSize:13 }}>Create</button>
          <button className="mc-btn mc-btn-gray" onClick={renameProfile} style={{ fontSize:13 }}>Rename</button>
          <button className="mc-btn mc-btn-red" onClick={deleteProfile} style={{ fontSize:13 }}>Delete</button>
        </div>
        <p style={{ marginTop:12, fontSize:12, color:'#555' }}>
          Switch between connection profiles for different VM or server instances.
        </p>
      </div>

      {/* SSH */}
      <div className="mc-panel" style={{ padding:'20px 24px', marginBottom:18 }}>
        <div className="mc-section-title">SSH Connection</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          <Field label="VM Public IP" hint="Oracle Cloud instance public IP address">
            {inp('vmIp', '140.238.xxx.xxx')}
          </Field>
          <Field label="SSH Username" hint='Usually "ubuntu" (Ubuntu) or "opc" (Oracle Linux)'>
            {inp('sshUser', 'ubuntu')}
          </Field>
          <Field label="SSH Private Key Path" hint="Full path to your .pem or id_rsa key file">
            {inp('sshKeyPath', 'C:\\Users\\you\\.ssh\\id_rsa')}
          </Field>
          <Field label="SSH Password" hint="Leave blank if using key authentication">
            {inp('sshPassword', '••••••••', 'password')}
          </Field>
        </div>
      </div>

      {/* Minecraft via screen */}
      <div className="mc-panel" style={{ padding:'20px 24px', marginBottom:18 }}>
        <div className="mc-section-title">Minecraft Server (screen)</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          <Field label="Screen Session Name" hint='The name of the screen session (e.g. "minecraft")'>
            {inp('screenName', 'minecraft')}
          </Field>
          <Field label="Server Port" hint="Default: 25565">
            {inp('mcPort', '25565')}
          </Field>
          <Field label="Server Directory" hint="Full path to your Minecraft server folder on the VM" >
            {inp('mcDir', '/home/ubuntu/minecraft')}
          </Field>
          <Field label="Mods Directory" hint="Leave blank to use serverDir/mods">
            {inp('modsDir', '/home/ubuntu/minecraft/mods')}
          </Field>
          <div style={{ gridColumn:'1/-1' }}>
            <Field label="Start Command" hint="The java command used to launch the server">
              {inp('mcStartCmd', 'java -Xmx8G -Xms2G -jar server.jar nogui')}
            </Field>
          </div>
        </div>

        <div style={{ marginTop:16, padding:'12px 16px', background:'rgba(74,144,217,0.06)', border:'1px solid #2a3a5a', fontSize:12, color:'#6a8aaa' }}>
          <strong style={{ color:'#4a90d9' }}>How start works:</strong> The app runs{' '}
          <code style={{ fontFamily:'VT323, monospace', fontSize:14, color:'#a8ff78' }}>
            screen -dmS &lt;session&gt; bash -c 'cd &lt;dir&gt; &amp;&amp; &lt;start command&gt;'
          </code>
          <br />Stop sends <code style={{ fontFamily:'VT323, monospace', fontSize:14, color:'#a8ff78' }}>stop\n</code> to the screen session.
        </div>
      </div>

      {/* OCI (optional) */}
      <div className="mc-panel" style={{ padding:'20px 24px', marginBottom:18 }}>
        <div className="mc-section-title">Oracle Cloud (OCI) — Optional</div>
        <p style={{ fontSize:12, color:'#555', marginBottom:14 }}>Required only if you want VM start/stop/reboot controls. Leave blank to skip.</p>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          <Field label="OCI Region" hint='e.g. "us-ashburn-1"'>
            {inp('ociRegion', 'us-ashburn-1')}
          </Field>
          <Field label="Instance OCID">
            {inp('ociInstanceId', 'ocid1.instance.oc1...')}
          </Field>
          <Field label="Tenancy OCID">
            {inp('ociTenancyId', 'ocid1.tenancy.oc1...')}
          </Field>
          <Field label="User OCID">
            {inp('ociUserId', 'ocid1.user.oc1...')}
          </Field>
          <Field label="API Key Fingerprint">
            {inp('ociFingerprint', 'aa:bb:cc:dd:...')}
          </Field>
          <Field label="OCI Private Key Path">
            {inp('ociKeyPath', 'C:\\Users\\you\\.oci\\oci_api_key.pem')}
          </Field>
        </div>
      </div>

      <div style={{ display:'flex', gap:12 }}>
        <button className="mc-btn mc-btn-green" onClick={save} style={{ fontSize:14, padding:'10px 28px' }}>
          {saved ? '✓ Saved!' : '💾 Save Settings'}
        </button>
        <button className="mc-btn mc-btn-gray" onClick={reset} style={{ fontSize:13 }}>
          ↺ Reset
        </button>
      </div>
    </div>
  );
}
