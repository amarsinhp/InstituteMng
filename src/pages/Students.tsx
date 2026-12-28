import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Users, Search, Filter, UserPlus, Mic, Keyboard } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { StudentFormWizard } from '@/components/students/StudentFormWizard';
import { VoiceEnrollment } from '@/components/students/VoiceEnrollment';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { PageLoader } from '@/components/ui/loading-skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import Confetti from '@/components/ui/confetti';
import type { Group, Student, StudentFormData, Profile, PersonalInfo, ContactInfo, FamilyInfo } from '@/types/database';

const Students = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);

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

      // Fetch groups
      const { data: groupsData } = await supabase
        .from('groups')
        .select('*')
        .eq('organization_id', profileData.organization_id)
        .eq('is_active', true);

      setGroups((groupsData || []) as Group[]);

      // Fetch students
      const { data: studentsData, error } = await supabase
        .from('students')
        .select('*')
        .eq('organization_id', profileData.organization_id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const typedStudents = (studentsData || []).map((s) => ({
        ...s,
        personal_info: s.personal_info as unknown as PersonalInfo,
        contact_info: s.contact_info as unknown as ContactInfo,
        family_info: s.family_info as unknown as FamilyInfo,
        documents_json: (s.documents_json || []) as unknown as string[],
      })) as Student[];

      setStudents(typedStudents);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitStudent = async (data: StudentFormData, photoFile?: File) => {
    if (!profile?.organization_id || !user) return;

    setSaving(true);
    try {
      let photoUrl: string | null = null;

      // Upload photo if provided
      if (photoFile) {
        const fileExt = photoFile.name.split('.').pop();
        const fileName = `${user.id}/${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('student-photos')
          .upload(fileName, photoFile);

        if (uploadError) throw uploadError;

        const { data: publicData } = supabase.storage
          .from('student-photos')
          .getPublicUrl(fileName);

        photoUrl = publicData.publicUrl;
      }

      // Insert student
      const { error } = await supabase.from('students').insert([{
        organization_id: profile.organization_id,
        group_id: data.group_id || null,
        personal_info: JSON.parse(JSON.stringify(data.personal_info)),
        contact_info: JSON.parse(JSON.stringify(data.contact_info)),
        family_info: JSON.parse(JSON.stringify(data.family_info)),
        photo_url: photoUrl,
        created_by: user.id,
      }]);

      if (error) throw error;

      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);

      toast.success('Student enrolled successfully! 🎉');
      setDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error enrolling student:', error);
      toast.error('Failed to enroll student');
    } finally {
      setSaving(false);
    }
  };

  const getGroupName = (groupId: string | null) => {
    const group = groups.find((g) => g.id === groupId);
    return group?.name || 'Unassigned';
  };

  const getFullName = (info: PersonalInfo) => {
    return [info.first_name, info.middle_name, info.last_name].filter(Boolean).join(' ');
  };

  const filteredStudents = students.filter((student) => {
    const fullName = getFullName(student.personal_info).toLowerCase();
    const mobile = student.contact_info.mobile?.toLowerCase() || '';
    return (
      fullName.includes(searchQuery.toLowerCase()) ||
      mobile.includes(searchQuery.toLowerCase())
    );
  });

  if (authLoading || loading) {
    return <PageLoader />;
  }

  if (!profile?.organization_id) {
    return (
      <div className="min-h-screen bg-background pb-20 md:pb-0">
        <Header title="Students" />
        <main className="container px-4 py-6 max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-8 text-center"
          >
            <div className="w-16 h-16 rounded-2xl gradient-bg flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-primary-foreground" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Organization Found</h2>
            <p className="text-muted-foreground mb-6">
              Please register your organization first to manage students.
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
      {showConfetti && <Confetti />}
      <Header title="Students" />

      <main className="container px-4 py-6 max-w-6xl mx-auto">
        {/* Header Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row gap-4 mb-6"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search students..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button onClick={() => setDialogOpen(true)} className="gap-2 gradient-bg">
            <UserPlus className="w-4 h-4" />
            Enroll Student
          </Button>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6"
        >
          <div className="glass rounded-xl p-4">
            <p className="text-2xl font-bold">{students.length}</p>
            <p className="text-sm text-muted-foreground">Total Students</p>
          </div>
          <div className="glass rounded-xl p-4">
            <p className="text-2xl font-bold">{students.filter((s) => s.is_active).length}</p>
            <p className="text-sm text-muted-foreground">Active</p>
          </div>
          <div className="glass rounded-xl p-4">
            <p className="text-2xl font-bold">{groups.length}</p>
            <p className="text-sm text-muted-foreground">Groups</p>
          </div>
          <div className="glass rounded-xl p-4">
            <p className="text-2xl font-bold">
              {students.filter((s) => {
                const today = new Date();
                const enrolled = new Date(s.created_at);
                return (
                  enrolled.getMonth() === today.getMonth() &&
                  enrolled.getFullYear() === today.getFullYear()
                );
              }).length}
            </p>
            <p className="text-sm text-muted-foreground">This Month</p>
          </div>
        </motion.div>

        {/* Students List */}
        {filteredStudents.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass rounded-2xl p-12 text-center"
          >
            <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No students found</h3>
            <p className="text-muted-foreground mb-6">
              {searchQuery
                ? 'Try adjusting your search'
                : 'Enroll your first student to get started'}
            </p>
            {!searchQuery && (
              <Button onClick={() => setDialogOpen(true)} className="gradient-bg">
                Enroll Student
              </Button>
            )}
          </motion.div>
        ) : (
          <div className="glass rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left p-4 font-medium">Student</th>
                    <th className="text-left p-4 font-medium hidden md:table-cell">Group</th>
                    <th className="text-left p-4 font-medium hidden sm:table-cell">Mobile</th>
                    <th className="text-left p-4 font-medium hidden lg:table-cell">Gender</th>
                    <th className="text-left p-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.map((student, index) => (
                    <motion.tr
                      key={student.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="hover:bg-muted/30 transition-colors cursor-pointer"
                      onClick={() => navigate(`/students/${student.id}`)}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-muted overflow-hidden flex items-center justify-center">
                            {student.photo_url ? (
                              <img
                                src={student.photo_url}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Users className="w-5 h-5 text-muted-foreground" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium">{getFullName(student.personal_info)}</p>
                            <p className="text-sm text-muted-foreground md:hidden">
                              {getGroupName(student.group_id)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                          {getGroupName(student.group_id)}
                        </span>
                      </td>
                      <td className="p-4 hidden sm:table-cell text-muted-foreground">
                        {student.contact_info.mobile || '-'}
                      </td>
                      <td className="p-4 hidden lg:table-cell capitalize text-muted-foreground">
                        {student.personal_info.gender}
                      </td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            student.is_active
                              ? 'bg-success/10 text-success'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {student.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      <Dialog open={dialogOpen} onOpenChange={(open) => {
        setDialogOpen(open);
        if (!open) setVoiceMode(false);
      }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center">
                  {voiceMode ? (
                    <Mic className="w-4 h-4 text-primary-foreground" />
                  ) : (
                    <UserPlus className="w-4 h-4 text-primary-foreground" />
                  )}
                </div>
                Student Enrollment
              </div>
              
              {/* Voice mode toggle */}
              <div className="flex items-center gap-2">
                <Label htmlFor="voice-mode" className="text-sm font-normal text-muted-foreground flex items-center gap-1">
                  <Keyboard className="w-4 h-4" />
                  Manual
                </Label>
                <Switch
                  id="voice-mode"
                  checked={voiceMode}
                  onCheckedChange={setVoiceMode}
                />
                <Label htmlFor="voice-mode" className="text-sm font-normal text-muted-foreground flex items-center gap-1">
                  <Mic className="w-4 h-4" />
                  Voice
                </Label>
              </div>
            </DialogTitle>
          </DialogHeader>
          
          {voiceMode ? (
            <VoiceEnrollment
              groups={groups}
              onComplete={async (data) => {
                await handleSubmitStudent(data);
              }}
              onCancel={() => setVoiceMode(false)}
            />
          ) : (
            <StudentFormWizard
              groups={groups}
              onSubmit={handleSubmitStudent}
              isLoading={saving}
            />
          )}
        </DialogContent>
      </Dialog>

      <BottomNav />
    </div>
  );
};

export default Students;
