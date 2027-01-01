import { Clock, User, LogIn, LogOut, MoreVertical, Edit2 } from "lucide-react";
import { Card, CardContent } from "@shared/components/ui/card";
import { Badge } from "@shared/components/ui/badge";
import { Button } from "@shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@shared/components/ui/dropdown-menu";
import { Attendance, AttendanceStatus, PersonalInfo } from "@/types/database";
import { format } from "date-fns";

interface AttendanceCardProps {
  attendance: Attendance;
  studentName: string;
  groupName?: string;
  onEdit: (attendance: Attendance) => void;
}

const statusConfig: Record<AttendanceStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className: string }> = {
  present: { label: "Present", variant: "default", className: "bg-green-500/20 text-green-400 border-green-500/30" },
  absent: { label: "Absent", variant: "destructive", className: "bg-red-500/20 text-red-400 border-red-500/30" },
  late: { label: "Late", variant: "secondary", className: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30" },
  half_day: { label: "Half Day", variant: "outline", className: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
  holiday: { label: "Holiday", variant: "secondary", className: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  leave: { label: "Leave", variant: "outline", className: "bg-purple-500/20 text-purple-400 border-purple-500/30" },
};

export function AttendanceCard({ attendance, studentName, groupName, onEdit }: AttendanceCardProps) {
  const config = statusConfig[attendance.status];

  return (
    <Card className="bg-card/50 backdrop-blur-sm border-border/50 hover:border-primary/30 transition-all duration-300">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h4 className="font-medium text-foreground">{studentName}</h4>
              {groupName && (
                <p className="text-sm text-muted-foreground">{groupName}</p>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Badge variant={config.variant} className={config.className}>
              {config.label}
            </Badge>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit(attendance)}>
                  <Edit2 className="w-4 h-4 mr-2" />
                  Edit
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
          {attendance.check_in_time && (
            <div className="flex items-center gap-1">
              <LogIn className="w-4 h-4 text-green-400" />
              <span>{attendance.check_in_time}</span>
            </div>
          )}
          {attendance.check_out_time && (
            <div className="flex items-center gap-1">
              <LogOut className="w-4 h-4 text-orange-400" />
              <span>{attendance.check_out_time}</span>
            </div>
          )}
          {!attendance.check_in_time && !attendance.check_out_time && (
            <span className="text-muted-foreground/50">No time recorded</span>
          )}
        </div>

        {attendance.notes && (
          <p className="mt-2 text-sm text-muted-foreground italic">
            "{attendance.notes}"
          </p>
        )}
      </CardContent>
    </Card>
  );
}
