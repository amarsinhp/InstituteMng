import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { ScheduleCard } from '@/components/schedule/ScheduleCard';
import { ScheduleFormDialog } from '@/components/schedule/ScheduleFormDialog';
import { useAuth } from '@shared/hooks/useAuth';
import { supabase } from '@shared/integrations/supabase/client';
import { PageLoader } from '@shared/components/ui/loading-skeleton';
import { Button } from '@shared/components/ui/button';
import { toast } from 'sonner';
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
import type { Schedule, ScheduleFormData, Group, Profile, DayOfWeek } from '@/types/database';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const Schedule = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(new Date().getDay() as DayOfWeek);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [deleteSchedule, setDeleteSchedule] = useState<Schedule | null>(null);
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

      const [schedulesRes, groupsRes] = await Promise.all([
        supabase
          .from('schedules')
          .select('*')
          .eq('organization_id', profileData.organization_id)
          .eq('is_active', true)
          .order('start_time'),
        supabase
          .from('groups')
          .select('*')
          .eq('organization_id', profileData.organization_id)
          .eq('is_active', true),
      ]);

      if (schedulesRes.error) throw schedulesRes.error;
      setSchedules((schedulesRes.data || []) as Schedule[]);
      setGroups((groupsRes.data || []) as Group[]);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load schedules');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSchedule = async (data: ScheduleFormData) => {
    if (!profile?.organization_id || !user) return;

    setSaving(true);
    try {
      const { error } = await supabase.from('schedules').insert({
        organization_id: profile.organization_id,
        group_id: data.group_id || null,
        title: data.title,
        description: data.description || null,
        subject: data.subject || null,
        teacher_name: data.teacher_name || null,
        day_of_week: data.day_of_week,
        start_time: data.start_time,
        end_time: data.end_time,
        location: data.location || null,
        created_by: user.id,
      });

      if (error) throw error;

      toast.success('Schedule created successfully');
      setDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error creating schedule:', error);
      toast.error('Failed to create schedule');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSchedule = async (data: ScheduleFormData) => {
    if (!editingSchedule) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('schedules')
        .update({
          group_id: data.group_id || null,
          title: data.title,
          description: data.description || null,
          subject: data.subject || null,
          teacher_name: data.teacher_name || null,
          day_of_week: data.day_of_week,
          start_time: data.start_time,
          end_time: data.end_time,
          location: data.location || null,
        })
        .eq('id', editingSchedule.id);

      if (error) throw error;

      toast.success('Schedule updated successfully');
      setDialogOpen(false);
      setEditingSchedule(null);
      fetchData();
    } catch (error) {
      console.error('Error updating schedule:', error);
      toast.error('Failed to update schedule');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSchedule = async () => {
    if (!deleteSchedule) return;

    try {
      const { error } = await supabase
        .from('schedules')
        .delete()
        .eq('id', deleteSchedule.id);

      if (error) throw error;

      toast.success('Schedule deleted');
      setDeleteSchedule(null);
      fetchData();
    } catch (error) {
      console.error('Error deleting schedule:', error);
      toast.error('Failed to delete schedule');
    }
  };

  const openEditDialog = (schedule: Schedule) => {
    setEditingSchedule(schedule);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingSchedule(null);
  };

  const navigateDay = (direction: number) => {
    setSelectedDay((prev) => ((prev + direction + 7) % 7) as DayOfWeek);
  };

  const filteredSchedules = schedules.filter((s) => s.day_of_week === selectedDay);

  if (authLoading || loading) {
    return <PageLoader />;
  }

  if (!profile?.organization_id) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <Header title="Schedule" />
        <main className="mx-auto w-full max-w-[100rem] px-4 py-6 md:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-8 text-center"
          >
            <div className="w-16 h-16 rounded-2xl gradient-bg flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-primary-foreground" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Organization Found</h2>
            <p className="text-muted-foreground mb-6">
              Please register your organization first to manage schedules.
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
      <Header title="Schedule" />

      <main className="mx-auto w-full max-w-[100rem] px-4 py-6 md:px-6 lg:px-8">
        {/* Day Navigation */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-6"
        >
          <Button variant="outline" size="icon" onClick={() => navigateDay(-1)}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          
          <div className="flex min-w-0 flex-1 justify-start md:justify-center">
            <div className="flex gap-1 overflow-x-auto py-2">
              {DAYS_OF_WEEK.map((day, index) => (
                <Button
                  key={day}
                  variant={selectedDay === index ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setSelectedDay(index as DayOfWeek)}
                  className={`min-w-[80px] ${selectedDay === index ? 'gradient-bg' : ''}`}
                >
                  {day.slice(0, 3)}
                </Button>
              ))}
            </div>
          </div>

          <Button variant="outline" size="icon" onClick={() => navigateDay(1)}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </motion.div>

        {/* Add Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex justify-end mb-4"
        >
          <Button onClick={() => setDialogOpen(true)} className="gap-2 gradient-bg">
            <Plus className="w-4 h-4" />
            Add Class
          </Button>
        </motion.div>

        {/* Schedule List */}
        {filteredSchedules.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-12 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No classes scheduled</h3>
            <p className="text-muted-foreground mb-6">
              Add classes for {DAYS_OF_WEEK[selectedDay]}
            </p>
            <Button onClick={() => setDialogOpen(true)} className="gradient-bg">
              Add Class
            </Button>
          </motion.div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSchedules.map((schedule) => (
              <ScheduleCard
                key={schedule.id}
                schedule={schedule}
                groups={groups}
                onEdit={openEditDialog}
                onDelete={setDeleteSchedule}
              />
            ))}
          </div>
        )}
      </main>

      <ScheduleFormDialog
        open={dialogOpen}
        onOpenChange={closeDialog}
        schedule={editingSchedule}
        groups={groups}
        onSubmit={editingSchedule ? handleUpdateSchedule : handleCreateSchedule}
        isLoading={saving}
      />

      <AlertDialog open={!!deleteSchedule} onOpenChange={() => setDeleteSchedule(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Schedule</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteSchedule?.title}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSchedule} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BottomNav />
    </div>
  );
};

export default Schedule;
