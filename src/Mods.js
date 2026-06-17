import React, { useState, useCallback } from 'react';
import { useToast } from './ToastContext';

export default function Mods({ cfg, sshConnected }) {
  const toast = useToast();
  const [mods, setMods] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState('');

  const fetchMods = useCallback(async () => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    setLoading(true);
    const r = await window.electron.modsList(cfg);
    setLoading(false);
    if (r.ok) setMods(r.mods);
    else toast('Failed to list mods: ' + r.error, 'error');
  }, [cfg, sshConnected, toast]);

  const uploadMods = async () => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    const files = await window.electron.modsChooseFiles();
    if (!files.length) return;
    setUploading(true);
    toast(`Uploading ${files.length} mod(s)...`, 'info');
    const r = await window.electron.modsUpload(cfg, files);
    setUploading(false);
    if (r.ok) {
      const ok = r.results.filter(x => x.ok);
      const fail = r.results.filter(x => !x.ok);
      if (ok.length) toast(`✅ Uploaded: ${ok.map(x => x.name).join(', ')}`, 'success');
      if (fail.length) toast(`❌ Failed: ${fail.map(x => x.name).join(', ')}`, 'error');
      fetchMods();
    } else {
      toast('Upload failed: ' + r.error, 'error');
    }
  };

  const deleteMod = async (modName) => {
    if (!sshConnected) { toast('Connect SSH first', 'warning'); return; }
    if (!window.confirm(`Delete ${modName} from the server?`)) return;
    setDeleting(modName);
    const r = await window.electron.modsDelete(cfg, modName);
    setDeleting('');
    if (r.ok) { toast(`Deleted ${modName}`, 'success'); fetchMods(); }
    else toast('Delete failed: ' + r.error, 'error');
  };

  const modsDir = cfg.modsDir || (cfg.mcDir || '/home/ubuntu/minecraft') + '/mods';

  return (
    <div style={{ padding:28, overflowY:'auto', height:'100%' }}>
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontWeight:800, fontSize:22, letterSpacing:3, textTransform:'uppercase', textShadow:'2px 2px 0 #000' }}>
          Mods
        </h1>
        <p style={{ color:'#555', fontSize:13, marginTop:4 }}>
          Upload or remove .jar mods from <span style={{ color:'#4a90d9', fontFamily:'VT323, monospace', fontSize:15 }}>{modsDir}</span>
        </p>
      </div>

      {/* Actions */}
      <div style={{ display:'flex', gap:12, marginBottom:20, flexWrap:'wrap' }}>
        <button className="mc-btn mc-btn-green" onClick={uploadMods} disabled={uploading || !sshConnected}>
          {uploading ? <><span className="spin" style={{ marginRight:8 }} />Uploading...</> : '⬆ Upload Mods'}
        </button>
        <button className="mc-btn mc-btn-blue" onClick={fetchMods} disabled={loading || !sshConnected}>
          {loading ? '...' : '↻ Refresh List'}
        </button>
      </div>

      {/* Upload note */}
      <div style={{ padding:'12px 16px', background:'rgba(74,144,217,0.08)', border:'1px solid #2a3a5a', marginBottom:20, fontSize:12, color:'#6a8aaa' }}>
        ℹ After uploading or removing mods, restart the server for changes to take effect.
      </div>

      {/* Mods list */}
      <div className="mc-panel" style={{ padding:'20px 24px' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
          <div className="mc-section-title" style={{ margin:0 }}>Installed Mods</div>
          {mods !== null && (
            <span style={{ fontSize:12, color:'#555', fontWeight:700 }}>{mods.length} mod{mods.length !== 1 ? 's' : ''}</span>
          )}
        </div>

        {mods === null ? (
          <div style={{ color:'#444', fontSize:13, textAlign:'center', padding:'30px 0' }}>
            {sshConnected ? 'Click "Refresh List" to load mods' : 'Connect SSH to manage mods'}
          </div>
        ) : mods.length === 0 ? (
          <div style={{ color:'#444', fontSize:13, textAlign:'center', padding:'30px 0' }}>
            No .jar files found in mods folder
          </div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {mods.map(mod => (
              <div key={mod.name} style={{
                display:'flex', alignItems:'center', gap:14,
                padding:'10px 14px',
                background:'#0a0a18', border:'1px solid #2a2a4a',
              }}>
                {/* Puzzle icon */}
                <div style={{
                  width:32, height:32, flexShrink:0,
                  background:'linear-gradient(135deg, #4a90d9, #2d5a8a)',
                  border:'2px solid #1a3a5c',
                  display:'flex', alignItems:'center', justifyContent:'center',
                  fontSize:16,
                }}>🧩</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:'#c0d8f0',
                    whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
                    {mod.name}
                  </div>
                  <div style={{ fontSize:11, color:'#444', marginTop:1 }}>{mod.size}</div>
                </div>
                <button
                  className="mc-btn mc-btn-red"
                  style={{ fontSize:11, padding:'5px 12px', flexShrink:0 }}
                  onClick={() => deleteMod(mod.name)}
                  disabled={deleting === mod.name}
                >
                  {deleting === mod.name ? '...' : '✕ Remove'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
