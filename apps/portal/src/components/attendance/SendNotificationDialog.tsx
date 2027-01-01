import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@shared/components/ui/dialog';
import { Button } from '@shared/components/ui/button';
import { Textarea } from '@shared/components/ui/textarea';
import { Label } from '@shared/components/ui/label';
import { Checkbox } from '@shared/components/ui/checkbox';
import { Bell, Loader2, MessageSquare, Mail, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@shared/integrations/supabase/client';
import type { Student, Attendance, PersonalInfo, ContactInfo } from '@/types/database';

interface SendNotificationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  absentStudents: (Attendance & { student?: Student })[];
  organizationId: string;
  date: string;
}

export const SendNotificationDialog = ({
  open,
  onOpenChange,
  absentStudents,
  organizationId,
  date,
}: SendNotificationDialogProps) => {
  const [sending, setSending] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [message, setMessage] = useState(
    `Dear Parent/Guardian,\n\nThis is to inform you that your child was marked absent today (${date}). Please contact us if you have any questions.\n\nRegards,\nSchool Administration`
  );

  const getStudentName = (student?: Student) => {
    if (!student) return 'Unknown';
    const info = student.personal_info as unknown as PersonalInfo;
    return [info.first_name, info.last_name].filter(Boolean).join(' ');
  };

  const getParentPhone = (student?: Student) => {
    if (!student) return null;
    const contact = student.contact_info as unknown as ContactInfo;
    return contact.mobile || null;
  };

  const toggleStudent = (studentId: string) => {
    setSelectedStudents((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const selectAll = () => {
    const allIds = absentStudents.map((a) => a.student_id);
    setSelectedStudents(allIds);
  };

  const handleSendNotifications = async () => {
    if (selectedStudents.length === 0) {
      toast.error('Please select at least one student');
      return;
    }

    setSending(true);
    try {
      // Log notifications (in production, this would trigger actual SMS/email sending)
      const notifications = selectedStudents.map((studentId) => {
        const record = absentStudents.find((a) => a.student_id === studentId);
        const phone = getParentPhone(record?.student);
        
        return {
          organization_id: organizationId,
          student_id: studentId,
          notification_type: 'absence_alert',
          recipient_phone: phone,
          message: message,
          status: 'pending',
        };
      });

      const { error } = await supabase.from('notification_logs').insert(notifications);

      if (error) throw error;

      toast.success(`Notifications queued for ${selectedStudents.length} student(s)`, {
        description: 'SMS notifications will be sent shortly.',
      });
      
      onOpenChange(false);
      setSelectedStudents([]);
    } catch (error) {
      console.error('Error sending notifications:', error);
      toast.error('Failed to queue notifications');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center">
              <Bell className="w-4 h-4 text-primary-foreground" />
            </div>
            Send Absence Notifications
          </DialogTitle>
          <DialogDescription>
            Notify parents about their child's absence on {date}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Student Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Select Students ({selectedStudents.length} selected)</Label>
              <Button type="button" variant="ghost" size="sm" onClick={selectAll}>
                Select All
              </Button>
            </div>
            
            <div className="max-h-48 overflow-y-auto border rounded-lg divide-y">
              {absentStudents.map((record) => {
                const phone = getParentPhone(record.student);
                return (
                  <div
                    key={record.student_id}
                    className="flex items-center gap-3 p-3 hover:bg-muted/50"
                  >
                    <Checkbox
                      checked={selectedStudents.includes(record.student_id)}
                      onCheckedChange={() => toggleStudent(record.student_id)}
                    />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{getStudentName(record.student)}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Phone className="w-3 h-3" />
                        <span>{phone || 'No phone'}</span>
                      </div>
                    </div>
                    <span className="text-xs px-2 py-1 rounded-full bg-destructive/10 text-destructive">
                      {record.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Message */}
          <div className="space-y-2">
            <Label>Message</Label>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              placeholder="Enter notification message..."
            />
          </div>

          {/* Info */}
          <div className="bg-muted/50 rounded-lg p-3 text-sm text-muted-foreground">
            <p className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              Notifications will be sent via SMS to parent phone numbers
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSendNotifications}
              disabled={sending || selectedStudents.length === 0}
              className="flex-1 gradient-bg"
            >
              {sending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Send Notifications
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
