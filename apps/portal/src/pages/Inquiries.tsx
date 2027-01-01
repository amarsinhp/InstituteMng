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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shared/components/ui/tabs';
import { Inquiry, InquiryFormData, SchoolMaster, Group, Address, PersonalInfo, ContactInfo, FamilyInfo } from '@/types/database';
import { InquiryFormDialog } from '@/components/inquiries/InquiryFormDialog';
import { InquiryCard } from '@/components/inquiries/InquiryCard';
import { InquiryStats } from '@/components/inquiries/InquiryStats';
import { 
  Plus, Search, Users, Phone, Calendar, 
  Flame, ThermometerSun, Snowflake, Filter 
} from 'lucide-react';
import { motion } from 'framer-motion';
import { format, isToday, isTomorrow, isPast, startOfDay } from 'date-fns';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shared/components/ui/select';

export default function Inquiries() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [schools, setSchools] = useState<SchoolMaster[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [dialogOpen, setDialogOpen] = useState(new URLSearchParams(window.location.search).has('new'));
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    if (user) {
      fetchOrganizationData();
    }
  }, [user]);

  const fetchOrganizationData = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (profile?.organization_id) {
        setOrganizationId(profile.organization_id);
        await Promise.all([
          fetchInquiries(profile.organization_id),
          fetchSchools(profile.organization_id),
          fetchGroups(profile.organization_id),
        ]);
      }
    } catch (error) {
      console.error('Error fetching organization:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchInquiries = async (orgId: string) => {
    try {
      const { data, error } = await supabase
        .from('inquiries')
        .select(`
          *,
          school:school_masters(*),
          group:groups(*)
        `)
        .eq('organization_id', orgId)
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const typedData = (data || []).map(inquiry => ({
        ...inquiry,
        personal_info: inquiry.personal_info as unknown as PersonalInfo || { first_name: '', last_name: '', gender: 'male', dob: '' },
        contact_info: inquiry.contact_info as unknown as ContactInfo || { address: {}, mobile: '' },
        family_info: inquiry.family_info as unknown as FamilyInfo || { father_name: '' },
        source: inquiry.source as Inquiry['source'] || 'walk_in',
        status: inquiry.status as Inquiry['status'] || 'new',
        priority: inquiry.priority as Inquiry['priority'] || 'warm',
        school: inquiry.school ? {
          ...inquiry.school,
          address_json: inquiry.school.address_json as unknown as Address || {},
          school_type: inquiry.school.school_type as SchoolMaster['school_type'] || 'secondary'
        } : undefined,
      }));
      
      setInquiries(typedData as Inquiry[]);
    } catch (error) {
      console.error('Error fetching inquiries:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch inquiries',
        variant: 'destructive',
      });
    }
  };

  const fetchSchools = async (orgId: string) => {
    try {
      const { data, error } = await supabase
        .from('school_masters')
        .select('*')
        .eq('organization_id', orgId)
        .eq('is_active', true)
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
    }
  };

  const fetchGroups = async (orgId: string) => {
    try {
      const { data, error } = await supabase
        .from('groups')
        .select('*')
        .eq('organization_id', orgId)
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setGroups(data || []);
    } catch (error) {
      console.error('Error fetching groups:', error);
    }
  };

  const handleAddInquiry = async (data: InquiryFormData) => {
    if (!organizationId) return;

    try {
      const insertData = {
        organization_id: organizationId,
        inquiry_number: '', // Will be auto-generated by trigger
        school_id: data.school_id || null,
        group_id: data.group_id || null,
        personal_info: JSON.parse(JSON.stringify(data.personal_info)),
        contact_info: JSON.parse(JSON.stringify(data.contact_info)),
        family_info: JSON.parse(JSON.stringify(data.family_info)),
        source: data.source || 'walk_in',
        interested_in: data.interested_in || null,
        expected_joining_date: data.expected_joining_date || null,
        priority: data.priority || 'warm',
        assigned_to: data.assigned_to || null,
        notes: data.notes || null,
        next_follow_up_date: data.next_follow_up_date || null,
        next_follow_up_time: data.next_follow_up_time || null,
        created_by: user?.id,
      };
      const { error } = await supabase.from('inquiries').insert([insertData] as any);

      if (error) throw error;

      toast({
        title: 'Success',
        description: 'Inquiry added successfully',
      });
      setDialogOpen(false);
      fetchInquiries(organizationId);
    } catch (error) {
      console.error('Error adding inquiry:', error);
      toast({
        title: 'Error',
        description: 'Failed to add inquiry',
        variant: 'destructive',
      });
    }
  };

  const handleStatusChange = async (inquiryId: string, newStatus: string) => {
    if (!organizationId) return;

    try {
      const { error } = await supabase
        .from('inquiries')
        .update({ 
          status: newStatus,
          ...(newStatus === 'contacted' ? { last_contact_date: new Date().toISOString() } : {})
        })
        .eq('id', inquiryId);

      if (error) throw error;

      toast({
        title: 'Status Updated',
        description: `Inquiry marked as ${newStatus}`,
      });
      fetchInquiries(organizationId);
    } catch (error) {
      console.error('Error updating status:', error);
      toast({
        title: 'Error',
        description: 'Failed to update status',
        variant: 'destructive',
      });
    }
  };

  const getFilteredInquiries = () => {
    let filtered = inquiries;

    // Filter by search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(inq => {
        const name = `${inq.personal_info.first_name} ${inq.personal_info.last_name}`.toLowerCase();
        const mobile = inq.contact_info.mobile?.toLowerCase() || '';
        const number = inq.inquiry_number.toLowerCase();
        return name.includes(query) || mobile.includes(query) || number.includes(query);
      });
    }

    // Filter by status
    if (statusFilter !== 'all') {
      filtered = filtered.filter(inq => inq.status === statusFilter);
    }

    // Filter by priority
    if (priorityFilter !== 'all') {
      filtered = filtered.filter(inq => inq.priority === priorityFilter);
    }

    // Filter by tab
    if (activeTab === 'today') {
      filtered = filtered.filter(inq => 
        inq.next_follow_up_date && isToday(new Date(inq.next_follow_up_date))
      );
    } else if (activeTab === 'overdue') {
      filtered = filtered.filter(inq => 
        inq.next_follow_up_date && 
        isPast(startOfDay(new Date(inq.next_follow_up_date))) &&
        !isToday(new Date(inq.next_follow_up_date)) &&
        inq.status !== 'admitted' && 
        inq.status !== 'lost' && 
        inq.status !== 'not_interested'
      );
    } else if (activeTab === 'hot') {
      filtered = filtered.filter(inq => inq.priority === 'hot');
    } else if (activeTab === 'new') {
      filtered = filtered.filter(inq => inq.status === 'new');
    }

    return filtered;
  };

  const filteredInquiries = getFilteredInquiries();

  const stats = {
    total: inquiries.length,
    new: inquiries.filter(i => i.status === 'new').length,
    hot: inquiries.filter(i => i.priority === 'hot').length,
    todayFollowUps: inquiries.filter(i => i.next_follow_up_date && isToday(new Date(i.next_follow_up_date))).length,
    overdue: inquiries.filter(i => 
      i.next_follow_up_date && 
      isPast(startOfDay(new Date(i.next_follow_up_date))) &&
      !isToday(new Date(i.next_follow_up_date)) &&
      i.status !== 'admitted' && 
      i.status !== 'lost' && 
      i.status !== 'not_interested'
    ).length,
    converted: inquiries.filter(i => i.status === 'admitted').length,
  };

  return (
    <div className="min-h-screen bg-background">
      <Header title="Enquiries" />
      
      <main className="container mx-auto px-4 py-6 pb-24 md:pb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold">Inquiries</h1>
            <p className="text-muted-foreground">Manage and track student inquiries</p>
          </div>
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Inquiry
          </Button>
        </div>

        <InquiryStats stats={stats} />

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
          <TabsList className="flex w-full justify-start overflow-x-auto">
            <TabsTrigger value="all" className="text-xs sm:text-sm">
              All ({inquiries.length})
            </TabsTrigger>
            <TabsTrigger value="today" className="text-xs sm:text-sm">
              Today ({stats.todayFollowUps})
            </TabsTrigger>
            <TabsTrigger value="overdue" className="text-xs sm:text-sm">
              Overdue ({stats.overdue})
            </TabsTrigger>
            <TabsTrigger value="hot" className="text-xs sm:text-sm">
              Hot ({stats.hot})
            </TabsTrigger>
            <TabsTrigger value="new" className="text-xs sm:text-sm">
              New ({stats.new})
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-col sm:flex-row gap-4 mt-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, mobile, or inquiry number..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="contacted">Contacted</SelectItem>
                  <SelectItem value="follow_up">Follow Up</SelectItem>
                  <SelectItem value="interested">Interested</SelectItem>
                  <SelectItem value="not_interested">Not Interested</SelectItem>
                  <SelectItem value="admitted">Admitted</SelectItem>
                  <SelectItem value="lost">Lost</SelectItem>
                </SelectContent>
              </Select>
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priority</SelectItem>
                  <SelectItem value="hot">🔥 Hot</SelectItem>
                  <SelectItem value="warm">☀️ Warm</SelectItem>
                  <SelectItem value="cold">❄️ Cold</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <TabsContent value={activeTab} className="mt-4">
            {loading ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map(i => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader className="h-20 bg-muted/50" />
                    <CardContent className="h-40 bg-muted/30" />
                  </Card>
                ))}
              </div>
            ) : filteredInquiries.length === 0 ? (
              <Card className="text-center py-12">
                <CardContent>
                  <Users className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">No inquiries found</h3>
                  <p className="text-muted-foreground mb-4">
                    {searchQuery ? 'Try a different search term' : 'Add your first inquiry to get started'}
                  </p>
                  {!searchQuery && (
                    <Button onClick={() => setDialogOpen(true)}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Inquiry
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredInquiries.map((inquiry, index) => (
                  <motion.div
                    key={inquiry.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <InquiryCard 
                      inquiry={inquiry} 
                      onStatusChange={handleStatusChange}
                      onRefresh={() => organizationId && fetchInquiries(organizationId)}
                    />
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      <BottomNav />

      <InquiryFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleAddInquiry}
        schools={schools}
        groups={groups}
      />
    </div>
  );
}
