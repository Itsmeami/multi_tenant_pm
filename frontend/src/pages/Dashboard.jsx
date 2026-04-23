import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FolderKanban, CheckSquare, Clock, AlertCircle, TrendingUp, Users, ArrowRight } from 'lucide-react';
import { orgAPI } from '../services/api';
import { format } from 'date-fns';

const statusColors = { todo: 'badge-todo', in_progress: 'badge-in_progress', in_review: 'badge-in_review', done: 'badge-done' };
const priorityColors = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', critical: 'badge-critical' };

export default function Dashboard() {
  const { user } = useSelector((s) => s.auth);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgAPI.getDashboard().then(({ data }) => { setStats(data.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="page" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}><div className="spinner" /></div>;

  const p = stats?.projects || {};
  const t = stats?.tasks || {};

  return (
    <div className="page">
      {/* Welcome */}
      <div style={{ marginBottom: 28 }}>
        <h2 className="page-title">Good {getGreeting()}, {user?.name?.split(' ')[0]} 👋</h2>
        <p className="page-subtitle">{user?.org_name} · {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-4 gap-4" style={{ marginBottom: 28 }}>
        <StatCard icon={<FolderKanban size={18} color="var(--primary-light)" />} iconBg="var(--primary-glow)" label="Total Projects" value={p.total || 0} sub={`${p.active || 0} active`} color="var(--primary-light)" />
        <StatCard icon={<CheckSquare size={18} color="var(--accent-green)" />} iconBg="rgba(34,211,160,0.1)" label="Completed Tasks" value={t.done || 0} sub={`of ${t.total || 0} total`} color="var(--accent-green)" />
        <StatCard icon={<Clock size={18} color="var(--accent-blue)" />} iconBg="rgba(59,130,246,0.1)" label="In Progress" value={t.in_progress || 0} sub="tasks active" color="var(--accent-blue)" />
        <StatCard icon={<AlertCircle size={18} color="var(--danger)" />} iconBg="rgba(239,68,68,0.1)" label="Overdue" value={t.overdue || 0} sub="need attention" color="var(--danger)" />
      </div>

      <div className="grid grid-2 gap-6">
        {/* Recent Tasks */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h3 style={{ fontWeight: 700, fontSize: 15 }}>Recent Tasks</h3>
            <Link to="/tasks" className="btn btn-ghost btn-sm" style={{ fontSize: 12, color: 'var(--primary-light)' }}>View all <ArrowRight size={12} /></Link>
          </div>
          {stats?.recent_tasks?.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stats.recent_tasks.map(task => (
                <div key={task.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 3 }} className="truncate">{task.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{task.project_name}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <span className={`badge ${priorityColors[task.priority]}`} style={{ fontSize: 10 }}>{task.priority}</span>
                    <span className={`badge ${statusColors[task.status]}`} style={{ fontSize: 10 }}>{task.status?.replace('_', ' ')}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: 32 }}>
              <CheckSquare size={32} />
              <p>No tasks yet</p>
            </div>
          )}
        </div>

        {/* Team / Task Breakdown */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Task breakdown */}
          <div className="card">
            <h3 style={{ fontWeight: 700, fontSize: 15, marginBottom: 16 }}>Task Breakdown</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { label: 'Todo', value: t.todo, color: 'var(--text-muted)', total: t.total },
                { label: 'In Progress', value: t.in_progress, color: 'var(--accent-blue)', total: t.total },
                { label: 'In Review', value: t.in_review, color: 'var(--accent-purple)', total: t.total },
                { label: 'Done', value: t.done, color: 'var(--accent-green)', total: t.total },
              ].map(({ label, value, color, total }) => (
                <div key={label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 13 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                    <span style={{ color, fontWeight: 700 }}>{value || 0}</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${total > 0 ? ((value || 0) / total) * 100 : 0}%`, background: color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Team Activity */}
          {stats?.team_activity?.length > 0 && (
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <h3 style={{ fontWeight: 700, fontSize: 15 }}>Team Activity</h3>
                <Link to="/users" className="btn btn-ghost btn-sm" style={{ fontSize: 12, color: 'var(--primary-light)' }}>Manage <ArrowRight size={12} /></Link>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {stats.team_activity.map(member => {
                  const initials = member.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
                  return (
                    <div key={member.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                      <div className="avatar avatar-sm" style={{ background: 'var(--primary-glow)' }}>{initials}</div>
                      <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }} className="truncate">{member.name}</span>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 20, padding: '2px 8px' }}>{member.active_tasks} tasks</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, iconBg, label, value, sub, color }) {
  return (
    <div className="stat-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span className="stat-label">{label}</span>
        <div className="stat-icon" style={{ background: iconBg }}>{icon}</div>
      </div>
      <div className="stat-value" style={{ color }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{sub}</div>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}
