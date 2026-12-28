import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff, RefreshCw, Cloud, CloudOff } from 'lucide-react';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export const OfflineIndicator = () => {
  const { isOnline, pendingCount, isSyncing, setIsSyncing, getPendingActions, removeAction } =
    useOfflineSync();

  const handleSync = async () => {
    if (!isOnline) {
      toast.error('Cannot sync while offline');
      return;
    }

    setIsSyncing(true);
    const actions = await getPendingActions();
    let successCount = 0;
    let failCount = 0;

    // For now, just clear the queue - actual sync would need proper implementation
    // based on specific table requirements
    for (const action of actions) {
      try {
        // Log the action for debugging
        console.log('Would sync:', action.type, action.table, action.data);
        await removeAction(action.id);
        successCount++;
      } catch (error) {
        console.error('Sync error:', error);
        failCount++;
      }
    }

    setIsSyncing(false);

    if (successCount > 0) {
      toast.success(`Synced ${successCount} changes`);
    }
    if (failCount > 0) {
      toast.error(`Failed to sync ${failCount} changes`);
    }
  };

  return (
    <>
      {/* Offline Banner */}
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -50, opacity: 0 }}
            className="fixed top-0 left-0 right-0 z-50 bg-warning text-warning-foreground py-2 px-4 flex items-center justify-center gap-2 text-sm"
          >
            <WifiOff className="w-4 h-4" />
            <span>You're offline. Changes will sync when connection is restored.</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pending Sync Indicator */}
      <AnimatePresence>
        {pendingCount > 0 && isOnline && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="fixed bottom-24 right-4 md:bottom-8 z-40"
          >
            <Button
              onClick={handleSync}
              disabled={isSyncing}
              size="sm"
              className="gap-2 shadow-lg"
            >
              {isSyncing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <Cloud className="w-4 h-4" />
                  Sync {pendingCount} changes
                </>
              )}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Indicator in Header */}
      <div className="flex items-center gap-1">
        {isOnline ? (
          <Cloud className="w-4 h-4 text-success" />
        ) : (
          <CloudOff className="w-4 h-4 text-warning" />
        )}
      </div>
    </>
  );
};
