import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Plus, Search, FolderKanban, Users, CheckSquare, ArrowRight, Trash2, Edit, X, Calendar } from 'lucide-react';
import { projectsAPI, usersAPI } from '../services/api';
import toast from 'react-hot-toast';

const statusColors = { active: 'badge-active', completed: 'badge-completed', on_hold: 'badge-on_hold', cancelled: 'badge-cancelled' };
const priorityColors = { low: 'badge-low', medium: 'badge-medium', high: 'badge-high', critical: 'badge-critical' };

export default function Projects() {
  const { user } = useSelector((s) => s.auth);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [allUsers, setAllUsers] = useState([]);

  const canManage = ['admin', 'manager'].includes(user?.role_name);

  const load = async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const { data } = await projectsAPI.getAll(params);
      setProjects(data.data);
    } catch { toast.error('Failed to load projects'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [search, statusFilter]);
  useEffect(() => { if (canManage) usersAPI.getAll().then(({ data }) => setAllUsers(data.data)); }, []);

  const handleDelete = async (id) => {
    if (!confirm('Delete this project?')) return;
    try { await projectsAPI.delete(id); toast.success('Project deleted'); load(); } catch { toast.error('Failed to delete'); }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2 className="page-title">Projects</h2>
          <p className="page-subtitle">{projects.length} project{projects.length !== 1 ? 's' : ''}</p>
        </div>
        {canManage && (
          <button onClick={() => { setEditing(null); setShowModal(true); }} className="btn btn-primary">
            <Plus size={16} /> New Project
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-3" style={{ marginBottom: 24, flexWrap: 'wrap' }}>
        <div className="search-bar">
          <Search size={15} color="var(--text-muted)" />
          <input placeholder="Search projects..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-select" style={{ width: 'auto' }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="on_hold">On Hold</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
      ) : projects.length === 0 ? (
        <div className="empty-state"><FolderKanban size={48} /><h3>No projects found</h3><p>Create your first project to get started.</p></div>
      ) : (
        <div className="grid grid-3 gap-4">
          {projects.map(p => (
            <ProjectCard key={p.id} project={p} canManage={canManage}
              onEdit={() => { setEditing(p); setShowModal(true); }}
              onDelete={() => handleDelete(p.id)}
            />
          ))}
        </div>
      )}

      {showModal && (
        <ProjectModal
          editing={editing}
          users={allUsers}
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); load(); }}
        />
      )}
    </div>
  );
}

function ProjectCard({ project, canManage, onEdit, onDelete }) {
  const progress = parseFloat(project.progress) || 0;
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
            <span className={`badge ${statusColors[project.status]}`} style={{ fontSize: 11 }}>{project.status?.replace('_', ' ')}</span>
            <span className={`badge ${priorityColors[project.priority]}`} style={{ fontSize: 11 }}>{project.priority}</span>
          </div>
          <h3 style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3 }} className="truncate">{project.name}</h3>
          {project.description && <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{project.description}</p>}
        </div>
        {canManage && (
          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
            <button onClick={onEdit} className="btn btn-ghost btn-icon btn-sm"><Edit size={13} /></button>
            <button onClick={onDelete} className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger)' }}><Trash2 size={13} /></button>
          </div>
        )}
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 6, color: 'var(--text-secondary)' }}>
          <span>Progress</span>
          <span style={{ fontWeight: 700, color: progress >= 100 ? 'var(--accent-green)' : 'var(--text-primary)' }}>{progress}%</span>
        </div>
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%`, background: progress >= 100 ? 'var(--accent-green)' : undefined }} />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, color: 'var(--text-muted)' }}>
        <span className="flex items-center gap-1"><Users size={12} /> {project.member_count}</span>
        <span className="flex items-center gap-1"><CheckSquare size={12} /> {project.completed_tasks}/{project.total_tasks}</span>
        {project.end_date && <span className="flex items-center gap-1"><Calendar size={12} /> {new Date(project.end_date).toLocaleDateString()}</span>}
      </div>

      <Link to={`/projects/${project.id}`} className="btn btn-secondary btn-sm w-full" style={{ justifyContent: 'center' }}>
        View Details <ArrowRight size={13} />
      </Link>
    </div>
  );
}

function ProjectModal({ editing, users, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: editing?.name || '',
    description: editing?.description || '',
    status: editing?.status || 'active',
    priority: editing?.priority || 'medium',
    start_date: editing?.start_date?.slice(0, 10) || '',
    end_date: editing?.end_date?.slice(0, 10) || '',
    member_ids: [],
  });
  const [loading, setLoading] = useState(false);

  const handle = (e) => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editing) await projectsAPI.update(editing.id, form);
      else await projectsAPI.create(form);
      toast.success(editing ? 'Project updated' : 'Project created');
      onSaved();
    } catch (err) { toast.error(err.response?.data?.message || 'Error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2>{editing ? 'Edit Project' : 'New Project'}</h2>
          <button onClick={onClose} className="btn btn-ghost btn-icon"><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Project Name *</label>
              <input name="name" value={form.name} onChange={handle} className="form-input" required placeholder="e.g. Website Redesign" />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea name="description" value={form.description} onChange={handle} className="form-textarea" placeholder="Project overview..." />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select name="status" value={form.status} onChange={handle} className="form-select">
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="on_hold">On Hold</option>
                  <option value="cancelled">Cancelled</option>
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
                <label className="form-label">Start Date</label>
                <input name="start_date" type="date" value={form.start_date} onChange={handle} className="form-input" />
              </div>
              <div className="form-group">
                <label className="form-label">End Date</label>
                <input name="end_date" type="date" value={form.end_date} onChange={handle} className="form-input" />
              </div>
            </div>
            {!editing && users.length > 0 && (
              <div className="form-group">
                <label className="form-label">Add Members</label>
                <select multiple className="form-select" style={{ height: 100 }}
                  onChange={e => setForm(p => ({ ...p, member_ids: Array.from(e.target.selectedOptions, o => o.value) }))}>
                  {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role_name})</option>)}
                </select>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Hold Ctrl/Cmd to select multiple</p>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">Cancel</button>
            <button type="submit" disabled={loading} className="btn btn-primary">
              {loading ? 'Saving...' : editing ? 'Update Project' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
