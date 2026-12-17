import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="nav">
      <Link to="/" className="brand">
        <svg width="22" height="14" viewBox="0 0 22 14" aria-hidden="true">
          <path d="M1 8h4l2-6 3 10 3-7 2 3h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        PulseWatch
      </Link>
      {user && (
        <div className="nav-right">
          <span className="muted">{user.name}</span>
          <button className="btn ghost" onClick={() => { logout(); navigate('/login'); }}>Log out</button>
        </div>
      )}
    </header>
  );
}
