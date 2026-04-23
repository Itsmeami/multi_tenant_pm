import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import {
  Plus,
  Search,
  Users as UsersIcon,
  X,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  Mail,
} from "lucide-react";
import { usersAPI } from "../services/api";
import toast from "react-hot-toast";

export default function Users() {
  const { user: currentUser } = useSelector((s) => s.auth);
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);

  const isAdmin = currentUser?.role_name === "admin";

  const load = async () => {
    try {
      const params = {};
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      const [usersRes, rolesRes] = await Promise.all([
        usersAPI.getAll(params),
        usersAPI.getRoles(),
      ]);
      setUsers(usersRes.data.data);
      setRoles(rolesRes.data.data);
    } catch {
      toast.error("Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [search, roleFilter]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this user? This cannot be undone.")) return;
    try {
      await usersAPI.delete(id);
      toast.success("User deleted");
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed");
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await usersAPI.update(u.id, {
        name: u.name,
        email: u.email,
        role_id: u.role_id,
        is_active: !u.is_active,
      });
      toast.success(`User ${u.is_active ? "deactivated" : "activated"}`);
      load();
    } catch {
      toast.error("Failed to update");
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2 className="page-title">Team Members</h2>
          <p className="page-subtitle">
            {users.length} member{users.length !== 1 ? "s" : ""}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => {
              setEditing(null);
              setShowModal(true);
            }}
            className="btn btn-primary"
          >
            <Plus size={16} /> Add User
          </button>
        )}
      </div>

      {/* Filters */}
      <div
        className="flex gap-3"
        style={{ marginBottom: 24, flexWrap: "wrap" }}
      >
        <div className="search-bar">
          <Search size={15} color="var(--text-muted)" />
          <input
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="form-select"
          style={{ width: "auto" }}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">All Roles</option>
          {roles.map((r) => (
            <option key={r.id} value={r.name}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <div className="spinner" />
        </div>
      ) : users.length === 0 ? (
        <div className="empty-state">
          <UsersIcon size={48} />
          <h3>No users found</h3>
        </div>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Projects</th>
                <th>Tasks</th>
                <th>Status</th>
                <th>Joined</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const initials = u.name
                  ?.split(" ")
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2);
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div
                          className="avatar avatar-md"
                          style={{
                            background:
                              u.id === currentUser?.id
                                ? "linear-gradient(135deg,var(--primary),var(--accent-purple))"
                                : "var(--primary-glow)",
                          }}
                        >
                          {initials}
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>
                            {u.name}{" "}
                            {u.id === currentUser?.id && (
                              <span
                                style={{
                                  fontSize: 10,
                                  color: "var(--primary-light)",
                                }}
                              >
                                (you)
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              color: "var(--text-muted)",
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <Mail size={10} />
                            {u.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${u.role_name}`}>
                        {u.role_name}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 700 }}>{u.project_count}</span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 700 }}>{u.task_count}</span>
                    </td>
                    <td>
                      {u.is_active ? (
                        <span
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            color: "var(--accent-green)",
                            fontSize: 13,
                            fontWeight: 600,
                          }}
                        >
                          <CheckCircle size={13} /> Active
                        </span>
                      ) : (
                        <span
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 4,
                            color: "var(--danger)",
                            fontSize: 13,
                          }}
                        >
                          <XCircle size={13} /> Inactive
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    {isAdmin && (
                      <td>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setEditing(u);
                              setShowModal(true);
                            }}
                            className="btn btn-ghost btn-icon btn-sm"
                            title="Edit"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            onClick={() => handleToggleActive(u)}
                            className="btn btn-ghost btn-icon btn-sm"
                            title={u.is_active ? "Deactivate" : "Activate"}
                            style={{
                              color: u.is_active
                                ? "var(--warning)"
                                : "var(--accent-green)",
                            }}
                          >
                            {u.is_active ? (
                              <XCircle size={14} />
                            ) : (
                              <CheckCircle size={14} />
                            )}
                          </button>
                          {u.id !== currentUser?.id && (
                            <button
                              onClick={() => handleDelete(u.id)}
                              className="btn btn-ghost btn-icon btn-sm"
                              title="Delete"
                              style={{ color: "var(--danger)" }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <UserModal
          editing={editing}
          roles={roles}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowModal(false);
            setEditing(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function UserModal({ editing, roles, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: editing?.name || "",
    email: editing?.email || "",
    password: "",
    role_id: editing?.role_id || roles[0]?.id || "",
    is_active: editing?.is_active ?? true,
  });
  const [loading, setLoading] = useState(false);
  const handle = (e) => {
    const val =
      e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm((p) => ({ ...p, [e.target.name]: val }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      if (editing) await usersAPI.update(editing.id, payload);
      else await usersAPI.create(payload);
      toast.success(editing ? "User updated" : "User created");
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.message || "Error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal" style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <h2>{editing ? "Edit User" : "Add User"}</h2>
          <button onClick={onClose} className="btn btn-ghost btn-icon">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input
                name="name"
                value={form.name}
                onChange={handle}
                className="form-input"
                required
                placeholder="John Doe"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handle}
                className="form-input"
                required
                placeholder="john@company.com"
              />
            </div>
            <div className="form-group">
              <label className="form-label">
                Password{" "}
                {editing && (
                  <span style={{ fontWeight: 400, color: "var(--text-muted)" }}>
                    (leave blank to keep current)
                  </span>
                )}
              </label>
              <input
                name="password"
                type="password"
                value={form.password}
                onChange={handle}
                className="form-input"
                placeholder="••••••••"
                minLength={editing ? 0 : 8}
                required={!editing}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Role *</label>
              <select
                name="role_id"
                value={form.role_id}
                onChange={handle}
                className="form-select"
                required
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            {editing && (
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                <input
                  type="checkbox"
                  name="is_active"
                  checked={form.is_active}
                  onChange={handle}
                  style={{
                    width: 16,
                    height: 16,
                    accentColor: "var(--primary)",
                  }}
                />
                <span>Active account</span>
              </label>
            )}
          </div>
          <div className="modal-footer">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary"
            >
              {loading ? "Saving..." : editing ? "Update User" : "Create User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
