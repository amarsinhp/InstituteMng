import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, User, Users, Clock, Loader2 } from 'lucide-react';
import { Input } from '@shared/components/ui/input';
import { Button } from '@shared/components/ui/button';
import { supabase } from '@shared/integrations/supabase/client';
import { useAuth } from '@shared/hooks/useAuth';
import { cn } from '@shared/lib/utils';
import type { Student, PersonalInfo, ContactInfo, FamilyInfo } from '@/types/database';

interface SearchResult {
  id: string;
  type: 'student';
  title: string;
  subtitle: string;
  meta?: string;
}

export function GlobalSearch() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load recent searches from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('recentSearches');
    if (saved) {
      setRecentSearches(JSON.parse(saved));
    }
  }, []);

  // Keyboard shortcut to open search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  // Debounced search
  const searchStudents = useCallback(async (searchQuery: string) => {
    if (!user || searchQuery.length < 2) {
      setResults([]);
      return;
    }

    setLoading(true);
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('organization_id')
        .eq('id', user.id)
        .single();

      if (!profile?.organization_id) return;

      const { data: students } = await supabase
        .from('students')
        .select('*')
        .eq('organization_id', profile.organization_id)
        .limit(10);

      if (!students) return;

      // Fuzzy search on client side
      const searchLower = searchQuery.toLowerCase();
      const filtered = students
        .map((s) => {
          const personalInfo = s.personal_info as unknown as PersonalInfo;
          const contactInfo = s.contact_info as unknown as ContactInfo;
          const familyInfo = s.family_info as unknown as FamilyInfo;
          
          const fullName = [
            personalInfo.first_name,
            personalInfo.middle_name,
            personalInfo.last_name
          ].filter(Boolean).join(' ').toLowerCase();
          
          const mobile = contactInfo.mobile?.toLowerCase() || '';
          const fatherName = familyInfo.father_name?.toLowerCase() || '';
          const fatherOccupation = familyInfo.father_occupation?.toLowerCase() || '';

          // Calculate match score
          let score = 0;
          if (fullName.includes(searchLower)) score += 10;
          if (fullName.startsWith(searchLower)) score += 5;
          if (mobile.includes(searchLower)) score += 8;
          if (fatherName.includes(searchLower)) score += 4;
          if (fatherOccupation.includes(searchLower)) score += 3;

          return { student: s, score, fullName, mobile, fatherName };
        })
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((item) => ({
          id: item.student.id,
          type: 'student' as const,
          title: item.fullName || 'Unknown',
          subtitle: item.mobile || 'No phone',
          meta: item.fatherName ? `Father: ${item.fatherName}` : undefined,
        }));

      setResults(filtered);
      setSelectedIndex(0);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Debounce effect
  useEffect(() => {
    const timer = setTimeout(() => {
      searchStudents(query);
    }, 300);

    return () => clearTimeout(timer);
  }, [query, searchStudents]);

  const handleSelect = (result: SearchResult) => {
    // Save to recent searches
    const updated = [query, ...recentSearches.filter((s) => s !== query)].slice(0, 5);
    setRecentSearches(updated);
    localStorage.setItem('recentSearches', JSON.stringify(updated));

    setOpen(false);
    setQuery('');
    navigate(`/students/${result.id}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      handleSelect(results[selectedIndex]);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="hidden sm:flex items-center gap-2 text-muted-foreground hover:text-foreground"
      >
        <Search className="w-4 h-4" />
        <span className="text-sm">Search...</span>
        <kbd className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium bg-muted rounded">
          ⌘K
        </kbd>
      </Button>

      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        className="sm:hidden"
      >
        <Search className="w-5 h-5" />
      </Button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50"
            />
            <motion.div
              ref={containerRef}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed left-1/2 top-[20%] -translate-x-1/2 w-full max-w-lg z-50 px-4"
            >
              <div className="glass-strong rounded-xl shadow-2xl overflow-hidden">
                <div className="flex items-center gap-2 p-4 border-b border-border">
                  <Search className="w-5 h-5 text-muted-foreground" />
                  <Input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Search students by name, phone, father's name..."
                    className="border-0 bg-transparent focus-visible:ring-0 text-lg"
                  />
                  {loading && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />}
                  <Button variant="ghost" size="icon" onClick={() => setOpen(false)}>
                    <X className="w-5 h-5" />
                  </Button>
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {results.length > 0 ? (
                    <div className="p-2">
                      {results.map((result, index) => (
                        <button
                          key={result.id}
                          onClick={() => handleSelect(result)}
                          className={cn(
                            'w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors',
                            index === selectedIndex
                              ? 'bg-primary/10 text-primary'
                              : 'hover:bg-muted'
                          )}
                        >
                          <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                            <User className="w-5 h-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{result.title}</p>
                            <p className="text-sm text-muted-foreground truncate">
                              {result.subtitle}
                            </p>
                            {result.meta && (
                              <p className="text-xs text-muted-foreground/70 truncate">
                                {result.meta}
                              </p>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : query.length >= 2 && !loading ? (
                    <div className="p-8 text-center">
                      <Users className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
                      <p className="text-muted-foreground">No students found</p>
                    </div>
                  ) : recentSearches.length > 0 && query.length === 0 ? (
                    <div className="p-2">
                      <p className="px-3 py-2 text-xs text-muted-foreground font-medium">
                        Recent Searches
                      </p>
                      {recentSearches.map((search, index) => (
                        <button
                          key={index}
                          onClick={() => setQuery(search)}
                          className="w-full flex items-center gap-3 p-3 rounded-lg text-left hover:bg-muted transition-colors"
                        >
                          <Clock className="w-4 h-4 text-muted-foreground" />
                          <span>{search}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="p-8 text-center">
                      <Search className="w-12 h-12 mx-auto text-muted-foreground/50 mb-3" />
                      <p className="text-muted-foreground">
                        Type at least 2 characters to search
                      </p>
                    </div>
                  )}
                </div>

                <div className="p-3 border-t border-border bg-muted/30">
                  <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <kbd className="px-1.5 py-0.5 bg-muted rounded">↑</kbd>
                      <kbd className="px-1.5 py-0.5 bg-muted rounded">↓</kbd>
                      Navigate
                    </span>
                    <span className="flex items-center gap-1">
                      <kbd className="px-1.5 py-0.5 bg-muted rounded">↵</kbd>
                      Select
                    </span>
                    <span className="flex items-center gap-1">
                      <kbd className="px-1.5 py-0.5 bg-muted rounded">esc</kbd>
                      Close
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
