import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, CheckCircle, XCircle, Clock, AlertCircle } from 'lucide-react';
import { Button } from '@shared/components/ui/button';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths } from 'date-fns';
import type { Attendance, AttendanceStatus } from '@/types/database';

interface AttendanceCalendarProps {
  attendanceRecords: Attendance[];
}

const STATUS_STYLES: Record<AttendanceStatus, { bg: string; icon: React.ReactNode }> = {
  present: { bg: 'bg-success', icon: <CheckCircle className="w-3 h-3" /> },
  absent: { bg: 'bg-destructive', icon: <XCircle className="w-3 h-3" /> },
  late: { bg: 'bg-warning', icon: <Clock className="w-3 h-3" /> },
  half_day: { bg: 'bg-warning/70', icon: <AlertCircle className="w-3 h-3" /> },
  holiday: { bg: 'bg-muted', icon: null },
  leave: { bg: 'bg-primary/50', icon: null },
};

export const AttendanceCalendar = ({ attendanceRecords }: AttendanceCalendarProps) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const attendanceMap = useMemo(() => {
    const map = new Map<string, Attendance>();
    attendanceRecords.forEach((record) => {
      map.set(record.date, record);
    });
    return map;
  }, [attendanceRecords]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Get day of week of the first day (0 = Sunday)
  const startDay = monthStart.getDay();

  const stats = useMemo(() => {
    const monthRecords = attendanceRecords.filter((r) => {
      const date = new Date(r.date);
      return isSameMonth(date, currentMonth);
    });

    return {
      present: monthRecords.filter((r) => r.status === 'present').length,
      absent: monthRecords.filter((r) => r.status === 'absent').length,
      late: monthRecords.filter((r) => r.status === 'late').length,
      total: monthRecords.length,
    };
  }, [attendanceRecords, currentMonth]);

  const attendancePercentage = stats.total > 0 
    ? Math.round(((stats.present + stats.late) / stats.total) * 100)
    : 0;

  return (
    <div className="space-y-4">
      {/* Month Navigation */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <h3 className="font-semibold">{format(currentMonth, 'MMMM yyyy')}</h3>
        <Button variant="ghost" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-2 text-center">
        <div className="p-2 rounded-lg bg-success/10">
          <p className="text-lg font-bold text-success">{stats.present}</p>
          <p className="text-xs text-muted-foreground">Present</p>
        </div>
        <div className="p-2 rounded-lg bg-destructive/10">
          <p className="text-lg font-bold text-destructive">{stats.absent}</p>
          <p className="text-xs text-muted-foreground">Absent</p>
        </div>
        <div className="p-2 rounded-lg bg-warning/10">
          <p className="text-lg font-bold text-warning">{stats.late}</p>
          <p className="text-xs text-muted-foreground">Late</p>
        </div>
        <div className="p-2 rounded-lg bg-primary/10">
          <p className="text-lg font-bold text-primary">{attendancePercentage}%</p>
          <p className="text-xs text-muted-foreground">Rate</p>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1">
        {/* Day headers */}
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <div key={day} className="text-center text-xs font-medium text-muted-foreground py-2">
            {day}
          </div>
        ))}

        {/* Empty cells before first day */}
        {Array.from({ length: startDay }).map((_, i) => (
          <div key={`empty-${i}`} className="aspect-square" />
        ))}

        {/* Days */}
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const attendance = attendanceMap.get(dateStr);
          const isToday = isSameDay(day, new Date());

          return (
            <motion.div
              key={dateStr}
              whileHover={{ scale: 1.1 }}
              className={`
                aspect-square flex flex-col items-center justify-center rounded-lg text-sm cursor-pointer
                ${isToday ? 'ring-2 ring-primary' : ''}
                ${attendance ? STATUS_STYLES[attendance.status as AttendanceStatus].bg + ' text-white' : 'hover:bg-muted'}
              `}
              title={attendance ? `${attendance.status}${attendance.notes ? `: ${attendance.notes}` : ''}` : undefined}
            >
              <span className="font-medium">{format(day, 'd')}</span>
              {attendance && STATUS_STYLES[attendance.status as AttendanceStatus].icon}
            </motion.div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 justify-center text-xs">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-success" />
          <span>Present</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-destructive" />
          <span>Absent</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-warning" />
          <span>Late</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-primary/50" />
          <span>Leave</span>
        </div>
      </div>
    </div>
  );
};
