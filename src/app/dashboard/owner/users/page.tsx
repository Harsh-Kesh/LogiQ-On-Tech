'use client';

import { useState, useEffect } from 'react';
import { UserRole } from '@prisma/client';
import { DataTable, Column } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { FileUpload } from '@/components/ui/FileUpload';
import { Toast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Users, UserPlus, UserX, UserCheck, RefreshCw, Upload } from 'lucide-react';
import { cleanText, personNameError, emailError, validatePasswordPolicy } from '@/lib/validation';

interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isSuspended: boolean;
  mfaEnabled: boolean;
  createdAt: string;
}

export default function UserManagementPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Toast State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Modals State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);

  // Form State
  const [newEmail, setNewEmail] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('VENDOR');
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchUsers();
  }, []);

  async function fetchUsers() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users');
      if (res.ok) {
        const data = await res.json();
        const userList = Array.isArray(data) ? data : (Array.isArray(data?.users) ? data.users : []);
        setUsers(userList);
      } else {
        setUsers([]);
        setToast({ message: 'Failed to load users from database.', type: 'error' });
      }
    } catch {
      setUsers([]);
      setToast({ message: 'Error connecting to admin user API.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    // Same rules as POST /api/admin/users — the server re-checks everything.
    const errs: Record<string, string> = {};
    const nameErr = personNameError(cleanText(newFullName), 'Full name');
    if (nameErr) errs.fullName = nameErr;
    const emailErr = emailError(newEmail.trim());
    if (emailErr) errs.email = emailErr;
    if (newPassword.length > 128) errs.password = 'Password must be 128 characters or fewer.';
    else {
      const pw = validatePasswordPolicy(newPassword);
      if (!pw.valid) errs.password = pw.errors[0];
    }
    setCreateErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newEmail.trim(), fullName: cleanText(newFullName), role: newRole, password: newPassword }),
      });

      if (res.ok) {
        setToast({ message: `User ${newEmail} created successfully!`, type: 'success' });
        setIsCreateOpen(false);
        setNewEmail('');
        setNewFullName('');
        setNewPassword('');
        fetchUsers();
      } else {
        const err = await res.json();
        setToast({ message: err.error || 'Failed to create user.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Network error creating user.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateRole() {
    if (!selectedUser) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });

      if (res.ok) {
        setToast({ message: `Updated ${selectedUser.fullName}'s role to ${newRole}`, type: 'success' });
        setIsRoleModalOpen(false);
        fetchUsers();
      } else {
        const err = await res.json().catch(() => ({}));
        setToast({ message: err.error || 'Failed to update user role.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Network error updating role.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleSuspend() {
    if (!selectedUser) return;
    setSubmitting(true);
    const nextState = !selectedUser.isSuspended;
    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isSuspended: nextState }),
      });

      if (res.ok) {
        setToast({
          message: `${selectedUser.fullName} has been ${nextState ? 'SUSPENDED (Login Blocked)' : 'REACTIVATED'}`,
          type: nextState ? 'error' : 'success',
        });
        setIsSuspendModalOpen(false);
        fetchUsers();
      } else {
        setToast({ message: 'Failed to toggle suspension state.', type: 'error' });
      }
    } catch {
      setToast({ message: 'Network error toggling suspension.', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  const columns: Column<ManagedUser>[] = [
    {
      header: 'Full Name & Email',
      accessorKey: 'fullName',
      cell: (row) => (
        <div>
          <div className="font-extrabold" style={{ color: '#0f172a' }}>{row.fullName}</div>
          <div className="text-xs font-mono" style={{ color: '#64748b' }}>{row.email}</div>
        </div>
      ),
    },
    {
      header: 'Role Assignment',
      accessorKey: 'role',
      cell: (row) => {
        const variant: 'indigo' | 'amber' = row.role === 'VENDOR' ? 'amber' : 'indigo';
        return <Badge variant={variant}>{row.role}</Badge>;
      },
    },
    {
      header: 'Account Status',
      accessorKey: 'isSuspended',
      cell: (row) => (
        <Badge variant={row.isSuspended ? 'danger' : 'success'}>
          {row.isSuspended ? 'SUSPENDED' : 'ACTIVE'}
        </Badge>
      ),
    },
    {
      header: 'Two-Factor Auth',
      accessorKey: 'mfaEnabled',
      cell: (row) => (
        <Badge variant={row.mfaEnabled ? 'success' : 'slate'}>
          {row.mfaEnabled ? 'Enabled' : 'Not Enabled'}
        </Badge>
      ),
    },
    {
      header: 'Actions',
      cell: (row) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setSelectedUser(row);
              setNewRole(row.role);
              setIsRoleModalOpen(true);
            }}
          >
            Change Role
          </Button>

          <Button
            size="sm"
            variant={row.isSuspended ? 'success' : 'danger'}
            onClick={() => {
              setSelectedUser(row);
              setIsSuspendModalOpen(true);
            }}
          >
            {row.isSuspended ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
          </Button>
        </div>
      ),
    },
  ];

  const userArray = Array.isArray(users) ? users : [];
  const filteredUsers = userArray.filter((u) => {
    const matchesSearch =
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchesRole = !roleFilter || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6 font-sans">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      {/* Header */}
      <div className="bg-white rounded-2xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-6" style={{ borderColor: '#e2e8f0' }}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0" style={{ background: '#EEF0FE', border: '1px solid #D9D4FB' }}>
            <Users className="w-6 h-6" style={{ color: '#4C3AE3' }} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold" style={{ color: '#0f172a' }}>User Directory &amp; RBAC Control</h1>
            <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Provision accounts, modify roles &amp; suspend access.</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => { setCreateErrors({}); setIsCreateOpen(true); }}
            className="px-5 py-2.5 font-bold text-xs rounded-xl shadow-sm transition-all hover:opacity-90 flex items-center gap-2 cursor-pointer"
            style={{ background: '#4C3AE3', color: '#fff' }}
          >
            <UserPlus className="w-4 h-4" /> Provision New User
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border p-4 flex flex-col sm:flex-row gap-4 justify-between items-center" style={{ borderColor: '#e2e8f0' }}>
        <div className="w-full sm:w-80">
          <Input
            placeholder="Search by name or email..."
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="w-48">
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              options={[
                { value: '', label: 'All Roles' },
                { value: 'PLATFORM_OWNER', label: 'Platform Owner' },
                { value: 'VENDOR', label: 'Vendor' },
              ]}
            />
          </div>
          <Button variant="secondary" onClick={fetchUsers} isLoading={loading}>
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: '#e2e8f0' }}>
        <DataTable
          columns={columns}
          data={filteredUsers}
          isLoading={loading}
          emptyMessage="No matching users found in the system."
        />
      </div>

      {/* Bulk Upload Section */}
      <div className="p-6 rounded-2xl bg-white border space-y-4 relative overflow-hidden" style={{ borderColor: '#e2e8f0' }}>
        <div className="absolute top-0 right-0 px-3 py-1 rounded-bl-xl font-bold text-[10px] uppercase tracking-wider" style={{ background: '#EEF0FE', color: '#4C3AE3' }}>
          Available
        </div>
        <div className="flex items-center gap-2 text-sm font-bold" style={{ color: '#0f172a' }}>
          <Upload className="w-4 h-4" style={{ color: '#4C3AE3' }} />
          Bulk CSV Import User Provisioning
        </div>
        <FileUpload
          accept=".csv,.xlsx"
          onFileSelect={(file) => {
            if (file) {
              setToast({ message: `Feature queued for future implementation. ${file.name} not processed.`, type: 'info' });
            }
          }}
        />
      </div>

      {/* Create User Modal */}
      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Provision New Account">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Input label="Full Name" required maxLength={100} autoComplete="off" error={createErrors.fullName} value={newFullName} onChange={(e) => setNewFullName(e.target.value)} placeholder="e.g. Sarah Connor" />
          <Input label="Email Address" type="email" required maxLength={254} autoComplete="off" error={createErrors.email} value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="e.g. sarah@logiqon.com" />
          <Select
            label="Initial Role"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as UserRole)}
            options={[
              { value: 'PLATFORM_OWNER', label: 'Platform Owner' },
              { value: 'VENDOR', label: 'Vendor' },
            ]}
          />
          <Input label="Initial Password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" error={createErrors.password} helperText="8+ characters with upper and lower case, a number and a symbol" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="••••••••" />
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={submitting}>Create User Account</Button>
          </div>
        </form>
      </Modal>

      {/* Change Role Modal */}
      <Modal isOpen={isRoleModalOpen} onClose={() => setIsRoleModalOpen(false)} title="Update Role Assignment">
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Modifying role for <span className="font-extrabold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{selectedUser?.fullName}</span>.
          </p>
          <Select
            label="Select New Role"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as UserRole)}
            options={[
              { value: 'PLATFORM_OWNER', label: 'Platform Owner' },
              { value: 'VENDOR', label: 'Vendor' },
            ]}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setIsRoleModalOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdateRole} isLoading={submitting}>Save Role</Button>
          </div>
        </div>
      </Modal>

      {/* Toggle Suspend Modal */}
      <Modal isOpen={isSuspendModalOpen} onClose={() => setIsSuspendModalOpen(false)} title="Account Access Control">
        <div className="space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">
            Are you sure you want to {selectedUser?.isSuspended ? 'reactivate' : 'suspend'} access for{' '}
            <span className="font-extrabold text-slate-950 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">{selectedUser?.fullName}</span> ({selectedUser?.email})?
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setIsSuspendModalOpen(false)}>Cancel</Button>
            <Button
              variant={selectedUser?.isSuspended ? 'success' : 'danger'}
              onClick={handleToggleSuspend}
              isLoading={submitting}
            >
              Confirm {selectedUser?.isSuspended ? 'Reactivation' : 'Suspension'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
