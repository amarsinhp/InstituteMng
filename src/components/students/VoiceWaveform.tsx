import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface VoiceWaveformProps {
  isActive: boolean;
  className?: string;
}

export function VoiceWaveform({ isActive, className }: VoiceWaveformProps) {
  const bars = 5;
  
  return (
    <div className={cn('flex items-center justify-center gap-1 h-8', className)}>
      {Array.from({ length: bars }).map((_, i) => (
        <motion.div
          key={i}
          className="w-1 rounded-full bg-primary"
          initial={{ height: 8 }}
          animate={
            isActive
              ? {
                  height: [8, 24, 12, 28, 8],
                  transition: {
                    duration: 0.8,
                    repeat: Infinity,
                    delay: i * 0.1,
                    ease: 'easeInOut',
                  },
                }
              : { height: 8 }
          }
        />
      ))}
    </div>
  );
}
