import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, User, Phone, Mail, MapPin, Calendar, IndianRupee, Clock } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { AttendanceCalendar } from '@/components/students/AttendanceCalendar';
import { CommunicationPanel } from '@/components/communication/CommunicationPanel';
import { useAuth } from '@shared/hooks/useAuth';
import { supabase } from '@shared/integrations/supabase/client';
import { PageLoader } from '@shared/components/ui/loading-skeleton';
import { Button } from '@shared/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@shared/components/ui/tabs';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { db, rpc } from '@shared/lib/rpc';
import { dateText } from '@shared/lib/format';
import type { ExamRow } from '@shared/components/exams/ExamSheet';
import { useLang } from '@shared/hooks/useLang';
import { StudentPhoto } from '@shared/components/app/StudentPhoto';
import type { Student, Group, Attendance, Fee, Payment, PersonalInfo, ContactInfo, FamilyInfo, FeeType, Organization } from '@/types/database';

const StudentProfile = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { t, lang } = useLang();
  const [student, setStudent] = useState<Student | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [fees, setFees] = useState<Fee[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
      return;
    }
    if (user && id) {
      fetchStudentData();
    }
  }, [user, authLoading, navigate, id]);

  const fetchStudentData = async () => {
    if (!id) return;

    try {
      // Fetch student
      const { data: studentData, error: studentError } = await supabase
        .from('students')
        .select('*')
        .eq('id', id)
        .single();

      if (studentError) throw studentError;

      const typedStudent = {
        ...studentData,
        personal_info: studentData.personal_info as unknown as PersonalInfo,
        contact_info: studentData.contact_info as unknown as ContactInfo,
        family_info: studentData.family_info as unknown as FamilyInfo,
        documents_json: (studentData.documents_json || []) as unknown as string[],
      } as Student;

      setStudent(typedStudent);

      // Fetch related data in parallel
      const [groupRes, orgRes, attendanceRes, feesRes, paymentsRes, examsRes] = await Promise.all([
        studentData.group_id
          ? supabase.from('groups').select('*').eq('id', studentData.group_id).single()
          : Promise.resolve({ data: null }),
        supabase.from('organizations').select('*').eq('id', studentData.organization_id).single(),
        supabase
          .from('attendance')
          .select('*')
          .eq('student_id', id)
          .order('date', { ascending: false }),
        supabase
          .from('fees')
          .select('*, fee_types(*)')
          .eq('student_id', id)
          .order('due_date', { ascending: false }),
        db
          .from('payments')
          .select('*')
          .eq('student_id', id)
          .is('cancelled_at', null)
          .order('payment_date', { ascending: false }),
        rpc<{ rows: ExamRow[] }>('exam_list', { _student: id }).catch(() => ({ rows: [] })),
      ]);
      setExams(examsRes.rows);

      if (groupRes.data) setGroup(groupRes.data as Group);
      if (orgRes.data) setOrganization(orgRes.data as Organization);
      setAttendance((attendanceRes.data || []) as Attendance[]);
      
      const typedFees = (feesRes.data || []).map((f: any) => ({
        ...f,
        fee_type: f.fee_types as FeeType,
      })) as Fee[];
      setFees(typedFees);
      
      setPayments((paymentsRes.data || []) as Payment[]);
    } catch (error) {
      console.error('Error fetching student:', error);
      toast.error('Failed to load student data');
      navigate('/students');
    } finally {
      setLoading(false);
    }
  };

  const getFullName = (info: PersonalInfo) => {
    return [info.first_name, info.middle_name, info.last_name].filter(Boolean).join(' ');
  };

  const getAddress = (info: ContactInfo) => {
    const parts = [
      info.address?.street,
      info.address?.city,
      info.address?.state,
      info.address?.pincode,
    ].filter(Boolean);
    return parts.join(', ') || 'Not provided';
  };

  const totalFees = fees.reduce((sum, f) => sum + Number(f.amount), 0);
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const balance = totalFees - totalPaid;

  if (authLoading || loading) {
    return <PageLoader />;
  }

  if (!student) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <Header title="Student Profile" />

      <main className="mx-auto w-full max-w-[100rem] px-4 py-6 md:px-6 lg:px-8">
        {/* Back Button */}
        <Button variant="ghost" onClick={() => navigate('/students')} className="mb-4 gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back to Students
        </Button>

        <div className="lg:grid lg:grid-cols-[24rem_minmax(0,1fr)] lg:items-start lg:gap-6"><div>
        {/* Profile Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-2xl p-6 mb-6"
        >
          <div className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col lg:items-start">
            <StudentPhoto url={student.photo_url} name={getFullName(student.personal_info)} className="h-24 w-24 text-3xl" />
            <div className="flex-1 text-center sm:text-left">
              <h1 className="text-2xl font-bold">{getFullName(student.personal_info)}</h1>
              <div className="flex flex-wrap gap-2 mt-2 justify-center sm:justify-start">
                {group && (
                  <span className="px-3 py-1 rounded-full text-sm font-medium bg-primary/10 text-primary">
                    {group.name}
                  </span>
                )}
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                  student.is_active ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'
                }`}>
                  {student.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Enrolled on {format(new Date(student.enrollment_date), 'dd MMM yyyy')}
              </p>
            </div>
          </div>

          {/* Communication Panel */}
          <div className="mt-6 pt-4 border-t border-border">
            <h4 className="text-sm font-medium mb-3 text-muted-foreground">Quick Actions</h4>
            <CommunicationPanel
              studentId={student.id}
              studentName={getFullName(student.personal_info)}
              phone={student.contact_info.mobile}
              organizationId={student.organization_id}
              organizationName={organization?.name}
            />
          </div>
        </motion.div>

        {/* Quick Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-2"
        >
          <div className="glass rounded-xl p-4 text-center">
            <Calendar className="w-5 h-5 mx-auto mb-2 text-primary" />
            <p className="text-xl font-bold">{attendance.length}</p>
            <p className="text-xs text-muted-foreground">Days Tracked</p>
          </div>
          <div className="glass rounded-xl p-4 text-center">
            <Clock className="w-5 h-5 mx-auto mb-2 text-success" />
            <p className="text-xl font-bold">
              {attendance.filter((a) => a.status === 'present').length}
            </p>
            <p className="text-xs text-muted-foreground">Present Days</p>
          </div>
          <div className="glass rounded-xl p-4 text-center">
            <IndianRupee className="w-5 h-5 mx-auto mb-2 text-warning" />
            <p className="text-xl font-bold">₹{totalFees.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Total Fees</p>
          </div>
          <div className="glass rounded-xl p-4 text-center">
            <IndianRupee className="w-5 h-5 mx-auto mb-2 text-destructive" />
            <p className="text-xl font-bold">₹{balance.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Balance Due</p>
          </div>
        </motion.div>

        </div>
        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Tabs defaultValue="attendance" className="space-y-4">
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="attendance">Attendance</TabsTrigger>
              <TabsTrigger value="fees">Fees</TabsTrigger>
              <TabsTrigger value="exams">{t('nav_exams')}</TabsTrigger>
              <TabsTrigger value="info">Info</TabsTrigger>
            </TabsList>

            <TabsContent value="attendance" className="glass rounded-xl p-4">
              <AttendanceCalendar attendanceRecords={attendance} />
            </TabsContent>

            <TabsContent value="fees" className="space-y-4">
              {balance > 0 && (
                <Button size="lg" className="w-full" onClick={() => navigate(`/fees?student=${encodeURIComponent(getFullName(student.personal_info))}`)}>
                  {t('take_fee')}
                </Button>
              )}
              {fees.length === 0 ? (
                <div className="glass rounded-xl p-8 text-center">
                  <IndianRupee className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">No fees assigned</p>
                </div>
              ) : (
                fees.map((fee) => (
                  <div key={fee.id} className="glass rounded-xl p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-semibold">{fee.fee_type?.name || 'Fee'}</h4>
                        <p className="text-sm text-muted-foreground">
                          Due: {format(new Date(fee.due_date), 'dd MMM yyyy')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">₹{Number(fee.amount).toLocaleString()}</p>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          fee.status === 'paid' ? 'bg-success/10 text-success' :
                          fee.status === 'overdue' ? 'bg-destructive/10 text-destructive' :
                          'bg-warning/10 text-warning'
                        }`}>
                          {fee.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </TabsContent>

            <TabsContent value="exams" className="space-y-2">
              {!exams.length && <p className="rounded-tile bg-card p-6 text-center text-[15px]">{t('no_exam_student')}</p>}
              {exams.map((x) => (
                <Link key={x.id} to={`/exams?step=${x.step}&student=${encodeURIComponent(getFullName(student.personal_info))}`} className="flex items-center gap-3 rounded-tile bg-card p-4">
                  <span className="min-w-0 flex-1"><span className="block text-base font-semibold">{x.course}</span><span className="block text-sm text-muted-foreground">{x.exam_date ? dateText(x.exam_date, lang) : t('no_exam_date')}</span></span>
                  <span className="text-right text-sm font-semibold">{x.given_on ? t('given_on_date', { date: dateText(x.given_on, lang) }) : x.received_on ? t('ready_to_give') : [t(`result_${x.result}`), x.marks].filter(Boolean).join(', ')}</span>
                </Link>
              ))}
              {!exams.length && <Button size="lg" className="w-full" onClick={() => navigate('/exams')}>{t('nav_exams')}</Button>}
            </TabsContent>

            <TabsContent value="info" className="glass rounded-xl p-4 space-y-4">
              <div>
                <h4 className="font-semibold mb-3">Contact Information</h4>
                <div className="space-y-2">
                  <div className="flex items-center gap-3 text-sm">
                    <Phone className="w-4 h-4 text-muted-foreground" />
                    <span>{student.contact_info.mobile || 'Not provided'}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <span>{student.contact_info.email || 'Not provided'}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    <span>{getAddress(student.contact_info)}</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <h4 className="font-semibold mb-3">Family Information</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Father or guardian</span>
                    <span>{student.family_info.father_name || 'Not given'}</span>
                  </div>
                  {student.family_info.father_occupation && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Father's Occupation</span>
                      <span>{student.family_info.father_occupation}</span>
                    </div>
                  )}
                  {student.family_info.mother_name && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Mother's Name</span>
                      <span>{student.family_info.mother_name}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <h4 className="font-semibold mb-3">Personal Details</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Date of Birth</span>
                    <span>{student.personal_info.dob ? format(new Date(student.personal_info.dob), 'dd MMM yyyy') : 'Not given'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Gender</span>
                    <span className="capitalize">{student.personal_info.gender || 'Not given'}</span>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </motion.div>
        </div>
      </main>

      <BottomNav />
    </div>
  );
};

export default StudentProfile;
