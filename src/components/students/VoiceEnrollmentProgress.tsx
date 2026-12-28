import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const ENROLLMENT_FIELDS = [
  { key: 'first_name', label: 'First Name' },
  { key: 'last_name', label: 'Last Name' },
  { key: 'gender', label: 'Gender' },
  { key: 'dob', label: 'Date of Birth' },
  { key: 'mobile', label: 'Mobile Number' },
  { key: 'father_name', label: "Father's Name" },
  { key: 'mother_name', label: "Mother's Name" },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'group_id', label: 'Class/Group' },
];

interface VoiceEnrollmentProgressProps {
  collectedData: Record<string, string | undefined>;
  currentField?: string | null;
}

export function VoiceEnrollmentProgress({
  collectedData,
  currentField,
}: VoiceEnrollmentProgressProps) {
  const completedCount = ENROLLMENT_FIELDS.filter(
    (f) => collectedData[f.key]
  ).length;
  const progress = (completedCount / ENROLLMENT_FIELDS.length) * 100;

  return (
    <div className="space-y-4">
      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Progress</span>
          <span className="font-medium">{completedCount}/{ENROLLMENT_FIELDS.length}</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-primary rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      {/* Field list */}
      <div className="grid grid-cols-2 gap-2">
        {ENROLLMENT_FIELDS.map((field) => {
          const isCompleted = !!collectedData[field.key];
          const isCurrent = currentField === field.key;

          return (
            <div
              key={field.key}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                isCompleted && 'bg-success/10 text-success',
                isCurrent && !isCompleted && 'bg-primary/10 text-primary ring-1 ring-primary',
                !isCompleted && !isCurrent && 'bg-muted/50 text-muted-foreground'
              )}
            >
              {isCompleted ? (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="w-4 h-4 rounded-full bg-success flex items-center justify-center"
                >
                  <Check className="w-3 h-3 text-success-foreground" />
                </motion.div>
              ) : (
                <div className={cn(
                  'w-4 h-4 rounded-full border-2',
                  isCurrent ? 'border-primary' : 'border-muted-foreground/30'
                )} />
              )}
              <span className="truncate">{field.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
