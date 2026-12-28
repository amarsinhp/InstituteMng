import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Inquiry, InquiryFollowUp, PersonalInfo, ContactInfo, FamilyInfo, Address, SchoolMaster } from '@/types/database';
import { FollowUpDialog } from '@/components/inquiries/FollowUpDialog';
import { ConvertToAdmissionDialog } from '@/components/inquiries/ConvertToAdmissionDialog';
import { 
  ArrowLeft, Phone, MessageCircle, Mail, Calendar, Clock,
  User, School, MapPin, Flame, ThermometerSun, Snowflake, 
  CheckCircle, XCircle, UserPlus
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

export default function InquiryProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const [inquiry, setInquiry] = useState<Inquiry | null>(null);
  const [followUps, setFollowUps] = useState<InquiryFollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [followUpDialogOpen, setFollowUpDialogOpen] = useState(false);
  const [convertDialogOpen, setConvertDialogOpen] = useState(false);
  const [organizationId, setOrganizationId] = useState<string | null>(null);

  useEffect(() => {
    if (user && id) {
      fetchData();
    }
  }, [user, id]);

  const fetchData = async () => {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', user?.id)
        .maybeSingle();

      if (profile?.organization_id) {
        setOrganizationId(profile.organization_id);
        await Promise.all([
          fetchInquiry(),
          fetchFollowUps(),
        ]);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchInquiry = async () => {
    try {
      const { data, error } = await supabase
        .from('inquiries')
        .select(`
          *,
          school:school_masters(*),
          group:groups(*)
        `)
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      
      if (data) {
        const typedData = {
          ...data,
          personal_info: data.personal_info as unknown as PersonalInfo || { first_name: '', last_name: '', gender: 'male', dob: '' },
          contact_info: data.contact_info as unknown as ContactInfo || { address: {}, mobile: '' },
          family_info: data.family_info as unknown as FamilyInfo || { father_name: '' },
          source: data.source as Inquiry['source'] || 'walk_in',
          status: data.status as Inquiry['status'] || 'new',
          priority: data.priority as Inquiry['priority'] || 'warm',
          school: data.school ? {
            ...data.school,
            address_json: data.school.address_json as unknown as Address || {},
            school_type: data.school.school_type as SchoolMaster['school_type'] || 'secondary'
          } : undefined,
        };
        setInquiry(typedData as Inquiry);
      }
    } catch (error) {
      console.error('Error fetching inquiry:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch inquiry details',
        variant: 'destructive',
      });
    }
  };

  const fetchFollowUps = async () => {
    try {
      const { data, error } = await supabase
        .from('inquiry_follow_ups')
        .select('*')
        .eq('inquiry_id', id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const typedData = (data || []).map(fu => ({
        ...fu,
        follow_up_type: fu.follow_up_type as InquiryFollowUp['follow_up_type'] || 'call',
        outcome: fu.outcome as InquiryFollowUp['outcome'] || null,
      }));
      
      setFollowUps(typedData);
    } catch (error) {
      console.error('Error fetching follow-ups:', error);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!inquiry) return;

    try {
      const { error } = await supabase
        .from('inquiries')
        .update({ 
          status: newStatus,
          ...(newStatus === 'contacted' ? { last_contact_date: new Date().toISOString() } : {})
        })
        .eq('id', inquiry.id);

      if (error) throw error;

      toast({
        title: 'Status Updated',
        description: `Inquiry marked as ${newStatus}`,
      });
      fetchInquiry();
    } catch (error) {
      console.error('Error updating status:', error);
      toast({
        title: 'Error',
        description: 'Failed to update status',
        variant: 'destructive',
      });
    }
  };

  const handleAddFollowUp = async (data: {
    follow_up_type: string;
    outcome?: string;
    notes?: string;
    next_follow_up_date?: string;
    duration_minutes?: number;
  }) => {
    if (!inquiry || !organizationId) return;

    try {
      const insertData = {
        inquiry_id: inquiry.id,
        organization_id: organizationId,
        follow_up_type: data.follow_up_type,
        outcome: data.outcome || null,
        notes: data.notes || null,
        next_follow_up_date: data.next_follow_up_date || null,
        duration_minutes: data.duration_minutes || null,
        created_by: user?.id,
      };
      
      const { error } = await supabase.from('inquiry_follow_ups').insert(insertData);

      if (error) throw error;

      // Update inquiry's last contact and next follow-up
      const updateData = {
        last_contact_date: new Date().toISOString(),
        status: inquiry.status === 'new' ? 'contacted' : inquiry.status,
        ...(data.next_follow_up_date ? { next_follow_up_date: data.next_follow_up_date } : {}),
      };

      await supabase
        .from('inquiries')
        .update(updateData)
        .eq('id', inquiry.id);

      toast({
        title: 'Follow-up Added',
        description: 'Follow-up recorded successfully',
      });
      setFollowUpDialogOpen(false);
      fetchInquiry();
      fetchFollowUps();
    } catch (error) {
      console.error('Error adding follow-up:', error);
      toast({
        title: 'Error',
        description: 'Failed to add follow-up',
        variant: 'destructive',
      });
    }
  };

  const handleWhatsApp = () => {
    if (inquiry?.contact_info.mobile) {
      const mobile = inquiry.contact_info.mobile;
      const cleanNumber = mobile.replace(/\D/g, '');
      const formattedNumber = cleanNumber.startsWith('91') ? cleanNumber : `91${cleanNumber}`;
      window.open(`https://wa.me/${formattedNumber}`, '_blank');
    }
  };

  const handleCall = () => {
    if (inquiry?.contact_info.mobile) {
      window.location.href = `tel:${inquiry.contact_info.mobile}`;
    }
  };

  const getPriorityIcon = (priority: string) => {
    switch (priority) {
      case 'hot':
        return <Flame className="w-5 h-5 text-orange-500" />;
      case 'warm':
        return <ThermometerSun className="w-5 h-5 text-yellow-500" />;
      case 'cold':
        return <Snowflake className="w-5 h-5 text-blue-400" />;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      new: { label: 'New', variant: 'default' },
      contacted: { label: 'Contacted', variant: 'secondary' },
      follow_up: { label: 'Follow Up', variant: 'outline' },
      interested: { label: 'Interested', variant: 'default' },
      not_interested: { label: 'Not Interested', variant: 'destructive' },
      admitted: { label: 'Admitted', variant: 'default' },
      lost: { label: 'Lost', variant: 'destructive' },
    };
    const config = statusConfig[status] || statusConfig.new;
    return <Badge variant={config.variant} className="text-sm">{config.label}</Badge>;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-6">
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-48 bg-muted rounded" />
            <div className="h-64 bg-muted rounded" />
          </div>
        </main>
      </div>
    );
  }

  if (!inquiry) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-6 text-center">
          <h2 className="text-xl font-semibold">Inquiry not found</h2>
          <Button onClick={() => navigate('/inquiries')} className="mt-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Inquiries
          </Button>
        </main>
      </div>
    );
  }

  const name = `${inquiry.personal_info.first_name} ${inquiry.personal_info.last_name || ''}`.trim();

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-6 pb-24 md:pb-6">
        <Button 
          variant="ghost" 
          onClick={() => navigate('/inquiries')}
          className="mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Inquiries
        </Button>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-full bg-primary/10">
                      <User className="w-8 h-8 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h1 className="text-2xl font-bold">{name}</h1>
                        {getPriorityIcon(inquiry.priority)}
                      </div>
                      <p className="text-muted-foreground">{inquiry.inquiry_number}</p>
                      <div className="flex items-center gap-2 mt-2">
                        {getStatusBadge(inquiry.status)}
                        <Badge variant="outline">
                          {inquiry.source.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  {inquiry.status !== 'admitted' && (
                    <Button onClick={() => setConvertDialogOpen(true)}>
                      <UserPlus className="w-4 h-4 mr-2" />
                      Convert to Admission
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={handleCall}>
                    <Phone className="w-4 h-4 mr-2" />
                    Call
                  </Button>
                  <Button variant="outline" className="text-green-600" onClick={handleWhatsApp}>
                    <MessageCircle className="w-4 h-4 mr-2" />
                    WhatsApp
                  </Button>
                  {inquiry.contact_info.email && (
                    <Button variant="outline" asChild>
                      <a href={`mailto:${inquiry.contact_info.email}`}>
                        <Mail className="w-4 h-4 mr-2" />
                        Email
                      </a>
                    </Button>
                  )}
                  <Button onClick={() => setFollowUpDialogOpen(true)}>
                    <Calendar className="w-4 h-4 mr-2" />
                    Log Follow-up
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Tabs defaultValue="details">
              <TabsList>
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="timeline">Timeline ({followUps.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="details" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Personal Information</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 md:grid-cols-2">
                    <div>
                      <p className="text-sm text-muted-foreground">Full Name</p>
                      <p className="font-medium">{name}</p>
                    </div>
                    {inquiry.personal_info.gender && (
                      <div>
                        <p className="text-sm text-muted-foreground">Gender</p>
                        <p className="font-medium capitalize">{inquiry.personal_info.gender}</p>
                      </div>
                    )}
                    {inquiry.personal_info.dob && (
                      <div>
                        <p className="text-sm text-muted-foreground">Date of Birth</p>
                        <p className="font-medium">{format(new Date(inquiry.personal_info.dob), 'PP')}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-sm text-muted-foreground">Mobile</p>
                      <p className="font-medium">{inquiry.contact_info.mobile}</p>
                    </div>
                    {inquiry.contact_info.email && (
                      <div>
                        <p className="text-sm text-muted-foreground">Email</p>
                        <p className="font-medium">{inquiry.contact_info.email}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Family Information</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 md:grid-cols-2">
                    {inquiry.family_info.father_name && (
                      <div>
                        <p className="text-sm text-muted-foreground">Father's Name</p>
                        <p className="font-medium">{inquiry.family_info.father_name}</p>
                      </div>
                    )}
                    {inquiry.family_info.mother_name && (
                      <div>
                        <p className="text-sm text-muted-foreground">Mother's Name</p>
                        <p className="font-medium">{inquiry.family_info.mother_name}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {inquiry.school && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Source School</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2">
                        <School className="w-5 h-5 text-muted-foreground" />
                        <span className="font-medium">{inquiry.school.name}</span>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {inquiry.notes && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Notes</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="whitespace-pre-wrap">{inquiry.notes}</p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="timeline">
                <Card>
                  <CardContent className="pt-6">
                    {followUps.length === 0 ? (
                      <div className="text-center py-8">
                        <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                        <h3 className="font-medium mb-2">No follow-ups yet</h3>
                        <p className="text-muted-foreground mb-4">Log your first interaction</p>
                        <Button onClick={() => setFollowUpDialogOpen(true)}>
                          <Calendar className="w-4 h-4 mr-2" />
                          Log Follow-up
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {followUps.map((fu, index) => (
                          <div 
                            key={fu.id}
                            className={cn(
                              "relative pl-6 pb-4",
                              index !== followUps.length - 1 && "border-l-2 border-muted ml-2"
                            )}
                          >
                            <div className="absolute -left-2 w-4 h-4 rounded-full bg-primary" />
                            <div className="bg-muted/50 rounded-lg p-4">
                              <div className="flex items-center justify-between mb-2">
                                <Badge variant="secondary" className="capitalize">
                                  {fu.follow_up_type}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {formatDistanceToNow(new Date(fu.created_at), { addSuffix: true })}
                                </span>
                              </div>
                              {fu.outcome && (
                                <p className="text-sm mb-1">
                                  <span className="text-muted-foreground">Outcome:</span>{' '}
                                  <span className="capitalize">{fu.outcome.replace('_', ' ')}</span>
                                </p>
                              )}
                              {fu.notes && (
                                <p className="text-sm">{fu.notes}</p>
                              )}
                              {fu.duration_minutes && (
                                <p className="text-xs text-muted-foreground mt-2">
                                  Duration: {fu.duration_minutes} min
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  onClick={() => handleStatusChange('interested')}
                >
                  <CheckCircle className="w-4 h-4 mr-2 text-green-600" />
                  Mark Interested
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  onClick={() => handleStatusChange('follow_up')}
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Need Follow-up
                </Button>
                <Button 
                  variant="outline" 
                  className="w-full justify-start text-destructive"
                  onClick={() => handleStatusChange('not_interested')}
                >
                  <XCircle className="w-4 h-4 mr-2" />
                  Not Interested
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Inquiry Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Inquiry Date</span>
                  <span>{format(new Date(inquiry.inquiry_date), 'PP')}</span>
                </div>
                {inquiry.interested_in && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Interested In</span>
                    <span>{inquiry.interested_in}</span>
                  </div>
                )}
                {inquiry.expected_joining_date && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Expected Joining</span>
                    <span>{format(new Date(inquiry.expected_joining_date), 'PP')}</span>
                  </div>
                )}
                {inquiry.next_follow_up_date && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Next Follow-up</span>
                    <span className="font-medium text-primary">
                      {format(new Date(inquiry.next_follow_up_date), 'PP')}
                    </span>
                  </div>
                )}
                {inquiry.last_contact_date && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Contact</span>
                    <span>{formatDistanceToNow(new Date(inquiry.last_contact_date), { addSuffix: true })}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <BottomNav />

      <FollowUpDialog
        open={followUpDialogOpen}
        onOpenChange={setFollowUpDialogOpen}
        onSubmit={handleAddFollowUp}
      />

      <ConvertToAdmissionDialog
        open={convertDialogOpen}
        onOpenChange={setConvertDialogOpen}
        inquiry={inquiry}
        organizationId={organizationId}
        onSuccess={() => {
          fetchInquiry();
          toast({
            title: 'Success!',
            description: 'Inquiry converted to admission successfully',
          });
        }}
      />
    </div>
  );
}
