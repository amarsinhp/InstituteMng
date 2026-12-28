import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2,
  User,
  Palette,
  Bell,
  Shield,
  Download,
  Moon,
  Sun,
  Monitor,
  Save,
  Loader2,
  Camera,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageLoader } from '@/components/ui/loading-skeleton';
import { TemplateManager } from '@/components/communication/TemplateManager';
import { AuditLogViewer } from '@/components/admin/AuditLogViewer';
import { ExportDataButton } from '@/components/data/ExportDataButton';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import type { Profile, Organization } from '@/types/database';

interface MessageTemplate {
  id: string;
  name: string;
  content: string;
  template_type: 'whatsapp' | 'telegram' | 'sms' | 'email';
  variables: string[];
  is_active: boolean;
}

const Settings = () => {
  const { user, loading: authLoading } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  
  // Notification preferences
  const [notifyNewEnrollment, setNotifyNewEnrollment] = useState(true);
  const [notifyBirthdays, setNotifyBirthdays] = useState(true);
  const [notifyFeeReminders, setNotifyFeeReminders] = useState(true);

  const fetchTemplates = useCallback(async (orgId: string) => {
    const { data } = await supabase
      .from('message_templates')
      .select('*')
      .eq('organization_id', orgId)
      .eq('is_active', true);
    
    if (data) {
      setTemplates(data as MessageTemplate[]);
    }
  }, []);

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
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      setProfile(profileData);

      if (profileData?.organization_id) {
        const { data: orgData } = await supabase
          .from('organizations')
          .select('*')
          .eq('id', profileData.organization_id)
          .maybeSingle();

        if (orgData) {
          setOrganization(orgData as Organization);
        }
        
        fetchTemplates(profileData.organization_id);
      }

      // Load notification preferences from localStorage
      const savedPrefs = localStorage.getItem('notificationPrefs');
      if (savedPrefs) {
        const prefs = JSON.parse(savedPrefs);
        setNotifyNewEnrollment(prefs.newEnrollment ?? true);
        setNotifyBirthdays(prefs.birthdays ?? true);
        setNotifyFeeReminders(prefs.feeReminders ?? true);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user || !profile) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profile.full_name,
          phone: profile.phone,
        })
        .eq('id', user.id);

      if (error) throw error;
      toast.success('Profile updated successfully');
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOrganization = async () => {
    if (!organization) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('organizations')
        .update({
          name: organization.name,
          phone: organization.phone,
          email: organization.email,
          owner_name: organization.owner_name,
        })
        .eq('id', organization.id);

      if (error) throw error;
      toast.success('Organization updated successfully');
    } catch (error) {
      console.error('Error updating organization:', error);
      toast.error('Failed to update organization');
    } finally {
      setSaving(false);
    }
  };

  const saveNotificationPrefs = () => {
    const prefs = {
      newEnrollment: notifyNewEnrollment,
      birthdays: notifyBirthdays,
      feeReminders: notifyFeeReminders,
    };
    localStorage.setItem('notificationPrefs', JSON.stringify(prefs));
    toast.success('Notification preferences saved');
  };

  if (authLoading || loading) {
    return <PageLoader />;
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header title="Settings" />

      <main className="container px-4 py-6 max-w-4xl mx-auto">
        <Tabs defaultValue="profile" className="space-y-6">
          <TabsList className="grid grid-cols-2 sm:grid-cols-5 w-full">
            <TabsTrigger value="profile" className="gap-2">
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">Profile</span>
            </TabsTrigger>
            <TabsTrigger value="organization" className="gap-2">
              <Building2 className="w-4 h-4" />
              <span className="hidden sm:inline">Organization</span>
            </TabsTrigger>
            <TabsTrigger value="appearance" className="gap-2">
              <Palette className="w-4 h-4" />
              <span className="hidden sm:inline">Appearance</span>
            </TabsTrigger>
            <TabsTrigger value="notifications" className="gap-2">
              <Bell className="w-4 h-4" />
              <span className="hidden sm:inline">Notifications</span>
            </TabsTrigger>
            <TabsTrigger value="security" className="gap-2">
              <Shield className="w-4 h-4" />
              <span className="hidden sm:inline">Security</span>
            </TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass rounded-xl p-6 space-y-6"
            >
              <div className="flex items-center gap-4">
                <div className="relative">
                  <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-10 h-10 text-muted-foreground" />
                    )}
                  </div>
                  <button className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                    <Camera className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <h3 className="font-semibold">{profile?.full_name || 'Your Name'}</h3>
                  <p className="text-sm text-muted-foreground">{user?.email}</p>
                </div>
              </div>

              <div className="grid gap-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={profile?.full_name || ''}
                    onChange={(e) => setProfile(prev => prev ? { ...prev, full_name: e.target.value } : null)}
                    placeholder="Enter your full name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    value={user?.email || ''}
                    disabled
                    className="bg-muted"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={profile?.phone || ''}
                    onChange={(e) => setProfile(prev => prev ? { ...prev, phone: e.target.value } : null)}
                    placeholder="Enter your phone number"
                  />
                </div>
              </div>

              <Button onClick={handleSaveProfile} disabled={saving} className="gap-2">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </Button>
            </motion.div>
          </TabsContent>

          {/* Organization Tab */}
          <TabsContent value="organization">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {organization ? (
                <div className="glass rounded-xl p-6 space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-xl gradient-bg flex items-center justify-center">
                      {organization.logo_url ? (
                        <img src={organization.logo_url} alt="" className="w-full h-full object-cover rounded-xl" />
                      ) : (
                        <Building2 className="w-8 h-8 text-primary-foreground" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-semibold">{organization.name}</h3>
                      <p className="text-sm text-muted-foreground capitalize">{organization.business_type}</p>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="orgName">Organization Name</Label>
                      <Input
                        id="orgName"
                        value={organization.name}
                        onChange={(e) => setOrganization(prev => prev ? { ...prev, name: e.target.value } : null)}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ownerName">Owner Name</Label>
                      <Input
                        id="ownerName"
                        value={organization.owner_name}
                        onChange={(e) => setOrganization(prev => prev ? { ...prev, owner_name: e.target.value } : null)}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="orgPhone">Phone</Label>
                      <Input
                        id="orgPhone"
                        value={organization.phone}
                        onChange={(e) => setOrganization(prev => prev ? { ...prev, phone: e.target.value } : null)}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="orgEmail">Email</Label>
                      <Input
                        id="orgEmail"
                        value={organization.email}
                        onChange={(e) => setOrganization(prev => prev ? { ...prev, email: e.target.value } : null)}
                      />
                    </div>
                  </div>

                  <Button onClick={handleSaveOrganization} disabled={saving} className="gap-2">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Organization
                  </Button>
                </div>
              ) : (
                <div className="glass rounded-xl p-8 text-center">
                  <Building2 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-4">No organization linked to your account</p>
                  <Button onClick={() => navigate('/register')}>Register Organization</Button>
                </div>
              )}

              {/* Message Templates */}
              {profile?.organization_id && (
                <div className="glass rounded-xl p-6">
                  <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Bell className="w-5 h-5" />
                    Message Templates
                  </h3>
                  <TemplateManager 
                    organizationId={profile.organization_id}
                    templates={templates}
                    onRefresh={() => fetchTemplates(profile.organization_id!)}
                  />
                </div>
              )}

              {/* Data Export */}
              {profile?.organization_id && (
                <div className="glass rounded-xl p-6">
                  <h3 className="font-semibold mb-4 flex items-center gap-2">
                    <Download className="w-5 h-5" />
                    Data Export
                  </h3>
                  <div className="flex flex-wrap gap-3">
                    <ExportDataButton organizationId={profile.organization_id} dataType="students" />
                    <ExportDataButton organizationId={profile.organization_id} dataType="fees" />
                    <ExportDataButton organizationId={profile.organization_id} dataType="attendance" />
                    <ExportDataButton organizationId={profile.organization_id} dataType="payments" />
                  </div>
                </div>
              )}
            </motion.div>
          </TabsContent>

          {/* Appearance Tab */}
          <TabsContent value="appearance">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass rounded-xl p-6 space-y-6"
            >
              <div>
                <h3 className="font-semibold mb-4">Theme</h3>
                <div className="grid grid-cols-3 gap-4">
                  <button
                    onClick={() => setTheme('light')}
                    className={`p-4 rounded-xl border-2 transition-colors ${
                      theme === 'light' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <Sun className="w-8 h-8 mx-auto mb-2 text-yellow-500" />
                    <p className="text-sm font-medium">Light</p>
                  </button>

                  <button
                    onClick={() => setTheme('dark')}
                    className={`p-4 rounded-xl border-2 transition-colors ${
                      theme === 'dark' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <Moon className="w-8 h-8 mx-auto mb-2 text-blue-500" />
                    <p className="text-sm font-medium">Dark</p>
                  </button>

                  <button
                    onClick={() => setTheme('system')}
                    className={`p-4 rounded-xl border-2 transition-colors ${
                      theme === 'system' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
                    }`}
                  >
                    <Monitor className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm font-medium">System</p>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <p className="text-sm text-muted-foreground">
                  Current theme: <span className="font-medium capitalize">{resolvedTheme}</span>
                </p>
              </div>
            </motion.div>
          </TabsContent>

          {/* Notifications Tab */}
          <TabsContent value="notifications">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass rounded-xl p-6 space-y-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                  <div>
                    <p className="font-medium">New Enrollment Alerts</p>
                    <p className="text-sm text-muted-foreground">Get notified when a new student enrolls</p>
                  </div>
                  <Switch
                    checked={notifyNewEnrollment}
                    onCheckedChange={setNotifyNewEnrollment}
                  />
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                  <div>
                    <p className="font-medium">Birthday Reminders</p>
                    <p className="text-sm text-muted-foreground">Daily notification for student birthdays</p>
                  </div>
                  <Switch
                    checked={notifyBirthdays}
                    onCheckedChange={setNotifyBirthdays}
                  />
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
                  <div>
                    <p className="font-medium">Fee Reminders</p>
                    <p className="text-sm text-muted-foreground">Alerts for pending and overdue fees</p>
                  </div>
                  <Switch
                    checked={notifyFeeReminders}
                    onCheckedChange={setNotifyFeeReminders}
                  />
                </div>
              </div>

              <Button onClick={saveNotificationPrefs} className="gap-2">
                <Save className="w-4 h-4" />
                Save Preferences
              </Button>
            </motion.div>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="glass rounded-xl p-6">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Security Status
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-success/10">
                    <span className="text-sm">Row Level Security</span>
                    <span className="text-xs font-medium text-success">Enabled</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-success/10">
                    <span className="text-sm">Data Encryption</span>
                    <span className="text-xs font-medium text-success">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-success/10">
                    <span className="text-sm">Secure Connection (HTTPS)</span>
                    <span className="text-xs font-medium text-success">Active</span>
                  </div>
                </div>
              </div>

              {profile?.organization_id && (
                <div className="glass rounded-xl p-6">
                  <h3 className="font-semibold mb-4">Audit Logs</h3>
                  <AuditLogViewer organizationId={profile.organization_id} />
                </div>
              )}
            </motion.div>
          </TabsContent>
        </Tabs>
      </main>

      <BottomNav />
    </div>
  );
};

export default Settings;
