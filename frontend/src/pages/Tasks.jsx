import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Plus, Search, CheckSquare, X, Clock, ChevronDown, Filter } from 'lucide-react';
import { tasksAPI, projectsAPI, usersAPI } from '../services/api';
import toast from 'react-hot-toast';

const statusColors = { todo: 'badge-todo', in_progress: 'badge-in_progress', in_review: 'badge-in_review', done: 'badge-done' };
const priorityColors = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', critical: 'badge-critical' };

export default function Tasks() {
  const { user } = useSelector((s) => s.auth);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', status: '', priority: '', project_id: '', assigned_to: '' });
  const [showModal, setShowModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [taskLogs, setTaskLogs] = useState([]);

  const canManage = ['admin', 'manager'].includes(user?.role_name);

  const load = async () => {
    try {
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.project_id) params.project_id = filters.project_id;
      if (filters.assigned_to) params.assigned_to = filters.assigned_to;
      if (filters.search) params.search = filters.search;
      const { data } = await tasksAPI.getAll(params);
      setTasks(data.data);
    } catch { toast.error('Failed to load tasks'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filters]);
  useEffect(() => {
    projectsAPI.getAll().then(({ data }) => setProjects(data.data));
    if (canManage) usersAPI.getAll().then(({ data }) => setMembers(data.data));
  }, []);

  const openLog = async (task) => {
    setSelectedTask(task);
    const { data } = await tasksAPI.getLogs(task.id);
    setTaskLogs(data.data);
    setShowLogModal(true);
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      await tasksAPI.update(taskId, { status: newStatus, comment: `Status updated to ${newStatus}` });
      toast.success('Status updated');
      load();
    } catch { toast.error('Failed to update'); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete task?')) return;
    try { await tasksAPI.delete(id); toast.success('Task deleted'); load(); } catch { toast.error('Failed'); }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2 className="page-title">{canManage ? 'All Tasks' : 'My Tasks'}</h2>
          <p className="page-subtitle">{tasks.length} task{tasks.length !== 1 ? 's' : ''}</p>
        </div>
        {canManage && (
          <button onClick={() => setShowModal(true)} className="btn btn-primary">
            <Plus size={16} /> New Task
          </button>
        )}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="search-bar">
          <Search size={15} color="var(--text-muted)" />
          <input placeholder="Search tasks..." value={filters.search} onChange={e => setFilters(p => ({ ...p, search: e.target.value }))} />
        </div>
        {[
          { key: 'status', options: ['todo', 'in_progress', 'in_review', 'done'], label: 'Status' },
          { key: 'priority', options: ['low', 'medium', 'high', 'critical'], label: 'Priority' },
        ].map(({ key, options, label }) => (
          <select key={key} className="form-select" style={{ width: 'auto' }} value={filters[key]} onChange={e => setFilters(p => ({ ...p, [key]: e.target.value }))}>
            <option value="">All {label}</option>
            {options.map(o => <option key={o} value={o}>{o.replace('_', ' ')}</option>)}
          </select>
        ))}
        {canManage && (
          <select className="form-select" style={{ width: 'auto' }} value={filters.project_id} onChange={e => setFilters(p => ({ ...p, project_id: e.target.value }))}>
            <option value="">All Projects</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
      </div>

      {/* Task list */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : tasks.length === 0 ? (
        <div className="empty-state"><CheckSquare size={48} /><h3>No tasks found</h3><p>{canManage ? 'Create tasks and assign them to team members.' : 'No tasks assigned to you yet.'}</p></div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tasks.map(task => (
            <TaskRow
              key={task.id}
              task={task}
              canManage={canManage}
              currentUser={user}
              onStatusChange={handleStatusChange}
              onDelete={handleDelete}
              onViewLog={openLog}
              onEdit={() => { setSelectedTask(task); setShowModal(true); }}
            />
          ))}
        </div>
      )}

      {showModal && (
        <TaskCreateModal
          projects={projects}
          members={members}
          editing={selectedTask}
          currentUser={user}
          canManage={canManage}
          onClose={() => { setShowModal(false); setSelectedTask(null); }}
          onSaved={() => { setShowModal(false); setSelectedTask(null); load(); }}
        />
      )}

      {showLogModal && selectedTask && (
        <TaskLogModal
          task={selectedTask}
          logs={taskLogs}
          currentUser={user}
          onClose={() => { setShowLogModal(false); setSelectedTask(null); }}
          onSaved={() => { load(); const task = selectedTask; tasksAPI.getLogs(task.id).then(({ data }) => setTaskLogs(data.data)); }}
        />
      )}
    </div>
  );
}

function TaskRow({ task, canManage, currentUser, onStatusChange, onDelete, onViewLog, onEdit }) {
  const isAssignee = task.assigned_to === currentUser?.id;
  const canEdit = canManage || isAssignee;
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'done';
  const initials = task.assigned_to_name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px',
      background: 'var(--bg-card)', border: `1px solid ${isOverdue ? 'rgba(239,68,68,0.2)' : 'var(--border)'}`,
      borderRadius: 'var(--radius-md)', transition: 'border-color 0.2s',
    }}
      onMouseEnter={e => !isOverdue && (e.currentTarget.style.borderColor = 'var(--border-light)')}
      onMouseLeave={e => !isOverdue && (e.currentTarget.style.borderColor = 'var(--border)')}
    >
      {/* Status dot */}
      <div style={{ width: 10, height: 10, borderRadius: '50%', background:
        task.status === 'done' ? 'var(--accent-green)' :
        task.status === 'in_progress' ? 'var(--accent-blue)' :
        task.status === 'in_review' ? 'var(--accent-purple)' : 'var(--border-light)',
        flexShrink: 0
      }} />

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }} className="truncate">{task.title}</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 3, fontSize: 12, color: 'var(--text-muted)', flexWrap: 'wrap' }}>
          {task.project_name && <span>📁 {task.project_name}</span>}
          {task.due_date && <span style={{ color: isOverdue ? 'var(--danger)' : 'var(--text-muted)' }}>
            📅 {isOverdue ? '⚠ ' : ''}{new Date(task.due_date).toLocaleDateString()}
          </span>}
          {task.estimated_hours && <span>⏱ {task.estimated_hours}h est.</span>}
          {task.actual_hours > 0 && <span style={{ color: 'var(--accent-green)' }}>✓ {task.actual_hours}h logged</span>}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <span className={`badge ${priorityColors[task.priority]}`} style={{ fontSize: 11 }}>{task.priority}</span>

        {task.assigned_to_name && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="avatar avatar-sm">{initials}</div>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{task.assigned_to_name.split(' ')[0]}</span>
          </div>
        )}

        {canEdit && (
          <select
            value={task.status}
            onChange={e => onStatusChange(task.id, e.target.value)}
            className="form-select"
            style={{ width: 'auto', padding: '4px 8px', fontSize: 12, height: 'auto' }}
          >
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="in_review">In Review</option>
            <option value="done">Done</option>
          </select>
        )}

        <button onClick={() => onViewLog(task)} className="btn btn-ghost btn-icon btn-sm" title="View activity log">
          <Clock size={14} color="var(--text-muted)" />
        </button>

        {canEdit && (
          <button onClick={onEdit} className="btn btn-ghost btn-icon btn-sm" title="Edit">
            <span style={{ fontSize: 13 }}>✏️</span>
          </button>
        )}

        {canManage && (
          <button onClick={() => onDelete(task.id)} className="btn btn-ghost btn-icon btn-sm" title="Delete">
            <span style={{ fontSize: 13 }}>🗑️</span>
          </button>
        )}
      </div>
    </div>
  );
}

function TaskCreateModal({ projects, members, editing, currentUser, canManage, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: editing?.title || '',
    description: editing?.description || '',
    project_id: editing?.project_id || '',
    assigned_to: editing?.assigned_to || '',
    status: editing?.status || 'todo',
    priority: editing?.priority || 'medium',
    due_date: editing?.due_date?.slice(0, 10) || '',
    estimated_hours: editing?.estimated_hours || '',
    actual_hours: editing?.actual_hours || '',
    comment: '',
  });
  const [loading, setLoading] = useState(false);
  const handle = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editing?.id) await tasksAPI.update(editing.id, form);
      else await tasksAPI.create(form);
      toast.success(editing?.id ? 'Task updated' : 'Task created');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2>{editing?.id ? 'Update Task' : 'Create Task'}</h2>
          <button onClick={onClose} className="btn btn-ghost btn-icon"><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            {canManage && <>
              <div className="form-group">
                <label className="form-label">Title *</label>
                <input name="title" value={form.title} onChange={handle} className="form-input" required placeholder="Task title" />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea name="description" value={form.description} onChange={handle} className="form-textarea" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Project *</label>
                  <select name="project_id" value={form.project_id} onChange={handle} className="form-select" required>
                    <option value="">Select project</option>
                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Assign To</label>
                  <select name="assigned_to" value={form.assigned_to} onChange={handle} className="form-select">
                    <option value="">Unassigned</option>
                    {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Priority</label>
                  <select name="priority" value={form.priority} onChange={handle} className="form-select">
                    <option value="low">Low</option><option value="medium">Medium</option>
                    <option value="high">High</option><option value="critical">Critical</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Due Date</label>
                  <input name="due_date" type="date" value={form.due_date} onChange={handle} className="form-input" />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Estimated Hours</label>
                <input name="estimated_hours" type="number" step="0.5" value={form.estimated_hours} onChange={handle} className="form-input" placeholder="0" />
              </div>
            </>}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select name="status" value={form.status} onChange={handle} className="form-select">
                  <option value="todo">To Do</option><option value="in_progress">In Progress</option>
                  <option value="in_review">In Review</option><option value="done">Done</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Hours Logged</label>
                <input name="actual_hours" type="number" step="0.5" value={form.actual_hours} onChange={handle} className="form-input" placeholder="0" />
              </div>
            </div>
            {editing?.id && (
              <div className="form-group">
                <label className="form-label">Daily Update / Comment</label>
                <textarea name="comment" value={form.comment} onChange={handle} className="form-textarea" placeholder="What did you work on today?" style={{ minHeight: 70 }} />
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn btn-primary">
              {loading ? 'Saving...' : editing?.id ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TaskLogModal({ task, logs, currentUser, onClose, onSaved }) {
  const [comment, setComment] = useState('');
  const [hours, setHours] = useState('');
  const [status, setStatus] = useState(task.status);
  const [loading, setLoading] = useState(false);

  const isAssignee = task.assigned_to === currentUser?.id;
  const canLog = ['admin', 'manager'].includes(currentUser?.role_name) || isAssignee;

  const submitLog = async (e) => {
    e.preventDefault();
    if (!comment && !hours) return;
    setLoading(true);
    try {
      await tasksAPI.update(task.id, { status, actual_hours: hours || task.actual_hours, comment });
      toast.success('Daily log saved!');
      setComment(''); setHours('');
      onSaved();
    } catch { toast.error('Failed to save log'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 560 }}>
        <div className="modal-header">
          <div>
            <h2 style={{ fontSize: 16 }}>Activity Log</h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{task.title}</p>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon"><X size={18} /></button>
        </div>
        <div className="modal-body">
          {canLog && (
            <form onSubmit={submitLog} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 16, marginBottom: 8 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.06em' }}>📝 Add Daily Update</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value)} className="form-select">
                    <option value="todo">To Do</option><option value="in_progress">In Progress</option>
                    <option value="in_review">In Review</option><option value="done">Done</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Hours Today</label>
                  <input type="number" step="0.5" value={hours} onChange={e => setHours(e.target.value)} className="form-input" placeholder="e.g. 2.5" />
                </div>
              </div>
              <div className="form-group" style={{ marginBottom: 10 }}>
                <label className="form-label">What did you work on?</label>
                <textarea value={comment} onChange={e => setComment(e.target.value)} className="form-textarea" placeholder="Describe your progress..." style={{ minHeight: 60 }} />
              </div>
              <button type="submit" disabled={loading || (!comment && !hours)} className="btn btn-primary btn-sm">
                {loading ? 'Saving...' : 'Save Update'}
              </button>
            </form>
          )}

          <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {logs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', fontSize: 13 }}>No activity yet</div>
            ) : logs.map(log => (
              <div key={log.id} style={{ padding: '10px 14px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>{log.updated_by_name}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{new Date(log.created_at).toLocaleString()}</span>
                </div>
                {(log.old_status !== log.new_status) && (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: log.comment ? 4 : 0 }}>
                    <span className={`badge ${statusColors[log.old_status]}`} style={{ fontSize: 10 }}>{log.old_status?.replace('_', ' ')}</span>
                    {' → '}
                    <span className={`badge ${statusColors[log.new_status]}`} style={{ fontSize: 10 }}>{log.new_status?.replace('_', ' ')}</span>
                  </div>
                )}
                {log.comment && <p style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.5 }}>{log.comment}</p>}
                {log.hours_logged > 0 && <p style={{ fontSize: 11, color: 'var(--accent-green)', marginTop: 4 }}>⏱ {log.hours_logged}h logged</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
