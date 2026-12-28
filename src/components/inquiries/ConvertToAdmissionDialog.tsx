import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Inquiry } from '@/types/database';

interface ConvertToAdmissionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inquiry: Inquiry;
  organizationId: string | null;
  onSuccess: () => void;
}

export function ConvertToAdmissionDialog({ 
  open, 
  onOpenChange, 
  inquiry, 
  organizationId,
  onSuccess 
}: ConvertToAdmissionDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleConvert = async () => {
    if (!organizationId) return;

    setLoading(true);
    try {
      // Create student record from inquiry data
      const studentData = {
        organization_id: organizationId,
        group_id: inquiry.group_id,
        personal_info: JSON.parse(JSON.stringify(inquiry.personal_info)),
        contact_info: JSON.parse(JSON.stringify(inquiry.contact_info)),
        family_info: JSON.parse(JSON.stringify(inquiry.family_info)),
        inquiry_id: inquiry.id,
        inquiry_date: inquiry.inquiry_date,
        admission_date: new Date().toISOString().split('T')[0],
        admission_type: 'inquiry_conversion',
        school_id: inquiry.school_id,
        created_by: user?.id,
      };

      const { data: student, error: studentError } = await supabase
        .from('students')
        .insert(studentData)
        .select()
        .single();

      if (studentError) throw studentError;

      // Update inquiry status to admitted and link to student
      const { error: inquiryError } = await supabase
        .from('inquiries')
        .update({
          status: 'admitted',
          admission_date: new Date().toISOString().split('T')[0],
          student_id: student.id,
        })
        .eq('id', inquiry.id);

      if (inquiryError) throw inquiryError;

      onSuccess();
      onOpenChange(false);
      
      // Navigate to the new student profile
      navigate(`/students/${student.id}`);
    } catch (error) {
      console.error('Error converting inquiry:', error);
      toast({
        title: 'Error',
        description: 'Failed to convert inquiry to admission',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const name = `${inquiry.personal_info.first_name} ${inquiry.personal_info.last_name || ''}`.trim();

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Convert to Admission</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to convert the inquiry for <strong>{name}</strong> to a student admission?
            <br /><br />
            This will:
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Create a new student record with the inquiry data</li>
              <li>Mark the inquiry as "Admitted"</li>
              <li>Link the student to this inquiry for tracking</li>
            </ul>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleConvert} disabled={loading}>
            {loading ? 'Converting...' : 'Convert to Admission'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
