import { memo } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, LucideIcon } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  trend?: number;
  trendLabel?: string;
  color: string;
  sparklineData?: { value: number }[];
  delay?: number;
}

export const StatCard = memo(function StatCard({
  icon: Icon,
  label,
  value,
  trend,
  trendLabel,
  color,
  sparklineData,
  delay = 0,
}: StatCardProps) {
  const isPositiveTrend = trend !== undefined && trend >= 0;
  const TrendIcon = isPositiveTrend ? TrendingUp : TrendingDown;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="glass rounded-xl p-4 md:p-6 relative overflow-hidden group hover:scale-[1.02] transition-transform"
    >
      {/* Background gradient overlay */}
      <div
        className={`absolute inset-0 opacity-5 group-hover:opacity-10 transition-opacity ${color}`}
        style={{
          background: `linear-gradient(135deg, currentColor 0%, transparent 50%)`,
        }}
      />

      <div className="relative z-10">
        <div className="flex items-start justify-between mb-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center ${color} bg-current/10`}
          >
            <Icon className="w-5 h-5" />
          </div>
          {trend !== undefined && (
            <div
              className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full ${
                isPositiveTrend
                  ? 'text-success bg-success/10'
                  : 'text-destructive bg-destructive/10'
              }`}
            >
              <TrendIcon className="w-3 h-3" />
              {Math.abs(trend)}%
            </div>
          )}
        </div>

        <p className="text-2xl md:text-3xl font-bold mb-1">{value}</p>
        <p className="text-sm text-muted-foreground">{label}</p>

        {trendLabel && (
          <p className="text-xs text-muted-foreground mt-1">{trendLabel}</p>
        )}

        {/* Sparkline Chart */}
        {sparklineData && sparklineData.length > 0 && (
          <div className="mt-3 h-12">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparklineData}>
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </motion.div>
  );
});
