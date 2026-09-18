import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Sparkles, LayoutDashboard, LogOut, User } from 'lucide-react';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem('geo_user') || '{}');

  const handleLogout = () => {
    localStorage.removeItem('geo_token');
    localStorage.removeItem('geo_user');
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/dashboard" className="navbar-brand">
          <Sparkles size={22} />
          <span>GEO Tool</span>
        </Link>

        <div className="navbar-links">
          <Link
            to="/dashboard"
            className={`navbar-link ${location.pathname === '/dashboard' ? 'active' : ''}`}
          >
            <LayoutDashboard size={16} />
            Dashboard
          </Link>
        </div>

        <div className="navbar-user">
          <div className="navbar-user-info">
            <User size={14} />
            <span>{user.username || user.email || 'User'}</span>
          </div>
          <button onClick={handleLogout} className="btn btn-ghost btn-sm navbar-logout">
            <LogOut size={14} />
            Logout
          </button>
        </div>
      </div>

      <style>{`
        .navbar {
          background: rgba(10, 10, 15, 0.8);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          border-bottom: 1px solid var(--border-color);
          position: sticky;
          top: 0;
          z-index: 100;
        }
        .navbar-inner {
          max-width: 1280px;
          margin: 0 auto;
          padding: 0 24px;
          height: 60px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
        }
        .navbar-brand {
          display: flex;
          align-items: center;
          gap: 8px;
          font-family: var(--font-display);
          font-size: 18px;
          font-weight: 700;
          color: var(--accent-primary);
          text-decoration: none;
        }
        .navbar-links {
          display: flex;
          gap: 8px;
          flex: 1;
        }
        .navbar-link {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 14px;
          font-size: 13px;
          font-weight: 500;
          color: var(--text-secondary);
          text-decoration: none;
          border-radius: var(--radius-md);
          transition: all var(--transition-fast);
        }
        .navbar-link:hover, .navbar-link.active {
          color: var(--text-primary);
          background: var(--bg-glass);
        }
        .navbar-user {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .navbar-user-info {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: var(--text-secondary);
        }
        .navbar-logout {
          font-size: 12px;
        }
      `}</style>
    </nav>
  );
}
