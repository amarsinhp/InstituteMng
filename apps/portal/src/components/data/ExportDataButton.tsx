import { useState } from 'react';
import { Download, FileText, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Button } from '@shared/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@shared/components/ui/dropdown-menu';
import { supabase } from '@shared/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface ExportDataButtonProps {
  organizationId: string;
  dataType: 'students' | 'attendance' | 'fees' | 'payments';
  filters?: Record<string, unknown>;
}

export const ExportDataButton = ({ organizationId, dataType, filters }: ExportDataButtonProps) => {
  const [isExporting, setIsExporting] = useState(false);

  const fetchData = async (): Promise<Record<string, unknown>[]> => {
    const { data, error } = await supabase
      .from(dataType)
      .select('*')
      .eq('organization_id', organizationId);

    if (error) throw error;
    return (data || []) as Record<string, unknown>[];
  };

  const convertToCSV = (data: Record<string, unknown>[]) => {
    if (data.length === 0) return '';

    // Get headers
    const headers = Object.keys(data[0]);

    // Create CSV rows
    const csvRows = [
      headers.join(','),
      ...data.map((row) =>
        headers
          .map((header) => {
            const value = row[header];
            // Handle objects and arrays
            if (typeof value === 'object' && value !== null) {
              return `"${JSON.stringify(value).replace(/"/g, '""')}"`;
            }
            // Handle strings with commas
            if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
              return `"${value.replace(/"/g, '""')}"`;
            }
            return value ?? '';
          })
          .join(',')
      ),
    ];

    return csvRows.join('\n');
  };

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const data = await fetchData();
      if (data.length === 0) {
        toast.error('No data to export');
        return;
      }

      const csv = convertToCSV(data);
      const filename = `${dataType}_${format(new Date(), 'yyyy-MM-dd_HHmm')}.csv`;
      downloadFile(csv, filename, 'text/csv;charset=utf-8;');
      toast.success(`Exported ${data.length} records`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export data');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportJSON = async () => {
    setIsExporting(true);
    try {
      const data = await fetchData();
      if (data.length === 0) {
        toast.error('No data to export');
        return;
      }

      const json = JSON.stringify(data, null, 2);
      const filename = `${dataType}_${format(new Date(), 'yyyy-MM-dd_HHmm')}.json`;
      downloadFile(json, filename, 'application/json');
      toast.success(`Exported ${data.length} records`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export data');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={isExporting} className="gap-2">
          {isExporting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={handleExportCSV} className="gap-2">
          <FileSpreadsheet className="w-4 h-4" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExportJSON} className="gap-2">
          <FileText className="w-4 h-4" />
          Export as JSON
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
