import React from 'react';
import { CheckCircle2, Circle, Clock, Moon, PhoneOff } from 'lucide-react';

interface AvailabilityStatusBadgeProps {
  status: string;
  message?: string | null;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

const STATUS_CONFIG: Record<string, {
  label: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
}> = {
  available: {
    label: 'Disponible',
    icon: <CheckCircle2 className="h-3 w-3" />,
    color: 'text-green-600',
    bgColor: 'bg-green-100'
  },
  busy: {
    label: 'Occupé',
    icon: <Circle className="h-3 w-3 fill-current" />,
    color: 'text-red-600',
    bgColor: 'bg-red-100'
  },
  away: {
    label: 'Absent',
    icon: <Clock className="h-3 w-3" />,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-100'
  },
  dnd: {
    label: 'Ne pas déranger',
    icon: <Moon className="h-3 w-3" />,
    color: 'text-purple-600',
    bgColor: 'bg-purple-100'
  },
  offline: {
    label: 'Hors ligne',
    icon: <PhoneOff className="h-3 w-3" />,
    color: 'text-gray-600',
    bgColor: 'bg-gray-100'
  }
};

export default function AvailabilityStatusBadge({
  status,
  message,
  size = 'sm',
  showLabel = false
}: AvailabilityStatusBadgeProps) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.offline;

  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-2.5 py-1.5 text-sm',
    lg: 'px-3 py-2 text-base'
  };

  const iconSizeClasses = {
    sm: 'h-3 w-3',
    md: 'h-4 w-4',
    lg: 'h-5 w-5'
  };

  const IconComponent = React.cloneElement(config.icon as React.ReactElement, {
    className: iconSizeClasses[size]
  });

  if (showLabel) {
    return (
      <div className="inline-flex flex-col gap-1">
        <div className={`inline-flex items-center gap-1.5 rounded-full ${config.bgColor} ${config.color} ${sizeClasses[size]} font-medium`}>
          {IconComponent}
          <span>{config.label}</span>
        </div>
        {message && (
          <p className="text-xs text-gray-500 italic truncate max-w-xs">
            "{message}"
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full ${config.bgColor} ${config.color} ${sizeClasses[size]} font-medium`}
      title={message ? `${config.label} - ${message}` : config.label}
    >
      {IconComponent}
      {size !== 'sm' && <span>{config.label}</span>}
    </div>
  );
}
