import { memo } from 'react';
import { motion } from 'framer-motion';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Users, Calendar } from 'lucide-react';
import { Skeleton } from '@shared/components/ui/skeleton';

interface GenderData {
  name: string;
  value: number;
  color: string;
}

interface AgeData {
  range: string;
  count: number;
}

interface DemographicsChartsProps {
  genderData: GenderData[];
  ageData: AgeData[];
  isLoading?: boolean;
}

const GENDER_COLORS = {
  Male: 'hsl(243, 75%, 59%)',
  Female: 'hsl(330, 80%, 60%)',
  Other: 'hsl(186, 100%, 50%)',
};

export const DemographicsCharts = memo(function DemographicsCharts({
  genderData,
  ageData,
  isLoading,
}: DemographicsChartsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-xl p-6"
        >
          <Skeleton className="h-6 w-40 mb-6" />
          <Skeleton className="h-[250px] w-full" />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-xl p-6"
        >
          <Skeleton className="h-6 w-40 mb-6" />
          <Skeleton className="h-[250px] w-full" />
        </motion.div>
      </div>
    );
  }

  const totalStudents = genderData.reduce((sum, item) => sum + item.value, 0);

  const CustomGenderTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const percentage = totalStudents > 0 ? ((data.value / totalStudents) * 100).toFixed(1) : 0;
      return (
        <div className="glass rounded-lg p-3 border">
          <p className="font-semibold">{data.name}</p>
          <p className="text-sm">
            Count: <span className="font-medium">{data.value}</span>
          </p>
          <p className="text-sm text-muted-foreground">{percentage}% of total</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Gender Distribution */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="glass rounded-xl p-6"
      >
        <div className="flex items-center gap-2 mb-6">
          <Users className="w-5 h-5 text-primary" />
          <h3 className="font-semibold">Gender Distribution</h3>
        </div>

        {totalStudents === 0 ? (
          <div className="h-[250px] flex items-center justify-center">
            <p className="text-muted-foreground">No data available</p>
          </div>
        ) : (
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={genderData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                  animationBegin={0}
                  animationDuration={800}
                >
                  {genderData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={GENDER_COLORS[entry.name as keyof typeof GENDER_COLORS] || entry.color}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomGenderTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value, entry: any) => (
                    <span className="text-sm">
                      {value}: {entry.payload.value}
                    </span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Summary stats */}
        <div className="grid grid-cols-3 gap-2 mt-4">
          {genderData.map((item) => (
            <div key={item.name} className="text-center p-2 rounded-lg bg-muted/50">
              <p className="text-lg font-semibold">{item.value}</p>
              <p className="text-xs text-muted-foreground">{item.name}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Age Distribution */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="glass rounded-xl p-6"
      >
        <div className="flex items-center gap-2 mb-6">
          <Calendar className="w-5 h-5 text-primary" />
          <h3 className="font-semibold">Age Distribution</h3>
        </div>

        {ageData.length === 0 || ageData.every((d) => d.count === 0) ? (
          <div className="h-[250px] flex items-center justify-center">
            <p className="text-muted-foreground">No data available</p>
          </div>
        ) : (
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ageData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                  }}
                />
                <Bar dataKey="count" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </motion.div>
    </div>
  );
});
