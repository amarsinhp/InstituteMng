import { useState, useEffect } from 'react';
import { useAuth } from '@shared/hooks/useAuth';
import { supabase } from '@shared/integrations/supabase/client';
import { useToast } from '@shared/hooks/use-toast';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { Button } from '@shared/components/ui/button';
import { Input } from '@shared/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@shared/components/ui/card';
import { Badge } from '@shared/components/ui/badge';
import { SchoolMaster, SchoolMasterFormData, Address } from '@/types/database';
import { SchoolFormDialog } from '@/components/schools/SchoolFormDialog';
import { Plus, Search, School, Phone, Mail, MapPin, Users, Edit, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@shared/components/ui/alert-dialog';

export default function Schools() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [schools, setSchools] = useState<SchoolMaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<SchoolMaster | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [schoolToDelete, setSchoolToDelete] = useState<SchoolMaster | null>(null);
  const [organizationId, setOrganizationId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchOrganizationAndSchools();
    }
  }, [user]);

  const fetchOrganizationAndSchools = async () => {
    try {
      // Get user's organization
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (profile?.organization_id) {
        setOrganizationId(profile.organization_id);
        await fetchSchools(profile.organization_id);
      }
    } catch (error) {
      console.error('Error fetching organization:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSchools = async (orgId: string) => {
    try {
      const { data, error } = await supabase
        .from('school_masters')
        .select('*')
        .eq('organization_id', orgId)
        .order('name');

      if (error) throw error;
      
      const typedData = (data || []).map(school => ({
        ...school,
        address_json: school.address_json as Address || {},
        school_type: school.school_type as SchoolMaster['school_type'] || 'secondary'
      }));
      
      setSchools(typedData);
    } catch (error) {
      console.error('Error fetching schools:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch schools',
        variant: 'destructive',
      });
    }
  };

  const handleAddSchool = async (data: SchoolMasterFormData) => {
    if (!organizationId) return;

    try {
      const insertData = {
        organization_id: organizationId,
        name: data.name,
        address_json: JSON.parse(JSON.stringify(data.address_json || {})),
        headmaster_name: data.headmaster_name || null,
        headmaster_mobile: data.headmaster_mobile || null,
        headmaster_email: data.headmaster_email || null,
        contact_person: data.contact_person || null,
        contact_phone: data.contact_phone || null,
        school_type: data.school_type || 'secondary',
        board: data.board || null,
        student_count: data.student_count || null,
        notes: data.notes || null,
        created_by: user?.id,
      };
      const { error } = await supabase.from('school_masters').insert(insertData);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'School added successfully',
      });
      setDialogOpen(false);
      fetchSchools(organizationId);
    } catch (error) {
      console.error('Error adding school:', error);
      toast({
        title: 'Error',
        description: 'Failed to add school',
        variant: 'destructive',
      });
    }
  };

  const handleEditSchool = async (data: SchoolMasterFormData) => {
    if (!editingSchool || !organizationId) return;

    try {
      const updateData = {
        name: data.name,
        address_json: JSON.parse(JSON.stringify(data.address_json || {})),
        headmaster_name: data.headmaster_name || null,
        headmaster_mobile: data.headmaster_mobile || null,
        headmaster_email: data.headmaster_email || null,
        contact_person: data.contact_person || null,
        contact_phone: data.contact_phone || null,
        school_type: data.school_type || 'secondary',
        board: data.board || null,
        student_count: data.student_count || null,
        notes: data.notes || null,
      };
      const { error } = await supabase
        .from('school_masters')
        .update(updateData)
        .eq('id', editingSchool.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'School updated successfully',
      });
      setEditingSchool(null);
      fetchSchools(organizationId);
    } catch (error) {
      console.error('Error updating school:', error);
      toast({
        title: 'Error',
        description: 'Failed to update school',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteSchool = async () => {
    if (!schoolToDelete || !organizationId) return;

    try {
      const { error } = await supabase
        .from('school_masters')
        .delete()
        .eq('id', schoolToDelete.id);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'School deleted successfully',
      });
      setDeleteDialogOpen(false);
      setSchoolToDelete(null);
      fetchSchools(organizationId);
    } catch (error) {
      console.error('Error deleting school:', error);
      toast({
        title: 'Error',
        description: 'Failed to delete school',
        variant: 'destructive',
      });
    }
  };

  const filteredSchools = schools.filter(school =>
    school.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    school.headmaster_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatAddress = (address: Address) => {
    const parts = [address.street, address.city, address.state, address.pincode].filter(Boolean);
    return parts.join(', ') || 'No address';
  };

  return (
    <div className="min-h-screen bg-background">
      <Header title="Schools" />
      
      <main className="container mx-auto px-4 py-6 pb-24 md:pb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold">School Masters</h1>
            <p className="text-muted-foreground">Manage source schools for inquiries</p>
          </div>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add School
          </Button>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search schools..."
            className="pl-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map(i => (
              <Card key={i} className="animate-pulse">
                <CardHeader className="h-20 bg-muted/50" />
                <CardContent className="h-32 bg-muted/30" />
              </Card>
            ))}
          </div>
        ) : filteredSchools.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <School className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No schools found</h3>
              <p className="text-muted-foreground mb-4">
                {searchQuery ? 'Try a different search term' : 'Add your first school to get started'}
              </p>
              {!searchQuery && (
                <Button onClick={() => setDialogOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add School
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredSchools.map((school, index) => (
              <motion.div
                key={school.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="h-full hover:shadow-md transition-shadow">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-lg bg-primary/10">
                          <School className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <CardTitle className="text-lg">{school.name}</CardTitle>
                          {school.board && (
                            <Badge variant="secondary" className="mt-1">{school.board}</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setEditingSchool(school)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setSchoolToDelete(school);
                            setDeleteDialogOpen(true);
                          }}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {school.headmaster_name && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Users className="w-4 h-4 flex-shrink-0" />
                        <span className="truncate">{school.headmaster_name}</span>
                      </div>
                    )}
                    {school.headmaster_mobile && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="w-4 h-4 flex-shrink-0" />
                        <a href={`tel:${school.headmaster_mobile}`} className="hover:text-primary">
                          {school.headmaster_mobile}
                        </a>
                      </div>
                    )}
                    {school.headmaster_email && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Mail className="w-4 h-4 flex-shrink-0" />
                        <a href={`mailto:${school.headmaster_email}`} className="truncate hover:text-primary">
                          {school.headmaster_email}
                        </a>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <MapPin className="w-4 h-4 flex-shrink-0" />
                      <span className="truncate">{formatAddress(school.address_json)}</span>
                    </div>
                    {school.student_count && (
                      <Badge variant="outline" className="mt-2">
                        ~{school.student_count} students
                      </Badge>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </main>

      <BottomNav />

      <SchoolFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleAddSchool}
      />

      {editingSchool && (
        <SchoolFormDialog
          open={!!editingSchool}
          onOpenChange={(open) => !open && setEditingSchool(null)}
          onSubmit={handleEditSchool}
          initialData={editingSchool}
        />
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete School</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{schoolToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSchool} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
