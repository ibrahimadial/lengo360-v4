import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, Circle, Clock, Moon, PhoneOff, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface AvailabilityStatus {
  value: string;
  label: string;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
}

const STATUSES: AvailabilityStatus[] = [
  {
    value: 'available',
    label: 'Disponible',
    icon: <CheckCircle2 className="h-4 w-4" />,
    color: 'text-green-600',
    bgColor: 'bg-green-100'
  },
  {
    value: 'busy',
    label: 'Occupé',
    icon: <Circle className="h-4 w-4 fill-current" />,
    color: 'text-red-600',
    bgColor: 'bg-red-100'
  },
  {
    value: 'away',
    label: 'Absent',
    icon: <Clock className="h-4 w-4" />,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-100'
  },
  {
    value: 'dnd',
    label: 'Ne pas déranger',
    icon: <Moon className="h-4 w-4" />,
    color: 'text-purple-600',
    bgColor: 'bg-purple-100'
  },
  {
    value: 'offline',
    label: 'Hors ligne',
    icon: <PhoneOff className="h-4 w-4" />,
    color: 'text-gray-600',
    bgColor: 'bg-gray-100'
  }
];

export default function AvailabilityStatusPicker() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<string>('available');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [showMessageInput, setShowMessageInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      loadCurrentStatus();
    }
  }, [user]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setShowMessageInput(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const loadCurrentStatus = async () => {
    try {
      // Try to find by user_id first
      let { data, error } = await supabase
        .from('employees')
        .select('availability_status, availability_message')
        .eq('user_id', user?.id)
        .maybeSingle();

      // If not found, try by email
      if (!data && user?.email) {
        const result = await supabase
          .from('employees')
          .select('availability_status, availability_message')
          .eq('email', user.email)
          .maybeSingle();

        data = result.data;
        error = result.error;
      }

      if (error) throw error;

      if (data) {
        setCurrentStatus(data.availability_status || 'available');
        setStatusMessage(data.availability_message || '');
      }
    } catch (error) {
      console.error('Error loading status:', error);
    }
  };

  const updateStatus = async (status: string, message?: string) => {
    if (!user) return;

    setLoading(true);
    try {
      // Try to update by user_id first
      let { error, count } = await supabase
        .from('employees')
        .update({
          availability_status: status,
          availability_message: message || null,
          status_updated_at: new Date().toISOString()
        })
        .eq('user_id', user.id);

      // If no rows updated, try by email
      if (!error && count === 0) {
        const result = await supabase
          .from('employees')
          .update({
            availability_status: status,
            availability_message: message || null,
            status_updated_at: new Date().toISOString()
          })
          .eq('email', user.email);

        error = result.error;
      }

      if (error) throw error;

      setCurrentStatus(status);
      setStatusMessage(message || '');
      setIsOpen(false);
      setShowMessageInput(false);
    } catch (error: any) {
      console.error('Error updating status:', error);
      alert('Erreur lors de la mise à jour du statut: ' + (error.message || 'Erreur inconnue'));
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = (status: string) => {
    if (status === currentStatus) {
      setIsOpen(false);
      return;
    }
    updateStatus(status);
  };

  const getCurrentStatusInfo = () => {
    return STATUSES.find(s => s.value === currentStatus) || STATUSES[0];
  };

  const statusInfo = getCurrentStatusInfo();

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${statusInfo.bgColor} ${statusInfo.color} hover:opacity-80`}
        disabled={loading}
      >
        {statusInfo.icon}
        <span className="text-sm font-medium">{statusInfo.label}</span>
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50">
          <div className="px-3 py-2 border-b border-gray-200">
            <h3 className="text-sm font-semibold text-gray-900">Changer votre statut</h3>
          </div>

          <div className="py-2">
            {STATUSES.map((status) => (
              <button
                key={status.value}
                onClick={() => handleStatusChange(status.value)}
                className={`w-full flex items-center gap-3 px-4 py-2 hover:bg-gray-50 transition-colors ${
                  currentStatus === status.value ? 'bg-blue-50' : ''
                }`}
              >
                <span className={status.color}>{status.icon}</span>
                <span className="text-sm text-gray-900">{status.label}</span>
                {currentStatus === status.value && (
                  <CheckCircle2 className="h-4 w-4 text-blue-600 ml-auto" />
                )}
              </button>
            ))}
          </div>

          {!showMessageInput ? (
            <div className="px-3 py-2 border-t border-gray-200">
              <button
                onClick={() => setShowMessageInput(true)}
                className="w-full text-left text-sm text-blue-600 hover:text-blue-700 hover:bg-blue-50 px-2 py-2 rounded transition-colors"
              >
                {statusMessage ? '✏️ Modifier le message' : '➕ Ajouter un message de statut'}
              </button>
              {statusMessage && (
                <p className="text-xs text-gray-500 mt-2 px-2 truncate italic">"{statusMessage}"</p>
              )}
            </div>
          ) : (
            <div className="px-3 py-2 border-t border-gray-200">
              <div className="flex items-start gap-2">
                <input
                  type="text"
                  value={statusMessage}
                  onChange={(e) => setStatusMessage(e.target.value)}
                  placeholder="Ex: En réunion jusqu'à 15h"
                  className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  maxLength={100}
                  autoFocus
                />
                <button
                  onClick={() => updateStatus(currentStatus, statusMessage)}
                  disabled={loading}
                  className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                >
                  <CheckCircle2 className="h-5 w-5" />
                </button>
                <button
                  onClick={() => {
                    setShowMessageInput(false);
                    loadCurrentStatus();
                  }}
                  className="p-2 text-gray-600 hover:bg-gray-50 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {statusMessage.length}/100 caractères
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
