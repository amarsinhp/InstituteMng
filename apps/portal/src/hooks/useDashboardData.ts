import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@shared/integrations/supabase/client';
import { subMonths, startOfMonth, endOfMonth, format, differenceInYears, parseISO } from 'date-fns';
import type { Group } from '@/types/database';

interface DateRange {
  from: Date;
  to: Date;
}

interface StudentData {
  id: string;
  personal_info: {
    first_name?: string;
    middle_name?: string;
    last_name?: string;
    gender?: string;
    dob?: string;
  };
  contact_info: {
    mobile?: string;
  };
  photo_url: string | null;
  enrollment_date: string;
  group_id: string | null;
}

interface EnrollmentData {
  month: string;
  current: number;
  previous: number;
}

interface GroupAnalytics {
  name: string;
  students: number;
  capacity: number | null;
  id: string;
}

interface GenderData {
  name: string;
  value: number;
  color: string;
}

interface AgeData {
  range: string;
  count: number;
}

interface RecentStudent {
  id: string;
  name: string;
  photo_url: string | null;
  mobile?: string;
  enrollment_date: string;
  group_name?: string;
}

interface DashboardStats {
  totalStudents: number;
  activeGroups: number;
  newEnrollmentsThisMonth: number;
  monthOverMonthGrowth: number;
  sparklineData: { value: number }[];
}

export function useDashboardData(organizationId: string | undefined) {
  const [students, setStudents] = useState<StudentData[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>({
    from: subMonths(new Date(), 6),
    to: new Date(),
  });
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [selectedGender, setSelectedGender] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch data
  useEffect(() => {
    if (!organizationId) {
      setIsLoading(false);
      return;
    }

    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [studentsResult, groupsResult] = await Promise.all([
          supabase
            .from('students')
            .select('id, personal_info, contact_info, photo_url, enrollment_date, group_id')
            .eq('organization_id', organizationId)
            .eq('is_active', true)
            .order('enrollment_date', { ascending: false }),
          supabase
            .from('groups')
            .select('*')
            .eq('organization_id', organizationId)
            .eq('is_active', true),
        ]);

        if (studentsResult.data) {
          setStudents(studentsResult.data as StudentData[]);
        }
        if (groupsResult.data) {
          setGroups(groupsResult.data as Group[]);
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();

    // Set up real-time subscription for students
    const channel = supabase
      .channel('dashboard-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'students',
          filter: `organization_id=eq.${organizationId}`,
        },
        () => {
          fetchData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [organizationId]);

  // Filter students based on current filters
  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      // Date range filter
      const enrollmentDate = new Date(student.enrollment_date);
      if (enrollmentDate < dateRange.from || enrollmentDate > dateRange.to) {
        return false;
      }

      // Group filter
      if (selectedGroups.length > 0 && !selectedGroups.includes(student.group_id || '')) {
        return false;
      }

      // Gender filter
      if (selectedGender && student.personal_info?.gender !== selectedGender) {
        return false;
      }

      return true;
    });
  }, [students, dateRange, selectedGroups, selectedGender]);

  // Calculate dashboard stats
  const stats = useMemo((): DashboardStats => {
    const now = new Date();
    const thisMonth = startOfMonth(now);
    const lastMonth = startOfMonth(subMonths(now, 1));

    const thisMonthStudents = students.filter(
      (s) => new Date(s.enrollment_date) >= thisMonth
    ).length;
    const lastMonthStudents = students.filter((s) => {
      const date = new Date(s.enrollment_date);
      return date >= lastMonth && date < thisMonth;
    }).length;

    const growth =
      lastMonthStudents > 0
        ? Math.round(((thisMonthStudents - lastMonthStudents) / lastMonthStudents) * 100)
        : thisMonthStudents > 0
        ? 100
        : 0;

    // Generate sparkline data for last 7 days
    const sparklineData = Array.from({ length: 7 }, (_, i) => {
      const date = subMonths(now, 6 - i);
      const count = students.filter((s) => {
        const enrollDate = new Date(s.enrollment_date);
        return enrollDate.getMonth() === date.getMonth() && enrollDate.getFullYear() === date.getFullYear();
      }).length;
      return { value: count };
    });

    return {
      totalStudents: filteredStudents.length,
      activeGroups: groups.length,
      newEnrollmentsThisMonth: thisMonthStudents,
      monthOverMonthGrowth: growth,
      sparklineData,
    };
  }, [students, filteredStudents, groups]);

  // Generate enrollment trend data
  const enrollmentData = useMemo((): EnrollmentData[] => {
    const now = new Date();
    const months: EnrollmentData[] = [];

    for (let i = 5; i >= 0; i--) {
      const monthDate = subMonths(now, i);
      const monthStart = startOfMonth(monthDate);
      const monthEnd = endOfMonth(monthDate);
      const lastYearMonthStart = startOfMonth(subMonths(monthDate, 12));
      const lastYearMonthEnd = endOfMonth(subMonths(monthDate, 12));

      const currentCount = filteredStudents.filter((s) => {
        const date = new Date(s.enrollment_date);
        return date >= monthStart && date <= monthEnd;
      }).length;

      const previousCount = students.filter((s) => {
        const date = new Date(s.enrollment_date);
        return date >= lastYearMonthStart && date <= lastYearMonthEnd;
      }).length;

      months.push({
        month: format(monthDate, 'MMM'),
        current: currentCount,
        previous: previousCount,
      });
    }

    return months;
  }, [students, filteredStudents]);

  // Generate group analytics data
  const groupAnalytics = useMemo((): GroupAnalytics[] => {
    return groups.map((group) => ({
      name: group.name,
      students: filteredStudents.filter((s) => s.group_id === group.id).length,
      capacity: group.capacity,
      id: group.id,
    }));
  }, [groups, filteredStudents]);

  // Generate gender distribution data
  const genderData = useMemo((): GenderData[] => {
    const genderCounts = filteredStudents.reduce(
      (acc, student) => {
        const gender = student.personal_info?.gender || 'other';
        acc[gender] = (acc[gender] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    return [
      { name: 'Male', value: genderCounts['male'] || 0, color: 'hsl(243, 75%, 59%)' },
      { name: 'Female', value: genderCounts['female'] || 0, color: 'hsl(330, 80%, 60%)' },
      { name: 'Other', value: genderCounts['other'] || 0, color: 'hsl(186, 100%, 50%)' },
    ];
  }, [filteredStudents]);

  // Generate age distribution data
  const ageData = useMemo((): AgeData[] => {
    const ageRanges = [
      { range: '0-5', min: 0, max: 5 },
      { range: '6-10', min: 6, max: 10 },
      { range: '11-15', min: 11, max: 15 },
      { range: '16-20', min: 16, max: 20 },
      { range: '21-25', min: 21, max: 25 },
      { range: '25+', min: 26, max: 100 },
    ];

    return ageRanges.map(({ range, min, max }) => {
      const count = filteredStudents.filter((student) => {
        const dob = student.personal_info?.dob;
        if (!dob) return false;
        try {
          const age = differenceInYears(new Date(), parseISO(dob));
          return age >= min && age <= max;
        } catch {
          return false;
        }
      }).length;
      return { range, count };
    });
  }, [filteredStudents]);

  // Generate recent students data
  const recentStudents = useMemo((): RecentStudent[] => {
    const groupMap = new Map(groups.map((g) => [g.id, g.name]));

    return filteredStudents
      .filter((student) => {
        if (!searchQuery) return true;
        const name = `${student.personal_info?.first_name || ''} ${student.personal_info?.last_name || ''}`.toLowerCase();
        return name.includes(searchQuery.toLowerCase());
      })
      .slice(0, 50)
      .map((student) => ({
        id: student.id,
        name: `${student.personal_info?.first_name || ''} ${student.personal_info?.middle_name || ''} ${student.personal_info?.last_name || ''}`.trim(),
        photo_url: student.photo_url,
        mobile: student.contact_info?.mobile,
        enrollment_date: student.enrollment_date,
        group_name: student.group_id ? groupMap.get(student.group_id) : undefined,
      }));
  }, [filteredStudents, groups, searchQuery]);

  // Export data function
  const exportData = useCallback(
    (exportFormat: 'csv' | 'pdf') => {
      if (exportFormat === 'csv') {
        const headers = ['Name', 'Gender', 'DOB', 'Mobile', 'Enrollment Date', 'Group'];
        const rows = recentStudents.map((student) => {
          const original = filteredStudents.find((s) => s.id === student.id);
          return [
            student.name,
            original?.personal_info?.gender || '',
            original?.personal_info?.dob || '',
            student.mobile || '',
            student.enrollment_date,
            student.group_name || '',
          ];
        });

        const csvContent = [headers, ...rows].map((row) => row.join(',')).join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `students_export_${format(new Date(), 'yyyy-MM-dd')}.csv`;
        link.click();
      } else {
        // For PDF, we'd typically use a library like jsPDF
        // For now, trigger a print dialog
        window.print();
      }
    },
    [recentStudents, filteredStudents]
  );

  return {
    isLoading,
    groups,
    stats,
    enrollmentData,
    groupAnalytics,
    genderData,
    ageData,
    recentStudents,
    dateRange,
    setDateRange,
    selectedGroups,
    setSelectedGroups,
    selectedGender,
    setSelectedGender,
    searchQuery,
    setSearchQuery,
    exportData,
  };
}
