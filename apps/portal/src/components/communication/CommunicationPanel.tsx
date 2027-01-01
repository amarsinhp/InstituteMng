import { useState } from 'react';
import { motion } from 'framer-motion';
import { Phone, MessageCircle, Send, Clock, ExternalLink } from 'lucide-react';
import { Button } from '@shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@shared/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shared/components/ui/select';
import { Textarea } from '@shared/components/ui/textarea';
import { supabase } from '@shared/integrations/supabase/client';
import { useAuth } from '@shared/hooks/useAuth';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface MessageTemplate {
  id: string;
  name: string;
  content: string;
  template_type: string;
  variables: string[];
}

interface CommunicationLog {
  id: string;
  communication_type: string;
  recipient_phone: string | null;
  notes: string | null;
  created_at: string;
}

interface CommunicationPanelProps {
  studentId: string;
  studentName: string;
  phone?: string;
  organizationId: string;
  organizationName?: string;
}

export const CommunicationPanel = ({
  studentId,
  studentName,
  phone,
  organizationId,
  organizationName = '',
}: CommunicationPanelProps) => {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [logs, setLogs] = useState<CommunicationLog[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [customMessage, setCustomMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const formatPhone = (phoneNumber: string | undefined) => {
    if (!phoneNumber) return '';
    const cleaned = phoneNumber.replace(/\D/g, '');
    return cleaned.startsWith('91') ? cleaned : `91${cleaned}`;
  };

  const formattedPhone = formatPhone(phone);

  const loadTemplatesAndLogs = async () => {
    if (!organizationId) return;

    try {
      const [templatesRes, logsRes] = await Promise.all([
        supabase
          .from('message_templates')
          .select('*')
          .eq('organization_id', organizationId)
          .eq('is_active', true)
          .in('template_type', ['whatsapp', 'telegram']),
        supabase
          .from('communication_logs')
          .select('*')
          .eq('student_id', studentId)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

      if (templatesRes.data) {
        setTemplates(templatesRes.data as MessageTemplate[]);
      }
      if (logsRes.data) {
        setLogs(logsRes.data as CommunicationLog[]);
      }
    } catch (error) {
      console.error('Error loading communication data:', error);
    }
  };

  const parseTemplateContent = (content: string) => {
    return content
      .replace(/\{\{student_name\}\}/g, studentName)
      .replace(/\{\{organization_name\}\}/g, organizationName)
      .replace(/\{\{date\}\}/g, format(new Date(), 'dd MMM yyyy'));
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplate(templateId);
    const template = templates.find((t) => t.id === templateId);
    if (template) {
      setCustomMessage(parseTemplateContent(template.content));
    }
  };

  const logCommunication = async (type: 'call' | 'whatsapp' | 'telegram', message?: string) => {
    if (!user) return;

    try {
      await supabase.from('communication_logs').insert({
        organization_id: organizationId,
        student_id: studentId,
        user_id: user.id,
        communication_type: type,
        recipient_phone: phone,
        message_template: message,
      });
    } catch (error) {
      console.error('Error logging communication:', error);
    }
  };

  const handleCall = async () => {
    if (!formattedPhone) {
      toast.error('No phone number available');
      return;
    }

    await logCommunication('call');
    window.location.href = `tel:+${formattedPhone}`;
    toast.success('Opening phone dialer...');
  };

  const handleWhatsApp = async () => {
    if (!formattedPhone) {
      toast.error('No phone number available');
      return;
    }

    const message = encodeURIComponent(customMessage || `Hello! This is regarding ${studentName}.`);
    await logCommunication('whatsapp', customMessage);
    window.open(`https://wa.me/${formattedPhone}?text=${message}`, '_blank');
    toast.success('Opening WhatsApp...');
    setDialogOpen(false);
  };

  const handleTelegram = async () => {
    if (!formattedPhone) {
      toast.error('No phone number available');
      return;
    }

    await logCommunication('telegram');
    window.open(`https://t.me/+${formattedPhone}`, '_blank');
    toast.success('Opening Telegram...');
  };

  const getCommunicationIcon = (type: string) => {
    switch (type) {
      case 'call':
        return <Phone className="w-3 h-3" />;
      case 'whatsapp':
        return <MessageCircle className="w-3 h-3" />;
      case 'telegram':
        return <Send className="w-3 h-3" />;
      default:
        return <MessageCircle className="w-3 h-3" />;
    }
  };

  const getCommunicationColor = (type: string) => {
    switch (type) {
      case 'call':
        return 'bg-blue-500/10 text-blue-500';
      case 'whatsapp':
        return 'bg-green-500/10 text-green-500';
      case 'telegram':
        return 'bg-sky-500/10 text-sky-500';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="space-y-4">
      {/* Quick Action Buttons */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handleCall}
          disabled={!phone}
          className="gap-2 hover:bg-blue-500/10 hover:text-blue-500 hover:border-blue-500/50"
        >
          <Phone className="w-4 h-4" />
          Call
        </Button>

        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (open) loadTemplatesAndLogs();
        }}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              disabled={!phone}
              className="gap-2 hover:bg-green-500/10 hover:text-green-500 hover:border-green-500/50"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Send WhatsApp Message</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Message Template</label>
                <Select value={selectedTemplate} onValueChange={handleTemplateSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a template or write custom" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates
                      .filter((t) => t.template_type === 'whatsapp')
                      .map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Message</label>
                <Textarea
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Type your message here..."
                  rows={4}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleWhatsApp} className="gap-2 bg-green-600 hover:bg-green-700">
                  <ExternalLink className="w-4 h-4" />
                  Open WhatsApp
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Button
          variant="outline"
          size="sm"
          onClick={handleTelegram}
          disabled={!phone}
          className="gap-2 hover:bg-sky-500/10 hover:text-sky-500 hover:border-sky-500/50"
        >
          <Send className="w-4 h-4" />
          Telegram
        </Button>
      </div>

      {/* Recent Communication History */}
      {logs.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4"
        >
          <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            Recent Communication
          </h4>
          <div className="space-y-2">
            {logs.slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="flex items-center gap-2 text-xs p-2 rounded-lg bg-muted/50"
              >
                <span className={`p-1 rounded ${getCommunicationColor(log.communication_type)}`}>
                  {getCommunicationIcon(log.communication_type)}
                </span>
                <span className="capitalize">{log.communication_type}</span>
                <span className="text-muted-foreground ml-auto">
                  {format(new Date(log.created_at), 'dd MMM, HH:mm')}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};
