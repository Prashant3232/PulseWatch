import { useState } from 'react';
import api, { errorMessage } from '../services/api.js';

const INTERVALS = [[30, 'Every 30 seconds'], [60, 'Every minute'], [300, 'Every 5 minutes'], [600, 'Every 10 minutes']];

// Used for both "Add monitor" and "Edit monitor" (when `monitor` is passed).
export default function MonitorForm({ monitor, onSaved, onClose }) {
  const [form, setForm] = useState({
    name: monitor?.name ?? '',
    url: monitor?.url ?? 'https://',
    method: monitor?.method ?? 'GET',
    intervalSec: monitor?.intervalSec ?? 60,
    expectedStatus: monitor?.expectedStatus ?? '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    const payload = {
      name: form.name, url: form.url, method: form.method,
      intervalSec: Number(form.intervalSec),
      expectedStatus: form.expectedStatus === '' ? null : Number(form.expectedStatus),
    };
    try {
      const { data } = monitor
        ? await api.put(`/monitors/${monitor._id}`, payload)
        : await api.post('/monitors', payload);
      onSaved(data.monitor);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>{monitor ? 'Edit monitor' : 'Add monitor'}</h2>
        <label>Name<input value={form.name} onChange={set('name')} placeholder="Payments API" required maxLength={60} autoFocus /></label>
        <label>URL<input value={form.url} onChange={set('url')} placeholder="https://example.com/health" required /></label>
        <div className="row">
          <label>Check frequency
            <select value={form.intervalSec} onChange={set('intervalSec')}>
              {INTERVALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label>Request method
            <select value={form.method} onChange={set('method')}><option>GET</option><option>HEAD</option></select>
          </label>
        </div>
        <label>Expected status code <span className="muted">(optional, blank accepts any 2xx or 3xx)</span>
          <input type="number" min="100" max="599" value={form.expectedStatus} onChange={set('expectedStatus')} placeholder="200" />
        </label>
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={saving}>{saving ? 'Saving...' : monitor ? 'Save changes' : 'Add monitor'}</button>
        </div>
      </form>
    </div>
  );
}
