import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Mail, Lock, User, Eye, EyeOff, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Header } from '@/components/layout/Header';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const signInSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signUpSchema = signInSchema.extend({
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type SignInData = z.infer<typeof signInSchema>;
type SignUpData = z.infer<typeof signUpSchema>;

const Auth = () => {
  const [searchParams] = useSearchParams();
  const isRegistering = searchParams.get('register') === 'true';
  const orgId = searchParams.get('org');
  const next = searchParams.get('next');
  
  const [mode, setMode] = useState<'signin' | 'signup'>(isRegistering ? 'signup' : 'signin');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showAdminSetup, setShowAdminSetup] = useState(false);
  
  const navigate = useNavigate();
  const { user, signIn, signUp } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    // Check if super admin exists
    const checkSuperAdmin = async () => {
      try {
        const { data, error } = await supabase
          .from('user_roles')
          .select('id')
          .eq('role', 'super_admin')
          .limit(1);

        // If RLS blocks the query, still show the link so the user can proceed.
        if (error) {
          setShowAdminSetup(true);
          return;
        }

        if (!data || data.length === 0) {
          setShowAdminSetup(true);
        }
      } catch {
        setShowAdminSetup(true);
      }
    };

    checkSuperAdmin();
  }, []);

  useEffect(() => {
    const linkPendingOrgIfAny = async () => {
      const pending = sessionStorage.getItem('pendingOrgId');
      if (!pending) return;

      try {
        await linkUserToOrganization(pending);
      } finally {
        sessionStorage.removeItem('pendingOrgId');
      }
    };

    if (user) {
      // Check if there's an admin setup intent stored
      const adminSetupIntent = sessionStorage.getItem('adminSetupIntent');
      if (adminSetupIntent) {
        sessionStorage.removeItem('adminSetupIntent');
        navigate('/admin/setup');
        return;
      }

      // If the user just verified + logged in from the org registration flow, link them now.
      linkPendingOrgIfAny();

      navigate(next || '/dashboard');
    }
  }, [user, navigate, next]);

  const signInForm = useForm<SignInData>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const signUpForm = useForm<SignUpData>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: '', password: '', confirmPassword: '', fullName: '' },
  });

  const linkUserToOrganization = async (orgIdToLink: string) => {
    const { data: authData } = await supabase.auth.getUser();
    const currentUser = authData.user;
    if (!currentUser) return;

    // Link the signed-in user to the organization so org-scoped pages can load.
    // IMPORTANT: do NOT assign elevated roles from the client (security).
    await supabase
      .from('profiles')
      .upsert({ id: currentUser.id, organization_id: orgIdToLink }, { onConflict: 'id' });
  };

  const handleSignIn = async (data: SignInData) => {
    setIsLoading(true);
    const { error } = await signIn(data.email, data.password);
    setIsLoading(false);

    if (error) {
      toast({
        title: 'Sign in failed',
        description: error.message || 'Invalid email or password',
        variant: 'destructive',
      });
      return;
    }

    // If this auth session is coming from the organization registration flow,
    // link the user to that organization before navigating.
    if (orgId) {
      try {
        await linkUserToOrganization(orgId);
      } catch {
        // Non-fatal; user can retry from Settings later.
      }
    }

    toast({ title: 'Welcome back!' });
    navigate(next || '/dashboard');
  };

  const handleSignUp = async (data: SignUpData) => {
    setIsLoading(true);
    const { error } = await signUp(data.email, data.password, data.fullName);

    if (error) {
      setIsLoading(false);

      if (error.message.includes('already registered')) {
        toast({
          title: 'Account exists',
          description: 'This email is already registered. Please sign in.',
          variant: 'destructive',
        });
        setMode('signin');
      } else {
        toast({
          title: 'Sign up failed',
          description: error.message,
          variant: 'destructive',
        });
      }
      return;
    }

    // If we're in the org registration flow, remember it so we can link after the first login.
    // (Email confirmation may prevent an immediate session.)
    if (orgId) {
      sessionStorage.setItem('pendingOrgId', orgId);
    }

    setIsLoading(false);
    toast({
      title: 'Account created!',
      description: 'Please check your email to verify your account, then sign in to continue.',
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Header title="InstuCRM" />
      
      <main className="container max-w-md mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <Link to="/">
            <Button variant="ghost" size="sm" className="mb-6">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>

          <div className="glass rounded-2xl p-6 md:p-8">
            {/* Tabs */}
            <div className="flex rounded-xl bg-muted p-1 mb-8">
              <button
                onClick={() => setMode('signin')}
                className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                  mode === 'signin'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => setMode('signup')}
                className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
                  mode === 'signup'
                    ? 'bg-background shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Sign Up
              </button>
            </div>

            <AnimatePresence mode="wait">
              {mode === 'signin' ? (
                <motion.div
                  key="signin"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ duration: 0.2 }}
                >
                  <h2 className="text-2xl font-bold mb-2">Welcome back</h2>
                  <p className="text-muted-foreground mb-6">Sign in to your account</p>

                  <Form {...signInForm}>
                    <form onSubmit={signInForm.handleSubmit(handleSignIn)} className="space-y-4">
                      <FormField
                        control={signInForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Mail className="w-4 h-4" />
                              Email
                            </FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="you@example.com" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={signInForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Lock className="w-4 h-4" />
                              Password
                            </FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input 
                                  type={showPassword ? 'text' : 'password'} 
                                  placeholder="••••••••" 
                                  {...field} 
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPassword(!showPassword)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button 
                        type="submit" 
                        className="w-full gradient-bg hover:opacity-90 h-12" 
                        disabled={isLoading}
                      >
                        {isLoading ? 'Signing in...' : 'Sign In'}
                      </Button>
                    </form>
                  </Form>
                </motion.div>
              ) : (
                <motion.div
                  key="signup"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  <h2 className="text-2xl font-bold mb-2">Create account</h2>
                  <p className="text-muted-foreground mb-6">
                    {orgId ? 'Complete your registration' : 'Get started with InstuCRM'}
                  </p>

                  <Form {...signUpForm}>
                    <form onSubmit={signUpForm.handleSubmit(handleSignUp)} className="space-y-4">
                      <FormField
                        control={signUpForm.control}
                        name="fullName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <User className="w-4 h-4" />
                              Full Name
                            </FormLabel>
                            <FormControl>
                              <Input placeholder="John Doe" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={signUpForm.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Mail className="w-4 h-4" />
                              Email
                            </FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="you@example.com" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={signUpForm.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Lock className="w-4 h-4" />
                              Password
                            </FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input 
                                  type={showPassword ? 'text' : 'password'} 
                                  placeholder="••••••••" 
                                  {...field} 
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPassword(!showPassword)}
                                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={signUpForm.control}
                        name="confirmPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center gap-2">
                              <Lock className="w-4 h-4" />
                              Confirm Password
                            </FormLabel>
                            <FormControl>
                              <Input 
                                type={showPassword ? 'text' : 'password'} 
                                placeholder="••••••••" 
                                {...field} 
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <Button 
                        type="submit" 
                        className="w-full gradient-bg hover:opacity-90 h-12" 
                        disabled={isLoading}
                      >
                        {isLoading ? 'Creating account...' : 'Create Account'}
                      </Button>
                    </form>
                  </Form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Don't have an institute registered?{' '}
            <Link to="/register" className="text-primary hover:underline">
              Register here
            </Link>
          </p>

          {/* Super Admin Setup Link */}
          {showAdminSetup && (
            <div className="text-center mt-4 p-3 rounded-lg bg-primary/5 border border-primary/20">
              {user ? (
                <Link 
                  to="/admin/setup" 
                  className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                >
                  <Shield className="w-4 h-4" />
                  Continue to Super Admin Setup →
                </Link>
              ) : (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">No super admin configured yet</p>
                  <button
                    type="button"
                    onClick={() => {
                      // Store intent in sessionStorage and prompt user to sign in/up
                      sessionStorage.setItem('adminSetupIntent', 'true');
                      toast({
                        title: 'Sign in required',
                        description: 'Please sign in or create an account first, then you\'ll be redirected to setup.',
                      });
                    }}
                    className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                  >
                    <Shield className="w-4 h-4" />
                    First time? Setup Super Admin
                  </button>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
};

export default Auth;
