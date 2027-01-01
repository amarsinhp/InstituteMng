import { Card, CardContent } from '@shared/components/ui/card';
import { Users, Flame, Calendar, AlertCircle, CheckCircle2, UserPlus } from 'lucide-react';
import { cn } from '@shared/lib/utils';

interface InquiryStatsProps {
  stats: {
    total: number;
    new: number;
    hot: number;
    todayFollowUps: number;
    overdue: number;
    converted: number;
  };
}

export function InquiryStats({ stats }: InquiryStatsProps) {
  const statItems = [
    {
      label: 'Total',
      value: stats.total,
      icon: Users,
      color: 'text-foreground',
      bgColor: 'bg-muted',
    },
    {
      label: 'New',
      value: stats.new,
      icon: UserPlus,
      color: 'text-blue-600',
      bgColor: 'bg-blue-500/10',
    },
    {
      label: 'Hot Leads',
      value: stats.hot,
      icon: Flame,
      color: 'text-orange-600',
      bgColor: 'bg-orange-500/10',
    },
    {
      label: "Today's Follow-ups",
      value: stats.todayFollowUps,
      icon: Calendar,
      color: 'text-green-600',
      bgColor: 'bg-green-500/10',
    },
    {
      label: 'Overdue',
      value: stats.overdue,
      icon: AlertCircle,
      color: 'text-red-600',
      bgColor: 'bg-red-500/10',
    },
    {
      label: 'Converted',
      value: stats.converted,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-500/10',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
      {statItems.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label} className="hover:shadow-md transition-shadow">
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-3">
                <div className={cn('p-2 rounded-lg', item.bgColor)}>
                  <Icon className={cn('w-5 h-5', item.color)} />
                </div>
                <div>
                  <p className="text-2xl font-bold">{item.value}</p>
                  <p className="text-xs text-muted-foreground">{item.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
