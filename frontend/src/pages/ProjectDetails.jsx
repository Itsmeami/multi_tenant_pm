import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ArrowLeft, Plus, Users, CheckSquare, Clock, AlertCircle, X, UserPlus, Trash2 } from 'lucide-react';
import { projectsAPI, tasksAPI, usersAPI } from '../services/api';
import toast from 'react-hot-toast';

const statusColors = { todo: 'badge-todo', in_progress: 'badge-in_progress', in_review: 'badge-in_review', done: 'badge-done' };
const priorityColors = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', critical: 'badge-critical' };

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [progress, setProgress] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('tasks');
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const canManage = ['admin', 'manager'].includes(user?.role_name);

  const load = async () => {
    try {
      const [projRes, taskRes, progRes] = await Promise.all([
        projectsAPI.getById(id),
        tasksAPI.getAll({ project_id: id }),
        projectsAPI.getProgress(id),
      ]);
      setProject(projRes.data.data);
      setTasks(taskRes.data.data);
      setProgress(progRes.data.data);
    } catch { toast.error('Failed to load project'); navigate('/projects'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [id]);
  useEffect(() => { if (canManage) usersAPI.getAll().then(({ data }) => setAllUsers(data.data)); }, []);

  const handleDeleteTask = async (taskId) => {
    if (!confirm('Delete this task?')) return;
    try { await tasksAPI.delete(taskId); toast.success('Task deleted'); load(); } catch { toast.error('Failed'); }
  };

  const handleRemoveMember = async (userId) => {
    if (!confirm('Remove this member?')) return;
    try { await projectsAPI.removeMember(id, userId); toast.success('Member removed'); load(); } catch { toast.error('Failed'); }
  };

  if (loading) return <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 80 }}><div className="spinner" /></div>;
  if (!project) return null;

  const prog = progress?.stats || {};
  const progressPct = parseFloat(prog.progress) || 0;

  const kanbanCols = [
    { key: 'todo', label: 'To Do', color: 'var(--text-muted)' },
    { key: 'in_progress', label: 'In Progress', color: 'var(--accent-blue)' },
    { key: 'in_review', label: 'In Review', color: 'var(--accent-purple)' },
    { key: 'done', label: 'Done', color: 'var(--accent-green)' },
  ];

  return (
    <div className="page">
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <button onClick={() => navigate('/projects')} className="btn btn-ghost btn-sm" style={{ marginBottom: 12, paddingLeft: 0 }}>
          <ArrowLeft size={14} /> Back to Projects
        </button>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <span className={`badge badge-${project.status}`}>{project.status?.replace('_', ' ')}</span>
              <span className={`badge badge-${project.priority}`}>{project.priority}</span>
            </div>
            <h2 className="page-title">{project.name}</h2>
            {project.description && <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 6, maxWidth: 600 }}>{project.description}</p>}
          </div>
          {canManage && (
            <div className="flex gap-2">
              <button onClick={() => setShowMemberModal(true)} className="btn btn-secondary btn-sm"><UserPlus size={14} /> Add Member</button>
              <button onClick={() => { setEditingTask(null); setShowTaskModal(true); }} className="btn btn-primary btn-sm"><Plus size={14} /> Add Task</button>
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-4 gap-4" style={{ marginBottom: 24 }}>
        <div className="stat-card card-sm">
          <div className="stat-label">Progress</div>
          <div className="stat-value" style={{ fontSize: 24, color: progressPct >= 100 ? 'var(--accent-green)' : 'var(--primary-light)' }}>{progressPct}%</div>
          <div className="progress-bar" style={{ marginTop: 8 }}><div className="progress-fill" style={{ width: `${progressPct}%` }} /></div>
        </div>
        <div className="stat-card card-sm">
          <div className="stat-label">Total Tasks</div>
          <div className="stat-value" style={{ fontSize: 24 }}>{prog.total_tasks || 0}</div>
        </div>
        <div className="stat-card card-sm">
          <div className="stat-label">Completed</div>
          <div className="stat-value" style={{ fontSize: 24, color: 'var(--accent-green)' }}>{prog.completed || 0}</div>
        </div>
        <div className="stat-card card-sm">
          <div className="stat-label">Overdue</div>
          <div className="stat-value" style={{ fontSize: 24, color: prog.overdue > 0 ? 'var(--danger)' : 'var(--text-secondary)' }}>{prog.overdue || 0}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-nav" style={{ marginBottom: 20, width: 'fit-content' }}>
        {['tasks', 'members'].map(t => (
          <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t === 'tasks' ? <><CheckSquare size={13} /> Tasks</> : <><Users size={13} /> Members</>}
          </button>
        ))}
      </div>

      {/* Kanban board */}
      {tab === 'tasks' && (
        <div className="kanban-board">
          {kanbanCols.map(col => {
            const colTasks = tasks.filter(t => t.status === col.key);
            return (
              <div key={col.key} className="kanban-col">
                <div className="kanban-col-header">
                  <span className="kanban-col-title" style={{ color: col.color }}>{col.label}</span>
                  <span className="kanban-count">{colTasks.length}</span>
                </div>
                {colTasks.map(task => (
                  <KanbanCard key={task.id} task={task} canManage={canManage} currentUser={user}
                    onEdit={() => { setEditingTask(task); setShowTaskModal(true); }}
                    onDelete={() => handleDeleteTask(task.id)}
                    onStatusChange={async (newStatus) => {
                      try {
                        await tasksAPI.update(task.id, { status: newStatus, comment: `Status changed to ${newStatus}` });
                        load();
                      } catch { toast.error('Failed to update'); }
                    }}
                  />
                ))}
                {canManage && (
                  <button onClick={() => { setEditingTask({ project_id: id, status: col.key }); setShowTaskModal(true); }}
                    className="btn btn-ghost btn-sm w-full" style={{ border: '1px dashed var(--border)', color: 'var(--text-muted)', justifyContent: 'center' }}>
                    <Plus size={13} /> Add task
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Members tab */}
      {tab === 'members' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {project.members?.map(m => {
            const initials = m.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
            return (
              <div key={m.id} className="card card-sm flex items-center gap-3">
                <div className="avatar avatar-md" style={{ background: 'var(--primary-glow)' }}>{initials}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }} className="truncate">{m.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.email}</div>
                  <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                    <span className={`badge badge-${m.role_name}`} style={{ fontSize: 10 }}>{m.role_name}</span>
                  </div>
                </div>
                {canManage && m.id !== user?.id && (
                  <button onClick={() => handleRemoveMember(m.id)} className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger)' }}><Trash2 size={13} /></button>
                )}
              </div>
            );
          })}
          {(!project.members || project.members.length === 0) && (
            <div className="empty-state"><Users size={40} /><h3>No members yet</h3></div>
          )}
        </div>
      )}

      {showTaskModal && (
        <TaskModal
          projectId={id}
          editing={editingTask}
          members={project.members || []}
          onClose={() => { setShowTaskModal(false); setEditingTask(null); }}
          onSaved={() => { setShowTaskModal(false); setEditingTask(null); load(); }}
          currentUser={user}
        />
      )}

      {showMemberModal && (
        <AddMemberModal
          projectId={id}
          existingIds={(project.members || []).map(m => m.id)}
          allUsers={allUsers}
          onClose={() => setShowMemberModal(false)}
          onSaved={() => { setShowMemberModal(false); load(); }}
        />
      )}
    </div>
  );
}

function KanbanCard({ task, canManage, currentUser, onEdit, onDelete, onStatusChange }) {
  const isAssignee = task.assigned_to === currentUser?.id;
  const canEdit = canManage || isAssignee;
  const statuses = ['todo', 'in_progress', 'in_review', 'done'];
  const initials = task.assigned_to_name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className="kanban-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
        <h4 style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.4, flex: 1 }}>{task.title}</h4>
        {canManage && (
          <div style={{ display: 'flex', gap: 2, flexShrink: 0 }}>
            <button onClick={onEdit} className="btn btn-ghost btn-icon" style={{ padding: 4 }}><span style={{ fontSize: 11, color: 'var(--text-muted)' }}>✏️</span></button>
            <button onClick={onDelete} className="btn btn-ghost btn-icon" style={{ padding: 4 }}><Trash2 size={11} color="var(--danger)" /></button>
          </div>
        )}
      </div>
      {task.description && <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{task.description}</p>}
      <div style={{ display: 'flex', gap: 4, marginBottom: 8, flexWrap: 'wrap' }}>
        <span className={`badge ${priorityColors[task.priority]}`} style={{ fontSize: 10 }}>{task.priority}</span>
        {task.due_date && <span style={{ fontSize: 10, color: new Date(task.due_date) < new Date() ? 'var(--danger)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 2 }}>📅 {new Date(task.due_date).toLocaleDateString()}</span>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {task.assigned_to_name ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div className="avatar avatar-sm">{initials}</div>
            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{task.assigned_to_name.split(' ')[0]}</span>
          </div>
        ) : <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Unassigned</span>}
        {canEdit && (
          <select
            value={task.status}
            onChange={e => onStatusChange(e.target.value)}
            className="form-select"
            style={{ width: 'auto', padding: '3px 6px', fontSize: 10, height: 'auto' }}
            onClick={e => e.stopPropagation()}
          >
            {statuses.map(s => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        )}
      </div>
    </div>
  );
}

function TaskModal({ projectId, editing, members, onClose, onSaved, currentUser }) {
  const canManage = ['admin', 'manager'].includes(currentUser?.role_name);
  const [form, setForm] = useState({
    title: editing?.title || '',
    description: editing?.description || '',
    project_id: projectId,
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
      const isEdit = editing?.id && !editing?.status?.startsWith;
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
          <h2>{editing?.id ? 'Edit Task' : 'New Task'}</h2>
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
                <textarea name="description" value={form.description} onChange={handle} className="form-textarea" placeholder="Task details..." />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Assign To</label>
                  <select name="assigned_to" value={form.assigned_to} onChange={handle} className="form-select">
                    <option value="">Unassigned</option>
                    {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Priority</label>
                  <select name="priority" value={form.priority} onChange={handle} className="form-select">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Due Date</label>
                  <input name="due_date" type="date" value={form.due_date} onChange={handle} className="form-input" />
                </div>
                <div className="form-group">
                  <label className="form-label">Estimated Hours</label>
                  <input name="estimated_hours" type="number" step="0.5" value={form.estimated_hours} onChange={handle} className="form-input" placeholder="0" />
                </div>
              </div>
            </>}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select name="status" value={form.status} onChange={handle} className="form-select">
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="in_review">In Review</option>
                  <option value="done">Done</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Actual Hours</label>
                <input name="actual_hours" type="number" step="0.5" value={form.actual_hours} onChange={handle} className="form-input" placeholder="0" />
              </div>
            </div>
            {editing?.id && (
              <div className="form-group">
                <label className="form-label">Update Comment</label>
                <textarea name="comment" value={form.comment} onChange={handle} className="form-textarea" placeholder="What changed? (daily log entry)" style={{ minHeight: 60 }} />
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

function AddMemberModal({ projectId, existingIds, allUsers, onClose, onSaved }) {
  const [selectedUser, setSelectedUser] = useState('');
  const [role, setRole] = useState('member');
  const [loading, setLoading] = useState(false);

  const available = allUsers.filter(u => !existingIds.includes(u.id));

  const submit = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setLoading(true);
    try {
      await projectsAPI.addMember(projectId, { user_id: selectedUser, role });
      toast.success('Member added');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <h2>Add Member</h2>
          <button onClick={onClose} className="btn btn-ghost btn-icon"><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Select User</label>
              <select value={selectedUser} onChange={e => setSelectedUser(e.target.value)} className="form-select" required>
                <option value="">Choose user...</option>
                {available.map(u => <option key={u.id} value={u.id}>{u.name} — {u.role_name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Project Role</label>
              <select value={role} onChange={e => setRole(e.target.value)} className="form-select">
                <option value="member">Member</option>
                <option value="lead">Lead</option>
                <option value="reviewer">Reviewer</option>
              </select>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={loading || !selectedUser} className="btn btn-primary">Add Member</button>
          </div>
        </form>
      </div>
    </div>
  );
}
