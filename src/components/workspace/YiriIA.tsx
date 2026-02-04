import { useState, useEffect, useRef } from 'react';
import { Sparkles, Send, Loader, User, Bot, BarChart3, Calendar, FileText, CheckCircle, TrendingUp, X, RotateCcw, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { sanitizeHtml } from '../../utils/sanitize';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

interface Suggestion {
  id: string;
  icon: any;
  title: string;
  description: string;
  action: string;
}

interface YiriIAProps {
  onClose?: () => void;
}

const formatMessageContent = (content: string) => {
  let formatted = content;

  // Nettoyer les astérisques isolés en début de ligne
  formatted = formatted.replace(/^\*\s+(.+)$/gm, '- $1');

  // Convertir **texte** en gras
  formatted = formatted.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold">$1</strong>');

  // Convertir les listes avec - en début de ligne
  formatted = formatted.replace(/^-\s+(.+)$/gm, '<div class="pl-6 my-1 flex items-start"><span class="mr-2">•</span><span>$1</span></div>');

  // Convertir les numéros de liste
  formatted = formatted.replace(/^(\d+)\.\s+(.+)$/gm, '<div class="pl-6 my-1 flex items-start"><span class="mr-2 font-medium">$1.</span><span>$2</span></div>');

  // Ajouter des espacements entre les paragraphes
  formatted = formatted.replace(/\n\n/g, '<div class="my-3"></div>');

  // Convertir les sauts de ligne simples
  formatted = formatted.replace(/\n/g, '<br />');

  // ✅ SÉCURITÉ: Sanitiser le HTML pour prévenir les XSS
  return sanitizeHtml(formatted, {
    ALLOWED_TAGS: ['strong', 'br', 'div', 'span', 'code', 'pre'],
    ALLOWED_ATTR: ['class']
  });
};

export default function YiriIA({ onClose }: YiriIAProps = {}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [companyName, setCompanyName] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  const suggestions: Suggestion[] = [
    {
      id: '2',
      icon: CheckCircle,
      title: 'Validation en attente',
      description: 'Tu n\'as pas encore validé le rapport de Fatou',
      action: 'Veux-tu le faire maintenant ?'
    },
    {
      id: '3',
      icon: BarChart3,
      title: 'Rapport d\'activité',
      description: 'L\'équipe vente a traité 42 tickets clients',
      action: 'Voir le rapport complet'
    },
    {
      id: '4',
      icon: TrendingUp,
      title: 'Performance',
      description: '3 nouveaux contrats enregistrés aujourd\'hui',
      action: 'Voir les détails'
    },
    {
      id: '5',
      icon: Calendar,
      title: 'Réunions',
      description: 'Tu as 3 réunions prévues demain',
      action: 'Préparer l\'agenda'
    },
    {
      id: '6',
      icon: FileText,
      title: 'Documents',
      description: '5 documents en attente de signature',
      action: 'Consulter les documents'
    }
  ];

  useEffect(() => {
    const initializeYiriIA = async () => {
      // Charger d'abord les données de l'employé
      await fetchEmployeeData();
    };
    initializeYiriIA();
  }, []);

  // Charger la conversation une fois que les données de l'employé sont disponibles
  useEffect(() => {
    if (employeeName) {
      loadOrCreateConversation();
    }
  }, [employeeName]);

  // Message de bienvenue maintenant géré directement dans loadOrCreateConversation

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchEmployeeData = async () => {
    if (!user) return;

    const { data: profileData } = await supabase
      .from('profiles')
      .select('first_name, last_name, company_id')
      .eq('id', user.id)
      .maybeSingle();

    if (profileData) {
      const fullName = `${profileData.first_name || ''} ${profileData.last_name || ''}`.trim() || 'cher utilisateur';
      setEmployeeName(fullName);

      if (profileData.company_id) {
        const { data: companyData } = await supabase
          .from('companies')
          .select('name')
          .eq('id', profileData.company_id)
          .maybeSingle();

        if (companyData?.name) {
          setCompanyName(companyData.name);
        }
      }
    }
  };

  const loadOrCreateConversation = async () => {
    if (!user) return;

    try {
      setLoadingHistory(true);

      const { data: profileData } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profileData?.company_id) return;

      // Chercher une conversation active existante
      const { data: existingConversation } = await supabase
        .from('yiri_ai_conversations')
        .select('id, messages_count')
        .eq('user_id', user.id)
        .eq('company_id', profileData.company_id)
        .eq('assistance_type', 'decision')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingConversation) {
        setConversationId(existingConversation.id);
        // Charger les messages depuis la base de données
        const hasMessages = await loadMessagesFromDatabase(existingConversation.id);

        // Si pas de messages dans l'historique, créer le message de bienvenue
        if (!hasMessages && employeeName) {
          const welcomeMessage: Message = {
            id: Date.now().toString(),
            role: 'assistant',
            content: `Bonjour ! Je suis YIRI IA, ton collègue invisible. Je suis là pour t'aider à gérer ton activité quotidienne, analyser tes performances et te suggérer des actions pertinentes. Comment puis-je t'aider aujourd'hui ${employeeName} ?`,
            timestamp: new Date()
          };
          setMessages([welcomeMessage]);
          await saveMessageToDatabase(welcomeMessage, existingConversation.id);
        }
      } else {
        // Créer une nouvelle conversation
        const { data: newConversation } = await supabase
          .from('yiri_ai_conversations')
          .insert({
            company_id: profileData.company_id,
            user_id: user.id,
            title: 'Workspace Chat',
            assistance_type: 'decision',
            messages_count: 0
          })
          .select('id')
          .single();

        if (newConversation) {
          setConversationId(newConversation.id);
        }
      }
    } catch (error) {
      console.error('Erreur lors du chargement de la conversation:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadMessagesFromDatabase = async (convId: string): Promise<boolean> => {
    try {
      const { data: dbMessages } = await supabase
        .from('yiri_ai_messages')
        .select('id, role, content, created_at')
        .eq('conversation_id', convId)
        .order('created_at', { ascending: true });

      if (dbMessages && dbMessages.length > 0) {
        const formattedMessages: Message[] = dbMessages.map(msg => ({
          id: msg.id,
          role: msg.role as 'user' | 'assistant' | 'system',
          content: msg.content,
          timestamp: new Date(msg.created_at)
        }));
        setMessages(formattedMessages);
        return true; // Indique que des messages ont été chargés
      }
      return false; // Aucun message chargé
    } catch (error) {
      console.error('Erreur lors du chargement des messages:', error);
      return false;
    }
  };

  const saveMessageToDatabase = async (message: Message, convId: string) => {
    try {
      if (message.role === 'system') return; // Ne pas sauvegarder les messages système

      await supabase
        .from('yiri_ai_messages')
        .insert({
          conversation_id: convId,
          role: message.role,
          content: message.content
        });

      // Mettre à jour le compteur et la dernière activité
      await supabase
        .from('yiri_ai_conversations')
        .update({
          last_message: message.content.substring(0, 200),
          updated_at: new Date().toISOString()
        })
        .eq('id', convId);

      // Incrémenter le compteur de messages
      await supabase.rpc('increment', {
        table_name: 'yiri_ai_conversations',
        row_id: convId,
        column_name: 'messages_count'
      }).catch(() => {
        // Si la fonction RPC n'existe pas, on fait une mise à jour simple
        supabase
          .from('yiri_ai_conversations')
          .select('messages_count')
          .eq('id', convId)
          .single()
          .then(({ data }) => {
            if (data) {
              supabase
                .from('yiri_ai_conversations')
                .update({ messages_count: (data.messages_count || 0) + 1 })
                .eq('id', convId);
            }
          });
      });
    } catch (error) {
      console.error('Erreur lors de la sauvegarde du message:', error);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const sendMessageToAI = async (messageContent: string, additionalContext: string = '') => {
    if (!conversationId) return;

    try {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profileData?.company_id) {
        throw new Error('Company ID not found');
      }

      const context = `Entreprise: ${companyName}\nUtilisateur: ${employeeName}${additionalContext ? '\n' + additionalContext : ''}`;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/yiri-ai-chat`;

      const { data: { session } } = await supabase.auth.getSession();

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({
          messages: messages
            .filter(m => m.role !== 'system')
            .map(m => ({ role: m.role, content: m.content }))
            .concat([{ role: 'user', content: messageContent }]),
          company_id: profileData.company_id,
          user_id: user.id,
          assistance_type: 'decision',
          context: context,
          enableWebSearch: false,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.error || 'Erreur lors de la communication avec l\'AI');
      }

      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.message,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiResponse]);
      await saveMessageToDatabase(aiResponse, conversationId);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Désolé, une erreur s'est produite. ${error instanceof Error ? error.message : 'Veuillez réessayer.'}`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
      await saveMessageToDatabase(errorMessage, conversationId);
    }
  };

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || loading || !user || !conversationId) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    await saveMessageToDatabase(userMessage, conversationId);

    const messageContent = inputMessage;
    setInputMessage('');
    setLoading(true);

    await sendMessageToAI(messageContent);
    setLoading(false);
  };

  const handleSuggestionClick = async (suggestion: Suggestion) => {
    if (loading || !user || !conversationId) return;

    const message: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: suggestion.action,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, message]);
    await saveMessageToDatabase(message, conversationId);
    setLoading(true);

    const additionalContext = `Suggestion: ${suggestion.title} - ${suggestion.description}`;
    await sendMessageToAI(suggestion.action, additionalContext);
    setLoading(false);
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  };

  const createNewConversation = async () => {
    if (!user || loadingHistory) return;

    const confirmNew = window.confirm('Voulez-vous démarrer une nouvelle conversation ? L\'historique actuel sera conservé et vous pourrez y revenir plus tard.');
    if (!confirmNew) return;

    try {
      setLoadingHistory(true);
      setMessages([]);

      const { data: profileData } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .maybeSingle();

      if (!profileData?.company_id) return;

      const { data: newConversation } = await supabase
        .from('yiri_ai_conversations')
        .insert({
          company_id: profileData.company_id,
          user_id: user.id,
          title: `Workspace Chat - ${new Date().toLocaleDateString('fr-FR')}`,
          assistance_type: 'decision',
          messages_count: 0
        })
        .select('id')
        .single();

      if (newConversation) {
        setConversationId(newConversation.id);

        // Créer un nouveau message de bienvenue
        const welcomeMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: `Bonjour ! Je suis YIRI IA, ton collègue invisible. Je suis là pour t'aider à gérer ton activité quotidienne, analyser tes performances et te suggérer des actions pertinentes. Comment puis-je t'aider aujourd'hui ${employeeName} ?`,
          timestamp: new Date()
        };
        setMessages([welcomeMessage]);
        await saveMessageToDatabase(welcomeMessage, newConversation.id);
      }
    } catch (error) {
      console.error('Erreur lors de la création de la conversation:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-gray-50 h-[calc(100vh-8rem)] overflow-hidden">
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white px-6 py-4 shadow-lg flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-lg">
            <img
              src="/yiri-logo.svg"
              alt="Yiri AI"
              className="w-10 h-10 object-contain"
            />
          </div>
          <div>
            <h1 className="text-2xl font-bold">YIRI IA</h1>
            <p className="text-sm text-purple-100">Ton collègue invisible</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={createNewConversation}
            className="p-2 hover:bg-white/10 rounded-lg transition-colors group relative"
            title="Nouvelle conversation"
            disabled={loadingHistory}
          >
            <RotateCcw size={20} className={loadingHistory ? 'opacity-50' : ''} />
            <span className="absolute bottom-full right-0 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
              Nouvelle conversation
            </span>
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/10 rounded-lg transition-colors"
              title="Réduire"
            >
              <X size={24} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex min-h-0">
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-4 min-h-0">
            {loadingHistory && (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <Loader size={32} className="text-purple-600 animate-spin mx-auto mb-4" />
                  <p className="text-gray-600">Chargement de l'historique...</p>
                </div>
              </div>
            )}

            {!loadingHistory && messages.map((message) => (
              <div
                key={message.id}
                className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div
                  className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                    message.role === 'user'
                      ? 'bg-blue-600'
                      : ''
                  }`}
                >
                  {message.role === 'user' ? (
                    <User size={20} className="text-white" />
                  ) : (
                    <img
                      src="/yiri-logo.svg"
                      alt="Yiri AI"
                      className="w-10 h-10 object-contain"
                    />
                  )}
                </div>
                <div
                  className={`flex-1 max-w-2xl ${
                    message.role === 'user' ? 'text-right' : 'text-left'
                  }`}
                >
                  <div
                    className={`inline-block px-4 py-3 rounded-2xl ${
                      message.role === 'user'
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-gray-800 shadow-sm border border-gray-200'
                    }`}
                  >
                    <div
                      className="text-sm leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: formatMessageContent(message.content) }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1 px-2">
                    {formatTime(message.timestamp)}
                  </p>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-3">
                <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center">
                  <img
                    src="/yiri-logo.svg"
                    alt="Yiri AI"
                    className="w-10 h-10 object-contain"
                  />
                </div>
                <div className="bg-white px-4 py-3 rounded-2xl shadow-sm border border-gray-200">
                  <div className="flex items-center gap-2">
                    <Loader size={16} className="text-purple-600 animate-spin" />
                    <span className="text-sm text-gray-600">YIRI réfléchit...</span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-gray-200 bg-white p-4">
            <div className="max-w-4xl mx-auto">
              <div className="flex gap-3">
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder={loadingHistory ? "Chargement..." : "Demande quelque chose à YIRI..."}
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  disabled={loading || loadingHistory}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!inputMessage.trim() || loading || loadingHistory}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 font-medium"
                >
                  <Send size={20} />
                  <span>Envoyer</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="w-80 bg-white border-l border-gray-200 p-4 overflow-y-auto">
          <h3 className="text-sm font-bold text-gray-900 mb-4">Suggestions intelligentes</h3>
          <div className="space-y-3">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.id}
                onClick={() => handleSuggestionClick(suggestion)}
                className="w-full text-left p-3 bg-gradient-to-br from-gray-50 to-gray-100 hover:from-purple-50 hover:to-blue-50 rounded-lg border border-gray-200 hover:border-purple-300 transition-all group"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-gradient-to-br group-hover:from-purple-100 group-hover:to-blue-100 transition-all">
                    <suggestion.icon size={16} className="text-purple-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-gray-900 mb-1">{suggestion.title}</p>
                    <p className="text-xs text-gray-600 mb-2 line-clamp-2">{suggestion.description}</p>
                    <p className="text-xs text-purple-600 font-medium">{suggestion.action}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="mt-6 p-4 bg-gradient-to-br from-purple-50 to-blue-50 rounded-lg border border-purple-200">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp size={16} className="text-purple-600" />
              <h4 className="text-xs font-bold text-gray-900">Objectif</h4>
            </div>
            <p className="text-xs text-gray-700 leading-relaxed">
              Gain de temps et vision synthétique de la performance quotidienne de ton équipe.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
