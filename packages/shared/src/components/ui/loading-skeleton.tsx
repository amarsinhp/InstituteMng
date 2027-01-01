import { cn } from "@shared/lib/utils";

interface LoadingSkeletonProps {
  className?: string;
  variant?: 'text' | 'circle' | 'rect' | 'card';
  lines?: number;
}

export function LoadingSkeleton({ 
  className, 
  variant = 'text',
  lines = 1 
}: LoadingSkeletonProps) {
  if (variant === 'card') {
    return (
      <div className={cn("glass rounded-lg p-4 space-y-3", className)}>
        <div className="h-4 bg-muted rounded animate-pulse w-3/4" />
        <div className="h-3 bg-muted rounded animate-pulse w-1/2" />
        <div className="h-3 bg-muted rounded animate-pulse w-2/3" />
      </div>
    );
  }

  if (variant === 'circle') {
    return (
      <div className={cn(
        "rounded-full bg-muted animate-pulse",
        className
      )} />
    );
  }

  if (variant === 'rect') {
    return (
      <div className={cn(
        "rounded-lg bg-muted animate-pulse",
        className
      )} />
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <div 
          key={i}
          className="h-4 bg-muted rounded animate-pulse"
          style={{ width: `${Math.random() * 40 + 60}%` }}
        />
      ))}
    </div>
  );
}

export function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <div className="relative w-16 h-16 mx-auto">
          <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-primary animate-spin" />
        </div>
        <p className="text-muted-foreground animate-pulse">Loading...</p>
      </div>
    </div>
  );
}
