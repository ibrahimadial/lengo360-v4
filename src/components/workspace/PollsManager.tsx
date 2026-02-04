import { useState, useEffect } from 'react';
import { Plus, BarChart3, Check, Archive, Trash2, ArchiveRestore } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface PollsManagerProps {
  team: any;
}

export default function PollsManager({ team }: PollsManagerProps) {
  const [polls, setPolls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [formData, setFormData] = useState({
    question: '',
    options: ['', ''],
    allow_multiple: false,
    closes_at: ''
  });
  const { user } = useAuth();

  useEffect(() => {
    if (team) {
      fetchPolls();
      checkSuperAdmin();
      // Auto-archiver les sondages expirés toutes les heures
      autoArchivePolls();
      const interval = setInterval(autoArchivePolls, 3600000); // 1 heure
      return () => clearInterval(interval);
    }
  }, [team]);

  useEffect(() => {
    if (team) {
      fetchPolls();
    }
  }, [showArchived]);

  const checkSuperAdmin = async () => {
    if (!user) return;

    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('is_superadmin')
        .eq('id', user.id)
        .single();

      if (error) {
        console.error('Error checking super admin status:', error);
        setIsSuperAdmin(false);
        return;
      }

      const isSuper = profile?.is_superadmin || false;
      console.log('Super admin status:', isSuper, 'Profile:', profile);
      setIsSuperAdmin(isSuper);
    } catch (error) {
      console.error('Exception checking super admin:', error);
      setIsSuperAdmin(false);
    }
  };

  const autoArchivePolls = async () => {
    try {
      await supabase.rpc('auto_archive_expired_polls');
    } catch (error) {
      // Ignorer silencieusement les erreurs d'archivage automatique
    }
  };

  const fetchPolls = async () => {
    if (!team) return;

    try {
      const { data: channels } = await supabase
        .from('workplace_channels')
        .select('id')
        .eq('team_id', team.id);

      if (!channels || channels.length === 0) return;

      const channelIds = channels.map(c => c.id);

      const { data: postsData } = await supabase
        .from('workplace_posts')
        .select(`
          *,
          workplace_polls!inner(
            *,
            workplace_poll_votes(user_id, option_index)
          )
        `)
        .eq('post_type', 'poll')
        .eq('workplace_polls.archived', showArchived)
        .in('channel_id', channelIds)
        .order('created_at', { ascending: false });

      if (!postsData || postsData.length === 0) {
        setPolls([]);
        return;
      }

      // Fetch authors separately
      const authorIds = [...new Set(postsData.map(p => p.author_id).filter(Boolean))];
      const { data: authors } = await supabase
        .from('profiles')
        .select('id, first_name, last_name')
        .in('id', authorIds);

      const authorsMap = new Map(authors?.map(a => [a.id, a]) || []);

      // Map data to add author and full_name
      const mappedData = postsData.map(post => ({
        ...post,
        author: post.author_id && authorsMap.has(post.author_id) ? {
          ...authorsMap.get(post.author_id),
          full_name: `${authorsMap.get(post.author_id)?.first_name || ''} ${authorsMap.get(post.author_id)?.last_name || ''}`.trim() || 'Auteur'
        } : null
      }));

      setPolls(mappedData);
    } catch (error: any) {
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !team) return;

    try {
      // Get user's company_id
      const { data: profile } = await supabase
        .from('profiles')
        .select('company_id')
        .eq('id', user.id)
        .single();

      if (!profile?.company_id) {
        throw new Error('Company ID not found');
      }

      // Get employee_id for the current user
      const { data: employee } = await supabase
        .from('employees')
        .select('id')
        .eq('user_id', user.id)
        .eq('company_id', profile.company_id)
        .maybeSingle();

      if (!employee) {
        throw new Error('Employé non trouvé. Vous devez être enregistré comme employé pour créer un sondage.');
      }

      const { data: channels } = await supabase
        .from('workplace_channels')
        .select('id')
        .eq('team_id', team.id)
        .limit(1);

      if (!channels || channels.length === 0) {
        throw new Error('Canal non trouvé pour cette équipe');
      }

      const { data: postData, error: postError } = await supabase
        .from('workplace_posts')
        .insert([{
          company_id: profile.company_id,
          channel_id: channels[0].id,
          author_id: employee.id,
          content: formData.question,
          post_type: 'poll'
        }])
        .select()
        .single();

      if (postError) throw postError;

      await supabase
        .from('workplace_polls')
        .insert([{
          post_id: postData.id,
          question: formData.question,
          options: formData.options.filter(opt => opt.trim() !== ''),
          allow_multiple: formData.allow_multiple,
          closes_at: formData.closes_at || null
        }]);

      setFormData({
        question: '',
        options: ['', ''],
        allow_multiple: false,
        closes_at: ''
      });
      setShowForm(false);
      fetchPolls();
    } catch (error: any) {
      alert('Erreur: ' + error.message);
    }
  };

  const handleVote = async (pollId: string, optionIndex: number) => {
    if (!user) return;

    try {
      const poll = polls.find(p => p.workplace_polls[0]?.id === pollId)?.workplace_polls[0];
      if (!poll) return;

      const hasVoted = poll.workplace_poll_votes?.some((v: any) => v.user_id === user.id);

      if (hasVoted && !poll.allow_multiple) {
        await supabase
          .from('workplace_poll_votes')
          .delete()
          .eq('poll_id', pollId)
          .eq('user_id', user.id);
      }

      await supabase
        .from('workplace_poll_votes')
        .insert([{
          poll_id: pollId,
          user_id: user.id,
          option_index: optionIndex
        }]);

      fetchPolls();
    } catch (error: any) {
    }
  };

  const calculateResults = (poll: any) => {
    const votes = poll.workplace_poll_votes || [];
    const total = votes.length;
    const results: { [key: number]: number } = {};

    votes.forEach((vote: any) => {
      results[vote.option_index] = (results[vote.option_index] || 0) + 1;
    });

    return { results, total };
  };

  const userHasVoted = (poll: any) => {
    return poll.workplace_poll_votes?.some((v: any) => v.user_id === user?.id);
  };

  const handleArchive = async (pollId: string) => {
    if (!confirm('Voulez-vous vraiment archiver ce sondage ?')) return;

    try {
      const { error } = await supabase
        .from('workplace_polls')
        .update({ archived: true })
        .eq('id', pollId);

      if (error) {
        console.error('Error archiving poll:', error);
        alert('Erreur lors de l\'archivage du sondage: ' + error.message);
        return;
      }

      fetchPolls();
    } catch (error: any) {
      console.error('Exception archiving poll:', error);
      alert('Erreur lors de l\'archivage du sondage: ' + error.message);
    }
  };

  const handleUnarchive = async (pollId: string) => {
    if (!confirm('Voulez-vous vraiment désarchiver ce sondage ?')) return;

    try {
      const { error } = await supabase
        .from('workplace_polls')
        .update({ archived: false })
        .eq('id', pollId);

      if (error) {
        console.error('Error unarchiving poll:', error);
        alert('Erreur lors du désarchivage du sondage: ' + error.message);
        return;
      }

      fetchPolls();
    } catch (error: any) {
      console.error('Exception unarchiving poll:', error);
      alert('Erreur lors du désarchivage du sondage: ' + error.message);
    }
  };

  const handleDelete = async (postId: string, pollId: string) => {
    console.log('Delete clicked - isSuperAdmin:', isSuperAdmin);

    if (!isSuperAdmin) {
      alert('Seuls les super administrateurs peuvent supprimer des sondages');
      return;
    }

    if (!confirm('Voulez-vous vraiment supprimer définitivement ce sondage ? Cette action est irréversible.')) return;

    try {
      // Supprimer d'abord les votes
      const { error: votesError } = await supabase
        .from('workplace_poll_votes')
        .delete()
        .eq('poll_id', pollId);

      if (votesError) {
        console.error('Error deleting votes:', votesError);
      }

      // Supprimer le sondage
      const { error: pollError } = await supabase
        .from('workplace_polls')
        .delete()
        .eq('id', pollId);

      if (pollError) {
        console.error('Error deleting poll:', pollError);
        alert('Erreur lors de la suppression du sondage: ' + pollError.message);
        return;
      }

      // Supprimer le post
      const { error: postError } = await supabase
        .from('workplace_posts')
        .delete()
        .eq('id', postId);

      if (postError) {
        console.error('Error deleting post:', postError);
        alert('Erreur lors de la suppression du post: ' + postError.message);
        return;
      }

      fetchPolls();
    } catch (error: any) {
      console.error('Exception deleting poll:', error);
      alert('Erreur lors de la suppression du sondage: ' + error.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto">
        {isSuperAdmin && (
          <div className="mb-4 px-4 py-2 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
            <div className="w-2 h-2 bg-red-600 rounded-full"></div>
            <span className="text-sm text-red-700 font-medium">Mode Super Admin - Vous pouvez supprimer des sondages</span>
          </div>
        )}

        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus size={20} />
            Créer un sondage
          </button>

          <button
            onClick={() => setShowArchived(!showArchived)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border ${
              showArchived
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {showArchived ? <ArchiveRestore size={18} /> : <Archive size={18} />}
            {showArchived ? 'Voir actifs' : 'Voir archivés'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {polls.map((post) => {
            const poll = post.workplace_polls?.[0];
            if (!poll) return null;

            const { results, total } = calculateResults(poll);
            const hasVoted = userHasVoted(poll);
            const isClosed = poll.closes_at && new Date(poll.closes_at) < new Date();

            return (
              <div key={post.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <BarChart3 size={20} className="text-purple-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-gray-900 mb-1 line-clamp-2">{poll.question}</h3>
                    <p className="text-xs text-gray-500">
                      {total} vote{total > 1 ? 's' : ''}
                      {hasVoted && <span className="ml-1 text-green-600">• Voté</span>}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 mb-3">
                  {poll.options.map((option: string, index: number) => {
                    const votes = results[index] || 0;
                    const percentage = total > 0 ? (votes / total) * 100 : 0;
                    const userVotedThis = poll.workplace_poll_votes?.some((v: any) =>
                      v.user_id === user?.id && v.option_index === index
                    );

                    return (
                      <button
                        key={index}
                        onClick={() => !isClosed && handleVote(poll.id, index)}
                        disabled={isClosed}
                        className="w-full text-left"
                      >
                        <div className="relative">
                          <div
                            className="absolute inset-0 bg-blue-100 rounded transition-all"
                            style={{ width: `${percentage}%` }}
                          ></div>
                          <div className={`relative flex items-center justify-between px-3 py-2 rounded border ${
                            isClosed
                              ? 'border-gray-200 cursor-not-allowed'
                              : 'border-gray-200 hover:border-blue-400 transition-colors'
                          }`}>
                            <span className="text-xs font-medium text-gray-900 truncate flex-1 pr-2">{option}</span>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span className="text-xs font-semibold text-blue-600">
                                {percentage.toFixed(0)}%
                              </span>
                              {userVotedThis && (
                                <Check size={14} className="text-green-600" />
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-gray-100">
                  {poll.closes_at && (
                    <p className="text-xs text-gray-500 mb-2">
                      {isClosed ? 'Terminé le' : 'Se termine le'} {new Date(poll.closes_at).toLocaleDateString('fr-FR', {
                        day: 'numeric',
                        month: 'short'
                      })}
                    </p>
                  )}

                  <div className="flex gap-2">
                    {!showArchived && (
                      <button
                        onClick={() => handleArchive(poll.id)}
                        className="flex items-center gap-1 px-2 py-1.5 text-xs text-gray-700 bg-gray-100 rounded hover:bg-gray-200 flex-1"
                        title="Archiver ce sondage"
                      >
                        <Archive size={14} />
                        Archiver
                      </button>
                    )}

                    {showArchived && (
                      <button
                        onClick={() => handleUnarchive(poll.id)}
                        className="flex items-center gap-1 px-2 py-1.5 text-xs text-blue-700 bg-blue-100 rounded hover:bg-blue-200 flex-1"
                        title="Désarchiver ce sondage"
                      >
                        <ArchiveRestore size={14} />
                        Désarchiver
                      </button>
                    )}

                    {isSuperAdmin && (
                      <button
                        onClick={() => handleDelete(post.id, poll.id)}
                        className="flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
                        title="Supprimer définitivement (Super Admin uniquement)"
                      >
                        <Trash2 size={14} />
                        Supprimer
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {polls.length === 0 && (
          <div className="col-span-full text-center py-12 bg-white rounded-xl border border-gray-200">
            <BarChart3 size={48} className="mx-auto text-gray-400 mb-3" />
            <p className="text-gray-600">
              {showArchived ? 'Aucun sondage archivé' : 'Aucun sondage actif'}
            </p>
            <p className="text-sm text-gray-500">
              {showArchived
                ? 'Les sondages s\'archiveront automatiquement 24h après leur date de clôture'
                : 'Créez votre premier sondage pour recueillir les avis'}
            </p>
          </div>
        )}

        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Créer un sondage</h2>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Question *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.question}
                    onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                    placeholder="Quelle est votre question ?"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Options de réponse
                  </label>
                  {formData.options.map((option, index) => (
                    <input
                      key={index}
                      type="text"
                      value={option}
                      onChange={(e) => {
                        const newOptions = [...formData.options];
                        newOptions[index] = e.target.value;
                        setFormData({ ...formData, options: newOptions });
                      }}
                      placeholder={`Option ${index + 1}`}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 mb-2"
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, options: [...formData.options, ''] })}
                    className="text-blue-600 text-sm hover:underline"
                  >
                    + Ajouter une option
                  </button>
                </div>

                <div>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.allow_multiple}
                      onChange={(e) => setFormData({ ...formData, allow_multiple: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <span className="text-sm text-gray-700">Permettre plusieurs réponses</span>
                  </label>
                </div>

                <div className="flex gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Créer le sondage
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
