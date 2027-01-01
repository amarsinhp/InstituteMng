import { adminLink } from '@shared/lib/site';
import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users,
  Building2,
  UserPlus,
  TrendingUp,
  Calendar,
  CalendarCheck,
  IndianRupee,
  RefreshCw,
  Shield,
  AlertTriangle,
} from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { useAuth } from '@shared/hooks/useAuth';
import { useSuperAdmin } from '@shared/hooks/useSuperAdmin';
import { useDashboardData } from '@/hooks/useDashboardData';
import { supabase } from '@shared/integrations/supabase/client';
import { PageLoader } from '@shared/components/ui/loading-skeleton';
import { Button } from '@shared/components/ui/button';
import { toast } from 'sonner';
import { DashboardFilters } from '@/components/dashboard/DashboardFilters';
import { StatCard } from '@/components/dashboard/StatCard';
import { EnrollmentChart } from '@/components/dashboard/EnrollmentChart';
import { GroupAnalyticsChart } from '@/components/dashboard/GroupAnalyticsChart';
import { DemographicsCharts } from '@/components/dashboard/DemographicsCharts';
import { RecentActivityTimeline } from '@/components/dashboard/RecentActivityTimeline';
import type { Profile, Address, BusinessType } from '@/types/database';

interface Organization {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  phone: string;
  address_json: Address | null;
  logo_url: string | null;
  business_type: BusinessType;
  registration_number: string | null;
  establishment_year: number | null;
  subscription_status: string;
  subscription_plan: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const Insights = () => {
  const { user, loading: authLoading } = useAuth();
  const { isSuperAdmin, loading: adminLoading } = useSuperAdmin();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [isOrgApproved, setIsOrgApproved] = useState(false);

  const {
    isLoading: dataLoading,
    groups,
    stats,
    enrollmentData,
    groupAnalytics,
    genderData,
    ageData,
    recentStudents,
    dateRange,
    setDateRange,
    selectedGroups,
    setSelectedGroups,
    selectedGender,
    setSelectedGender,
    searchQuery,
    setSearchQuery,
    exportData,
  } = useDashboardData(isOrgApproved ? organization?.id : undefined);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
      return;
    }

    if (user) {
      fetchUserData();
    }
  }, [user, authLoading, navigate]);

  const fetchUserData = async () => {
    if (!user) return;

    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();

      // Supabase doesn't currently have an auth->profiles trigger in this project,
      // so we defensively handle the "no profile row" case.
      let effectiveProfile: any = profileData;
      if (!effectiveProfile) {
        effectiveProfile = {
          id: user.id,
          full_name: null,
          phone: null,
          avatar_url: null,
          organization_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
      }

      setProfile(effectiveProfile);

      // If the profile isn't linked to an organization yet, try a safe auto-link
      // based on the institute registration email (common onboarding flow).
      if (!effectiveProfile.organization_id && !isSuperAdmin && user.email) {
        const { data: orgMatch } = await supabase
          .from('organizations')
          .select('id')
          .eq('email', user.email)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (orgMatch?.id) {
          await supabase
            .from('profiles')
            .upsert({ id: user.id, organization_id: orgMatch.id }, { onConflict: 'id' });

          // Update local state so the rest of the dashboard loads.
          effectiveProfile.organization_id = orgMatch.id;
        }
      }

       if (effectiveProfile.organization_id) {
         const { data: orgData } = await supabase
           .from('organizations')
           .select('*')
           .eq('id', effectiveProfile.organization_id)
           .maybeSingle();

         if (orgData) {
           const normalizedOrg: Organization = {
             ...orgData,
             address_json: orgData.address_json as Address | null,
           };
           setOrganization(normalizedOrg);

           const approved =
             normalizedOrg.subscription_status === 'approved' && normalizedOrg.is_active === true;
           setIsOrgApproved(approved);
         } else {
           setOrganization(null);
           setIsOrgApproved(false);
         }
       } else {
         setOrganization(null);
         setIsOrgApproved(false);
       }
    } catch (error) {
      console.error('Error fetching user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchUserData();
    setIsRefreshing(false);
    toast.success('Dashboard refreshed');
  }, []);

  const handleCall = (phone: string) => {
    window.open(`tel:${phone}`, '_self');
  };

  const handleWhatsApp = (phone: string) => {
    const formattedPhone = phone.replace(/\D/g, '');
    window.open(`https://wa.me/91${formattedPhone}`, '_blank');
  };

  const handleGroupClick = (groupId: string) => {
    navigate(`/groups?selected=${groupId}`);
  };

  if (authLoading || adminLoading || loading) {
    return <PageLoader />;
  }

  const quickActions = [
    { icon: Users, label: 'Add Student', action: () => navigate('/students') },
    { icon: CalendarCheck, label: 'Attendance', action: () => navigate('/attendance') },
    { icon: IndianRupee, label: 'Fees', action: () => navigate('/fees') },
    { icon: Calendar, label: 'Schedule', action: () => navigate('/schedule') },
  ];

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header title="Dashboard" />

      <main className="mx-auto w-full max-w-[100rem] px-4 py-6 md:px-6 lg:px-8">
        {/* Welcome Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex items-center justify-between"
        >
          <div>
            <h1 className="text-2xl md:text-3xl font-bold mb-1">
              Welcome back, {profile?.full_name?.split(' ')[0] || 'User'}! 👋
            </h1>
            <p className="text-muted-foreground">
              {organization ? (
                <>
                  Managing{' '}
                  <span className="text-primary font-medium">{organization.name}</span>
                </>
              ) : (
                'Set up your organization to get started'
              )}
            </p>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
        </motion.div>

        {/* No Organization State */}
        {!organization && !isSuperAdmin && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-8 text-center mb-8"
          >
            <div className="w-16 h-16 rounded-2xl gradient-bg flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-primary-foreground" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Organization Linked</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Register your institute to unlock all features and start managing your operations.
            </p>
            <button
              onClick={() => navigate('/register')}
              className="inline-flex items-center px-6 py-3 rounded-lg gradient-bg text-primary-foreground font-medium hover:opacity-90 transition-opacity"
            >
              Register Your Institute
            </button>
          </motion.div>
        )}

        {/* Organization Pending/Inactive */}
        {organization && !isOrgApproved && !isSuperAdmin && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-8 text-center mb-8"
          >
            <div className="w-16 h-16 rounded-2xl bg-warning/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-warning" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Organization not active yet</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Your institute <span className="font-medium">{organization.name}</span> is not approved/active.
              Please wait for approval or contact your admin.
            </p>
            <Button variant="outline" onClick={handleRefresh} className="gap-2">
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </motion.div>
        )}

        {/* Super admin without org: send to Platform Admin */}
        {!organization && isSuperAdmin && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-8 text-center mb-8"
          >
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Platform Admin Access</h2>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              You are signed in as a super admin. Manage tenants and approvals from the admin panel.
            </p>
            <Button className="gradient-bg" onClick={() => window.location.assign(adminLink())}>
              Go to Admin Panel
            </Button>
          </motion.div>
        )}

        {organization && (
          <>
            {/* Filters */}
            <DashboardFilters
              groups={groups}
              dateRange={dateRange}
              selectedGroups={selectedGroups}
              selectedGender={selectedGender}
              onDateRangeChange={setDateRange}
              onGroupsChange={setSelectedGroups}
              onGenderChange={setSelectedGender}
              onExport={exportData}
            />

            {/* Stats Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <StatCard
                icon={Users}
                label="Total Students"
                value={stats.totalStudents}
                trend={stats.monthOverMonthGrowth}
                trendLabel="vs last month"
                color="text-primary"
                sparklineData={stats.sparklineData}
                delay={0}
              />
              <StatCard
                icon={Building2}
                label="Active Groups"
                value={stats.activeGroups}
                color="text-success"
                delay={0.1}
              />
              <StatCard
                icon={UserPlus}
                label="New This Month"
                value={stats.newEnrollmentsThisMonth}
                color="text-accent"
                delay={0.2}
              />
              <StatCard
                icon={TrendingUp}
                label="Growth Rate"
                value={`${stats.monthOverMonthGrowth >= 0 ? '+' : ''}${stats.monthOverMonthGrowth}%`}
                color="text-warning"
                delay={0.3}
              />
            </div>

            {/* Quick Actions */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="mb-6"
            >
              <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {quickActions.map((action) => (
                  <button
                    key={action.label}
                    onClick={action.action}
                    className="glass rounded-xl p-4 text-center hover:scale-105 transition-transform"
                  >
                    <div className="w-10 h-10 rounded-lg gradient-bg flex items-center justify-center mx-auto mb-2">
                      <action.icon className="w-5 h-5 text-primary-foreground" />
                    </div>
                    <span className="text-xs md:text-sm font-medium">{action.label}</span>
                  </button>
                ))}
              </div>
            </motion.div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              <EnrollmentChart data={enrollmentData} isLoading={dataLoading} />
              <GroupAnalyticsChart
                data={groupAnalytics}
                isLoading={dataLoading}
                onGroupClick={handleGroupClick}
              />
            </div>

            {/* Demographics */}
            <div className="mb-6">
              <DemographicsCharts
                genderData={genderData}
                ageData={ageData}
                isLoading={dataLoading}
              />
            </div>

            {/* Recent Activity */}
            <RecentActivityTimeline
              students={recentStudents}
              isLoading={dataLoading}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onCall={handleCall}
              onWhatsApp={handleWhatsApp}
            />
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
};

export default Insights;
