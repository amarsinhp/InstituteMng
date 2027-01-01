import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Search, Building2, Filter } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { GroupCard } from '@/components/groups/GroupCard';
import { GroupFormDialog } from '@/components/groups/GroupFormDialog';
import { useAuth } from '@shared/hooks/useAuth';
import { supabase } from '@shared/integrations/supabase/client';
import { PageLoader } from '@shared/components/ui/loading-skeleton';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { toast } from 'sonner';
import type { Group, GroupFormData, Profile } from '@/types/database';

const Groups = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [groups, setGroups] = useState<Group[]>([]);
  const [studentCounts, setStudentCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
      return;
    }
    if (user) {
      fetchData();
    }
  }, [user, authLoading, navigate]);

  const fetchData = async () => {
    if (!user) return;

    try {
      // Fetch profile first
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      setProfile(profileData);

      if (!profileData?.organization_id) {
        setLoading(false);
        return;
      }

      // Fetch groups
      const { data: groupsData, error } = await supabase
        .from('groups')
        .select('*')
        .eq('organization_id', profileData.organization_id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const typedGroups = (groupsData || []) as Group[];
      setGroups(typedGroups);

      // Fetch student counts per group
      const { data: studentsData } = await supabase
        .from('students')
        .select('group_id')
        .eq('organization_id', profileData.organization_id)
        .eq('is_active', true);

      if (studentsData) {
        const counts: Record<string, number> = {};
        studentsData.forEach((s) => {
          if (s.group_id) {
            counts[s.group_id] = (counts[s.group_id] || 0) + 1;
          }
        });
        setStudentCounts(counts);
      }
    } catch (error) {
      console.error('Error fetching groups:', error);
      toast.error('Failed to load groups');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (data: GroupFormData) => {
    if (!profile?.organization_id || !user) return;

    setSaving(true);
    try {
      const { error } = await supabase.from('groups').insert({
        organization_id: profile.organization_id,
        name: data.name,
        type: data.type,
        location: data.location || null,
        contact_person: data.contact_person || null,
        contact_phone: data.contact_phone || null,
        capacity: data.capacity || null,
        description: data.description || null,
        created_by: user.id,
      });

      if (error) throw error;

      toast.success('Group created successfully');
      setDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error creating group:', error);
      toast.error('Failed to create group');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateGroup = async (data: GroupFormData) => {
    if (!editingGroup) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('groups')
        .update({
          name: data.name,
          type: data.type,
          location: data.location || null,
          contact_person: data.contact_person || null,
          contact_phone: data.contact_phone || null,
          capacity: data.capacity || null,
          description: data.description || null,
        })
        .eq('id', editingGroup.id);

      if (error) throw error;

      toast.success('Group updated successfully');
      setDialogOpen(false);
      setEditingGroup(null);
      fetchData();
    } catch (error) {
      console.error('Error updating group:', error);
      toast.error('Failed to update group');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveGroup = async (group: Group) => {
    try {
      const { error } = await supabase
        .from('groups')
        .update({ is_active: !group.is_active })
        .eq('id', group.id);

      if (error) throw error;

      toast.success(group.is_active ? 'Group archived' : 'Group restored');
      fetchData();
    } catch (error) {
      console.error('Error archiving group:', error);
      toast.error('Failed to update group');
    }
  };

  const openEditDialog = (group: Group) => {
    setEditingGroup(group);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingGroup(null);
  };

  const filteredGroups = groups.filter((group) => {
    const matchesSearch =
      group.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      group.location?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesArchived = showArchived || group.is_active;
    return matchesSearch && matchesArchived;
  });

  if (authLoading || loading) {
    return <PageLoader />;
  }

  if (!profile?.organization_id) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <Header title="Groups" />
        <main className="mx-auto w-full max-w-[100rem] px-4 py-6 md:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-8 text-center"
          >
            <div className="w-16 h-16 rounded-2xl gradient-bg flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-primary-foreground" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Organization Found</h2>
            <p className="text-muted-foreground mb-6">
              Please register your organization first to manage groups.
            </p>
            <Button onClick={() => navigate('/register')} className="gradient-bg">
              Register Organization
            </Button>
          </motion.div>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header title="Groups" />

      <main className="mx-auto w-full max-w-[100rem] px-4 py-6 md:px-6 lg:px-8">
        {/* Header Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row gap-4 mb-6"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search groups..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant={showArchived ? 'default' : 'outline'}
              onClick={() => setShowArchived(!showArchived)}
              className="gap-2"
            >
              <Filter className="w-4 h-4" />
              {showArchived ? 'All' : 'Active'}
            </Button>
            <Button onClick={() => setDialogOpen(true)} className="gap-2 gradient-bg">
              <Plus className="w-4 h-4" />
              Add Group
            </Button>
          </div>
        </motion.div>

        {/* Groups Grid */}
        {filteredGroups.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-12 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No groups found</h3>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? 'Try adjusting your search'
                : 'Create your first group to get started'}
            </p>
            {!searchQuery && (
              <Button onClick={() => setDialogOpen(true)} className="gradient-bg">
                Create Group
              </Button>
            )}
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredGroups.map((group, index) => (
              <GroupCard
                key={group.id}
                group={group}
                studentCount={studentCounts[group.id] || 0}
                onEdit={openEditDialog}
                onArchive={handleArchiveGroup}
                index={index}
              />
            ))}
          </div>
        )}
      </main>

      <GroupFormDialog
        open={dialogOpen}
        onOpenChange={closeDialog}
        group={editingGroup}
        onSubmit={editingGroup ? handleUpdateGroup : handleCreateGroup}
        isLoading={saving}
      />

      <BottomNav />
    </div>
  );
};

export default Groups;
