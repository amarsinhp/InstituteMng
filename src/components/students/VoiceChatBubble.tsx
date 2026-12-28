import { motion } from 'framer-motion';
import { Bot, User } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VoiceChatBubbleProps {
  message: string;
  isAssistant: boolean;
  isLatest?: boolean;
}

export function VoiceChatBubble({ message, isAssistant, isLatest }: VoiceChatBubbleProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'flex gap-3',
        isAssistant ? 'flex-row' : 'flex-row-reverse'
      )}
    >
      <div
        className={cn(
          'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
          isAssistant ? 'bg-primary text-primary-foreground' : 'bg-muted'
        )}
      >
        {isAssistant ? (
          <Bot className="w-4 h-4" />
        ) : (
          <User className="w-4 h-4" />
        )}
      </div>
      <div
        className={cn(
          'px-4 py-3 rounded-2xl max-w-[80%]',
          isAssistant
            ? 'bg-muted rounded-tl-sm'
            : 'bg-primary text-primary-foreground rounded-tr-sm',
          isLatest && isAssistant && 'ring-2 ring-primary/20'
        )}
      >
        <p className="text-sm whitespace-pre-wrap">{message}</p>
      </div>
    </motion.div>
  );
}
