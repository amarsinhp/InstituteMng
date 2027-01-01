import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@shared/integrations/supabase/client';
import { useAuth } from '@shared/hooks/useAuth';
import { toast } from 'sonner';
import type { PersonalInfo } from '@/types/database';

interface Notification {
  id: string;
  type: 'birthday' | 'enrollment' | 'fee_reminder' | 'anniversary';
  title: string;
  message: string;
  studentId?: string;
  read: boolean;
  createdAt: Date;
}

export function useNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const checkBirthdays = useCallback(async (organizationId: string) => {
    const today = new Date();
    const todayMonth = today.getMonth() + 1;
    const todayDay = today.getDate();

    const { data: students } = await supabase
      .from('students')
      .select('id, personal_info')
      .eq('organization_id', organizationId)
      .eq('is_active', true);

    if (!students) return [];

    const birthdayNotifications: Notification[] = [];

    students.forEach((student) => {
      const personalInfo = student.personal_info as unknown as PersonalInfo;
      const dobString = personalInfo.dob || personalInfo.date_of_birth;
      if (dobString) {
        const dob = new Date(dobString);
        if (dob.getMonth() + 1 === todayMonth && dob.getDate() === todayDay) {
          const name = [personalInfo.first_name, personalInfo.last_name].filter(Boolean).join(' ');
          birthdayNotifications.push({
            id: `birthday-${student.id}-${today.toISOString().split('T')[0]}`,
            type: 'birthday',
            title: '🎂 Birthday Today!',
            message: `${name}'s birthday is today!`,
            studentId: student.id,
            read: false,
            createdAt: today,
          });
        }
      }
    });

    return birthdayNotifications;
  }, []);

  const checkEnrollmentAnniversaries = useCallback(async (organizationId: string) => {
    const today = new Date();
    const todayMonth = today.getMonth() + 1;
    const todayDay = today.getDate();

    const { data: students } = await supabase
      .from('students')
      .select('id, personal_info, enrollment_date')
      .eq('organization_id', organizationId)
      .eq('is_active', true);

    if (!students) return [];

    const anniversaryNotifications: Notification[] = [];

    students.forEach((student) => {
      if (student.enrollment_date) {
        const enrollDate = new Date(student.enrollment_date);
        const yearsEnrolled = today.getFullYear() - enrollDate.getFullYear();
        
        if (
          yearsEnrolled > 0 &&
          enrollDate.getMonth() + 1 === todayMonth &&
          enrollDate.getDate() === todayDay
        ) {
          const personalInfo = student.personal_info as unknown as PersonalInfo;
          const name = [personalInfo.first_name, personalInfo.last_name].filter(Boolean).join(' ');
          anniversaryNotifications.push({
            id: `anniversary-${student.id}-${today.toISOString().split('T')[0]}`,
            type: 'anniversary',
            title: '🎉 Enrollment Anniversary!',
            message: `${name} has been enrolled for ${yearsEnrolled} year${yearsEnrolled > 1 ? 's' : ''}!`,
            studentId: student.id,
            read: false,
            createdAt: today,
          });
        }
      }
    });

    return anniversaryNotifications;
  }, []);

  const checkFeeReminders = useCallback(async (organizationId: string) => {
    const { data: fees } = await supabase
      .from('fees')
      .select(`
        id,
        due_date,
        amount,
        status,
        student_id,
        students!inner(personal_info)
      `)
      .eq('organization_id', organizationId)
      .in('status', ['pending', 'overdue']);

    if (!fees) return [];

    const today = new Date();
    const feeNotifications: Notification[] = [];

    fees.forEach((fee: any) => {
      const dueDate = new Date(fee.due_date);
      const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const personalInfo = fee.students?.personal_info as unknown as PersonalInfo;
      const name = personalInfo ? [personalInfo.first_name, personalInfo.last_name].filter(Boolean).join(' ') : 'Unknown';

      if (daysUntilDue <= 3 && daysUntilDue >= 0) {
        feeNotifications.push({
          id: `fee-due-${fee.id}`,
          type: 'fee_reminder',
          title: '💰 Fee Due Soon',
          message: `₹${fee.amount} due for ${name} in ${daysUntilDue} day${daysUntilDue !== 1 ? 's' : ''}`,
          studentId: fee.student_id,
          read: false,
          createdAt: today,
        });
      } else if (daysUntilDue < 0) {
        feeNotifications.push({
          id: `fee-overdue-${fee.id}`,
          type: 'fee_reminder',
          title: '⚠️ Fee Overdue',
          message: `₹${fee.amount} overdue for ${name} by ${Math.abs(daysUntilDue)} day${Math.abs(daysUntilDue) !== 1 ? 's' : ''}`,
          studentId: fee.student_id,
          read: false,
          createdAt: today,
        });
      }
    });

    return feeNotifications;
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile?.organization_id) {
        setLoading(false);
        return;
      }

      // Load preferences
      const savedPrefs = localStorage.getItem('notificationPrefs');
      const prefs = savedPrefs ? JSON.parse(savedPrefs) : { birthdays: true, feeReminders: true };

      // Get read notifications from localStorage
      const readIds = JSON.parse(localStorage.getItem('readNotifications') || '[]');

      const allNotifications: Notification[] = [];

      if (prefs.birthdays) {
        const birthdays = await checkBirthdays(profile.organization_id);
        allNotifications.push(...birthdays);

        const anniversaries = await checkEnrollmentAnniversaries(profile.organization_id);
        allNotifications.push(...anniversaries);
      }

      if (prefs.feeReminders) {
        const feeReminders = await checkFeeReminders(profile.organization_id);
        allNotifications.push(...feeReminders);
      }

      // Mark read notifications
      const notificationsWithReadStatus = allNotifications.map((n) => ({
        ...n,
        read: readIds.includes(n.id),
      }));

      setNotifications(notificationsWithReadStatus);
      setUnreadCount(notificationsWithReadStatus.filter((n) => !n.read).length);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  }, [user, checkBirthdays, checkEnrollmentAnniversaries, checkFeeReminders]);

  const markAsRead = useCallback((notificationId: string) => {
    const readIds = JSON.parse(localStorage.getItem('readNotifications') || '[]');
    if (!readIds.includes(notificationId)) {
      readIds.push(notificationId);
      localStorage.setItem('readNotifications', JSON.stringify(readIds));
    }

    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  }, []);

  const markAllAsRead = useCallback(() => {
    const readIds = notifications.map((n) => n.id);
    localStorage.setItem('readNotifications', JSON.stringify(readIds));
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  }, [notifications]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return {
    notifications,
    loading,
    unreadCount,
    markAsRead,
    markAllAsRead,
    refresh: fetchNotifications,
  };
}
