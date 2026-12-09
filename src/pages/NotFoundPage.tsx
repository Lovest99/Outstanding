import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '@/packages/ui';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="py-8 space-y-4">
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title="Page not found"
        description="The workspace page you opened does not exist or may have moved."
        ctaLabel="Back to dashboard"
        onCtaClick={() => navigate('/app')}
      />
      <div className="text-center">
        <Link
          to="/"
          className="text-xs font-medium text-slate-500 hover:text-slate-900 hover:underline underline-offset-4"
        >
          Return to product overview
        </Link>
      </div>
    </div>
  );
}
