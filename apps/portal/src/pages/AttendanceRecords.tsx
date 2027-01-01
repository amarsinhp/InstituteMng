import { BottomNav } from '@/components/layout/BottomNav';
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@shared/integrations/supabase/client";
import { useAuth } from "@shared/hooks/useAuth";
import { toast } from "sonner";
import { format, startOfDay, endOfDay, subDays, addDays } from "date-fns";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  BarChart3,
  Search,
  Filter,
  Plus,
  Bell,
} from "lucide-react";
import { Button } from "@shared/components/ui/button";
import { Input } from "@shared/components/ui/input";
import { Badge } from "@shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@shared/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@shared/components/ui/select";
import { Skeleton } from "@shared/components/ui/skeleton";
import { AttendanceCard } from "@/components/attendance/AttendanceCard";
import { MarkAttendanceDialog } from "@/components/attendance/MarkAttendanceDialog";
import { BulkAttendanceSheet } from "@/components/attendance/BulkAttendanceSheet";
import { AttendanceReportDialog } from "@/components/attendance/AttendanceReportDialog";
import { SendNotificationDialog } from "@/components/attendance/SendNotificationDialog";
import { Attendance, Student, Group, PersonalInfo, AttendanceStatus } from "@/types/database";

function PageLoader() {
  return (
    <div className="min-h-screen bg-background p-4 space-y-6">
      <Skeleton className="h-10 w-48" />
      <div className="grid grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    </div>
  );
}

export default function AttendancePage() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [allAttendance, setAllAttendance] = useState<Attendance[]>([]);

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");

  const [markDialogOpen, setMarkDialogOpen] = useState(false);
  const [bulkSheetOpen, setBulkSheetOpen] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [notificationDialogOpen, setNotificationDialogOpen] = useState(false);
  const [editingAttendance, setEditingAttendance] = useState<Attendance | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  useEffect(() => {
    if (organizationId) {
      fetchAttendance();
    }
  }, [organizationId, selectedDate]);

  const fetchData = async () => {
    try {
      // Get profile with organization
      const { data: profile } = await supabase
        .from("profiles")
        .select("organization_id")
        .eq("id", user!.id)
        .single();

      if (!profile?.organization_id) {
        setLoading(false);
        return;
      }

      setOrganizationId(profile.organization_id);

      // Fetch students and groups in parallel
      const [studentsRes, groupsRes, allAttendanceRes] = await Promise.all([
        supabase
          .from("students")
          .select("*")
          .eq("organization_id", profile.organization_id)
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        supabase
          .from("groups")
          .select("*")
          .eq("organization_id", profile.organization_id)
          .eq("is_active", true),
        supabase
          .from("attendance")
          .select("*")
          .eq("organization_id", profile.organization_id)
          .order("date", { ascending: false }),
      ]);

      if (studentsRes.data) {
        setStudents(studentsRes.data as unknown as Student[]);
      }
      if (groupsRes.data) {
        setGroups(groupsRes.data as Group[]);
      }
      if (allAttendanceRes.data) {
        setAllAttendance(allAttendanceRes.data as unknown as Attendance[]);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendance = async () => {
    try {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const { data, error } = await supabase
        .from("attendance")
        .select("*")
        .eq("organization_id", organizationId)
        .eq("date", dateStr);

      if (error) throw error;
      setAttendance((data as unknown as Attendance[]) || []);
    } catch (error) {
      console.error("Error fetching attendance:", error);
    }
  };

  const getStudentName = (student: Student) => {
    const info = student.personal_info as unknown as PersonalInfo;
    return `${info.first_name} ${info.last_name}`;
  };

  const getGroupName = (groupId: string | null) => {
    if (!groupId) return "No Group";
    return groups.find((g) => g.id === groupId)?.name || "Unknown";
  };

  const handleMarkAttendance = async (data: {
    status: AttendanceStatus;
    check_in_time?: string;
    check_out_time?: string;
    notes?: string;
  }) => {
    if (!selectedStudent || !organizationId) return;

    try {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const existing = attendance.find((a) => a.student_id === selectedStudent.id);

      if (existing || editingAttendance) {
        const { error } = await supabase
          .from("attendance")
          .update({
            status: data.status,
            check_in_time: data.check_in_time || null,
            check_out_time: data.check_out_time || null,
            notes: data.notes || null,
          })
          .eq("id", existing?.id || editingAttendance?.id);

        if (error) throw error;
        toast.success("Attendance updated");
      } else {
        const { error } = await supabase.from("attendance").insert({
          organization_id: organizationId,
          student_id: selectedStudent.id,
          group_id: selectedStudent.group_id,
          date: dateStr,
          status: data.status,
          check_in_time: data.check_in_time || null,
          check_out_time: data.check_out_time || null,
          notes: data.notes || null,
          marked_by: user?.id,
        });

        if (error) throw error;
        toast.success("Attendance marked");
      }

      fetchAttendance();
      fetchData();
      setSelectedStudent(null);
      setEditingAttendance(null);
    } catch (error: any) {
      console.error("Error marking attendance:", error);
      toast.error(error.message || "Failed to mark attendance");
    }
  };

  const handleBulkAttendance = async (
    data: { student_id: string; status: AttendanceStatus; check_in_time?: string }[]
  ) => {
    if (!organizationId) return;

    try {
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const records = data.map((item) => {
        const student = students.find((s) => s.id === item.student_id);
        return {
          organization_id: organizationId,
          student_id: item.student_id,
          group_id: student?.group_id || null,
          date: dateStr,
          status: item.status,
          check_in_time: item.check_in_time || null,
          marked_by: user?.id,
        };
      });

      const { error } = await supabase.from("attendance").insert(records);
      if (error) throw error;

      toast.success(`Attendance marked for ${data.length} students`);
      fetchAttendance();
      fetchData();
    } catch (error: any) {
      console.error("Error bulk marking attendance:", error);
      toast.error(error.message || "Failed to mark attendance");
    }
  };

  const handleEditAttendance = (att: Attendance) => {
    const student = students.find((s) => s.id === att.student_id);
    if (student) {
      setSelectedStudent(student);
      setEditingAttendance(att);
      setMarkDialogOpen(true);
    }
  };

  // Filter students with attendance for display
  const studentsWithAttendance = useMemo(() => {
    return students
      .map((student) => {
        const att = attendance.find((a) => a.student_id === student.id);
        return { student, attendance: att };
      })
      .filter(({ student, attendance }) => {
        const info = student.personal_info as unknown as PersonalInfo;
        const fullName = `${info.first_name} ${info.last_name}`.toLowerCase();
        const matchesSearch = fullName.includes(searchQuery.toLowerCase());
        const matchesGroup = selectedGroup === "all" || student.group_id === selectedGroup;
        const matchesStatus =
          selectedStatus === "all" ||
          (selectedStatus === "unmarked" && !attendance) ||
          (attendance && attendance.status === selectedStatus);

        return matchesSearch && matchesGroup && matchesStatus;
      });
  }, [students, attendance, searchQuery, selectedGroup, selectedStatus]);

  // Stats for today
  const stats = useMemo(() => {
    const present = attendance.filter((a) => a.status === "present").length;
    const absent = attendance.filter((a) => a.status === "absent").length;
    const late = attendance.filter((a) => a.status === "late").length;
    const unmarked = students.length - attendance.length;
    return { present, absent, late, unmarked };
  }, [attendance, students]);

  if (authLoading || loading) {
    return <PageLoader />;
  }

  if (!organizationId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground mb-4">
              Please register your organization first to manage attendance.
            </p>
            <Button onClick={() => navigate("/register")}>Register Organization</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50 px-4 py-3">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Attendance</h1>
          <Button onClick={() => setReportDialogOpen(true)} variant="outline" size="sm">
            <BarChart3 className="w-4 h-4 mr-2" />
            Reports
          </Button>
        </div>

        {/* Date Navigation */}
        <div className="flex items-center justify-between mt-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedDate(subDays(selectedDate, 1))}
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" />
            <span className="font-medium">{format(selectedDate, "EEEE, MMM d, yyyy")}</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedDate(addDays(selectedDate, 1))}
            disabled={format(selectedDate, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")}
          >
            <ChevronRight className="w-5 h-5" />
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-3">
          <Card className="bg-green-500/10 border-green-500/20">
            <CardContent className="p-3 text-center">
              <CheckCircle className="w-5 h-5 text-green-400 mx-auto mb-1" />
              <p className="text-xl font-bold text-green-400">{stats.present}</p>
              <p className="text-xs text-muted-foreground">Present</p>
            </CardContent>
          </Card>
          <Card className="bg-red-500/10 border-red-500/20">
            <CardContent className="p-3 text-center">
              <XCircle className="w-5 h-5 text-red-400 mx-auto mb-1" />
              <p className="text-xl font-bold text-red-400">{stats.absent}</p>
              <p className="text-xs text-muted-foreground">Absent</p>
            </CardContent>
          </Card>
          <Card className="bg-yellow-500/10 border-yellow-500/20">
            <CardContent className="p-3 text-center">
              <Clock className="w-5 h-5 text-yellow-400 mx-auto mb-1" />
              <p className="text-xl font-bold text-yellow-400">{stats.late}</p>
              <p className="text-xs text-muted-foreground">Late</p>
            </CardContent>
          </Card>
          <Card className="bg-muted/50 border-border/50">
            <CardContent className="p-3 text-center">
              <Users className="w-5 h-5 text-muted-foreground mx-auto mb-1" />
              <p className="text-xl font-bold">{stats.unmarked}</p>
              <p className="text-xs text-muted-foreground">Unmarked</p>
            </CardContent>
          </Card>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <Button onClick={() => setBulkSheetOpen(true)} className="flex-1">
            <Plus className="w-4 h-4 mr-2" />
            Mark Bulk Attendance
          </Button>
          {stats.absent > 0 && (
            <Button 
              variant="outline" 
              onClick={() => setNotificationDialogOpen(true)}
              className="gap-2"
            >
              <Bell className="w-4 h-4" />
              Notify ({stats.absent})
            </Button>
          )}
        </div>

        {/* Filters */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search students..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={selectedGroup} onValueChange={setSelectedGroup}>
            <SelectTrigger className="w-32">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Group" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Groups</SelectItem>
              {groups.map((group) => (
                <SelectItem key={group.id} value={group.id}>
                  {group.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Select value={selectedStatus} onValueChange={setSelectedStatus}>
          <SelectTrigger>
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="unmarked">Unmarked</SelectItem>
            <SelectItem value="present">Present</SelectItem>
            <SelectItem value="absent">Absent</SelectItem>
            <SelectItem value="late">Late</SelectItem>
            <SelectItem value="half_day">Half Day</SelectItem>
            <SelectItem value="leave">Leave</SelectItem>
          </SelectContent>
        </Select>

        {/* Student List */}
        <div className="space-y-3">
          {studentsWithAttendance.map(({ student, attendance: att }) => (
            <div
              key={student.id}
              onClick={() => {
                if (!att) {
                  setSelectedStudent(student);
                  setEditingAttendance(null);
                  setMarkDialogOpen(true);
                }
              }}
              className={!att ? "cursor-pointer" : ""}
            >
              {att ? (
                <AttendanceCard
                  attendance={att}
                  studentName={getStudentName(student)}
                  groupName={getGroupName(student.group_id)}
                  onEdit={handleEditAttendance}
                />
              ) : (
                <Card className="bg-card/50 backdrop-blur-sm border-dashed border-border/50 hover:border-primary/30 transition-all">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-muted/50 flex items-center justify-center">
                        <Users className="w-5 h-5 text-muted-foreground" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium">{getStudentName(student)}</h4>
                        <p className="text-sm text-muted-foreground">
                          {getGroupName(student.group_id)}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-muted-foreground">
                        Tap to mark
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          ))}

          {studentsWithAttendance.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No students found</p>
            </div>
          )}
        </div>
      </div>

      {/* Dialogs */}
      <MarkAttendanceDialog
        open={markDialogOpen}
        onOpenChange={(open) => {
          setMarkDialogOpen(open);
          if (!open) {
            setSelectedStudent(null);
            setEditingAttendance(null);
          }
        }}
        onSubmit={handleMarkAttendance}
        attendance={editingAttendance}
        studentName={selectedStudent ? getStudentName(selectedStudent) : ""}
      />

      <BulkAttendanceSheet
        open={bulkSheetOpen}
        onOpenChange={setBulkSheetOpen}
        students={students}
        existingAttendance={attendance}
        selectedDate={selectedDate}
        onSubmit={handleBulkAttendance}
        getGroupName={getGroupName}
      />

      <AttendanceReportDialog
        open={reportDialogOpen}
        onOpenChange={setReportDialogOpen}
        attendance={allAttendance}
        students={students}
        groups={groups}
      />

      <SendNotificationDialog
        open={notificationDialogOpen}
        onOpenChange={setNotificationDialogOpen}
        absentStudents={attendance
          .filter((a) => a.status === 'absent' || a.status === 'leave')
          .map((a) => ({
            ...a,
            student: students.find((s) => s.id === a.student_id),
          }))}
        organizationId={organizationId || ''}
        date={format(selectedDate, 'dd MMM yyyy')}
      />
      <BottomNav />
    </div>
  );
}
