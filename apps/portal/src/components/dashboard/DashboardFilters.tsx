import { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Filter, Download, X } from 'lucide-react';
import { Button } from '@shared/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@shared/components/ui/popover';
import { Calendar as CalendarComponent } from '@shared/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@shared/components/ui/select';
import { Badge } from '@shared/components/ui/badge';
import { format, subDays, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import type { Group } from '@/types/database';

interface DateRange {
  from: Date;
  to: Date;
}

interface DashboardFiltersProps {
  groups: Group[];
  dateRange: DateRange;
  selectedGroups: string[];
  selectedGender: string | null;
  onDateRangeChange: (range: DateRange) => void;
  onGroupsChange: (groups: string[]) => void;
  onGenderChange: (gender: string | null) => void;
  onExport: (format: 'csv' | 'pdf') => void;
}

const presetRanges = [
  { label: 'Today', getValue: () => ({ from: new Date(), to: new Date() }) },
  { label: 'Last 7 Days', getValue: () => ({ from: subDays(new Date(), 7), to: new Date() }) },
  { label: 'This Month', getValue: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }) },
  { label: 'Last 30 Days', getValue: () => ({ from: subDays(new Date(), 30), to: new Date() }) },
  { label: 'Last 6 Months', getValue: () => ({ from: subMonths(new Date(), 6), to: new Date() }) },
];

export function DashboardFilters({
  groups,
  dateRange,
  selectedGroups,
  selectedGender,
  onDateRangeChange,
  onGroupsChange,
  onGenderChange,
  onExport,
}: DashboardFiltersProps) {
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  const activeFiltersCount = selectedGroups.length + (selectedGender ? 1 : 0);

  const handleGroupToggle = (groupId: string) => {
    if (selectedGroups.includes(groupId)) {
      onGroupsChange(selectedGroups.filter((g) => g !== groupId));
    } else {
      onGroupsChange([...selectedGroups, groupId]);
    }
  };

  const clearAllFilters = () => {
    onGroupsChange([]);
    onGenderChange(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass rounded-xl p-4 mb-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        {/* Date Range Picker */}
        <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">
                {format(dateRange.from, 'MMM d')} - {format(dateRange.to, 'MMM d, yyyy')}
              </span>
              <span className="sm:hidden">
                {format(dateRange.from, 'MMM d')} - {format(dateRange.to, 'MMM d')}
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <div className="p-3 border-b">
              <div className="flex flex-wrap gap-2">
                {presetRanges.map((preset) => (
                  <Button
                    key={preset.label}
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      onDateRangeChange(preset.getValue());
                      setIsCalendarOpen(false);
                    }}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>
            <CalendarComponent
              mode="range"
              selected={{ from: dateRange.from, to: dateRange.to }}
              onSelect={(range) => {
                if (range?.from && range?.to) {
                  onDateRangeChange({ from: range.from, to: range.to });
                }
              }}
              numberOfMonths={2}
              className="p-3"
            />
          </PopoverContent>
        </Popover>

        {/* Group Filter */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Filter className="w-4 h-4" />
              Groups
              {selectedGroups.length > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {selectedGroups.length}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64" align="start">
            <div className="space-y-2">
              <p className="text-sm font-medium mb-3">Filter by Group</p>
              {groups.map((group) => (
                <label
                  key={group.id}
                  className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedGroups.includes(group.id)}
                    onChange={() => handleGroupToggle(group.id)}
                    className="rounded"
                  />
                  <span className="text-sm">{group.name}</span>
                </label>
              ))}
              {groups.length === 0 && (
                <p className="text-sm text-muted-foreground">No groups available</p>
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* Gender Filter */}
        <Select
          value={selectedGender || 'all'}
          onValueChange={(value) => onGenderChange(value === 'all' ? null : value)}
        >
          <SelectTrigger className="w-[130px]">
            <SelectValue placeholder="Gender" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Genders</SelectItem>
            <SelectItem value="male">Male</SelectItem>
            <SelectItem value="female">Female</SelectItem>
            <SelectItem value="other">Other</SelectItem>
          </SelectContent>
        </Select>

        {/* Clear Filters */}
        {activeFiltersCount > 0 && (
          <Button variant="ghost" size="sm" onClick={clearAllFilters} className="gap-1">
            <X className="w-4 h-4" />
            Clear ({activeFiltersCount})
          </Button>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Export Buttons */}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => onExport('csv')} className="gap-2">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">CSV</span>
          </Button>
          <Button variant="outline" size="sm" onClick={() => onExport('pdf')} className="gap-2">
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">PDF</span>
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
