import { Bell, Search } from 'lucide-react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';

const pageTitles = {
  '/dashboard': 'Dashboard',
  '/projects': 'Projects',
  '/tasks': 'My Tasks',
  '/users': 'Team Members',
  '/reports': 'Reports & Analytics',
};

export default function Navbar() {
  const { user } = useSelector((s) => s.auth);
  const location = useLocation();
  const title = Object.entries(pageTitles).find(([k]) => location.pathname.startsWith(k))?.[1] || 'ProjectFlow';

  return (
    <header style={{
      height: 'var(--header-height)',
      background: 'var(--bg-surface)',
      borderBottom: '1px solid var(--border)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 24px',
      position: 'sticky',
      top: 0,
      zIndex: 40,
    }}>
      <div>
        <h1 style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.3px' }}>{title}</h1>
      </div>
      <div className="flex items-center gap-3">
        <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          Welcome, <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{user?.name?.split(' ')[0]}</span>
        </div>
        <div style={{ width: 1, height: 20, background: 'var(--border)' }} />
        <div className={`badge badge-${user?.role_name}`} style={{ fontSize: 11 }}>{user?.role_name}</div>
      </div>
    </header>
  );
}
