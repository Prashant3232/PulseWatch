import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api, { errorMessage } from '../services/api.js';
import StatusPill from '../components/StatusPill.jsx';
import HeartbeatStrip from '../components/HeartbeatStrip.jsx';
import MonitorForm from '../components/MonitorForm.jsx';
import { ago, duration, every, ms, displayStatus } from '../utils/format.js';

export default function MonitorDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/monitors/${id}`);
      setData(res.data);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  const act = async (fn) => {
    setBusy(true);
    try { await fn(); await load(); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };

  const downloadCsv = async () => {
    setBusy(true);
    try {
      const res = await api.get(`/monitors/${id}/export`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `monitor-${id}-checks.csv`;
      link.click();
      URL.revokeObjectURL(url);
      setError('');
    } catch (err) {
      const responseData = err.response?.data;
      if (responseData instanceof Blob) {
        try {
          const data = JSON.parse(await responseData.text());
          setError(errorMessage({ response: { ...err.response, data } }));
        } catch {
          setError(errorMessage(err));
        }
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  if (error && !data) return <><p className="alert">{error}</p><Link to="/">Back to dashboard</Link></>;
  if (!data) return <p className="muted">Loading...</p>;

  const { monitor: m, stats, checks, incidents } = data;
  const status = displayStatus(m);
  const chart = checks.map((c) => ({ t: new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }), ms: c.responseMs }));

  return (
    <>
      <Link to="/" className="back">Back to dashboard</Link>
      <section className="overview">
        <div>
          <h1>{m.name} <StatusPill status={status} /></h1>
          <p className="url">{m.method} {m.url}</p>
        </div>
        <div className="actions">
          <button className="btn ghost" disabled={busy} onClick={downloadCsv}>Download CSV</button>
          <button className="btn" disabled={busy} onClick={() => act(() => api.post(`/monitors/${id}/check`))}>Check now</button>
          <button className="btn ghost" disabled={busy} onClick={() => act(() => api.patch(`/monitors/${id}/pause`, { isPaused: !m.isPaused }))}>{m.isPaused ? 'Resume' : 'Pause'}</button>
          <button className="btn ghost" onClick={() => setEditing(true)}>Edit</button>
          <button className="btn danger" onClick={() => setConfirmDelete(true)}>Delete</button>
        </div>
      </section>

      {error && <p className="alert" role="alert">{error}</p>}
      {status === 'down' && m.lastError && <p className="alert">Last error: {m.lastError}</p>}

      <dl className="facts">
        <div><dt>Uptime, 24 hours</dt><dd>{stats.uptime24h != null ? `${stats.uptime24h}%` : '-'}</dd></div>
        <div><dt>Average response</dt><dd>{ms(stats.avgResponseMs24h)}</dd></div>
        <div><dt>Last check</dt><dd>{ago(m.lastCheckedAt)}</dd></div>
        <div><dt>Frequency</dt><dd>every {every(m.intervalSec)}</dd></div>
      </dl>

      <section className="panel">
        <h2>Latest checks</h2>
        <HeartbeatStrip checks={checks.slice(-40)} />
      </section>

      <section className="panel">
        <h2>Response time</h2>
        {chart.length < 2 ? <p className="muted">The chart appears after two checks.</p> : (
          <div className="chart">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={chart} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#d3dcd8" strokeDasharray="3 3" />
                <XAxis dataKey="t" tick={{ fontSize: 11 }} minTickGap={40} />
                <YAxis tick={{ fontSize: 11 }} unit=" ms" width={64} />
                <Tooltip formatter={(v) => [`${v} ms`, 'Response time']} />
                <Line type="monotone" dataKey="ms" stroke="#0f3d3a" strokeWidth={2} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Incidents</h2>
        {incidents.length === 0 ? <p className="muted">No incidents. This service has not gone down since monitoring started.</p> : (
          <ul className="list">
            {incidents.map((i) => (
              <li key={i._id}>
                <span className={`dot ${i.resolvedAt ? 'dot-up' : 'dot-down'}`} />
                <span className="grow">{i.reason || 'Unavailable'}<span className="muted"> - started {new Date(i.startedAt).toLocaleString()}</span></span>
                <span className="muted">{i.resolvedAt ? `lasted ${duration(i.durationMs)}` : 'ongoing'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && <MonitorForm monitor={m} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
      {confirmDelete && (
        <div className="overlay" onClick={() => setConfirmDelete(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Delete {m.name}?</h2>
            <p className="muted">This removes the monitor along with its check history and incidents. This cannot be undone.</p>
            <div className="modal-actions">
              <button className="btn ghost" onClick={() => setConfirmDelete(false)}>Keep monitor</button>
              <button className="btn danger" onClick={() => act(async () => { await api.delete(`/monitors/${id}`); navigate('/'); })}>Delete monitor</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
