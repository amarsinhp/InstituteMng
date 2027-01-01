import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@shared/components/ui/sheet";
import { Button } from "@shared/components/ui/button";
import { Badge } from "@shared/components/ui/badge";
import { Checkbox } from "@shared/components/ui/checkbox";
import { Input } from "@shared/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@shared/components/ui/select";
import { ScrollArea } from "@shared/components/ui/scroll-area";
import { Loader2, Check, X, Clock, User } from "lucide-react";
import { Student, PersonalInfo, AttendanceStatus, Attendance } from "@/types/database";
import { format } from "date-fns";

interface BulkAttendanceSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: Student[];
  existingAttendance: Attendance[];
  selectedDate: Date;
  onSubmit: (data: { student_id: string; status: AttendanceStatus; check_in_time?: string }[]) => Promise<void>;
  getGroupName: (groupId: string | null) => string;
}

type StudentAttendance = {
  student_id: string;
  status: AttendanceStatus;
  check_in_time: string;
  selected: boolean;
};

export function BulkAttendanceSheet({
  open,
  onOpenChange,
  students,
  existingAttendance,
  selectedDate,
  onSubmit,
  getGroupName,
}: BulkAttendanceSheetProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<AttendanceStatus>('present');
  const [bulkCheckIn, setBulkCheckIn] = useState('09:00');
  
  const [attendanceData, setAttendanceData] = useState<StudentAttendance[]>(() => 
    students.map(student => {
      const existing = existingAttendance.find(a => a.student_id === student.id);
      return {
        student_id: student.id,
        status: existing?.status || 'present',
        check_in_time: existing?.check_in_time || '09:00',
        selected: !existing,
      };
    })
  );

  const handleSelectAll = (checked: boolean) => {
    setAttendanceData(prev => 
      prev.map(item => ({
        ...item,
        selected: existingAttendance.find(a => a.student_id === item.student_id) ? false : checked,
      }))
    );
  };

  const handleSelectOne = (studentId: string, checked: boolean) => {
    setAttendanceData(prev =>
      prev.map(item =>
        item.student_id === studentId ? { ...item, selected: checked } : item
      )
    );
  };

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setAttendanceData(prev =>
      prev.map(item =>
        item.student_id === studentId ? { ...item, status } : item
      )
    );
  };

  const handleTimeChange = (studentId: string, time: string) => {
    setAttendanceData(prev =>
      prev.map(item =>
        item.student_id === studentId ? { ...item, check_in_time: time } : item
      )
    );
  };

  const applyBulkSettings = () => {
    setAttendanceData(prev =>
      prev.map(item => 
        item.selected ? { ...item, status: bulkStatus, check_in_time: bulkCheckIn } : item
      )
    );
  };

  const handleSubmit = async () => {
    const selectedData = attendanceData
      .filter(item => item.selected)
      .map(({ student_id, status, check_in_time }) => ({
        student_id,
        status,
        check_in_time: status === 'present' || status === 'late' ? check_in_time : undefined,
      }));

    if (selectedData.length === 0) return;

    setIsSubmitting(true);
    try {
      await onSubmit(selectedData);
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedCount = attendanceData.filter(a => a.selected).length;
  const availableForSelection = attendanceData.filter(
    a => !existingAttendance.find(e => e.student_id === a.student_id)
  ).length;

  const getStudentName = (student: Student) => {
    const info = student.personal_info as unknown as PersonalInfo;
    return `${info.first_name} ${info.last_name}`;
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[85vh] bg-card">
        <SheetHeader className="pb-4">
          <SheetTitle className="flex items-center justify-between">
            <span>Mark Attendance - {format(selectedDate, 'EEEE, MMM d, yyyy')}</span>
            <Badge variant="secondary">{selectedCount} selected</Badge>
          </SheetTitle>
        </SheetHeader>

        {/* Bulk Actions */}
        <div className="flex flex-wrap items-center gap-3 p-4 bg-muted/50 rounded-lg mb-4">
          <Select value={bulkStatus} onValueChange={(v) => setBulkStatus(v as AttendanceStatus)}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="present">Present</SelectItem>
              <SelectItem value="absent">Absent</SelectItem>
              <SelectItem value="late">Late</SelectItem>
              <SelectItem value="half_day">Half Day</SelectItem>
              <SelectItem value="leave">Leave</SelectItem>
            </SelectContent>
          </Select>
          <Input
            type="time"
            value={bulkCheckIn}
            onChange={(e) => setBulkCheckIn(e.target.value)}
            className="w-32"
          />
          <Button variant="secondary" size="sm" onClick={applyBulkSettings}>
            Apply to Selected
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Checkbox
              checked={selectedCount === availableForSelection && availableForSelection > 0}
              onCheckedChange={(checked) => handleSelectAll(!!checked)}
            />
            <span className="text-sm text-muted-foreground">Select All</span>
          </div>
        </div>

        {/* Student List */}
        <ScrollArea className="h-[calc(85vh-220px)]">
          <div className="space-y-2">
            {students.map((student) => {
              const data = attendanceData.find(a => a.student_id === student.id);
              const existing = existingAttendance.find(a => a.student_id === student.id);
              
              if (!data) return null;

              return (
                <div
                  key={student.id}
                  className={`flex items-center gap-4 p-3 rounded-lg border transition-all ${
                    existing 
                      ? 'bg-muted/30 border-border/30 opacity-60' 
                      : data.selected 
                        ? 'bg-primary/10 border-primary/30' 
                        : 'bg-card border-border/50'
                  }`}
                >
                  <Checkbox
                    checked={data.selected}
                    onCheckedChange={(checked) => handleSelectOne(student.id, !!checked)}
                    disabled={!!existing}
                  />
                  
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0">
                      <User className="w-4 h-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">{getStudentName(student)}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {getGroupName(student.group_id)}
                      </p>
                    </div>
                  </div>

                  {existing ? (
                    <Badge variant="outline" className="shrink-0">
                      Already marked
                    </Badge>
                  ) : (
                    <>
                      <Select
                        value={data.status}
                        onValueChange={(v) => handleStatusChange(student.id, v as AttendanceStatus)}
                      >
                        <SelectTrigger className="w-28 shrink-0">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="present">Present</SelectItem>
                          <SelectItem value="absent">Absent</SelectItem>
                          <SelectItem value="late">Late</SelectItem>
                          <SelectItem value="half_day">Half Day</SelectItem>
                          <SelectItem value="leave">Leave</SelectItem>
                        </SelectContent>
                      </Select>

                      <Input
                        type="time"
                        value={data.check_in_time}
                        onChange={(e) => handleTimeChange(student.id, e.target.value)}
                        className="w-28 shrink-0"
                        disabled={data.status === 'absent' || data.status === 'leave'}
                      />
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>

        {/* Actions */}
        <div className="flex gap-3 pt-4 border-t">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={handleSubmit}
            disabled={isSubmitting || selectedCount === 0}
          >
            {isSubmitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Mark {selectedCount} Students
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
