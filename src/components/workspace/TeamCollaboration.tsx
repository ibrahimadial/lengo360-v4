import { useState, useEffect, useRef } from 'react';
import { User, Mail, Phone, MessageCircle, Video, MoreVertical, Search, MessageSquare, X, Minus, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import AvailabilityStatusBadge from '../common/AvailabilityStatusBadge';

interface TeamCollaborationProps {
  employees: any[];
  departmentFilter?: string | null;
}

interface DirectMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  is_read: boolean;
}

export default function TeamCollaboration({ employees, departmentFilter }: TeamCollaborationProps) {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'online' | 'offline'>('all');
  const [showChatModal, setShowChatModal] = useState(() => {
    const saved = localStorage.getItem('team_chat_open');
    return saved === 'true';
  });
  const [selectedEmployee, setSelectedEmployee] = useState<any>(() => {
    const saved = localStorage.getItem('team_chat_selected_employee');
    return saved ? JSON.parse(saved) : null;
  });
  const [chatMessage, setChatMessage] = useState('');
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [isChatMinimized, setIsChatMinimized] = useState(() => {
    const saved = localStorage.getItem('team_chat_minimized');
    return saved === 'true';
  });
  const [employeesWithDepts, setEmployeesWithDepts] = useState<any[]>([]);
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState<Map<string, number>>(new Map());
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Charger l'employé actuel
  useEffect(() => {
    const loadCurrentEmployee = async () => {
      if (!user) return;

      const { data } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (data) {
        setCurrentEmployeeId(data.id);
      }
    };

    loadCurrentEmployee();
  }, [user]);

  // Charger les départements des employés et compter les messages non lus
  useEffect(() => {
    const loadEmployeeDepartments = async () => {
      if (!employees.length || !currentEmployeeId) {
        setEmployeesWithDepts([]);
        return;
      }

      const employeeIds = employees.map(e => e.id);
      const { data } = await supabase
        .from('employees')
        .select('id, department_id, availability_status, availability_message')
        .in('id', employeeIds);

      const employeeDataMap = new Map(data?.map(d => [d.id, d]) || []);
      const enriched = employees.map(emp => {
        const empData = employeeDataMap.get(emp.id);
        return {
          ...emp,
          department_id: empData?.department_id || null,
          availability_status: empData?.availability_status || 'offline',
          availability_message: empData?.availability_message || null
        };
      });

      setEmployeesWithDepts(enriched);

      // Charger le compteur de messages non lus pour chaque employé
      const unreadCountsMap = new Map<string, number>();
      for (const emp of enriched) {
        const { count } = await supabase
          .from('workplace_direct_messages')
          .select('*', { count: 'exact', head: true })
          .eq('sender_id', emp.id)
          .eq('receiver_id', currentEmployeeId)
          .eq('is_read', false);

        if (count && count > 0) {
          unreadCountsMap.set(emp.id, count);
        }
      }
      setUnreadCounts(unreadCountsMap);
    };

    loadEmployeeDepartments();
  }, [employees, currentEmployeeId]);

  // Persister l'état du chat dans localStorage
  useEffect(() => {
    localStorage.setItem('team_chat_open', showChatModal.toString());
  }, [showChatModal]);

  useEffect(() => {
    if (selectedEmployee) {
      localStorage.setItem('team_chat_selected_employee', JSON.stringify(selectedEmployee));
    } else {
      localStorage.removeItem('team_chat_selected_employee');
    }
  }, [selectedEmployee]);

  useEffect(() => {
    localStorage.setItem('team_chat_minimized', isChatMinimized.toString());
  }, [isChatMinimized]);

  // Charger les messages depuis la base de données
  useEffect(() => {
    if (!selectedEmployee || !currentEmployeeId) return;

    const loadMessages = async () => {
      setLoadingMessages(true);
      try {
        const { data, error } = await supabase
          .from('workplace_direct_messages')
          .select('*')
          .or(`and(sender_id.eq.${currentEmployeeId},receiver_id.eq.${selectedEmployee.id}),and(sender_id.eq.${selectedEmployee.id},receiver_id.eq.${currentEmployeeId})`)
          .order('created_at', { ascending: true });

        if (error) throw error;

        if (data) {
          setMessages(data);
          // Marquer les messages reçus comme lus
          const unreadMessages = data.filter(
            (msg: DirectMessage) => msg.receiver_id === currentEmployeeId && !msg.is_read
          );

          if (unreadMessages.length > 0) {
            await Promise.all(
              unreadMessages.map((msg: DirectMessage) =>
                supabase
                  .from('workplace_direct_messages')
                  .update({ is_read: true, read_at: new Date().toISOString() })
                  .eq('id', msg.id)
              )
            );
          }
        }
      } catch (error) {
        console.error('Erreur lors du chargement des messages:', error);
      } finally {
        setLoadingMessages(false);
      }
    };

    loadMessages();

    // S'abonner aux nouveaux messages en temps réel (dans les deux sens)
    const channel = supabase
      .channel('direct_messages_conversation_' + currentEmployeeId + '_' + selectedEmployee.id)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'workplace_direct_messages'
        },
        (payload) => {
          const newMessage = payload.new as DirectMessage;

          // Vérifier si le message fait partie de cette conversation
          const isInConversation =
            (newMessage.sender_id === currentEmployeeId && newMessage.receiver_id === selectedEmployee.id) ||
            (newMessage.sender_id === selectedEmployee.id && newMessage.receiver_id === currentEmployeeId);

          if (isInConversation) {
            // Vérifier si le message n'existe pas déjà (éviter les doublons)
            setMessages((prev) => {
              const exists = prev.some(m => m.id === newMessage.id);
              if (exists) return prev;
              return [...prev, newMessage];
            });

            // Si c'est un message reçu, le marquer comme lu immédiatement
            if (newMessage.receiver_id === currentEmployeeId && !newMessage.is_read) {
              supabase
                .from('workplace_direct_messages')
                .update({ is_read: true, read_at: new Date().toISOString() })
                .eq('id', newMessage.id);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedEmployee, currentEmployeeId]);

  // S'abonner aux messages non lus pour mettre à jour les compteurs
  useEffect(() => {
    if (!currentEmployeeId) return;

    const channel = supabase
      .channel('unread_messages_' + currentEmployeeId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'workplace_direct_messages'
        },
        () => {
          // Recharger les compteurs de messages non lus
          employees.forEach(async (emp) => {
            const { count } = await supabase
              .from('workplace_direct_messages')
              .select('*', { count: 'exact', head: true })
              .eq('sender_id', emp.id)
              .eq('receiver_id', currentEmployeeId)
              .eq('is_read', false);

            setUnreadCounts((prev) => {
              const newMap = new Map(prev);
              if (count && count > 0) {
                newMap.set(emp.id, count);
              } else {
                newMap.delete(emp.id);
              }
              return newMap;
            });
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentEmployeeId, employees]);

  // Écouter l'événement pour ouvrir le chat depuis les notifications
  useEffect(() => {
    const handleOpenDirectMessage = async (event: CustomEvent) => {
      const { userId, userName } = event.detail;

      // Trouver l'employé correspondant à l'user_id
      const employee = employeesWithDepts.find(emp => emp.user_id === userId);

      if (employee) {
        setSelectedEmployee(employee);
        setShowChatModal(true);
        setIsChatMinimized(false);
      }
    };

    window.addEventListener('openDirectMessage', handleOpenDirectMessage as EventListener);

    return () => {
      window.removeEventListener('openDirectMessage', handleOpenDirectMessage as EventListener);
    };
  }, [employeesWithDepts]);

  // Scroll automatique vers le bas
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Charger l'employé sauvegardé au démarrage
  useEffect(() => {
    if (selectedEmployee && employees.length > 0) {
      const found = employees.find((e) => e.id === selectedEmployee.id);
      if (found) {
        setSelectedEmployee(found);
      }
    }
  }, [employees]);

  const sendMessage = async () => {
    if (!chatMessage.trim() || !selectedEmployee || !currentEmployeeId) return;

    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profileData?.company_id) return;

      const { data, error } = await supabase
        .from('workplace_direct_messages')
        .insert({
          company_id: profileData.company_id,
          sender_id: currentEmployeeId,
          receiver_id: selectedEmployee.id,
          content: chatMessage.trim()
        })
        .select()
        .single();

      if (error) throw error;

      // Le message sera ajouté automatiquement par l'abonnement realtime
      // Pas besoin de setMessages ici pour éviter les doublons
      setChatMessage('');
    } catch (error) {
      console.error('Erreur lors de l\'envoi du message:', error);
    }
  };

  const openChat = (employee: any) => {
    setSelectedEmployee(employee);
    setShowChatModal(true);
    setIsChatMinimized(false);

    // Réinitialiser le compteur de messages non lus pour cet employé
    setUnreadCounts((prev) => {
      const newMap = new Map(prev);
      newMap.delete(employee.id);
      return newMap;
    });
  };

  const filteredEmployees = employeesWithDepts.filter(emp => {
    // Ne pas afficher l'employé actuel dans la liste
    if (emp.id === currentEmployeeId) {
      return false;
    }

    const matchesSearch =
      emp.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emp.position?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDepartment = !departmentFilter || emp.department_id === departmentFilter;

    return matchesSearch && matchesDepartment;
  });

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 relative">
              <Search size={20} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Rechercher un collègue..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setFilterStatus('all')}
                className={`px-4 py-2 rounded-lg text-sm ${
                  filterStatus === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Tous ({filteredEmployees.length})
              </button>
              <button
                onClick={() => setFilterStatus('online')}
                className={`px-4 py-2 rounded-lg text-sm ${
                  filterStatus === 'online'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                En ligne
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEmployees.map((employee) => (
            <div key={employee.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex items-start gap-4 mb-4">
                <div className="relative">
                  {employee.photo_url ? (
                    <img
                      src={employee.photo_url}
                      alt={`${employee.first_name} ${employee.last_name}`}
                      className="w-16 h-16 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center">
                      <span className="text-white font-bold text-xl">
                        {employee.first_name[0]}{employee.last_name[0]}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-gray-900 truncate">
                    {employee.first_name} {employee.last_name}
                  </h3>
                  {employee.position && (
                    <p className="text-sm text-gray-600 truncate">{employee.position}</p>
                  )}
                  <div className="mt-1">
                    <AvailabilityStatusBadge
                      status={employee.availability_status || 'offline'}
                      message={employee.availability_message}
                      size="sm"
                      showLabel={false}
                    />
                  </div>
                </div>

                <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg">
                  <MoreVertical size={20} />
                </button>
              </div>

              {employee.email && (
                <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                  <Mail size={16} />
                  <span className="truncate">{employee.email}</span>
                </div>
              )}

              {employee.phone && (
                <div className="flex items-center gap-2 text-sm text-gray-600 mb-4">
                  <Phone size={16} />
                  <span>{employee.phone}</span>
                </div>
              )}

              <div className="flex gap-2 pt-4 border-t border-gray-200">
                <button
                  onClick={() => openChat(employee)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 text-sm relative">
                  <MessageSquare size={16} />
                  Chat
                  {unreadCounts.has(employee.id) && unreadCounts.get(employee.id)! > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                      {unreadCounts.get(employee.id)}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => alert('Fonction vidéo bientôt disponible')}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm">
                  <Video size={16} />
                </button>

                <a
                  href={`mailto:${employee.email}`}
                  className="flex items-center justify-center gap-2 px-3 py-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 text-sm"
                >
                  <Mail size={16} />
                </a>
              </div>
            </div>
          ))}
        </div>

        {filteredEmployees.length === 0 && (
          <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
            <User size={48} className="mx-auto text-gray-400 mb-3" />
            <p className="text-gray-600">Aucun employé trouvé</p>
          </div>
        )}
      </div>

      {showChatModal && selectedEmployee && (
        <div className={`fixed z-50 transition-all duration-300 ${
          isChatMinimized
            ? 'bottom-0 right-4 w-80'
            : 'bottom-0 right-4 w-96 h-[600px]'
        }`}>
          <div className="bg-white rounded-t-xl shadow-2xl flex flex-col h-full border border-gray-200">
            <div className="flex items-center justify-between p-3 border-b border-gray-200 bg-gradient-to-r from-blue-500 to-blue-600 rounded-t-xl cursor-pointer" onClick={() => setIsChatMinimized(!isChatMinimized)}>
              <div className="flex items-center gap-2 flex-1 min-w-0">
                {selectedEmployee.photo_url ? (
                  <img
                    src={selectedEmployee.photo_url}
                    alt={`${selectedEmployee.first_name} ${selectedEmployee.last_name}`}
                    className="w-8 h-8 rounded-full object-cover border-2 border-white flex-shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 font-bold text-xs">
                      {selectedEmployee.first_name[0]}{selectedEmployee.last_name[0]}
                    </span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-white text-sm truncate">
                    {selectedEmployee.first_name} {selectedEmployee.last_name}
                  </h3>
                  {selectedEmployee.position && (
                    <p className="text-xs text-blue-100 truncate">{selectedEmployee.position}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsChatMinimized(!isChatMinimized);
                  }}
                  className="p-1.5 text-white hover:bg-white hover:bg-opacity-20 rounded transition-colors"
                  title={isChatMinimized ? 'Agrandir' : 'Réduire'}
                >
                  <Minus size={18} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowChatModal(false);
                    setSelectedEmployee(null);
                    setChatMessage('');
                    setIsChatMinimized(false);
                  }}
                  className="p-1.5 text-white hover:bg-white hover:bg-opacity-20 rounded transition-colors"
                  title="Fermer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {!isChatMinimized && (
              <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
                {loadingMessages ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
                    <p className="text-gray-600">Chargement des messages...</p>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center py-12">
                    <MessageSquare size={48} className="mx-auto text-gray-400 mb-3" />
                    <p className="text-gray-600">Aucun message</p>
                    <p className="text-sm text-gray-500 mt-1">Commencez la conversation</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {messages.map((msg) => {
                      const isMine = msg.sender_id === currentEmployeeId;
                      const messageDate = new Date(msg.created_at);
                      const timeStr = messageDate.toLocaleTimeString('fr-FR', {
                        hour: '2-digit',
                        minute: '2-digit'
                      });

                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-xs md:max-w-md px-4 py-2 rounded-lg ${
                              isMine
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-gray-900 border border-gray-200'
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                            <p className={`text-xs mt-1 ${isMine ? 'text-blue-100' : 'text-gray-500'}`}>
                              {timeStr}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </div>
            )}

            {!isChatMinimized && (
              <div className="p-3 border-t border-gray-200 bg-white">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="Écrivez votre message..."
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={!currentEmployeeId}
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!chatMessage.trim() || !currentEmployeeId}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    <Send size={18} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
