import { Link } from 'react-router-dom';
import StatusPill from './StatusPill.jsx';
import HeartbeatStrip from './HeartbeatStrip.jsx';
import { ago, every, ms, displayStatus } from '../utils/format.js';

export default function MonitorCard({ monitor: m }) {
  const status = displayStatus(m);
  return (
    <Link to={`/monitors/${m._id}`} className={`card monitor monitor-${status}`}>
      <div className="monitor-head">
        <div>
          <h3>{m.name}</h3>
          <p className="url">{m.url}</p>
        </div>
        <StatusPill status={status} />
      </div>
      <HeartbeatStrip checks={m.recent} />
      <p className="monitor-foot muted">
        {m.lastCheckedAt ? `${ms(m.lastResponseMs)} - checked ${ago(m.lastCheckedAt)}` : 'No checks yet'}
        <span>every {every(m.intervalSec)}</span>
      </p>
      {status === 'down' && m.lastError && <p className="error-line">{m.lastError}</p>}
    </Link>
  );
}
