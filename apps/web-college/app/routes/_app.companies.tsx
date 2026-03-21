import { useState, useEffect } from 'react';
import { Plus, Search, Building2, Mail, Phone, User, Eye, Pencil, Trash2, Lock, Briefcase, Users } from 'lucide-react';
import { Button, Card, Badge, Modal, Input, Table, EmptyState, Avatar } from '@careernest/ui';
import type { MetaFunction, LoaderFunctionArgs, ActionFunctionArgs } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { useLoaderData, useFetcher, Link as RemixLink } from '@remix-run/react';
import { requireUserSession } from '~/auth.server';
import { api, withBasePath } from '@careernest/lib';

export const meta: MetaFunction = () => [{ title: 'Companies – College – CareerNest' }];

interface CompanyDriveSummary {
    id: string;
    title: string;
    status: string;
    deadline: string;
    lastActivity: string;
    appliedCandidates: number;
    hiredCandidates: number;
}

interface Company {
    id: string;
    name: string;
    contactPerson: string;
    email: string;
    phone: string;
    status: 'active' | 'inactive';
    totalDrives: number;
    totalApplied: number;
    totalHired: number;
    lastDrive: string;
    drives: CompanyDriveSummary[];
}

function formatDate(value: string) {
    if (!value) return 'N/A';
    return new Date(value).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

export async function loader({ request }: LoaderFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    if ((user.role !== 'tpo' && user.role !== 'tpo_assistant') || !user.tenantId) throw redirect(withBasePath('/login'));
    const tenantId = user.tenantId;

    const [companiesRes, drivesRes, applicationsRes] = await Promise.all([
        api.companies.list(token, `tenantId=${tenantId}&limit=500`).catch(() => ({ data: [], total: 0 })) as Promise<{ data: any[]; total: number }>,
        api.drives.list(token, `tenantId=${tenantId}&limit=500`).catch(() => ({ data: [], total: 0 })) as Promise<{ data: any[]; total: number }>,
        api.applications.list(token, 'limit=1000').catch(() => ({ data: [], total: 0 })) as Promise<{ data: any[]; total: number }>,
    ]);

    const applicationStatsByDrive = new Map<string, { total: number; selected: number }>();
    for (const application of (applicationsRes.data || [])) {
        const driveId = String(application.driveId || '');
        if (!driveId) continue;
        const existing = applicationStatsByDrive.get(driveId) || { total: 0, selected: 0 };
        existing.total += 1;
        if (application.stage === 'selected') {
            existing.selected += 1;
        }
        applicationStatsByDrive.set(driveId, existing);
    }

    const drivesByCompanyId = new Map<string, CompanyDriveSummary[]>();
    for (const drive of (drivesRes.data || [])) {
        const companyRef = drive.companies;
        const companyId = Array.isArray(companyRef)
            ? String(companyRef[0]?.$id || companyRef[0] || '')
            : String(companyRef?.$id || companyRef || '');
        if (!companyId) continue;

        const driveId = String(drive.$id || drive.id || '');
        const counts = applicationStatsByDrive.get(driveId) || { total: 0, selected: 0 };
        const companyDrives = drivesByCompanyId.get(companyId) || [];
        companyDrives.push({
            id: driveId,
            title: String(drive.title || 'Untitled Drive'),
            status: String(drive.status || 'open'),
            deadline: String(drive.deadline || ''),
            lastActivity: String(drive.$updatedAt || drive.$createdAt || drive.deadline || ''),
            appliedCandidates: counts.total,
            hiredCandidates: counts.selected,
        });
        drivesByCompanyId.set(companyId, companyDrives);
    }

    const companies: Company[] = ((companiesRes.data || []).map((c: any) => {
        const companyId = c.$id || c.id || '';
        const drives = (drivesByCompanyId.get(companyId) || []).sort((a, b) =>
            new Date(b.lastActivity || b.deadline || 0).getTime() - new Date(a.lastActivity || a.deadline || 0).getTime()
        );

        return {
            id: companyId,
            name: c.name || '',
            contactPerson: c.contactPerson || '',
            email: c.contactEmail || c.email || '',
            phone: c.contactPhone || c.phone || '',
            status: c.status || 'active',
            totalDrives: drives.length,
            totalApplied: drives.reduce((sum, drive) => sum + drive.appliedCandidates, 0),
            totalHired: drives.reduce((sum, drive) => sum + drive.hiredCandidates, 0),
            lastDrive: drives[0]?.lastActivity || c.$updatedAt || '',
            drives,
        };
    }) as Company[]);

    return json({ companies, userRole: user.role });
}

export async function action({ request }: ActionFunctionArgs) {
    const { token, user } = await requireUserSession(request);
    if ((user.role !== 'tpo' && user.role !== 'tpo_assistant') || !user.tenantId) throw redirect(withBasePath('/login'));

    const formData = await request.formData();
    const _action = formData.get('_action') as string;

    if (_action === 'create') {
        const name = formData.get('name') as string;
        const contactPerson = formData.get('contactPerson') as string;
        const contactEmail = formData.get('contactEmail') as string;
        const contactPhone = formData.get('contactPhone') as string;
        const password = formData.get('password') as string;

        if (!name || !contactPerson || !contactEmail || !password) {
            return json({ success: false, error: 'Please fill all required fields.' }, { status: 400 });
        }

        try {
            await api.companies.create(token, {
                name,
                contactPerson,
                contactEmail,
                contactPhone: contactPhone || '',
                password,
            });
            return json({ success: true, intent: 'create' });
        } catch (err: any) {
            return json({ success: false, error: err?.message || 'Failed to add company.' }, { status: 500 });
        }
    }

    if (_action === 'update') {
        const companyId = formData.get('companyId') as string;
        const name = formData.get('name') as string;
        const contactPerson = formData.get('contactPerson') as string;
        const contactEmail = formData.get('contactEmail') as string;
        const contactPhone = formData.get('contactPhone') as string;

        if (!companyId || !name || !contactPerson || !contactEmail) {
            return json({ success: false, error: 'Please fill all required fields.' }, { status: 400 });
        }

        try {
            await api.companies.update(token, companyId, {
                name,
                contactPerson,
                contactEmail,
                contactPhone: contactPhone || '',
            });
            return json({ success: true, intent: 'update' });
        } catch (err: any) {
            return json({ success: false, error: err?.message || 'Failed to update company.' }, { status: 500 });
        }
    }

    if (_action === 'delete') {
        const companyId = formData.get('companyId') as string;
        if (!companyId) {
            return json({ success: false, error: 'Company ID is required.' }, { status: 400 });
        }

        try {
            await api.companies.delete(token, companyId);
            return json({ success: true, intent: 'delete' });
        } catch (err: any) {
            return json({ success: false, error: err?.message || 'Failed to delete company.' }, { status: 500 });
        }
    }

    return json({ success: false, error: 'Unknown action.' }, { status: 400 });
}

export default function Companies() {
    const { companies, userRole } = useLoaderData<typeof loader>() as { companies: Company[]; userRole: string };
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editCompany, setEditCompany] = useState<Company | null>(null);
    const [viewCompany, setViewCompany] = useState<Company | null>(null);
    const [deleteCompany, setDeleteCompany] = useState<Company | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const fetcher = useFetcher<{ success?: boolean; error?: string; intent?: string }>();

    const isSubmitting = fetcher.state !== 'idle';
    const isTPO = userRole === 'tpo';

    useEffect(() => {
        if (fetcher.data?.success) {
            if (fetcher.data.intent === 'create') setShowCreateModal(false);
            if (fetcher.data.intent === 'update') setEditCompany(null);
            if (fetcher.data.intent === 'delete') setDeleteCompany(null);
        }
    }, [fetcher.data]);

    const filtered = companies.filter((c) => {
        const matchSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            c.contactPerson.toLowerCase().includes(searchQuery.toLowerCase());
        const matchStatus = !statusFilter || c.status === statusFilter;
        return matchSearch && matchStatus;
    });

    const columns = [
        {
            header: 'Company',
            accessor: (row: Company) => (
                <div className="flex items-center gap-3">
                    <Avatar name={row.name} size="sm" />
                    <div>
                        <p className="font-medium text-surface-900">{row.name}</p>
                        <p className="text-xs text-surface-400">{row.email}</p>
                    </div>
                </div>
            ),
        },
        {
            header: 'Contact Person',
            accessor: (row: Company) => (
                <div>
                    <p className="text-surface-700">{row.contactPerson}</p>
                    <p className="text-xs text-surface-400">{row.phone}</p>
                </div>
            ),
        },
        {
            header: 'Drives',
            accessor: (row: Company) => <span className="font-semibold text-surface-800">{row.totalDrives}</span>,
            className: 'text-center',
        },
        {
            header: 'Hired',
            accessor: (row: Company) => <span className="font-semibold text-emerald-600">{row.totalHired}</span>,
            className: 'text-center',
        },
        {
            header: 'Applicants',
            accessor: (row: Company) => <span className="font-semibold text-primary-700">{row.totalApplied}</span>,
            className: 'text-center',
        },
        {
            header: 'Last Drive',
            accessor: (row: Company) => <span className="text-surface-500 text-xs">{formatDate(row.lastDrive)}</span>,
        },
        {
            header: 'Status',
            accessor: (row: Company) => (
                <Badge variant={row.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-surface-100 text-surface-600'}>
                    {row.status}
                </Badge>
            ),
        },
        {
            header: '',
            accessor: (row: Company) => (
                <div className="flex items-center justify-end gap-1">
                    <RemixLink
                        to={`/drives?create=1&companyId=${row.id}`}
                        className="p-1.5 rounded-lg text-surface-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                        title="Create drive"
                    >
                        <Plus size={15} />
                    </RemixLink>
                    <button
                        onClick={() => setViewCompany(row)}
                        className="p-1.5 rounded-lg text-surface-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                        title="View company drives"
                    >
                        <Eye size={15} />
                    </button>
                    {isTPO && (
                        <>
                            <button
                                onClick={() => setEditCompany(row)}
                                className="p-1.5 rounded-lg text-surface-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                                title="Edit company"
                            >
                                <Pencil size={15} />
                            </button>
                            <button
                                onClick={() => setDeleteCompany(row)}
                                className="p-1.5 rounded-lg text-surface-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                title="Delete company"
                            >
                                <Trash2 size={15} />
                            </button>
                        </>
                    )}
                </div>
            ),
            className: 'w-40',
        },
    ];

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-surface-900">Companies</h1>
                    <p className="text-surface-500 mt-1">Manage registered companies and partnerships</p>
                </div>
                {isTPO && (
                    <Button onClick={() => setShowCreateModal(true)}>
                        <Plus size={18} /> Add Company
                    </Button>
                )}
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                <Card className="!p-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-blue-50 text-blue-600"><Building2 size={18} /></div>
                        <div>
                            <p className="text-2xl font-bold text-surface-900">{companies.length}</p>
                            <p className="text-xs text-surface-500">Total Companies</p>
                        </div>
                    </div>
                </Card>
                <Card className="!p-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600"><Building2 size={18} /></div>
                        <div>
                            <p className="text-2xl font-bold text-surface-900">{companies.filter(c => c.status === 'active').length}</p>
                            <p className="text-xs text-surface-500">Active Companies</p>
                        </div>
                    </div>
                </Card>
                <Card className="!p-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600"><Users size={18} /></div>
                        <div>
                            <p className="text-2xl font-bold text-surface-900">{companies.reduce((a, c) => a + c.totalApplied, 0)}</p>
                            <p className="text-xs text-surface-500">Total Applicants</p>
                        </div>
                    </div>
                </Card>
                <Card className="!p-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-purple-50 text-purple-600"><User size={18} /></div>
                        <div>
                            <p className="text-2xl font-bold text-surface-900">{companies.reduce((a, c) => a + c.totalHired, 0)}</p>
                            <p className="text-xs text-surface-500">Total Hired</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Filters */}
            <Card className="!p-4">
                <div className="flex items-center gap-4">
                    <div className="relative flex-1">
                        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                        <input
                            type="text"
                            placeholder="Search by company name or contact person..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-surface-200 bg-surface-50 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="form-input w-36 !py-2.5"
                    >
                        <option value="">All Status</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>
            </Card>

            {/* Table */}
            {filtered.length > 0 ? (
                <Table columns={columns} data={filtered} keyExtractor={(row) => row.id} />
            ) : (
                <Card>
                    <EmptyState
                        icon={<Building2 size={28} />}
                        title="No companies found"
                        description={searchQuery ? 'Try adjusting your search or filters.' : 'Add your first company to get started with placement drives.'}
                        action={!searchQuery && isTPO ? <Button onClick={() => setShowCreateModal(true)}><Plus size={16} /> Add Company</Button> : undefined}
                    />
                </Card>
            )}

            {/* Add Company Modal */}
            <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Add New Company" size="lg">
                <fetcher.Form method="post" className="space-y-5">
                    <input type="hidden" name="_action" value="create" />
                    {fetcher.data?.error && fetcher.data?.intent !== 'update' && fetcher.data?.intent !== 'delete' && (
                        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
                            {fetcher.data.error}
                        </div>
                    )}
                    <Input name="name" label="Company Name" placeholder="e.g., TechCorp India" required />
                    <div className="grid grid-cols-2 gap-4">
                        <Input name="contactPerson" label="Contact Person" placeholder="Full name" icon={<User size={16} />} required />
                        <Input name="contactEmail" type="email" label="Email Address" placeholder="hr@company.com" icon={<Mail size={16} />} required />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <Input name="contactPhone" label="Phone Number" placeholder="+91 98765 43210" icon={<Phone size={16} />} />
                        <Input name="password" type="password" label="Password" placeholder="Min 8 characters" icon={<Lock size={16} />} required />
                    </div>
                    <div className="flex justify-end gap-3 pt-4 border-t border-surface-100">
                        <Button variant="ghost" type="button" onClick={() => setShowCreateModal(false)}>Cancel</Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting ? 'Adding...' : 'Add Company'}
                        </Button>
                    </div>
                </fetcher.Form>
            </Modal>

            {/* Edit Company Modal */}
            <Modal isOpen={!!editCompany} onClose={() => setEditCompany(null)} title="Edit Company" size="lg">
                {editCompany && (
                    <fetcher.Form method="post" className="space-y-5">
                        <input type="hidden" name="_action" value="update" />
                        <input type="hidden" name="companyId" value={editCompany.id} />
                        {fetcher.data?.error && fetcher.data?.intent !== 'create' && fetcher.data?.intent !== 'delete' && (
                            <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
                                {fetcher.data.error}
                            </div>
                        )}
                        <Input name="name" label="Company Name" defaultValue={editCompany.name} required />
                        <div className="grid grid-cols-2 gap-4">
                            <Input name="contactPerson" label="Contact Person" defaultValue={editCompany.contactPerson} icon={<User size={16} />} required />
                            <Input name="contactEmail" type="email" label="Email Address" defaultValue={editCompany.email} icon={<Mail size={16} />} required />
                        </div>
                        <Input name="contactPhone" label="Phone Number" defaultValue={editCompany.phone} icon={<Phone size={16} />} />
                        <div className="flex justify-end gap-3 pt-4 border-t border-surface-100">
                            <Button variant="ghost" type="button" onClick={() => setEditCompany(null)}>Cancel</Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </div>
                    </fetcher.Form>
                )}
            </Modal>

            {/* View Company Modal */}
            <Modal isOpen={!!viewCompany} onClose={() => setViewCompany(null)} title="Company Details" size="lg">
                {viewCompany && (
                    <div className="space-y-6">
                        <div className="flex items-center gap-4">
                            <Avatar name={viewCompany.name} size="lg" />
                            <div>
                                <h3 className="text-lg font-semibold text-surface-900">{viewCompany.name}</h3>
                                <Badge variant={viewCompany.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-surface-100 text-surface-600'}>
                                    {viewCompany.status}
                                </Badge>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-surface-400 uppercase tracking-wider">Contact Person</p>
                                <p className="text-sm text-surface-800 flex items-center gap-2"><User size={14} className="text-surface-400" />{viewCompany.contactPerson}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-surface-400 uppercase tracking-wider">Email</p>
                                <p className="text-sm text-surface-800 flex items-center gap-2"><Mail size={14} className="text-surface-400" />{viewCompany.email}</p>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-surface-400 uppercase tracking-wider">Phone</p>
                                <p className="text-sm text-surface-800 flex items-center gap-2"><Phone size={14} className="text-surface-400" />{viewCompany.phone || 'Not provided'}</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4 border-t border-surface-100">
                            <div className="text-center p-3 rounded-xl bg-blue-50">
                                <p className="text-2xl font-bold text-blue-700">{viewCompany.totalDrives}</p>
                                <p className="text-xs text-blue-600 mt-1">Total Drives</p>
                            </div>
                            <div className="text-center p-3 rounded-xl bg-indigo-50">
                                <p className="text-2xl font-bold text-indigo-700">{viewCompany.totalApplied}</p>
                                <p className="text-xs text-indigo-600 mt-1">Applied Candidates</p>
                            </div>
                            <div className="text-center p-3 rounded-xl bg-emerald-50">
                                <p className="text-2xl font-bold text-emerald-700">{viewCompany.totalHired}</p>
                                <p className="text-xs text-emerald-600 mt-1">Total Hired</p>
                            </div>
                            <div className="text-center p-3 rounded-xl bg-surface-50">
                                <p className="text-sm font-medium text-surface-700">{formatDate(viewCompany.lastDrive)}</p>
                                <p className="text-xs text-surface-500 mt-1">Last Activity</p>
                            </div>
                        </div>

                        <div className="border-t border-surface-100 pt-4">
                            <div className="mb-3 flex items-center justify-between">
                                <div>
                                    <h4 className="font-semibold text-surface-900">Drive Pipeline</h4>
                                    <p className="text-sm text-surface-500">Create drives and jump directly into drive or applicant views.</p>
                                </div>
                                <RemixLink to={`/drives?create=1&companyId=${viewCompany.id}`}>
                                    <Button size="sm">
                                        <Plus size={15} /> Create Drive
                                    </Button>
                                </RemixLink>
                            </div>

                            {viewCompany.drives.length > 0 ? (
                                <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                                    {viewCompany.drives.map((drive) => (
                                        <div key={drive.id} className="rounded-xl border border-surface-200 bg-surface-50 p-4">
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <p className="font-semibold text-surface-900">{drive.title}</p>
                                                        <Badge variant={drive.status === 'open' ? 'bg-emerald-100 text-emerald-700' : 'bg-surface-100 text-surface-600'}>
                                                            {drive.status}
                                                        </Badge>
                                                    </div>
                                                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-surface-500">
                                                        <span className="flex items-center gap-1"><Briefcase size={12} /> Deadline {formatDate(drive.deadline)}</span>
                                                        <span className="flex items-center gap-1"><Users size={12} /> {drive.appliedCandidates} applicants</span>
                                                        <span className="flex items-center gap-1"><User size={12} /> {drive.hiredCandidates} hired</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <RemixLink
                                                        to={`/view-drives/${drive.id}`}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-surface-200 bg-white px-3 py-1.5 text-xs font-medium text-surface-700 hover:border-primary-200 hover:text-primary-700"
                                                    >
                                                        <Eye size={13} /> View Drive
                                                    </RemixLink>
                                                    <RemixLink
                                                        to={`/applicants?driveId=${drive.id}`}
                                                        className="inline-flex items-center gap-1 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-700"
                                                    >
                                                        <Users size={13} /> View Applicants
                                                    </RemixLink>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-dashed border-surface-200 bg-surface-50 p-5 text-sm text-surface-500">
                                    No drives have been created for this company yet.
                                </div>
                            )}
                        </div>

                        <div className="flex justify-end pt-4 border-t border-surface-100">
                            <Button variant="ghost" onClick={() => setViewCompany(null)}>Close</Button>
                            {isTPO && (
                                <Button onClick={() => { setViewCompany(null); setEditCompany(viewCompany); }} className="ml-2">
                                    <Pencil size={16} /> Edit
                                </Button>
                            )}
                        </div>
                    </div>
                )}
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal isOpen={!!deleteCompany} onClose={() => setDeleteCompany(null)} title="Delete Company" size="sm">
                {deleteCompany && (
                    <div className="space-y-4">
                        <p className="text-surface-600 text-sm">
                            Are you sure you want to delete <span className="font-semibold text-surface-900">{deleteCompany.name}</span>?
                            This action cannot be undone.
                        </p>
                        {fetcher.data?.error && fetcher.data?.intent !== 'create' && fetcher.data?.intent !== 'update' && (
                            <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3">
                                {fetcher.data.error}
                            </div>
                        )}
                        <div className="flex justify-end gap-3 pt-4 border-t border-surface-100">
                            <Button variant="ghost" type="button" onClick={() => setDeleteCompany(null)}>Cancel</Button>
                            <fetcher.Form method="post">
                                <input type="hidden" name="_action" value="delete" />
                                <input type="hidden" name="companyId" value={deleteCompany.id} />
                                <Button type="submit" disabled={isSubmitting} className="!bg-red-600 hover:!bg-red-700">
                                    {isSubmitting ? 'Deleting...' : 'Delete Company'}
                                </Button>
                            </fetcher.Form>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
