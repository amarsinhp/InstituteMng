import { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, formatDistanceToNow } from 'date-fns';
import { UserPlus, Phone, MessageCircle, Search, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';

interface Student {
  id: string;
  name: string;
  photo_url?: string | null;
  mobile?: string;
  enrollment_date: string;
  group_name?: string;
}

interface RecentActivityTimelineProps {
  students: Student[];
  isLoading?: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onCall?: (phone: string) => void;
  onWhatsApp?: (phone: string) => void;
}

export const RecentActivityTimeline = memo(function RecentActivityTimeline({
  students,
  isLoading,
  searchQuery,
  onSearchChange,
  onCall,
  onWhatsApp,
}: RecentActivityTimelineProps) {
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (isLoading) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass rounded-xl p-6"
      >
        <Skeleton className="h-6 w-40 mb-4" />
        <Skeleton className="h-10 w-full mb-4" />
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex gap-4">
              <Skeleton className="w-10 h-10 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-4 w-32 mb-2" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6 }}
      className="glass rounded-xl p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-primary" />
          <h3 className="font-semibold">Recent Enrollments</h3>
        </div>
        <span className="text-sm text-muted-foreground">{students.length} students</span>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search students..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Timeline */}
      <ScrollArea className="h-[400px] pr-4">
        {students.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <UserPlus className="w-12 h-12 text-muted-foreground/50 mb-4" />
            <p className="text-muted-foreground">No recent enrollments</p>
            <p className="text-sm text-muted-foreground/70">
              New students will appear here
            </p>
          </div>
        ) : (
          <AnimatePresence>
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-border" />

              {students.map((student, index) => (
                <motion.div
                  key={student.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="relative flex gap-4 pb-6 last:pb-0"
                >
                  {/* Timeline dot */}
                  <div className="relative z-10 flex-shrink-0">
                    <Avatar className="w-10 h-10 border-2 border-background">
                      <AvatarImage src={student.photo_url || undefined} />
                      <AvatarFallback className="bg-primary/10 text-primary text-sm">
                        {getInitials(student.name)}
                      </AvatarFallback>
                    </Avatar>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{student.name}</p>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <span>Enrolled {formatDistanceToNow(new Date(student.enrollment_date), { addSuffix: true })}</span>
                          {student.group_name && (
                            <>
                              <span>•</span>
                              <span className="text-primary">{student.group_name}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Quick actions */}
                      {student.mobile && (
                        <div className="flex gap-1 flex-shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onCall?.(student.mobile!)}
                          >
                            <Phone className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-success"
                            onClick={() => onWhatsApp?.(student.mobile!)}
                          >
                            <MessageCircle className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground mt-1">
                      {format(new Date(student.enrollment_date), 'PPP')}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </AnimatePresence>
        )}
      </ScrollArea>
    </motion.div>
  );
});
