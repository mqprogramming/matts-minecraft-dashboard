import React, { useState, useCallback } from 'react';
import { useToast } from './ToastContext';

// ── server.properties definitions ────────────────────────────────
const PROPS_SCHEMA = [
  {
    category: 'Network',
    fields: [
      { key: 'server-ip',        label: 'Server IP',        type: 'text',   desc: 'Leave blank to listen on all interfaces' },
      { key: 'server-port',      label: 'Server Port',      type: 'number', desc: 'Default: 25565' },
      { key: 'online-mode',      label: 'Online Mode',      type: 'bool',   desc: 'Verify players against Mojang servers' },
      { key: 'max-players',      label: 'Max Players',      type: 'number', desc: 'Maximum simultaneous players' },
      { key: 'network-compression-threshold', label: 'Compression Threshold', type: 'number', desc: 'Bytes before compressing packets (-1 to disable)' },
    ],
  },
  {
    category: 'Gameplay',
    fields: [
      { key: 'gamemode',          label: 'Default Gamemode', type: 'select', options: ['survival','creative','adventure','spectator'] },
      { key: 'difficulty',        label: 'Difficulty',       type: 'select', options: ['peaceful','easy','normal','hard'] },
      { key: 'hardcore',          label: 'Hardcore',         type: 'bool',   desc: 'Players are banned on death' },
      { key: 'pvp',               label: 'PvP',              type: 'bool',   desc: 'Allow player vs player combat' },
      { key: 'allow-flight',      label: 'Allow Flight',     type: 'bool',   desc: 'Permit flight in survival mode' },
      { key: 'force-gamemode',    label: 'Force Gamemode',   type: 'bool',   desc: 'Force players into default gamemode on join' },
    ],
  },
  {
    category: 'World',
    fields: [
      { key: 'level-name',        label: 'World Name',       type: 'text',   desc: 'Name of the world folder' },
      { key: 'level-seed',        label: 'World Seed',       type: 'text',   desc: 'Leave blank for random seed' },
      { key: 'level-type',        label: 'World Type',       type: 'select', options: ['default','flat','largeBiomes','amplified','buffet'] },
      { key: 'generate-structures', label: 'Generate Structures', type: 'bool', desc: 'Villages, temples, etc.' },
      { key: 'max-world-size',    label: 'Max World Size',   type: 'number', desc: 'Maximum radius in blocks' },
      { key: 'view-distance',     label: 'View Distance',    type: 'number', desc: 'Chunks sent to player (2-32)' },
      { key: 'simulation-distance', label: 'Sim Distance',  type: 'number', desc: 'Chunks with active entities' },
    ],
  },
  {
    category: 'Security & Access',
    fields: [
      { key: 'white-list',        label: 'Whitelist',        type: 'bool',   desc: 'Only allow whitelisted players' },
      { key: 'enforce-whitelist', label: 'Enforce Whitelist',type: 'bool',   desc: 'Kick non-whitelisted players on reload' },
      { key: 'op-permission-level', label: 'Op Permission Level', type: 'select', options: ['1','2','3','4'] },
      { key: 'enable-rcon',       label: 'Enable RCON',      type: 'bool',   desc: 'Remote console access' },
      { key: 'rcon.port',         label: 'RCON Port',        type: 'number', desc: 'Default: 25575' },
      { key: 'enable-query',      label: 'Enable Query',     type: 'bool',   desc: 'GameSpy4 query protocol' },
    ],
  },
  {
    category: 'Performance',
    fields: [
      { key: 'max-tick-time',     label: 'Max Tick Time (ms)', type: 'number', desc: '-1 to disable watchdog' },
      { key: 'entity-broadcast-range-percentage', label: 'Entity Broadcast %', type: 'number', desc: '10-1000' },
      { key: 'use-native-transport', label: 'Native Transport', type: 'bool', desc: 'Use Netty epoll on Linux' },
      { key: 'sync-chunk-writes', label: 'Sync Chunk Writes', type: 'bool', desc: 'Synchronous chunk saving' },
    ],
  },
  {
    category: 'Miscellaneous',
    fields: [
      { key: 'motd',              label: 'MOTD',             type: 'text',   desc: 'Message shown in server list' },
      { key: 'allow-nether',      label: 'Allow Nether',     type: 'bool' },
      { key: 'enable-command-block', label: 'Command Blocks', type: 'bool' },
      { key: 'spawn-monsters',    label: 'Spawn Monsters',   type: 'bool' },
      { key: 'spawn-animals',     label: 'Spawn Animals',    type: 'bool' },
      { key: 'spawn-npcs',        label: 'Spawn NPCs',       type: 'bool' },
      { key: 'spawn-protection',  label: 'Spawn Protection', type: 'number', desc: 'Radius around spawn point' },
    ],
  },
];

// Parse server.properties text into a key/value map
function parseProperties(text) {
  const map = {};
  (text || '').split('\n').forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eq = trimmed.indexOf('=');
    if (eq === -1) return;
    map[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  });
  return map;
}

// Serialise a key/value map back to server.properties text
function serializeProperties(map) {
  return Object.entries(map)
    .map(([k, v]) => `${k}=${v}`)
    .join('\n') + '\n';
}

// ── server.properties editor ──────────────────────────────────────
function PropertiesEditor({ cfg, sshConnected }) {
  const toast = useToast();
  const [rawText, setRawText]   = useState('');
  const [propMap, setPropMap]   = useState({});
  const [loaded, setLoaded]     = useState(false);
  const [dirty, setDirty]       = useState(false);
  const [saving, setSaving]     = useState(false);
  const [loading, setLoading]   = useState(false);
  const [openCats, setOpenCats] = useState({ Network:true, Gameplay:true });

  const load = async () => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    setLoading(true);
    const r = await window.electron.configFileRead(cfg, 'server.properties');
    setLoading(false);
    if (r.ok) {
      setRawText(r.stdout);
      setPropMap(parseProperties(r.stdout));
      setLoaded(true);
      setDirty(false);
    } else toast('Failed to load: ' + r.error, 'error');
  };

  const save = async () => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    setSaving(true);
    const r = await window.electron.configFileWrite(cfg, 'server.properties', rawText);
    setSaving(false);
    if (r.ok) { setDirty(false); toast('server.properties saved!', 'success'); }
    else toast('Save failed: ' + r.error, 'error');
  };

  const setGuiProp = (key, value) => {
    const updated = { ...propMap, [key]: value };
    setPropMap(updated);
    setRawText(serializeProperties(updated));
    setDirty(true);
  };

  const onRawChange = (text) => {
    setRawText(text);
    setPropMap(parseProperties(text));
    setDirty(true);
  };

  const toggleCat = (cat) => setOpenCats(o => ({ ...o, [cat]: !o[cat] }));

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
      {/* Toolbar */}
      <div style={{ display:'flex', gap:10, marginBottom:14, flexShrink:0 }}>
        <button className="mc-btn mc-btn-blue" onClick={load} disabled={!sshConnected || loading} style={{ fontSize:11, padding:'6px 14px' }}>
          {loading ? '...' : loaded ? '↻ Reload' : '⬇ Load File'}
        </button>
        {loaded && (
          <button className={`mc-btn ${dirty ? 'mc-btn-green' : 'mc-btn-gray'}`}
            onClick={save} disabled={!dirty || saving} style={{ fontSize:11, padding:'6px 14px' }}>
            {saving ? '...' : '💾 Save to Server'}
          </button>
        )}
        {dirty && <span style={{ alignSelf:'center', fontSize:11, color:'#f5c518' }}>● Unsaved changes</span>}
        {!sshConnected && <span style={{ alignSelf:'center', fontSize:11, color:'#c0392b' }}>⚠ Connect SSH to load</span>}
      </div>

      {!loaded ? (
        <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', color:'#333', fontSize:13 }}>
          {sshConnected ? 'Click "Load File" to fetch server.properties' : 'Connect SSH first'}
        </div>
      ) : (
        <div style={{ flex:1, display:'flex', gap:14, minHeight:0 }}>
          {/* LEFT — GUI panels */}
          <div style={{ flex:'0 0 52%', overflowY:'auto', paddingRight:6 }}>
            {PROPS_SCHEMA.map(({ category, fields }) => (
              <div key={category} style={{ marginBottom:10 }}>
                {/* Category header / toggle */}
                <button onClick={() => toggleCat(category)} style={{
                  width:'100%', display:'flex', alignItems:'center', justifyContent:'space-between',
                  padding:'8px 12px', background:'#0d1020',
                  border:'1px solid #2a2a4a', cursor:'pointer',
                  fontFamily:'Oxanium, sans-serif', fontWeight:700, fontSize:11,
                  letterSpacing:2, color:'#4a90d9', textTransform:'uppercase',
                }}>
                  {category}
                  <span style={{ fontSize:14, color:'#555' }}>{openCats[category] ? '▲' : '▼'}</span>
                </button>
                {openCats[category] && (
                  <div style={{ background:'#070a14', border:'1px solid #1a1a3a', borderTop:'none', padding:'10px 12px' }}>
                    {fields.map(field => (
                      <PropField
                        key={field.key}
                        field={field}
                        value={propMap[field.key] ?? ''}
                        onChange={v => setGuiProp(field.key, v)}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* RIGHT — raw text editor */}
          <div style={{ flex:1, display:'flex', flexDirection:'column', minWidth:0 }}>
            <div style={{ fontSize:10, letterSpacing:1.5, color:'#555', fontWeight:700,
              textTransform:'uppercase', marginBottom:6 }}>Raw Text</div>
            <textarea
              className="mc-textarea"
              value={rawText}
              onChange={e => onRawChange(e.target.value)}
              style={{ flex:1, minHeight:0, fontSize:13 }}
              spellCheck={false}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function PropField({ field, value, onChange }) {
  const s = {
    display:'grid', gridTemplateColumns:'1fr 1fr', gap:8,
    alignItems:'center', marginBottom:8,
  };
  const labelEl = (
    <div>
      <div style={{ fontSize:11, fontWeight:700, color:'#aac', letterSpacing:0.5 }}>{field.label}</div>
      {field.desc && <div style={{ fontSize:10, color:'#444', marginTop:1 }}>{field.desc}</div>}
    </div>
  );

  if (field.type === 'bool') {
    const checked = value === 'true';
    return (
      <div style={s}>
        {labelEl}
        <button
          onClick={() => onChange(checked ? 'false' : 'true')}
          style={{
            padding:'5px 14px', fontFamily:'Oxanium, sans-serif', fontWeight:700,
            fontSize:11, letterSpacing:1, cursor:'pointer',
            background: checked ? 'rgba(90,170,60,0.15)' : 'rgba(192,57,43,0.15)',
            border: `1px solid ${checked ? '#3d7d28' : '#6a1810'}`,
            color: checked ? '#7acc54' : '#e05a4a',
            textTransform:'uppercase',
            justifySelf:'start',
          }}
        >
          {checked ? '✓ TRUE' : '✗ FALSE'}
        </button>
      </div>
    );
  }

  if (field.type === 'select') {
    return (
      <div style={s}>
        {labelEl}
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          style={{
            background:'#0a0a18', border:'1px solid #2a2a4a', color:'#c0d8f0',
            fontFamily:'Oxanium, sans-serif', fontSize:12, padding:'5px 8px',
            outline:'none', cursor:'pointer',
          }}
        >
          {field.options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>
    );
  }

  return (
    <div style={s}>
      {labelEl}
      <input
        className="mc-input"
        type={field.type === 'number' ? 'number' : 'text'}
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{ fontSize:12, padding:'5px 8px' }}
      />
    </div>
  );
}

// ── ops.json editor ───────────────────────────────────────────────
function OpsEditor({ cfg, sshConnected }) {
  const toast = useToast();
  const [ops, setOps]         = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [newName, setNewName] = useState('');
  const [newUuid, setNewUuid] = useState('');
  const [newLevel, setNewLevel] = useState('4');

  const load = async () => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    setLoading(true);
    const r = await window.electron.configFileRead(cfg, 'ops.json');
    setLoading(false);
    if (r.ok) {
      try { setOps(JSON.parse(r.stdout || '[]')); }
      catch { setOps([]); toast('ops.json is malformed JSON', 'warning'); }
    } else toast('Failed to load: ' + r.error, 'error');
  };

  const save = async (updated) => {
    setSaving(true);
    const r = await window.electron.configFileWrite(cfg, 'ops.json', JSON.stringify(updated, null, 2));
    setSaving(false);
    if (r.ok) toast('ops.json saved!', 'success');
    else toast('Save failed: ' + r.error, 'error');
  };

  const addOp = () => {
    if (!newName.trim()) { toast('Enter a username', 'warning'); return; }
    const updated = [...(ops || []), {
      uuid: newUuid.trim() || '00000000-0000-0000-0000-000000000000',
      name: newName.trim(),
      level: parseInt(newLevel),
      bypassesPlayerLimit: false,
    }];
    setOps(updated);
    save(updated);
    setNewName(''); setNewUuid(''); setNewLevel('4');
  };

  const removeOp = (name) => {
    const updated = ops.filter(o => o.name !== name);
    setOps(updated);
    save(updated);
  };

  const changeLevel = (name, level) => {
    const updated = ops.map(o => o.name === name ? { ...o, level: parseInt(level) } : o);
    setOps(updated);
    save(updated);
  };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
      <div style={{ display:'flex', gap:10 }}>
        <button className="mc-btn mc-btn-blue" onClick={load} disabled={!sshConnected || loading} style={{ fontSize:11, padding:'6px 14px' }}>
          {loading ? '...' : ops ? '↻ Reload' : '⬇ Load ops.json'}
        </button>
        {saving && <span style={{ alignSelf:'center', fontSize:11, color:'#f5c518' }}>Saving...</span>}
      </div>

      {ops === null ? (
        <div style={{ color:'#333', fontSize:13, padding:'20px 0' }}>
          {sshConnected ? 'Click Load to fetch ops.json' : 'Connect SSH first'}
        </div>
      ) : (
        <>
          {/* Add op form */}
          <div style={{ background:'#070a14', border:'1px solid #1a1a3a', padding:'14px 16px' }}>
            <div className="mc-section-title">Add Operator</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr auto auto', gap:10, alignItems:'end' }}>
              <div>
                <label className="mc-label">Username</label>
                <input className="mc-input" value={newName} onChange={e => setNewName(e.target.value)}
                  placeholder="Notch" style={{ fontSize:13 }} />
              </div>
              <div>
                <label className="mc-label">UUID (optional)</label>
                <input className="mc-input" value={newUuid} onChange={e => setNewUuid(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-..." style={{ fontSize:12 }} />
              </div>
              <div>
                <label className="mc-label">Level</label>
                <select value={newLevel} onChange={e => setNewLevel(e.target.value)} style={{
                  background:'#0a0a18', border:'1px solid #2a2a4a', color:'#c0d8f0',
                  fontFamily:'Oxanium, sans-serif', fontSize:13, padding:'8px 10px', outline:'none',
                }}>
                  {['1','2','3','4'].map(l => <option key={l} value={l}>Level {l}</option>)}
                </select>
              </div>
              <button className="mc-btn mc-btn-green" onClick={addOp} style={{ fontSize:12, padding:'8px 16px' }}>
                + Add
              </button>
            </div>
          </div>

          {/* Ops list */}
          {ops.length === 0 ? (
            <div style={{ color:'#444', fontSize:13, padding:'10px 0' }}>No operators configured</div>
          ) : (
            ops.map(op => (
              <div key={op.uuid} style={{
                display:'grid', gridTemplateColumns:'1fr 1fr auto auto', gap:12, alignItems:'center',
                padding:'10px 14px', background:'#0a0a18', border:'1px solid #1a1a3a',
              }}>
                <div>
                  <div style={{ fontSize:14, fontWeight:700, color:'#e0c870' }}>{op.name}</div>
                  <div style={{ fontSize:10, color:'#444', fontFamily:'VT323, monospace', marginTop:2 }}>{op.uuid}</div>
                </div>
                <div style={{ fontSize:11, color:'#888' }}>
                  Bypasses limit: <span style={{ color: op.bypassesPlayerLimit ? '#7acc54' : '#c0392b' }}>
                    {op.bypassesPlayerLimit ? 'Yes' : 'No'}
                  </span>
                </div>
                <select value={op.level} onChange={e => changeLevel(op.name, e.target.value)} style={{
                  background:'#0d1428', border:'1px solid #2a3a5a', color:'#4a90d9',
                  fontFamily:'Oxanium, sans-serif', fontSize:12, padding:'5px 8px', outline:'none',
                }}>
                  {['1','2','3','4'].map(l => <option key={l} value={l}>Lvl {l}</option>)}
                </select>
                <button className="mc-btn mc-btn-red" onClick={() => removeOp(op.name)}
                  style={{ fontSize:11, padding:'5px 12px' }}>
                  ✕ Remove
                </button>
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
}

// ── whitelist.json editor ─────────────────────────────────────────
function WhitelistEditor({ cfg, sshConnected }) {
  const toast = useToast();
  const [list, setList]       = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [newName, setNewName] = useState('');
  const [newUuid, setNewUuid] = useState('');

  const load = async () => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    setLoading(true);
    const r = await window.electron.configFileRead(cfg, 'whitelist.json');
    setLoading(false);
    if (r.ok) {
      try { setList(JSON.parse(r.stdout || '[]')); }
      catch { setList([]); toast('whitelist.json is malformed JSON', 'warning'); }
    } else toast('Failed to load: ' + r.error, 'error');
  };

  const save = async (updated) => {
    setSaving(true);
    const r = await window.electron.configFileWrite(cfg, 'whitelist.json', JSON.stringify(updated, null, 2));
    setSaving(false);
    if (r.ok) toast('whitelist.json saved!', 'success');
    else toast('Save failed: ' + r.error, 'error');
  };

  const addPlayer = () => {
    if (!newName.trim()) { toast('Enter a username', 'warning'); return; }
    const updated = [...(list || []), {
      uuid: newUuid.trim() || '00000000-0000-0000-0000-000000000000',
      name: newName.trim(),
    }];
    setList(updated);
    save(updated);
    setNewName(''); setNewUuid('');
  };

  const removePlayer = (name) => {
    const updated = list.filter(p => p.name !== name);
    setList(updated);
    save(updated);
  };

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
      <div style={{ display:'flex', gap:10 }}>
        <button className="mc-btn mc-btn-blue" onClick={load} disabled={!sshConnected || loading} style={{ fontSize:11, padding:'6px 14px' }}>
          {loading ? '...' : list ? '↻ Reload' : '⬇ Load whitelist.json'}
        </button>
        {saving && <span style={{ alignSelf:'center', fontSize:11, color:'#f5c518' }}>Saving...</span>}
      </div>

      {list === null ? (
        <div style={{ color:'#333', fontSize:13, padding:'20px 0' }}>
          {sshConnected ? 'Click Load to fetch whitelist.json' : 'Connect SSH first'}
        </div>
      ) : (
        <>
          {/* Add player form */}
          <div style={{ background:'#070a14', border:'1px solid #1a1a3a', padding:'14px 16px' }}>
            <div className="mc-section-title">Add Player</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr auto', gap:10, alignItems:'end' }}>
              <div>
                <label className="mc-label">Username</label>
                <input className="mc-input" value={newName} onChange={e => setNewName(e.target.value)}
                  placeholder="Steve" style={{ fontSize:13 }} onKeyDown={e => e.key === 'Enter' && addPlayer()} />
              </div>
              <div>
                <label className="mc-label">UUID (optional)</label>
                <input className="mc-input" value={newUuid} onChange={e => setNewUuid(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-..." style={{ fontSize:12 }} />
              </div>
              <button className="mc-btn mc-btn-green" onClick={addPlayer} style={{ fontSize:12, padding:'8px 16px' }}>
                + Add
              </button>
            </div>
          </div>

          {/* Player count */}
          <div style={{ fontSize:11, color:'#555', fontWeight:700, letterSpacing:1 }}>
            {list.length} PLAYER{list.length !== 1 ? 'S' : ''} WHITELISTED
          </div>

          {/* List */}
          {list.length === 0 ? (
            <div style={{ color:'#444', fontSize:13 }}>Whitelist is empty</div>
          ) : (
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
              {list.map(p => (
                <div key={p.uuid} style={{
                  display:'flex', alignItems:'center', gap:12,
                  padding:'10px 14px', background:'#0a0a18', border:'1px solid #1a1a3a',
                }}>
                  <div style={{
                    width:32, height:32, flexShrink:0,
                    background:'linear-gradient(135deg, #5d9e3c, #3a7a22)',
                    border:'2px solid #2a5a18',
                    display:'flex', alignItems:'center', justifyContent:'center',
                    fontSize:16, fontWeight:700, color:'#c8f0b8',
                    fontFamily:'Oxanium, sans-serif',
                  }}>
                    {p.name[0]?.toUpperCase()}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:14, fontWeight:700, color:'#c8f0b8' }}>{p.name}</div>
                    <div style={{ fontSize:10, color:'#444', fontFamily:'VT323, monospace',
                      whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{p.uuid}</div>
                  </div>
                  <button className="mc-btn mc-btn-red" onClick={() => removePlayer(p.name)}
                    style={{ fontSize:10, padding:'4px 10px', flexShrink:0 }}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Main ServerConfigs page ───────────────────────────────────────
const TABS = [
  { key: 'server.properties', label: 'server.properties', icon: '⚙' },
  { key: 'ops.json',          label: 'ops.json',          icon: '👑' },
  { key: 'whitelist.json',    label: 'whitelist.json',    icon: '📋' },
];

export default function ServerConfigs({ cfg, sshConnected }) {
  const [tab, setTab] = useState('server.properties');

  return (
    <div style={{ padding:28, display:'flex', flexDirection:'column', height:'100%', overflow:'hidden' }}>
      <div style={{ marginBottom:20, flexShrink:0 }}>
        <h1 style={{ fontWeight:800, fontSize:22, letterSpacing:3, textTransform:'uppercase', textShadow:'2px 2px 0 #000' }}>
          Server Files
        </h1>
        <p style={{ color:'#555', fontSize:13, marginTop:4 }}>Edit server configuration files directly from the dashboard</p>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:4, marginBottom:16, flexShrink:0 }}>
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{
            padding:'9px 18px',
            background: tab === t.key ? '#1a2a4e' : '#0a0a18',
            border:'2px solid', borderBottom: tab === t.key ? '2px solid #1a2a4e' : '2px solid #2a2a4a',
            borderColor: tab === t.key ? '#4a90d9' : '#2a2a4a',
            color: tab === t.key ? '#6ea6d4' : '#555',
            cursor:'pointer', fontFamily:'Oxanium, sans-serif',
            fontWeight:700, fontSize:12, letterSpacing:0.5,
            display:'flex', alignItems:'center', gap:6,
            transition:'all 0.12s',
          }}>
            <span>{t.icon}</span> {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="mc-panel" style={{ padding:'20px 22px', flex:1, overflow:'hidden', display:'flex', flexDirection:'column' }}>
        {tab === 'server.properties' && <PropertiesEditor cfg={cfg} sshConnected={sshConnected} />}
        {tab === 'ops.json'          && <div style={{ overflowY:'auto', flex:1 }}><OpsEditor       cfg={cfg} sshConnected={sshConnected} /></div>}
        {tab === 'whitelist.json'    && <div style={{ overflowY:'auto', flex:1 }}><WhitelistEditor  cfg={cfg} sshConnected={sshConnected} /></div>}
      </div>
    </div>
  );
}