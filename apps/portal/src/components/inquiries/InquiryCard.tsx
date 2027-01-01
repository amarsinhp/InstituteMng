import { useState } from 'react';
import { Card, CardContent, CardHeader } from '@shared/components/ui/card';
import { Badge } from '@shared/components/ui/badge';
import { Button } from '@shared/components/ui/button';
import { Inquiry } from '@/types/database';
import { 
  Phone, MessageCircle, Calendar, User, School, 
  MoreVertical, Clock, CheckCircle, XCircle, 
  ArrowRight, Flame, ThermometerSun, Snowflake
} from 'lucide-react';
import { format, formatDistanceToNow, isToday, isPast, startOfDay } from 'date-fns';
import { cn } from '@shared/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@shared/components/ui/dropdown-menu';
import { Link } from 'react-router-dom';

interface InquiryCardProps {
  inquiry: Inquiry;
  onStatusChange: (id: string, status: string) => void;
  onRefresh: () => void;
}

export function InquiryCard({ inquiry, onStatusChange, onRefresh }: InquiryCardProps) {
  const name = `${inquiry.personal_info.first_name} ${inquiry.personal_info.last_name || ''}`.trim();
  const mobile = inquiry.contact_info.mobile;
  
  const getStatusBadge = () => {
    const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
      new: { label: 'New', variant: 'default' },
      contacted: { label: 'Contacted', variant: 'secondary' },
      follow_up: { label: 'Follow Up', variant: 'outline' },
      interested: { label: 'Interested', variant: 'default' },
      not_interested: { label: 'Not Interested', variant: 'destructive' },
      admitted: { label: 'Admitted', variant: 'default' },
      lost: { label: 'Lost', variant: 'destructive' },
    };
    const config = statusConfig[inquiry.status] || statusConfig.new;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const getPriorityIcon = () => {
    switch (inquiry.priority) {
      case 'hot':
        return <Flame className="w-4 h-4 text-orange-500" />;
      case 'warm':
        return <ThermometerSun className="w-4 h-4 text-yellow-500" />;
      case 'cold':
        return <Snowflake className="w-4 h-4 text-blue-400" />;
      default:
        return null;
    }
  };

  const getFollowUpStatus = () => {
    if (!inquiry.next_follow_up_date) return null;
    
    const followUpDate = new Date(inquiry.next_follow_up_date);
    const isOverdue = isPast(startOfDay(followUpDate)) && !isToday(followUpDate);
    const isTodayFollowUp = isToday(followUpDate);

    if (isOverdue) {
      return (
        <div className="flex items-center gap-1 text-xs text-red-600 font-medium">
          <Clock className="w-3 h-3" />
          Overdue ({formatDistanceToNow(followUpDate, { addSuffix: true })})
        </div>
      );
    }
    
    if (isTodayFollowUp) {
      return (
        <div className="flex items-center gap-1 text-xs text-green-600 font-medium">
          <Clock className="w-3 h-3" />
          Today {inquiry.next_follow_up_time ? `at ${inquiry.next_follow_up_time.substring(0, 5)}` : ''}
        </div>
      );
    }

    return (
      <div className="flex items-center gap-1 text-xs text-muted-foreground">
        <Calendar className="w-3 h-3" />
        {format(followUpDate, 'MMM d, yyyy')}
      </div>
    );
  };

  const handleWhatsApp = () => {
    if (mobile) {
      const cleanNumber = mobile.replace(/\D/g, '');
      const formattedNumber = cleanNumber.startsWith('91') ? cleanNumber : `91${cleanNumber}`;
      window.open(`https://wa.me/${formattedNumber}`, '_blank');
    }
  };

  const handleCall = () => {
    if (mobile) {
      window.location.href = `tel:${mobile}`;
    }
  };

  return (
    <Card className={cn(
      "h-full hover:shadow-md transition-shadow",
      inquiry.priority === 'hot' && "border-orange-500/50",
      inquiry.next_follow_up_date && 
      isPast(startOfDay(new Date(inquiry.next_follow_up_date))) && 
      !isToday(new Date(inquiry.next_follow_up_date)) &&
      inquiry.status !== 'admitted' && 
      inquiry.status !== 'lost' &&
      "border-red-500/50"
    )}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-full bg-primary/10">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold">{name}</h3>
                {getPriorityIcon()}
              </div>
              <p className="text-xs text-muted-foreground">{inquiry.inquiry_number}</p>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onStatusChange(inquiry.id, 'contacted')}>
                <CheckCircle className="w-4 h-4 mr-2" />
                Mark Contacted
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onStatusChange(inquiry.id, 'interested')}>
                <Flame className="w-4 h-4 mr-2" />
                Mark Interested
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onStatusChange(inquiry.id, 'follow_up')}>
                <Calendar className="w-4 h-4 mr-2" />
                Need Follow-up
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onStatusChange(inquiry.id, 'not_interested')}>
                <XCircle className="w-4 h-4 mr-2" />
                Not Interested
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onStatusChange(inquiry.id, 'lost')}>
                <XCircle className="w-4 h-4 mr-2 text-destructive" />
                Mark as Lost
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to={`/inquiries/${inquiry.id}`}>
                  <ArrowRight className="w-4 h-4 mr-2" />
                  View Details
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          {getStatusBadge()}
          {getFollowUpStatus()}
        </div>

        {inquiry.school && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <School className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">{inquiry.school.name}</span>
          </div>
        )}

        {mobile && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="w-4 h-4 flex-shrink-0" />
            <span>{mobile}</span>
          </div>
        )}

        {inquiry.interested_in && (
          <div className="text-sm">
            <span className="text-muted-foreground">Interest:</span>{' '}
            <span className="font-medium">{inquiry.interested_in}</span>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button 
            size="sm" 
            variant="outline" 
            className="flex-1"
            onClick={handleCall}
          >
            <Phone className="w-4 h-4 mr-1" />
            Call
          </Button>
          <Button 
            size="sm" 
            variant="outline" 
            className="flex-1 text-green-600 hover:text-green-700"
            onClick={handleWhatsApp}
          >
            <MessageCircle className="w-4 h-4 mr-1" />
            WhatsApp
          </Button>
        </div>

        <div className="text-xs text-muted-foreground text-center pt-1">
          Added {formatDistanceToNow(new Date(inquiry.created_at), { addSuffix: true })}
        </div>
      </CardContent>
    </Card>
  );
}
