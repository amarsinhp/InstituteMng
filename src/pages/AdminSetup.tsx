import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { APP_NAME } from '@/config/app';
import { supabase } from '@/integrations/supabase/client';
import { PageLoader } from '@/components/ui/loading-skeleton';

const AdminSetup = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [checking, setChecking] = useState(true);
  const [superAdminExists, setSuperAdminExists] = useState(false);
  const [isPromoting, setIsPromoting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const checkSuperAdminExists = async () => {
      try {
        // Check if any super_admin role exists using the is_super_admin function
        // We'll try to query user_roles - if RLS blocks us, we call the edge function to check
        const { data, error } = await supabase
          .from('user_roles')
          .select('id')
          .eq('role', 'super_admin')
          .limit(1);

        // If we get data or no error, check the result
        if (!error) {
          setSuperAdminExists(data && data.length > 0);
        } else {
          // RLS might block this, assume we need to try setup
          setSuperAdminExists(false);
        }
      } catch (err) {
        console.error('Error checking super admin:', err);
        setSuperAdminExists(false);
      } finally {
        setChecking(false);
      }
    };

    if (!authLoading && user) {
      checkSuperAdminExists();
    } else if (!authLoading && !user) {
      setChecking(false);
    }
  }, [authLoading, user]);

  const handleSetupSuperAdmin = async () => {
    if (!user) {
      toast({
        title: 'Not logged in',
        description: 'Please log in first to become a super admin.',
        variant: 'destructive',
      });
      navigate('/auth');
      return;
    }

    setIsPromoting(true);

    try {
      const { data, error } = await supabase.functions.invoke('setup-super-admin');

      if (error) {
        console.error('Edge function error:', error);
        toast({
          title: 'Setup failed',
          description: error.message || 'Failed to setup super admin',
          variant: 'destructive',
        });
        return;
      }

      if (data?.error) {
        toast({
          title: 'Setup failed',
          description: data.error,
          variant: 'destructive',
        });
        if (data.error.includes('already exists')) {
          setSuperAdminExists(true);
        }
        return;
      }

      setSuccess(true);
      toast({
        title: 'Success!',
        description: 'You are now a super admin. Redirecting to admin panel...',
      });

      // Wait a moment then redirect
      setTimeout(() => {
        navigate('/admin');
      }, 2000);

    } catch (err: any) {
      console.error('Setup error:', err);
      toast({
        title: 'Setup failed',
        description: err.message || 'An unexpected error occurred',
        variant: 'destructive',
      });
    } finally {
      setIsPromoting(false);
    }
  };

  if (authLoading || checking) {
    return <PageLoader />;
  }

  // Not logged in
  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full glass">
          <CardHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-muted-foreground" />
            </div>
            <CardTitle className="text-2xl">Login Required</CardTitle>
            <CardDescription>
              You need to be logged in to setup the super admin account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              className="w-full gradient-bg" 
              onClick={() => {
                sessionStorage.setItem('adminSetupIntent', 'true');
                navigate('/auth');
              }}
            >
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Super admin already exists
  if (superAdminExists && !success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full glass">
          <CardHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-amber-500" />
            </div>
            <CardTitle className="text-2xl">Setup Already Complete</CardTitle>
            <CardDescription>
              A super admin has already been configured for this system. This one-time setup cannot be run again.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground text-center">
              If you need super admin access, please contact the existing super admin.
            </p>
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => navigate('/')}
            >
              Go Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Success state
  if (success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', duration: 0.5 }}
        >
          <Card className="max-w-md w-full glass">
            <CardHeader className="text-center">
              <motion.div 
                className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: 'spring' }}
              >
                <ShieldCheck className="w-10 h-10 text-green-500" />
              </motion.div>
              <CardTitle className="text-2xl text-green-600">Setup Complete!</CardTitle>
              <CardDescription>
                You are now the super admin of {APP_NAME}.
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <p className="text-sm text-muted-foreground mb-4">
                Redirecting to admin panel...
              </p>
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  // Setup form
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <Card className="glass">
          <CardHeader className="text-center">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Shield className="w-10 h-10 text-primary" />
            </div>
            <CardTitle className="text-2xl">Super Admin Setup</CardTitle>
            <CardDescription>
              This is a one-time setup to create the first super admin account for {APP_NAME}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="p-4 rounded-lg bg-muted/50 space-y-2">
              <p className="text-sm font-medium">Logged in as:</p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>

            <div className="space-y-2 text-sm text-muted-foreground">
              <p>• This will grant you full administrative access</p>
              <p>• You can manage all organizations and users</p>
              <p>• This action cannot be undone</p>
              <p>• Only the first user to complete this becomes super admin</p>
            </div>

            <Button 
              className="w-full gradient-bg h-12 text-lg" 
              onClick={handleSetupSuperAdmin}
              disabled={isPromoting}
            >
              {isPromoting ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Setting up...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 mr-2" />
                  Become Super Admin
                </>
              )}
            </Button>

            <Button 
              variant="ghost" 
              className="w-full"
              onClick={() => navigate('/')}
            >
              Cancel
            </Button>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
};

export default AdminSetup;
