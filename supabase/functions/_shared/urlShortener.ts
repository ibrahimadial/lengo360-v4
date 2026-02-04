/**
 * Raccourcit automatiquement les URLs dans un message si TinyURL est activé
 * @param message - Le message contenant potentiellement des URLs
 * @param supabaseClient - Client Supabase pour accéder aux paramètres
 * @returns Le message avec les URLs raccourcies
 */
export async function shortenUrlsInMessage(message: string, supabaseClient: any): Promise<string> {
  try {
    // Récupérer les paramètres TinyURL
    const { data: settings } = await supabaseClient
      .from('platform_settings')
      .select('tinyurl_enabled, tinyurl_api_token, tinyurl_domain, tinyurl_auto_shorten_sms')
      .maybeSingle();

    // Si TinyURL n'est pas activé ou pas configuré, retourner le message tel quel
    if (!settings?.tinyurl_enabled || !settings?.tinyurl_auto_shorten_sms || !settings?.tinyurl_api_token) {
      return message;
    }

    // Regex pour détecter les URLs (http:// ou https://)
    const urlRegex = /(https?:\/\/[^\s]+)/gi;
    const urls = message.match(urlRegex);

    if (!urls || urls.length === 0) {
      return message;
    }

    let shortenedMessage = message;

    // Raccourcir chaque URL trouvée
    for (const url of urls) {
      // Ne pas raccourcir les URLs déjà courtes (moins de 30 caractères)
      if (url.length < 30) {
        continue;
      }

      try {
        const payload: any = {
          url: url,
        };

        if (settings.tinyurl_domain) {
          payload.domain = settings.tinyurl_domain;
        }

        const response = await fetch('https://api.tinyurl.com/create', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${settings.tinyurl_api_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          const result = await response.json();
          const shortUrl = result.data?.tiny_url || result.tiny_url;

          if (shortUrl) {
            // Remplacer l'URL longue par l'URL courte dans le message
            shortenedMessage = shortenedMessage.replace(url, shortUrl);
          }
        }
      } catch (error) {
        // Si une erreur survient pour une URL, on continue avec les autres
        console.error('Error shortening URL:', url, error);
      }
    }

    return shortenedMessage;
  } catch (error) {
    console.error('Error in shortenUrlsInMessage:', error);
    return message; // En cas d'erreur, retourner le message original
  }
}
