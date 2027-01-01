import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@shared/components/ui/dialog";
import { Button } from "@shared/components/ui/button";
import { Badge } from "@shared/components/ui/badge";
import { Progress } from "@shared/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@shared/components/ui/select";
import { ScrollArea } from "@shared/components/ui/scroll-area";
import { Calendar, Download, User, TrendingUp, TrendingDown, BarChart3 } from "lucide-react";
import { Attendance, Student, PersonalInfo, Group } from "@/types/database";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isWeekend, subMonths } from "date-fns";

interface AttendanceReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  attendance: Attendance[];
  students: Student[];
  groups: Group[];
}

export function AttendanceReportDialog({
  open,
  onOpenChange,
  attendance,
  students,
  groups,
}: AttendanceReportDialogProps) {
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [selectedGroup, setSelectedGroup] = useState<string>('all');

  const monthOptions = useMemo(() => {
    const months = [];
    for (let i = 0; i < 6; i++) {
      months.push(subMonths(new Date(), i));
    }
    return months;
  }, []);

  const filteredStudents = useMemo(() => {
    if (selectedGroup === 'all') return students;
    return students.filter(s => s.group_id === selectedGroup);
  }, [students, selectedGroup]);

  const monthDays = useMemo(() => {
    const start = startOfMonth(selectedMonth);
    const end = endOfMonth(selectedMonth);
    return eachDayOfInterval({ start, end }).filter(day => !isWeekend(day));
  }, [selectedMonth]);

  const studentStats = useMemo(() => {
    return filteredStudents.map(student => {
      const info = student.personal_info as unknown as PersonalInfo;
      const studentAttendance = attendance.filter(
        a => a.student_id === student.id &&
        new Date(a.date) >= startOfMonth(selectedMonth) &&
        new Date(a.date) <= endOfMonth(selectedMonth)
      );

      const present = studentAttendance.filter(a => a.status === 'present').length;
      const absent = studentAttendance.filter(a => a.status === 'absent').length;
      const late = studentAttendance.filter(a => a.status === 'late').length;
      const halfDay = studentAttendance.filter(a => a.status === 'half_day').length;
      const leave = studentAttendance.filter(a => a.status === 'leave').length;
      
      const totalMarked = studentAttendance.length;
      const workingDays = monthDays.length;
      const attendanceRate = workingDays > 0 
        ? Math.round(((present + late + halfDay * 0.5) / workingDays) * 100) 
        : 0;

      return {
        id: student.id,
        name: `${info.first_name} ${info.last_name}`,
        group: groups.find(g => g.id === student.group_id)?.name || 'No Group',
        present,
        absent,
        late,
        halfDay,
        leave,
        totalMarked,
        workingDays,
        attendanceRate,
      };
    }).sort((a, b) => b.attendanceRate - a.attendanceRate);
  }, [filteredStudents, attendance, selectedMonth, monthDays, groups]);

  const overallStats = useMemo(() => {
    const total = studentStats.reduce((acc, s) => ({
      present: acc.present + s.present,
      absent: acc.absent + s.absent,
      late: acc.late + s.late,
      halfDay: acc.halfDay + s.halfDay,
      leave: acc.leave + s.leave,
    }), { present: 0, absent: 0, late: 0, halfDay: 0, leave: 0 });

    const avgRate = studentStats.length > 0
      ? Math.round(studentStats.reduce((sum, s) => sum + s.attendanceRate, 0) / studentStats.length)
      : 0;

    return { ...total, avgRate };
  }, [studentStats]);

  const downloadReport = () => {
    const headers = ['Student Name', 'Group', 'Present', 'Absent', 'Late', 'Half Day', 'Leave', 'Attendance Rate'];
    const rows = studentStats.map(s => [
      s.name,
      s.group,
      s.present,
      s.absent,
      s.late,
      s.halfDay,
      s.leave,
      `${s.attendanceRate}%`
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-report-${format(selectedMonth, 'MMM-yyyy')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] bg-card border-border/50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-primary" />
            Attendance Report
          </DialogTitle>
        </DialogHeader>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <Select
            value={format(selectedMonth, 'yyyy-MM')}
            onValueChange={(v) => setSelectedMonth(new Date(v + '-01'))}
          >
            <SelectTrigger className="w-40">
              <Calendar className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {monthOptions.map((month) => (
                <SelectItem key={format(month, 'yyyy-MM')} value={format(month, 'yyyy-MM')}>
                  {format(month, 'MMMM yyyy')}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedGroup} onValueChange={setSelectedGroup}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="All Groups" />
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

          <Button variant="outline" className="ml-auto" onClick={downloadReport}>
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
            <p className="text-xs text-green-400">Present</p>
            <p className="text-xl font-bold text-green-400">{overallStats.present}</p>
          </div>
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <p className="text-xs text-red-400">Absent</p>
            <p className="text-xl font-bold text-red-400">{overallStats.absent}</p>
          </div>
          <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
            <p className="text-xs text-yellow-400">Late</p>
            <p className="text-xl font-bold text-yellow-400">{overallStats.late}</p>
          </div>
          <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
            <p className="text-xs text-primary">Avg Rate</p>
            <p className="text-xl font-bold text-primary">{overallStats.avgRate}%</p>
          </div>
        </div>

        {/* Student List */}
        <ScrollArea className="h-[300px]">
          <div className="space-y-2">
            {studentStats.map((student) => (
              <div
                key={student.id}
                className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 border border-border/30"
              >
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5 text-primary" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{student.name}</p>
                    {student.attendanceRate >= 90 ? (
                      <TrendingUp className="w-4 h-4 text-green-400 shrink-0" />
                    ) : student.attendanceRate < 75 ? (
                      <TrendingDown className="w-4 h-4 text-red-400 shrink-0" />
                    ) : null}
                  </div>
                  <p className="text-xs text-muted-foreground">{student.group}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-24">
                    <Progress value={student.attendanceRate} className="h-2" />
                  </div>
                  <Badge
                    variant={
                      student.attendanceRate >= 90 ? "default" :
                      student.attendanceRate >= 75 ? "secondary" : "destructive"
                    }
                    className="w-14 justify-center"
                  >
                    {student.attendanceRate}%
                  </Badge>
                </div>
              </div>
            ))}

            {studentStats.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                No students found
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
