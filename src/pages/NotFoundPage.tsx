import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '@/packages/ui';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="py-8">
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title="Page not found"
        description="The workspace page you opened does not exist or may have moved."
        ctaLabel="Back to dashboard"
        onCtaClick={() => navigate('/app')}
      />
    </div>
  );
}
