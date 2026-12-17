import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../services/api.js';
import MonitorCard from '../components/MonitorCard.jsx';
import MonitorForm from '../components/MonitorForm.jsx';
import { ago, duration, ms } from '../utils/format.js';

const FILTERS = [['', 'All'], ['up', 'Up'], ['down', 'Down'], ['pending', 'Waiting'], ['paused', 'Paused']];

function headline(c) {
  if (!c.total) return 'No monitors yet';
  if (c.down) return `${c.down} of ${c.total} ${c.total === 1 ? 'service is' : 'services are'} down`;
  if (c.pending && !c.up) return 'Waiting for the first checks';
  return c.total === 1 ? 'Your service is up' : `All ${c.total - c.paused} active services are up`;
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [list, setList] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  // Debounce the search box so we don't call the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => { setSearch(q); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    try {
      const [s, l] = await Promise.all([
        api.get('/dashboard/summary'),
        api.get('/monitors', { params: { q: search || undefined, status: status || undefined, page } }),
      ]);
      setSummary(s.data);
      setList(l.data);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoaded(true);
    }
  }, [search, status, page]);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000); // live refresh
    return () => clearInterval(t);
  }, [load]);

  const c = summary?.counts;
  return (
    <>
      <section className="overview">
        <div>
          <h1 className={c?.down ? 'bad' : ''}>{c ? headline(c) : 'Loading...'}</h1>
          {summary && c.total > 0 && (
            <p className="muted">
              {summary.uptime24h != null ? `${summary.uptime24h}% uptime in the last 24 hours` : 'No checks recorded yet'}
              {summary.avgResponseMs24h != null && ` - average response ${ms(summary.avgResponseMs24h)}`}
              {summary.openIncidents > 0 && ` - ${summary.openIncidents} open ${summary.openIncidents === 1 ? 'incident' : 'incidents'}`}
            </p>
          )}
        </div>
        <button className="btn" onClick={() => setShowForm(true)}>Add monitor</button>
      </section>

      {error && <p className="alert" role="alert">{error}</p>}

      <div className="toolbar">
        <input type="search" placeholder="Search by name or URL" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search monitors" />
        <div className="filters" role="group" aria-label="Filter by status">
          {FILTERS.map(([v, l]) => (
            <button key={v} className={`chip ${status === v ? 'chip-on' : ''}`} onClick={() => { setStatus(v); setPage(1); }}>{l}</button>
          ))}
        </div>
      </div>

      {loaded && list.items.length === 0 ? (
        <div className="empty card">
          <h3>{search || status ? 'No monitors match your filters' : 'Add your first monitor'}</h3>
          <p className="muted">{search || status ? 'Clear the search or choose "All".' : 'Enter a URL and PulseWatch will start checking it within a few seconds.'}</p>
        </div>
      ) : (
        <div className="grid">{list.items.map((m) => <MonitorCard key={m._id} monitor={m} />)}</div>
      )}

      {list.pages > 1 && (
        <div className="pager">
          <button className="btn ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="muted">Page {list.page} of {list.pages}</span>
          <button className="btn ghost" disabled={page >= list.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {summary?.recentIncidents?.length > 0 && (
        <section className="incidents">
          <h2>Recent incidents</h2>
          <ul className="list">
            {summary.recentIncidents.map((i) => (
              <li key={i._id}>
                <span className={`dot ${i.resolvedAt ? 'dot-up' : 'dot-down'}`} />
                <span className="grow">
                  {i.monitor ? <Link to={`/monitors/${i.monitor._id}`}>{i.monitor.name}</Link> : 'Deleted monitor'}
                  <span className="muted"> - {i.reason || 'Unavailable'}</span>
                </span>
                <span className="muted">{i.resolvedAt ? `resolved after ${duration(i.durationMs)}` : `ongoing, started ${ago(i.startedAt)}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {showForm && <MonitorForm onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />}
    </>
  );
}
