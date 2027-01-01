import { motion } from 'framer-motion';
import { Building2, Users, MapPin, Phone, Edit2, Archive, MoreVertical } from 'lucide-react';
import { Group } from '@/types/database';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@shared/components/ui/dropdown-menu';
import { Button } from '@shared/components/ui/button';

interface GroupCardProps {
  group: Group;
  studentCount?: number;
  onEdit: (group: Group) => void;
  onArchive: (group: Group) => void;
  index?: number;
}

export function GroupCard({ group, studentCount = 0, onEdit, onArchive, index = 0 }: GroupCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="glass rounded-xl p-5 hover:scale-[1.02] transition-transform"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="w-12 h-12 rounded-xl gradient-bg flex items-center justify-center">
          <Building2 className="w-6 h-6 text-primary-foreground" />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8">
              <MoreVertical className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(group)}>
              <Edit2 className="w-4 h-4 mr-2" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onArchive(group)} className="text-destructive">
              <Archive className="w-4 h-4 mr-2" />
              {group.is_active ? 'Archive' : 'Restore'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <h3 className="text-lg font-semibold mb-1">{group.name}</h3>
      <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary mb-3 capitalize">
        {group.type}
      </span>

      <div className="space-y-2 text-sm text-muted-foreground">
        {group.location && (
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4" />
            <span className="truncate">{group.location}</span>
          </div>
        )}
        {group.contact_phone && (
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4" />
            <span>{group.contact_phone}</span>
          </div>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-border/50 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm">
          <Users className="w-4 h-4 text-primary" />
          <span>{studentCount} Students</span>
        </div>
        {group.capacity && (
          <span className="text-xs text-muted-foreground">
            Capacity: {group.capacity}
          </span>
        )}
      </div>

      {!group.is_active && (
        <div className="mt-3 px-2 py-1 bg-warning/10 text-warning text-xs rounded-md text-center">
          Archived
        </div>
      )}
    </motion.div>
  );
}
