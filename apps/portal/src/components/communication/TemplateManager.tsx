import { useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Edit2, Trash2, MessageCircle, Zap } from 'lucide-react';
import { Button } from '@shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@shared/components/ui/dialog';
import { Input } from '@shared/components/ui/input';
import { Textarea } from '@shared/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shared/components/ui/select';
import { Badge } from '@shared/components/ui/badge';
import { supabase } from '@shared/integrations/supabase/client';
import { useAuth } from '@shared/hooks/useAuth';
import { toast } from 'sonner';

interface MessageTemplate {
  id: string;
  name: string;
  content: string;
  template_type: 'whatsapp' | 'telegram' | 'sms' | 'email';
  variables: string[];
  is_active: boolean;
}

interface TemplateManagerProps {
  organizationId: string;
  templates: MessageTemplate[];
  onRefresh: () => void;
}

export const TemplateManager = ({ organizationId, templates, onRefresh }: TemplateManagerProps) => {
  const { user } = useAuth();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<MessageTemplate | null>(null);
  const [formData, setFormData] = useState<{
    name: string;
    content: string;
    template_type: 'whatsapp' | 'telegram' | 'sms' | 'email';
  }>({
    name: '',
    content: '',
    template_type: 'whatsapp',
  });

  const extractVariables = (content: string): string[] => {
    const matches = content.match(/\{\{(\w+)\}\}/g) || [];
    return [...new Set(matches.map((m) => m.replace(/\{\{|\}\}/g, '')))];
  };

  const handleSubmit = async () => {
    if (!formData.name.trim() || !formData.content.trim()) {
      toast.error('Please fill in all fields');
      return;
    }

    const variables = extractVariables(formData.content);

    try {
      if (editingTemplate) {
        const { error } = await supabase
          .from('message_templates')
          .update({
            name: formData.name,
            content: formData.content,
            template_type: formData.template_type,
            variables,
          })
          .eq('id', editingTemplate.id);

        if (error) throw error;
        toast.success('Template updated');
      } else {
        const { error } = await supabase.from('message_templates').insert({
          organization_id: organizationId,
          name: formData.name,
          content: formData.content,
          template_type: formData.template_type,
          variables,
          created_by: user?.id,
        });

        if (error) throw error;
        toast.success('Template created');
      }

      setDialogOpen(false);
      setEditingTemplate(null);
      setFormData({ name: '', content: '', template_type: 'whatsapp' });
      onRefresh();
    } catch (error) {
      console.error('Error saving template:', error);
      toast.error('Failed to save template');
    }
  };

  const handleEdit = (template: MessageTemplate) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      content: template.content,
      template_type: template.template_type,
    });
    setDialogOpen(true);
  };

  const handleDelete = async (templateId: string) => {
    try {
      const { error } = await supabase.from('message_templates').delete().eq('id', templateId);
      if (error) throw error;
      toast.success('Template deleted');
      onRefresh();
    } catch (error) {
      console.error('Error deleting template:', error);
      toast.error('Failed to delete template');
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'whatsapp':
        return <MessageCircle className="w-3 h-3" />;
      case 'telegram':
        return <Zap className="w-3 h-3" />;
      default:
        return <MessageCircle className="w-3 h-3" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'whatsapp':
        return 'bg-green-500/10 text-green-500 border-green-500/30';
      case 'telegram':
        return 'bg-sky-500/10 text-sky-500 border-sky-500/30';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Message Templates</h3>
        <Dialog
          open={dialogOpen}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) {
              setEditingTemplate(null);
              setFormData({ name: '', content: '', template_type: 'whatsapp' });
            }
          }}
        >
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2">
              <Plus className="w-4 h-4" />
              Add Template
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingTemplate ? 'Edit Template' : 'Create Template'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Template Name</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Fee Reminder"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Type</label>
                <Select
                  value={formData.template_type}
                  onValueChange={(value: 'whatsapp' | 'telegram' | 'sms' | 'email') =>
                    setFormData({ ...formData, template_type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="telegram">Telegram</SelectItem>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Message Content</label>
                <Textarea
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Hello! Use {{student_name}} for variables..."
                  rows={5}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Available: {'{{student_name}}'}, {'{{organization_name}}'}, {'{{date}}'},{' '}
                  {'{{amount}}'}, {'{{due_date}}'}
                </p>
              </div>

              {formData.content && (
                <div>
                  <label className="text-sm font-medium mb-2 block">Detected Variables</label>
                  <div className="flex flex-wrap gap-1">
                    {extractVariables(formData.content).map((v) => (
                      <Badge key={v} variant="secondary">
                        {v}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSubmit}>
                  {editingTemplate ? 'Update' : 'Create'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-2">
        {templates.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No templates yet. Create your first template.</p>
          </div>
        ) : (
          templates.map((template, index) => (
            <motion.div
              key={template.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-medium">{template.name}</h4>
                    <Badge variant="outline" className={getTypeColor(template.template_type)}>
                      {getTypeIcon(template.template_type)}
                      <span className="ml-1 capitalize">{template.template_type}</span>
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">{template.content}</p>
                  {template.variables.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {template.variables.map((v) => (
                        <Badge key={v} variant="outline" className="text-xs">
                          {v}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => handleEdit(template)}>
                    <Edit2 className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(template.id)}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};
