import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Shield,
  UserPlus,
  Trash2,
  Users,
  Crown,
  Building2,
  Search,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { Badge } from '@shared/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@shared/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@shared/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@shared/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shared/components/ui/select';
import { Label } from '@shared/components/ui/label';
import { supabase } from '@shared/integrations/supabase/client';
import { useToast } from '@shared/hooks/use-toast';
import { format } from 'date-fns';

interface RoleEntry {
  id: string;
  user_id: string;
  role: 'super_admin' | 'org_admin' | 'manager' | 'staff' | 'user';
  organization_id: string | null;
  created_at: string;
  user_name: string;
  user_email: string;
}

interface Organization {
  id: string;
  name: string;
}

const roleConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  super_admin: { label: 'Super Admin', color: 'bg-red-500/10 text-red-600 border-red-500/20', icon: <Crown className="w-3 h-3" /> },
  org_admin: { label: 'Org Admin', color: 'bg-purple-500/10 text-purple-600 border-purple-500/20', icon: <Shield className="w-3 h-3" /> },
  manager: { label: 'Manager', color: 'bg-blue-500/10 text-blue-600 border-blue-500/20', icon: <Users className="w-3 h-3" /> },
  staff: { label: 'Staff', color: 'bg-green-500/10 text-green-600 border-green-500/20', icon: <Users className="w-3 h-3" /> },
  user: { label: 'User', color: 'bg-gray-500/10 text-gray-600 border-gray-500/20', icon: <Users className="w-3 h-3" /> },
};

export function ManageAdminsSection() {
  const [searchQuery, setSearchQuery] = useState('');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [removeDialog, setRemoveDialog] = useState<{ open: boolean; role: RoleEntry | null }>({ open: false, role: null });
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newRole, setNewRole] = useState<'super_admin' | 'org_admin'>('org_admin');
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all roles via edge function
  const { data: roles = [], isLoading, refetch } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const response = await supabase.functions.invoke('manage-roles', {
        body: { action: 'list' },
      });

      if (response.error) throw new Error(response.error.message);
      if (!response.data.success) throw new Error(response.data.error);

      return response.data.roles as RoleEntry[];
    },
  });

  // Fetch organizations for dropdown
  const { data: organizations = [] } = useQuery({
    queryKey: ['admin-organizations-dropdown'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('organizations')
        .select('id, name')
        .order('name');

      if (error) throw error;
      return data as Organization[];
    },
  });

  // Add role mutation
  const addRoleMutation = useMutation({
    mutationFn: async (params: { email: string; role: string; organization_id?: string }) => {
      // First find the user by email using profiles
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .limit(100);

      // We need to find user by email - use the edge function to look up
      const response = await supabase.functions.invoke('manage-roles', {
        body: {
          action: 'add',
          target_user_id: params.email, // We'll handle this in the mutation after lookup
          role: params.role,
          organization_id: params.organization_id || null,
        },
      });

      if (response.error) throw new Error(response.error.message);
      if (!response.data.success) throw new Error(response.data.error);

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-roles'] });
      setAddDialogOpen(false);
      setNewUserEmail('');
      setSelectedOrgId('');
      toast({ title: 'Role added', description: 'The role has been assigned successfully.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to add role', description: error.message, variant: 'destructive' });
    },
  });

  // Remove role mutation
  const removeRoleMutation = useMutation({
    mutationFn: async (params: { user_id: string; role: string }) => {
      const response = await supabase.functions.invoke('manage-roles', {
        body: {
          action: 'remove',
          target_user_id: params.user_id,
          role: params.role,
        },
      });

      if (response.error) throw new Error(response.error.message);
      if (!response.data.success) throw new Error(response.data.error);

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-roles'] });
      setRemoveDialog({ open: false, role: null });
      toast({ title: 'Role removed', description: 'The role has been removed successfully.' });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to remove role', description: error.message, variant: 'destructive' });
    },
  });

  const filteredRoles = roles.filter(
    (role) =>
      role.user_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      role.user_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      role.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const adminRoles = filteredRoles.filter(r => ['super_admin', 'org_admin'].includes(r.role));

  return (
    <Card className="glass">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Manage Admins
            </CardTitle>
            <CardDescription>Promote or demote users to admin roles</CardDescription>
          </div>
          <Button onClick={() => setAddDialogOpen(true)} size="sm">
            <UserPlus className="w-4 h-4 mr-2" />
            Add Admin
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or role..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Table */}
        <div className="rounded-xl border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Organization</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : adminRoles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No admin roles found
                  </TableCell>
                </TableRow>
              ) : (
                adminRoles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{role.user_name}</p>
                        <p className="text-sm text-muted-foreground">{role.user_email}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={roleConfig[role.role]?.color}>
                        {roleConfig[role.role]?.icon}
                        <span className="ml-1">{roleConfig[role.role]?.label}</span>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {role.organization_id ? (
                        <div className="flex items-center gap-1 text-sm">
                          <Building2 className="w-3 h-3" />
                          {organizations.find(o => o.id === role.organization_id)?.name || 'Unknown'}
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Global</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {format(new Date(role.created_at), 'MMM dd, yyyy')}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setRemoveDialog({ open: true, role })}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {/* Add Admin Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Admin Role</DialogTitle>
            <DialogDescription>
              Assign an admin role to a user. Enter their user ID.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>User ID</Label>
              <Input
                placeholder="Enter user UUID..."
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                You can find user IDs in the Supabase Auth dashboard
              </p>
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={newRole} onValueChange={(val) => setNewRole(val as 'super_admin' | 'org_admin')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="super_admin">
                    <div className="flex items-center gap-2">
                      <Crown className="w-4 h-4 text-red-600" />
                      Super Admin (Platform-wide access)
                    </div>
                  </SelectItem>
                  <SelectItem value="org_admin">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-purple-600" />
                      Org Admin (Organization access)
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {newRole === 'org_admin' && (
              <div className="space-y-2">
                <Label>Organization</Label>
                <Select value={selectedOrgId} onValueChange={setSelectedOrgId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select organization..." />
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map((org) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                addRoleMutation.mutate({
                  email: newUserEmail,
                  role: newRole,
                  organization_id: newRole === 'org_admin' ? selectedOrgId : undefined,
                });
              }}
              disabled={addRoleMutation.isPending || !newUserEmail || (newRole === 'org_admin' && !selectedOrgId)}
            >
              {addRoleMutation.isPending ? 'Adding...' : 'Add Role'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Role Dialog */}
      <Dialog open={removeDialog.open} onOpenChange={(open) => setRemoveDialog({ open, role: null })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Admin Role</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove the {roleConfig[removeDialog.role?.role || 'user']?.label} role from{' '}
              <span className="font-medium">{removeDialog.role?.user_name}</span>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoveDialog({ open: false, role: null })}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (removeDialog.role) {
                  removeRoleMutation.mutate({
                    user_id: removeDialog.role.user_id,
                    role: removeDialog.role.role,
                  });
                }
              }}
              disabled={removeRoleMutation.isPending}
            >
              {removeRoleMutation.isPending ? 'Removing...' : 'Remove Role'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
