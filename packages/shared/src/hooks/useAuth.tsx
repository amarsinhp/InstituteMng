import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { hereUrl } from '@shared/lib/place';
import { supabase } from '@shared/integrations/supabase/client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  useEffect(() => {
    const ensureProfile = async (session: Session) => {
      // Create a minimal profile row if it doesn't exist yet.
      // Do NOT call this directly inside onAuthStateChange callback (deadlock risk).
      const u = session.user;
      const fullName = (u.user_metadata as any)?.full_name ?? null;

      await supabase
        .from('profiles')
        .upsert(
          {
            id: u.id,
            full_name: fullName,
          },
          { onConflict: 'id' }
        );
    };

    // Set up auth state listener FIRST
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);

      if (event === 'SIGNED_OUT') {
        // Shared phone: the next user must not see saved data of the last user, even offline.
        // The name matches cacheName in vite.config.ts.
        queryClient.clear();
        if ('caches' in window) caches.delete('supabase-cache').catch(() => {});
      }

      if (session) {
        setTimeout(() => {
          ensureProfile(session).catch(() => {
            // Intentionally silent: profile bootstrap should never block auth.
          });
        }, 0);
      }
    });

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);

      if (session) {
        setTimeout(() => {
          ensureProfile(session).catch(() => {
            // Intentionally silent.
          });
        }, 0);
      }
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  const signUp = async (email: string, password: string, fullName: string) => {
    const redirectUrl = hereUrl('/');
    
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: {
          full_name: fullName
        }
      }
    });
    
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
