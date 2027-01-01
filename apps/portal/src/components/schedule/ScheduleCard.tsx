import { motion } from 'framer-motion';
import { Clock, MapPin, User, Pencil, Trash2, MoreVertical } from 'lucide-react';
import { Button } from '@shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@shared/components/ui/dropdown-menu';
import type { Schedule, Group } from '@/types/database';

interface ScheduleCardProps {
  schedule: Schedule;
  groups: Group[];
  onEdit: (schedule: Schedule) => void;
  onDelete: (schedule: Schedule) => void;
}

export const ScheduleCard = ({ schedule, groups, onEdit, onDelete }: ScheduleCardProps) => {
  const getGroupName = (groupId: string | null) => {
    const group = groups.find((g) => g.id === groupId);
    return group?.name || 'All Groups';
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-xl p-4 border-l-4 border-primary"
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <h4 className="font-semibold text-foreground">{schedule.title}</h4>
          {schedule.subject && (
            <p className="text-sm text-primary font-medium">{schedule.subject}</p>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(schedule)}>
              <Pencil className="w-4 h-4 mr-2" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDelete(schedule)} className="text-destructive">
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="w-4 h-4" />
          <span>{formatTime(schedule.start_time)} - {formatTime(schedule.end_time)}</span>
        </div>
        
        {schedule.teacher_name && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <User className="w-4 h-4" />
            <span>{schedule.teacher_name}</span>
          </div>
        )}

        {schedule.location && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="w-4 h-4" />
            <span>{schedule.location}</span>
          </div>
        )}
      </div>

      <div className="mt-3 pt-3 border-t border-border">
        <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
          {getGroupName(schedule.group_id)}
        </span>
      </div>
    </motion.div>
  );
};
