import { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, LockKeyhole, Plus, Search, ShieldCheck, Trash2, UnlockKeyhole, Users } from 'lucide-react';
import { useAuth } from '../ContextAPI/AuthApi/authUse';

const emptyCounts = { total: 0, customers: 0, sellers: 0, admins: 0, blocked: 0 };
const emptyForm = { name: '', email: '', role: 'customer', password: '' };
const roleLabels = { customer: 'Customer', seller: 'Seller', admin: 'Admin' };
const inputClass = 'w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-gray-400 focus:ring-2 focus:ring-gray-100';

function AdminUsers() {
  const { user } = useAuth();
  const currentId = String(user?.id || user?._id || '');
  const [users, setUsers] = useState([]);
  const [counts, setCounts] = useState(emptyCounts);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modalUser, setModalUser] = useState(undefined);
  const [form, setForm] = useState(emptyForm);
  const [toast, setToast] = useState(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const loadUsers = useCallback(async (signal) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (role) params.set('role', role);
      if (status) params.set('status', status);
      const response = await fetch(`/api/admin/users?${params}`, { credentials: 'include', signal });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not load users');
      setUsers(data.users || []);
      setCounts(data.counts || emptyCounts);
    } catch (error) {
      if (error.name !== 'AbortError') notify('error', error.message || 'Could not load users');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [notify, role, search, status]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => loadUsers(controller.signal), search ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [loadUsers, search]);

  const openAdd = () => { setModalUser(null); setForm(emptyForm); };
  const openEdit = (entry) => {
    setModalUser(entry);
    setForm({ name: entry.name || entry.fullName || '', email: entry.email || '', role: entry.role || entry.userRole || 'customer', password: '' });
  };

  const submitUser = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const editing = Boolean(modalUser);
      const body = { name: form.name.trim(), email: form.email.trim(), role: form.role };
      if (!editing || form.password) body.password = form.password;
      const response = await fetch(editing ? `/api/admin/users/${modalUser.id || modalUser._id}` : '/api/admin/users', {
        method: editing ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not save user');
      setModalUser(undefined);
      notify('success', editing ? 'User details updated' : 'User added');
      await loadUsers();
    } catch (error) {
      notify('error', error.message || 'Could not save user');
    } finally {
      setSaving(false);
    }
  };

  const toggleBlocked = async (entry) => {
    const id = entry.id || entry._id;
    const isBlocked = !entry.isBlocked;
    try {
      const response = await fetch(`/api/admin/users/${id}/block`, {
        method: 'PATCH', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isBlocked, blockedReason: isBlocked ? 'Blocked by administrator' : '' }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not update user status');
      notify('success', data.message || 'User status updated');
      await loadUsers();
    } catch (error) { notify('error', error.message || 'Could not update user status'); }
  };

  const deleteUser = async (entry) => {
    const label = entry.name || entry.fullName || entry.email;
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    try {
      const response = await fetch(`/api/admin/users/${entry.id || entry._id}`, { method: 'DELETE', credentials: 'include' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not delete user');
      notify('success', 'User deleted');
      await loadUsers();
    } catch (error) { notify('error', error.message || 'Could not delete user'); }
  };

  const summary = useMemo(() => [
    ['Total Users', counts.total, Users], ['Customers', counts.customers, Users],
    ['Sellers', counts.sellers, ShieldCheck], ['Admins', counts.admins, ShieldCheck], ['Blocked', counts.blocked, LockKeyhole],
  ], [counts]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-medium text-gray-500">Access and accounts</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-gray-950 sm:text-3xl">Users</h1><p className="mt-2 text-sm text-gray-500">Manage Oryanta accounts, roles, and access.</p></div>
        <button type="button" onClick={openAdd} className="inline-flex items-center gap-2 rounded-xl bg-gray-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"><Plus size={17} /> Add User</button>
      </div>

      <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5" aria-label="User totals">
        {summary.map(([label, value, Icon]) => <article key={label} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"><div className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-gray-500">{label}</span><Icon size={16} className="text-gray-400" /></div><p className="mt-3 text-2xl font-semibold tracking-tight text-gray-950">{value}</p></article>)}
      </section>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="grid gap-3 border-b border-gray-100 p-4 md:grid-cols-[minmax(220px,1fr)_170px_160px]">
          <label className="relative"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" className={`${inputClass} pl-9`} aria-label="Search by name or email" /></label>
          <select value={role} onChange={(event) => setRole(event.target.value)} className={inputClass} aria-label="Filter by role"><option value="">All roles</option><option value="customer">Customer</option><option value="seller">Seller</option><option value="admin">Admin</option></select>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass} aria-label="Filter by status"><option value="">All statuses</option><option value="active">Active</option><option value="blocked">Blocked</option></select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500"><tr><th className="px-5 py-3.5">User</th><th className="px-4 py-3.5">Role</th><th className="px-4 py-3.5">Status</th><th className="px-4 py-3.5">Created</th><th className="px-5 py-3.5 text-right">Actions</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? <tr><td colSpan="5" className="px-5 py-14 text-center text-gray-500"><span className="mx-auto mb-3 block h-6 w-6 animate-spin rounded-full border-2 border-gray-200 border-t-gray-900" />Loading users…</td></tr> : users.length === 0 ? <tr><td colSpan="5" className="px-5 py-14 text-center text-gray-500">No users match these filters.</td></tr> : users.map((entry) => {
                const id = String(entry.id || entry._id);
                const self = id === currentId;
                const entryRole = entry.role || entry.userRole;
                return <tr key={id} className="align-middle hover:bg-gray-50/70">
                  <td className="px-5 py-4"><p className="font-semibold text-gray-900">{entry.name || entry.fullName}</p><p className="mt-0.5 text-xs text-gray-500">{entry.email}</p>{self && <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wide text-gray-400">You</span>}</td>
                  <td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${entryRole === 'admin' ? 'bg-violet-50 text-violet-700' : entryRole === 'seller' ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-700'}`}>{roleLabels[entryRole] || entryRole}</span></td>
                  <td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${entry.isBlocked ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{entry.isBlocked ? 'Blocked' : 'Active'}</span></td>
                  <td className="whitespace-nowrap px-4 py-4 text-gray-600">{entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : '—'}</td>
                  <td className="px-5 py-4"><div className="flex justify-end gap-1.5">
                    <button type="button" onClick={() => openEdit(entry)} title="Edit user" aria-label={`Edit ${entry.name || entry.email}`} className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-100"><Edit3 size={15} /></button>
                    <button type="button" onClick={() => toggleBlocked(entry)} disabled={self} title={self ? 'You cannot block yourself' : entry.isBlocked ? 'Unblock user' : 'Block user'} aria-label={`${entry.isBlocked ? 'Unblock' : 'Block'} ${entry.name || entry.email}`} className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-35">{entry.isBlocked ? <UnlockKeyhole size={15} /> : <LockKeyhole size={15} />}</button>
                    <button type="button" onClick={() => deleteUser(entry)} disabled={self} title={self ? 'You cannot delete yourself' : 'Delete user'} aria-label={`Delete ${entry.name || entry.email}`} className="rounded-lg border border-gray-200 p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-35"><Trash2 size={15} /></button>
                  </div></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      </section>

      {modalUser !== undefined && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-gray-950/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalUser(undefined); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="user-modal-title" className="w-full max-w-lg rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl sm:p-7">
          <div className="mb-5"><p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Account management</p><h2 id="user-modal-title" className="mt-1 text-xl font-semibold">{modalUser ? 'Edit user' : 'Add user'}</h2></div>
          <form onSubmit={submitUser} className="space-y-4">
            <label className="block text-sm font-medium text-gray-700">Name<input required minLength="2" maxLength="50" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={`${inputClass} mt-1.5`} autoComplete="name" /></label>
            <label className="block text-sm font-medium text-gray-700">Email<input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className={`${inputClass} mt-1.5`} autoComplete="email" /></label>
            <label className="block text-sm font-medium text-gray-700">Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} disabled={Boolean(modalUser && String(modalUser.id || modalUser._id) === currentId)} className={`${inputClass} mt-1.5 disabled:bg-gray-100`}><option value="customer">Customer</option><option value="seller">Seller</option><option value="admin">Admin</option></select>{modalUser && String(modalUser.id || modalUser._id) === currentId && <span className="mt-1 block text-xs text-gray-500">Your admin role cannot be changed here.</span>}</label>
            <label className="block text-sm font-medium text-gray-700">Password{modalUser ? <span className="ml-1 font-normal text-gray-400">(leave blank to keep current)</span> : null}<input type="password" required={!modalUser} minLength="6" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className={`${inputClass} mt-1.5`} autoComplete={modalUser ? 'new-password' : 'new-password'} /></label>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4"><button type="button" onClick={() => setModalUser(undefined)} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-gray-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50">{saving ? 'Saving…' : modalUser ? 'Save changes' : 'Add user'}</button></div>
          </form>
        </section>
      </div>}

      {toast && <div role="status" className={`fixed bottom-5 right-5 z-[80] max-w-sm rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg ${toast.type === 'error' ? 'bg-red-700' : 'bg-gray-950'}`}>{toast.message}</div>}
    </div>
  );
}

export default AdminUsers;


