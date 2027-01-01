import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { History, Search, Filter, User, Database, Clock } from 'lucide-react';
import { supabase } from '@shared/integrations/supabase/client';
import { Input } from '@shared/components/ui/input';
import { Button } from '@shared/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@shared/components/ui/select';
import { ScrollArea } from '@shared/components/ui/scroll-area';
import { format } from 'date-fns';
import { Badge } from '@shared/components/ui/badge';

interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  table_name: string;
  record_id: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

interface AuditLogViewerProps {
  organizationId: string;
}

export const AuditLogViewer = ({ organizationId }: AuditLogViewerProps) => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [tableFilter, setTableFilter] = useState<string>('all');

  useEffect(() => {
    if (organizationId) {
      fetchLogs();
    }
  }, [organizationId]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setLogs((data || []) as AuditLog[]);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case 'INSERT':
        return 'bg-success/10 text-success border-success/30';
      case 'UPDATE':
        return 'bg-warning/10 text-warning border-warning/30';
      case 'DELETE':
        return 'bg-destructive/10 text-destructive border-destructive/30';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getTableDisplayName = (tableName: string) => {
    const names: Record<string, string> = {
      students: 'Students',
      groups: 'Groups',
      fees: 'Fees',
      payments: 'Payments',
      attendance: 'Attendance',
      schedules: 'Schedules',
    };
    return names[tableName] || tableName;
  };

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      searchQuery === '' ||
      log.table_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.record_id.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesAction = actionFilter === 'all' || log.action === actionFilter;
    const matchesTable = tableFilter === 'all' || log.table_name === tableFilter;

    return matchesSearch && matchesAction && matchesTable;
  });

  const uniqueTables = [...new Set(logs.map((l) => l.table_name))];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <History className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-semibold">Audit Logs</h3>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search logs..."
            className="pl-9"
          />
        </div>
        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            <SelectItem value="INSERT">Insert</SelectItem>
            <SelectItem value="UPDATE">Update</SelectItem>
            <SelectItem value="DELETE">Delete</SelectItem>
          </SelectContent>
        </Select>
        <Select value={tableFilter} onValueChange={setTableFilter}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Table" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Tables</SelectItem>
            {uniqueTables.map((table) => (
              <SelectItem key={table} value={table}>
                {getTableDisplayName(table)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={fetchLogs}>
          <Filter className="w-4 h-4" />
        </Button>
      </div>

      {/* Logs List */}
      <ScrollArea className="h-[400px] rounded-lg border">
        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
            <History className="w-8 h-8 mb-2" />
            <p>No audit logs found</p>
          </div>
        ) : (
          <div className="p-2 space-y-2">
            {filteredLogs.map((log, index) => (
              <motion.div
                key={log.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.02 }}
                className="p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={getActionColor(log.action)}>
                      {log.action}
                    </Badge>
                    <span className="text-sm font-medium flex items-center gap-1">
                      <Database className="w-3 h-3" />
                      {getTableDisplayName(log.table_name)}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {format(new Date(log.created_at), 'dd MMM yyyy, HH:mm')}
                  </span>
                </div>
                <div className="mt-2 text-xs text-muted-foreground flex items-center gap-1">
                  <User className="w-3 h-3" />
                  Record: {log.record_id.slice(0, 8)}...
                </div>
                {log.new_data && (
                  <details className="mt-2">
                    <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
                      View Changes
                    </summary>
                    <pre className="mt-1 text-xs bg-muted/50 p-2 rounded overflow-x-auto">
                      {JSON.stringify(log.new_data, null, 2).slice(0, 300)}
                      {JSON.stringify(log.new_data).length > 300 && '...'}
                    </pre>
                  </details>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
};
