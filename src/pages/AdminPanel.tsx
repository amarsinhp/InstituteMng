import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { format } from 'date-fns';
import {
  Building2,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Users,
  CreditCard,
  Search,
  Filter,
  MoreVertical,
  Eye,
  Ban,
  RefreshCw,
  Shield,
  Calendar,
  Mail,
  Phone,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useLang } from '@/hooks/useLang';
import { db } from '@/lib/rpc';
import { telLink } from '@/lib/format';
import { ManageAdminsSection } from '@/components/admin/ManageAdminsSection';

interface Organization {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  phone: string;
  business_type: 'school' | 'college' | 'coaching' | 'other';
  subscription_status: 'pending' | 'approved' | 'rejected' | 'suspended' | 'expired';
  subscription_plan: 'trial' | 'basic' | 'pro' | 'enterprise';
  trial_ends_at: string | null;
  subscription_ends_at: string | null;
  max_students: number;
  approved_at: string | null;
  approved_by: string | null;
  rejection_reason: string | null;
  is_active: boolean;
  created_at: string;
  logo_url: string | null;
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending: { label: 'Pending', color: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20', icon: <Clock className="w-3 h-3" /> },
  approved: { label: 'Approved', color: 'bg-green-500/10 text-green-600 border-green-500/20', icon: <CheckCircle className="w-3 h-3" /> },
  rejected: { label: 'Rejected', color: 'bg-red-500/10 text-red-600 border-red-500/20', icon: <XCircle className="w-3 h-3" /> },
  suspended: { label: 'Suspended', color: 'bg-orange-500/10 text-orange-600 border-orange-500/20', icon: <Ban className="w-3 h-3" /> },
  expired: { label: 'Expired', color: 'bg-gray-500/10 text-gray-600 border-gray-500/20', icon: <AlertTriangle className="w-3 h-3" /> },
};

const planConfig: Record<string, { label: string; color: string }> = {
  trial: { label: 'Trial', color: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  basic: { label: 'Basic', color: 'bg-purple-500/10 text-purple-600 border-purple-500/20' },
  pro: { label: 'Pro', color: 'bg-primary/10 text-primary border-primary/20' },
  enterprise: { label: 'Enterprise', color: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
};

const AdminPanel = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
  const [actionDialog, setActionDialog] = useState<{ type: 'approve' | 'reject' | 'suspend' | 'activate' | 'view' | null; org: Organization | null }>({ type: null, org: null });
  const [rejectionReason, setRejectionReason] = useState('');
  const [newPlan, setNewPlan] = useState<'trial' | 'basic' | 'pro' | 'enterprise'>('trial');
  const [newMaxStudents, setNewMaxStudents] = useState(50);

  const { toast } = useToast();
  const { user, signOut } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const { data: requests = [] } = useQuery({
    queryKey: ['requests'],
    queryFn: async () => {
      const { data, error } = await db.from('institute_requests').select('*').eq('status', 'new').order('created_at', { ascending: false }).limit(20);
      if (error) throw error;
      return data as { id: string; name: string; owner_name: string; mobile: string; village: string | null; note: string | null }[];
    },
  });
  const queryClient = useQueryClient();

  // Fetch organizations
  const { data: organizations = [], isLoading } = useQuery({
    queryKey: ['admin-organizations', statusFilter],
    queryFn: async () => {
      let query = supabase
        .from('organizations')
        .select('*')
        .order('created_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('subscription_status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as Organization[];
    },
  });

  // Fetch stats
  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('subscription_status, subscription_plan');

      if (error) throw error;

      const total = data.length;
      const pending = data.filter(o => o.subscription_status === 'pending').length;
      const approved = data.filter(o => o.subscription_status === 'approved').length;
      const trial = data.filter(o => o.subscription_plan === 'trial').length;
      const paid = data.filter(o => ['basic', 'pro', 'enterprise'].includes(o.subscription_plan)).length;

      return { total, pending, approved, trial, paid };
    },
  });

  // Update organization mutation
  const updateOrgMutation = useMutation({
    mutationFn: async (params: { orgId: string; updates: Partial<Organization> }) => {
      const { error } = await supabase
        .from('organizations')
        .update(params.updates)
        .eq('id', params.orgId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-organizations'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      setActionDialog({ type: null, org: null });
      setRejectionReason('');
    },
    onError: (error: Error) => {
      toast({
        title: 'Action failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleApprove = async (org: Organization) => {
    await updateOrgMutation.mutateAsync({
      orgId: org.id,
      updates: {
        subscription_status: 'approved',
        approved_at: new Date().toISOString(),
        approved_by: user?.id,
        subscription_plan: newPlan,
        max_students: newMaxStudents,
        is_active: true,
      },
    });
    toast({ title: 'Organization approved', description: `${org.name} has been approved.` });
  };

  const handleReject = async (org: Organization) => {
    if (!rejectionReason.trim()) {
      toast({ title: 'Reason required', description: 'Please provide a rejection reason.', variant: 'destructive' });
      return;
    }
    await updateOrgMutation.mutateAsync({
      orgId: org.id,
      updates: {
        subscription_status: 'rejected',
        rejection_reason: rejectionReason,
        is_active: false,
      },
    });
    toast({ title: 'Organization rejected', description: `${org.name} has been rejected.` });
  };

  const handleSuspend = async (org: Organization) => {
    await updateOrgMutation.mutateAsync({
      orgId: org.id,
      updates: {
        subscription_status: 'suspended',
        is_active: false,
      },
    });
    toast({ title: 'Organization suspended', description: `${org.name} has been suspended.` });
  };

  const handleActivate = async (org: Organization) => {
    await updateOrgMutation.mutateAsync({
      orgId: org.id,
      updates: {
        subscription_status: 'approved',
        is_active: true,
      },
    });
    toast({ title: 'Organization activated', description: `${org.name} has been activated.` });
  };

  const filteredOrgs = organizations.filter(org =>
    org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    org.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    org.owner_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background">
      <Header title="Admin Panel" />

      <main className="container mx-auto px-4 py-6 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold gradient-text">Platform Admin</h1>
              <p className="text-muted-foreground">Manage organizations, subscriptions, and platform settings</p>
            </div>
            <Button variant="ghost" onClick={async () => { await signOut(); navigate('/auth'); }}>{t('sign_out')}</Button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="lg" onClick={() => navigate('/admin/institutes/new')}>{t('add_institute')}</Button>
          </div>
          {requests.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-tile bg-tile-lime p-4">
              <div className="flex-1 min-w-[12rem]"><p className="font-bold">{t('wants_to_join', { name: r.name })}</p><p className="text-sm">{[r.owner_name, r.village, r.note].filter(Boolean).join(', ')}</p></div>
              <Button asChild variant="ink"><a href={telLink(r.mobile)}>{t('call')}</a></Button>
              <Button onClick={() => navigate(`/admin/institutes/new?request=${r.id}`)}>{t('add')}</Button>
              <Button variant="ghost" onClick={async () => { await db.from('institute_requests').update({ status: 'closed' }).eq('id', r.id); queryClient.invalidateQueries({ queryKey: ['requests'] }); }}>{t('close')}</Button>
            </div>
          ))}

          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <Card className="glass">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stats?.total || 0}</p>
                    <p className="text-xs text-muted-foreground">Total Orgs</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="glass">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-yellow-500/10 flex items-center justify-center">
                    <Clock className="w-5 h-5 text-yellow-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stats?.pending || 0}</p>
                    <p className="text-xs text-muted-foreground">Pending</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="glass">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stats?.approved || 0}</p>
                    <p className="text-xs text-muted-foreground">Active</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="glass">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
                    <Users className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stats?.trial || 0}</p>
                    <p className="text-xs text-muted-foreground">On Trial</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="glass">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stats?.paid || 0}</p>
                    <p className="text-xs text-muted-foreground">Paid</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tabs for Organizations and Admins */}
          <Tabs defaultValue="organizations" className="space-y-4">
            <TabsList>
              <TabsTrigger value="organizations" className="gap-2">
                <Building2 className="w-4 h-4" />
                Organizations
              </TabsTrigger>
              <TabsTrigger value="admins" className="gap-2">
                <Shield className="w-4 h-4" />
                Manage Admins
              </TabsTrigger>
            </TabsList>

            <TabsContent value="organizations">
              {/* Organizations Table */}
              <Card className="glass">
                <CardHeader>
                  <CardTitle>Organizations</CardTitle>
                  <CardDescription>Manage all registered organizations and their subscriptions</CardDescription>
                </CardHeader>
                <CardContent>
              {/* Filters */}
              <div className="flex flex-col md:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name, email, or owner..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full md:w-48">
                    <Filter className="w-4 h-4 mr-2" />
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Table */}
              <div className="rounded-xl border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Organization</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Trial/Subscription</TableHead>
                      <TableHead>Registered</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                        </TableCell>
                      </TableRow>
                    ) : filteredOrgs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No organizations found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredOrgs.map((org) => (
                        <TableRow key={org.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              {org.logo_url ? (
                                <img src={org.logo_url} alt={org.name} className="w-10 h-10 rounded-lg object-cover" />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                                  <Building2 className="w-5 h-5 text-muted-foreground" />
                                </div>
                              )}
                              <div>
                                <p className="font-medium">{org.name}</p>
                                <p className="text-sm text-muted-foreground">{org.owner_name}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={statusConfig[org.subscription_status]?.color}>
                              {statusConfig[org.subscription_status]?.icon}
                              <span className="ml-1">{statusConfig[org.subscription_status]?.label}</span>
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={planConfig[org.subscription_plan]?.color}>
                              {planConfig[org.subscription_plan]?.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {org.trial_ends_at && (
                              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                <Calendar className="w-3 h-3" />
                                {format(new Date(org.trial_ends_at), 'MMM dd, yyyy')}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <span className="text-sm text-muted-foreground">
                              {format(new Date(org.created_at), 'MMM dd, yyyy')}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => navigate(`/admin/institutes/${org.id}`)}>
                                  <Building2 className="w-4 h-4 mr-2" />
                                  {t('website_and_login')}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setActionDialog({ type: 'view', org })}>
                                  <Eye className="w-4 h-4 mr-2" />
                                  View Details
                                </DropdownMenuItem>
                                {org.subscription_status === 'pending' && (
                                  <>
                                    <DropdownMenuItem onClick={() => setActionDialog({ type: 'approve', org })}>
                                      <CheckCircle className="w-4 h-4 mr-2 text-green-600" />
                                      Approve
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => setActionDialog({ type: 'reject', org })}>
                                      <XCircle className="w-4 h-4 mr-2 text-red-600" />
                                      Reject
                                    </DropdownMenuItem>
                                  </>
                                )}
                                {org.subscription_status === 'approved' && (
                                  <DropdownMenuItem onClick={() => setActionDialog({ type: 'suspend', org })}>
                                    <Ban className="w-4 h-4 mr-2 text-orange-600" />
                                    Suspend
                                  </DropdownMenuItem>
                                )}
                                {(org.subscription_status === 'suspended' || org.subscription_status === 'rejected') && (
                                  <DropdownMenuItem onClick={() => setActionDialog({ type: 'activate', org })}>
                                    <RefreshCw className="w-4 h-4 mr-2 text-green-600" />
                                    Activate
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
            </TabsContent>

            <TabsContent value="admins">
              <ManageAdminsSection />
            </TabsContent>
          </Tabs>
        </motion.div>
      </main>

      {/* View Details Dialog */}
      <Dialog open={actionDialog.type === 'view'} onOpenChange={() => setActionDialog({ type: null, org: null })}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Organization Details</DialogTitle>
          </DialogHeader>
          {actionDialog.org && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                {actionDialog.org.logo_url ? (
                  <img src={actionDialog.org.logo_url} alt={actionDialog.org.name} className="w-16 h-16 rounded-xl object-cover" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-muted flex items-center justify-center">
                    <Building2 className="w-8 h-8 text-muted-foreground" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-semibold">{actionDialog.org.name}</h3>
                  <p className="text-muted-foreground">{actionDialog.org.business_type}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Owner</Label>
                  <p className="font-medium">{actionDialog.org.owner_name}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  <Badge variant="outline" className={statusConfig[actionDialog.org.subscription_status]?.color}>
                    {statusConfig[actionDialog.org.subscription_status]?.label}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{actionDialog.org.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{actionDialog.org.phone}</span>
                </div>
                <div>
                  <Label className="text-muted-foreground">Plan</Label>
                  <Badge variant="outline" className={planConfig[actionDialog.org.subscription_plan]?.color}>
                    {planConfig[actionDialog.org.subscription_plan]?.label}
                  </Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Max Students</Label>
                  <p className="font-medium">{actionDialog.org.max_students}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Registered</Label>
                  <p className="text-sm">{format(new Date(actionDialog.org.created_at), 'PPP')}</p>
                </div>
                {actionDialog.org.trial_ends_at && (
                  <div>
                    <Label className="text-muted-foreground">Trial Ends</Label>
                    <p className="text-sm">{format(new Date(actionDialog.org.trial_ends_at), 'PPP')}</p>
                  </div>
                )}
              </div>

              {actionDialog.org.rejection_reason && (
                <div>
                  <Label className="text-muted-foreground">Rejection Reason</Label>
                  <p className="text-sm text-destructive">{actionDialog.org.rejection_reason}</p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog({ type: null, org: null })}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Dialog */}
      <Dialog open={actionDialog.type === 'approve'} onOpenChange={() => setActionDialog({ type: null, org: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve Organization</DialogTitle>
            <DialogDescription>
              Approve {actionDialog.org?.name} and set their subscription plan.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Subscription Plan</Label>
              <Select value={newPlan} onValueChange={(val) => setNewPlan(val as 'trial' | 'basic' | 'pro' | 'enterprise')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="trial">Trial (14 days)</SelectItem>
                  <SelectItem value="basic">Basic</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Max Students</Label>
              <Input
                type="number"
                value={newMaxStudents}
                onChange={(e) => setNewMaxStudents(parseInt(e.target.value) || 50)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog({ type: null, org: null })}>
              Cancel
            </Button>
            <Button 
              onClick={() => actionDialog.org && handleApprove(actionDialog.org)}
              disabled={updateOrgMutation.isPending}
            >
              {updateOrgMutation.isPending ? 'Approving...' : 'Approve'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={actionDialog.type === 'reject'} onOpenChange={() => setActionDialog({ type: null, org: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Organization</DialogTitle>
            <DialogDescription>
              Reject {actionDialog.org?.name}. Please provide a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Rejection Reason</Label>
            <Textarea
              placeholder="Enter the reason for rejection..."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog({ type: null, org: null })}>
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={() => actionDialog.org && handleReject(actionDialog.org)}
              disabled={updateOrgMutation.isPending}
            >
              {updateOrgMutation.isPending ? 'Rejecting...' : 'Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suspend Dialog */}
      <Dialog open={actionDialog.type === 'suspend'} onOpenChange={() => setActionDialog({ type: null, org: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suspend Organization</DialogTitle>
            <DialogDescription>
              Are you sure you want to suspend {actionDialog.org?.name}? They will lose access to the platform.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog({ type: null, org: null })}>
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={() => actionDialog.org && handleSuspend(actionDialog.org)}
              disabled={updateOrgMutation.isPending}
            >
              {updateOrgMutation.isPending ? 'Suspending...' : 'Suspend'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Activate Dialog */}
      <Dialog open={actionDialog.type === 'activate'} onOpenChange={() => setActionDialog({ type: null, org: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Activate Organization</DialogTitle>
            <DialogDescription>
              Reactivate {actionDialog.org?.name}? They will regain access to the platform.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionDialog({ type: null, org: null })}>
              Cancel
            </Button>
            <Button 
              onClick={() => actionDialog.org && handleActivate(actionDialog.org)}
              disabled={updateOrgMutation.isPending}
            >
              {updateOrgMutation.isPending ? 'Activating...' : 'Activate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminPanel;
