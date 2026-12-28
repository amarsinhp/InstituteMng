import { useState, useEffect } from 'react';
import { MessageCircle, Users, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Student {
  id: string;
  personal_info: {
    first_name?: string;
    last_name?: string;
  };
  contact_info: {
    mobile?: string;
  };
}

interface MessageTemplate {
  id: string;
  name: string;
  content: string;
  template_type: string;
}

interface BulkMessageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: Student[];
  organizationId: string;
  organizationName?: string;
}

export const BulkMessageDialog = ({
  open,
  onOpenChange,
  students,
  organizationId,
  organizationName = '',
}: BulkMessageDialogProps) => {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [customMessage, setCustomMessage] = useState('');
  const [selectedStudents, setSelectedStudents] = useState<Set<string>>(new Set());
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (open && organizationId) {
      loadTemplates();
      setSelectedStudents(new Set(students.map((s) => s.id)));
    }
  }, [open, organizationId]);

  const loadTemplates = async () => {
    const { data } = await supabase
      .from('message_templates')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('is_active', true)
      .eq('template_type', 'whatsapp');

    if (data) {
      setTemplates(data as MessageTemplate[]);
    }
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplate(templateId);
    const template = templates.find((t) => t.id === templateId);
    if (template) {
      setCustomMessage(template.content);
    }
  };

  const toggleStudent = (studentId: string) => {
    const newSelected = new Set(selectedStudents);
    if (newSelected.has(studentId)) {
      newSelected.delete(studentId);
    } else {
      newSelected.add(studentId);
    }
    setSelectedStudents(newSelected);
  };

  const toggleAll = () => {
    if (selectedStudents.size === students.length) {
      setSelectedStudents(new Set());
    } else {
      setSelectedStudents(new Set(students.map((s) => s.id)));
    }
  };

  const formatPhone = (phone: string | undefined) => {
    if (!phone) return '';
    const cleaned = phone.replace(/\D/g, '');
    return cleaned.startsWith('91') ? cleaned : `91${cleaned}`;
  };

  const getStudentName = (student: Student) => {
    return `${student.personal_info.first_name || ''} ${student.personal_info.last_name || ''}`.trim();
  };

  const handleSendBulk = async () => {
    if (selectedStudents.size === 0) {
      toast.error('Please select at least one student');
      return;
    }

    if (!customMessage.trim()) {
      toast.error('Please enter a message');
      return;
    }

    setIsSending(true);

    const selectedList = students.filter((s) => selectedStudents.has(s.id));
    let successCount = 0;

    for (const student of selectedList) {
      const phone = formatPhone(student.contact_info.mobile);
      if (!phone) continue;

      const personalizedMessage = customMessage
        .replace(/\{\{student_name\}\}/g, getStudentName(student))
        .replace(/\{\{organization_name\}\}/g, organizationName);

      // Log the communication
      if (user) {
        await supabase.from('communication_logs').insert({
          organization_id: organizationId,
          student_id: student.id,
          user_id: user.id,
          communication_type: 'whatsapp',
          recipient_phone: student.contact_info.mobile,
          message_template: personalizedMessage,
        });
      }

      // Open WhatsApp for first student, just log for others
      if (successCount === 0) {
        const encodedMessage = encodeURIComponent(personalizedMessage);
        window.open(`https://wa.me/${phone}?text=${encodedMessage}`, '_blank');
      }

      successCount++;
    }

    toast.success(`Communication logged for ${successCount} students`);
    setIsSending(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Bulk Message
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Student Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium">Select Students</label>
              <Button variant="ghost" size="sm" onClick={toggleAll}>
                {selectedStudents.size === students.length ? 'Deselect All' : 'Select All'}
              </Button>
            </div>
            <ScrollArea className="h-40 rounded-lg border p-2">
              <div className="space-y-2">
                {students.map((student) => {
                  const hasPhone = !!student.contact_info.mobile;
                  return (
                    <div
                      key={student.id}
                      className={`flex items-center gap-2 p-2 rounded-lg ${
                        !hasPhone ? 'opacity-50' : 'hover:bg-muted/50'
                      }`}
                    >
                      <Checkbox
                        checked={selectedStudents.has(student.id)}
                        onCheckedChange={() => toggleStudent(student.id)}
                        disabled={!hasPhone}
                      />
                      <span className="text-sm flex-1">{getStudentName(student)}</span>
                      {!hasPhone && (
                        <span className="text-xs text-muted-foreground">No phone</span>
                      )}
                      {selectedStudents.has(student.id) && hasPhone && (
                        <CheckCircle2 className="w-4 h-4 text-green-500" />
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
            <p className="text-xs text-muted-foreground mt-1">
              {selectedStudents.size} of {students.length} selected
            </p>
          </div>

          {/* Template Selection */}
          <div>
            <label className="text-sm font-medium mb-2 block">Message Template</label>
            <Select value={selectedTemplate} onValueChange={handleTemplateSelect}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a template" />
              </SelectTrigger>
              <SelectContent>
                {templates.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Message */}
          <div>
            <label className="text-sm font-medium mb-2 block">Message</label>
            <Textarea
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              placeholder="Type your message... Use {{student_name}} for personalization"
              rows={4}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Variables: {'{{student_name}}'}, {'{{organization_name}}'}
            </p>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSendBulk}
              disabled={isSending || selectedStudents.size === 0}
              className="gap-2 bg-green-600 hover:bg-green-700"
            >
              <MessageCircle className="w-4 h-4" />
              {isSending ? 'Sending...' : `Send to ${selectedStudents.size} Students`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
