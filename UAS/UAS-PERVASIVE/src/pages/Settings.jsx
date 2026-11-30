import { useState } from "react";
import AppLayout from "../components/AppLayout.jsx";
import Dialog from "../components/Dialog.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useData } from "../context/DataContext.jsx";
import "./Settings.css";

const ROLE_OPTIONS = ["Plant Operator", "Maintenance / Reliability Engineer", "Management"];

const emptyUserForm = {
  technicianId: "",
  password: "",
  name: "",
  role: ROLE_OPTIONS[0],
  zone: "",
};

function toUserFormState(account) {
  return {
    technicianId: account.technicianId,
    password: "",
    name: account.name,
    role: account.role,
    zone: account.zone,
  };
}

export default function Settings() {
  const { user, can } = useAuth();
  const { settings, updateSettings, users, createUser, updateUser, deleteUser } = useData();
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [saved, setSaved] = useState(false);

  const [userFormOpen, setUserFormOpen] = useState(false);
  const [editingTechnicianId, setEditingTechnicianId] = useState(null);
  const [userForm, setUserForm] = useState(emptyUserForm);
  const [userFormError, setUserFormError] = useState("");

  async function handleSave(event) {
    event.preventDefault();
    await updateSettings({ companyName });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  }

  function openCreateUser() {
    setEditingTechnicianId(null);
    setUserForm(emptyUserForm);
    setUserFormError("");
    setUserFormOpen(true);
  }

  function openEditUser(account) {
    setEditingTechnicianId(account.technicianId);
    setUserForm(toUserFormState(account));
    setUserFormError("");
    setUserFormOpen(true);
  }

  async function handleUserSubmit(event) {
    event.preventDefault();
    setUserFormError("");
    try {
      if (editingTechnicianId) {
        const patch = { name: userForm.name, role: userForm.role, zone: userForm.zone };
        if (userForm.password) patch.password = userForm.password;
        await updateUser(editingTechnicianId, patch);
      } else {
        await createUser({
          technicianId: userForm.technicianId,
          password: userForm.password,
          name: userForm.name,
          role: userForm.role,
          zone: userForm.zone,
        });
      }
      setUserFormOpen(false);
    } catch (err) {
      setUserFormError(err.message);
    }
  }

  async function handleDeleteUser(account) {
    if (!window.confirm(`Delete account "${account.technicianId}" (${account.name})? This cannot be undone.`)) return;
    try {
      await deleteUser(account.technicianId);
    } catch (err) {
      window.alert(err.message);
    }
  }

  return (
    <AppLayout>
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Account details, user accounts, and site branding.</p>
        </div>
      </header>

      <div className="settings-grid">
        <section className="settings-card">
          <h2>Profile</h2>
          <dl className="profile-list">
            <div>
              <dt>Name</dt>
              <dd>{user?.name ?? "—"}</dd>
            </div>
            <div>
              <dt>Technician ID</dt>
              <dd>{user?.technicianId ?? "—"}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{user?.role ?? "—"}</dd>
            </div>
            <div>
              <dt>Zone</dt>
              <dd>{user?.zone ?? "—"}</dd>
            </div>
          </dl>
        </section>

        <section className="settings-card">
          <h2>Branding</h2>
          <form className="settings-form" onSubmit={handleSave}>
            <label>
              Company Name
              <input value={companyName} onChange={(event) => setCompanyName(event.target.value)} required />
            </label>
            {can("manage_accounts") && <button type="submit">Save Changes</button>}
            {saved && <span className="save-confirm">Saved.</span>}
          </form>
        </section>

        <section className="settings-card settings-card-wide">
          <div className="settings-card-header">
            <h2>User Accounts</h2>
            {can("manage_accounts") && <button className="add-user-button" type="button" onClick={openCreateUser}>
              + Add User
            </button>}
          </div>
          <ul className="user-list">
            {users.map((account) => (
              <li className="user-row" key={account.technicianId}>
                <div className="user-row-info">
                  <strong>{account.name}</strong>
                  <span className="user-row-meta">
                    {account.technicianId} · {account.role} · {account.zone}
                  </span>
                </div>
                {can("manage_accounts") && <div className="user-row-actions">
                  <button type="button" onClick={() => openEditUser(account)} aria-label={`Edit ${account.name}`}>
                    ✎ Edit
                  </button>
                  <button
                    type="button"
                    className="danger"
                    disabled={account.technicianId === user?.technicianId}
                    title={account.technicianId === user?.technicianId ? "You cannot delete your own account" : undefined}
                    onClick={() => handleDeleteUser(account)}
                    aria-label={`Delete ${account.name}`}
                  >
                    🗑 Delete
                  </button>
                </div>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {userFormOpen && (
        <Dialog
          title={editingTechnicianId ? `Edit ${editingTechnicianId}` : "Add User"}
          onClose={() => setUserFormOpen(false)}
        >
          <form className="modal-form" onSubmit={handleUserSubmit}>
            <label>
              Technician ID
              <input
                required
                disabled={Boolean(editingTechnicianId)}
                value={userForm.technicianId}
                onChange={(event) => setUserForm((f) => ({ ...f, technicianId: event.target.value }))}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                required={!editingTechnicianId}
                placeholder={editingTechnicianId ? "Leave blank to keep current password" : ""}
                value={userForm.password}
                onChange={(event) => setUserForm((f) => ({ ...f, password: event.target.value }))}
              />
            </label>
            <label>
              Name
              <input
                required
                value={userForm.name}
                onChange={(event) => setUserForm((f) => ({ ...f, name: event.target.value }))}
              />
            </label>
            <label>
              Role
              <select
                value={userForm.role}
                onChange={(event) => setUserForm((f) => ({ ...f, role: event.target.value }))}
              >
                {ROLE_OPTIONS.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Zone
              <input
                required
                placeholder="e.g. Zone A"
                value={userForm.zone}
                onChange={(event) => setUserForm((f) => ({ ...f, zone: event.target.value }))}
              />
            </label>
            {userFormError && <p className="form-error">{userFormError}</p>}
            <button type="submit">{editingTechnicianId ? "Save Changes" : "Add User"}</button>
          </form>
        </Dialog>
      )}
    </AppLayout>
  );
}
