import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line, CartesianGrid } from 'recharts';
import { projectsAPI, tasksAPI, usersAPI, orgAPI } from '../services/api';
import toast from 'react-hot-toast';

const COLORS = ['#6c63ff', '#22d3a0', '#3b82f6', '#f59e0b', '#ef4444', '#a855f7'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 8, padding: '10px 14px' }}>
      {label && <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ fontSize: 12, color: p.color || 'var(--text-primary)' }}>{p.name}: <strong>{p.value}</strong></p>
      ))}
    </div>
  );
};

export default function Reports() {
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      projectsAPI.getAll(),
      tasksAPI.getAll(),
      usersAPI.getAll(),
    ]).then(([p, t, m]) => {
      setProjects(p.data.data);
      setTasks(t.data.data);
      setMembers(m.data.data);
    }).catch(() => toast.error('Failed to load report data'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}><div className="spinner" /></div>;

  // Task status breakdown
  const taskStatusData = ['todo', 'in_progress', 'in_review', 'done'].map(s => ({
    name: s.replace('_', ' '),
    value: tasks.filter(t => t.status === s).length,
  }));

  // Project status breakdown
  const projectStatusData = ['active', 'completed', 'on_hold', 'cancelled'].map(s => ({
    name: s.replace('_', ' '),
    value: projects.filter(p => p.status === s).length,
  })).filter(d => d.value > 0);

  // Tasks per member (top 8)
  const memberTaskData = members.map(m => ({
    name: m.name?.split(' ')[0],
    total: tasks.filter(t => t.assigned_to === m.id).length,
    done: tasks.filter(t => t.assigned_to === m.id && t.status === 'done').length,
  })).filter(m => m.total > 0).sort((a, b) => b.total - a.total).slice(0, 8);

  // Project progress
  const projectProgressData = projects.filter(p => p.total_tasks > 0).map(p => ({
    name: p.name.length > 14 ? p.name.slice(0, 14) + '…' : p.name,
    progress: parseFloat(p.progress) || 0,
    tasks: parseInt(p.total_tasks),
  })).sort((a, b) => b.progress - a.progress).slice(0, 8);

  // Priority breakdown
  const priorityData = ['low', 'medium', 'high', 'critical'].map(pr => ({
    name: pr,
    value: tasks.filter(t => t.priority === pr).length,
  })).filter(d => d.value > 0);

  // Summary stats
  const totalHours = tasks.reduce((a, t) => a + (parseFloat(t.actual_hours) || 0), 0);
  const completionRate = tasks.length > 0 ? Math.round((tasks.filter(t => t.status === 'done').length / tasks.length) * 100) : 0;
  const overdueCount = tasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done').length;

  return (
    <div className="page">
      <div style={{ marginBottom: 28 }}>
        <h2 className="page-title">Reports & Analytics</h2>
        <p className="page-subtitle">Organization-wide performance overview</p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-4 gap-4" style={{ marginBottom: 28 }}>
        {[
          { label: 'Total Tasks', value: tasks.length, color: 'var(--primary-light)' },
          { label: 'Completion Rate', value: `${completionRate}%`, color: 'var(--accent-green)' },
          { label: 'Hours Logged', value: `${totalHours.toFixed(1)}h`, color: 'var(--accent-blue)' },
          { label: 'Overdue Tasks', value: overdueCount, color: overdueCount > 0 ? 'var(--danger)' : 'var(--text-muted)' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-label">{s.label}</div>
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-2 gap-6" style={{ marginBottom: 24 }}>
        {/* Task status pie */}
        <div className="card">
          <h3 style={{ fontWeight: 700, fontSize: 15, marginBottom: 20 }}>Task Status Distribution</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={taskStatusData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, value }) => value > 0 ? `${name}: ${value}` : ''} labelLine={false} style={{ fontSize: 11 }}>
                {taskStatusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Project progress bar chart */}
        <div className="card">
          <h3 style={{ fontWeight: 700, fontSize: 15, marginBottom: 20 }}>Project Progress</h3>
          {projectProgressData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={projectProgressData} layout="vertical" margin={{ left: 0, right: 20 }}>
                <XAxis type="number" domain={[0, 100]} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} tickFormatter={v => `${v}%`} />
                <YAxis type="category" dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} width={90} />
                <Tooltip content={<CustomTooltip />} formatter={(v) => [`${v}%`, 'Progress']} />
                <Bar dataKey="progress" radius={[0, 4, 4, 0]} fill="var(--primary)">
                  {projectProgressData.map((entry, i) => (
                    <Cell key={i} fill={entry.progress >= 100 ? 'var(--accent-green)' : entry.progress >= 50 ? 'var(--primary)' : 'var(--accent-blue)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state" style={{ padding: 32 }}>No project data</div>}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-2 gap-6">
        {/* Tasks per member */}
        <div className="card">
          <h3 style={{ fontWeight: 700, fontSize: 15, marginBottom: 20 }}>Tasks per Team Member</h3>
          {memberTaskData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={memberTaskData}>
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
                <Bar dataKey="total" name="Total" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="done" name="Done" fill="var(--accent-green)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state" style={{ padding: 32 }}>No member data</div>}
        </div>

        {/* Priority breakdown */}
        <div className="card">
          <h3 style={{ fontWeight: 700, fontSize: 15, marginBottom: 20 }}>Task Priority Breakdown</h3>
          {priorityData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={priorityData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                    {priorityData.map((_, i) => (
                      <Cell key={i} fill={['var(--accent-green)', 'var(--accent-amber)', 'var(--danger)', '#ff4444'][i] || COLORS[i]} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: 'var(--text-secondary)' }} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginTop: 8 }}>
                {priorityData.map(p => (
                  <div key={p.name} style={{ textAlign: 'center', padding: 8, background: 'var(--bg-elevated)', borderRadius: 8 }}>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>{p.value}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{p.name}</div>
                  </div>
                ))}
              </div>
            </>
          ) : <div className="empty-state" style={{ padding: 32 }}>No task data</div>}
        </div>
      </div>

      {/* Member performance table */}
      {members.length > 0 && (
        <div className="card" style={{ marginTop: 24 }}>
          <h3 style={{ fontWeight: 700, fontSize: 15, marginBottom: 16 }}>Team Performance</h3>
          <div className="table-wrapper" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Total Tasks</th>
                  <th>Completed</th>
                  <th>In Progress</th>
                  <th>Overdue</th>
                  <th>Hours Logged</th>
                  <th>Completion</th>
                </tr>
              </thead>
              <tbody>
                {members.map(m => {
                  const myTasks = tasks.filter(t => t.assigned_to === m.id);
                  const done = myTasks.filter(t => t.status === 'done').length;
                  const inProg = myTasks.filter(t => t.status === 'in_progress').length;
                  const overdue = myTasks.filter(t => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'done').length;
                  const hours = myTasks.reduce((a, t) => a + (parseFloat(t.actual_hours) || 0), 0);
                  const rate = myTasks.length > 0 ? Math.round((done / myTasks.length) * 100) : 0;
                  const initials = m.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
                  return (
                    <tr key={m.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="avatar avatar-sm">{initials}</div>
                          <span style={{ fontWeight: 600, fontSize: 13 }}>{m.name}</span>
                        </div>
                      </td>
                      <td><span className={`badge badge-${m.role_name}`} style={{ fontSize: 11 }}>{m.role_name}</span></td>
                      <td style={{ fontWeight: 700 }}>{myTasks.length}</td>
                      <td style={{ color: 'var(--accent-green)', fontWeight: 700 }}>{done}</td>
                      <td style={{ color: 'var(--accent-blue)', fontWeight: 700 }}>{inProg}</td>
                      <td style={{ color: overdue > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: 700 }}>{overdue}</td>
                      <td style={{ color: 'var(--accent-green)' }}>{hours.toFixed(1)}h</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div className="progress-bar" style={{ flex: 1 }}>
                            <div className="progress-fill" style={{ width: `${rate}%` }} />
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 700, minWidth: 32 }}>{rate}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
