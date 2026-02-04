import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { getCorsHeaders, handleCorsOptions } from '../_shared/corsConfig.ts';

interface ShortenRequest {
  url: string;
  api_token?: string;
  domain?: string;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return handleCorsOptions(req);
  }

  try {
    const { url, api_token, domain }: ShortenRequest = await req.json();

    if (!url) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL manquante' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Validate URL format
    try {
      new URL(url);
    } catch {
      return new Response(
        JSON.stringify({ success: false, error: 'Format d\'URL invalide' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // If no API token provided, get it from platform settings
    let apiToken = api_token;
    let customDomain = domain;

    if (!apiToken) {
      const supabase = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

      const { data: settings } = await supabase
        .from('platform_settings')
        .select('tinyurl_enabled, tinyurl_api_token, tinyurl_domain')
        .maybeSingle();

      if (!settings?.tinyurl_enabled) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'TinyURL n\'est pas activé sur la plateforme'
          }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      if (!settings?.tinyurl_api_token) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'Token API TinyURL non configuré'
          }),
          {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      apiToken = settings.tinyurl_api_token;
      customDomain = settings.tinyurl_domain;
    }

    // Call TinyURL API
    const tinyUrlApiUrl = 'https://api.tinyurl.com/create';

    const payload: any = {
      url: url,
    };

    if (customDomain) {
      payload.domain = customDomain;
    }

    const response = await fetch(tinyUrlApiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        error: 'Unknown error'
      }));

      let errorMessage = 'Erreur lors du raccourcissement de l\'URL';

      if (response.status === 401) {
        errorMessage = 'Token API TinyURL invalide ou expiré';
      } else if (response.status === 422) {
        errorMessage = 'URL invalide ou domaine personnalisé non autorisé';
      } else if (errorData.errors && Array.isArray(errorData.errors)) {
        errorMessage = errorData.errors.join(', ');
      }

      return new Response(
        JSON.stringify({
          success: false,
          error: errorMessage,
          details: errorData
        }),
        {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const result = await response.json();

    return new Response(
      JSON.stringify({
        success: true,
        shortUrl: result.data?.tiny_url || result.tiny_url,
        alias: result.data?.alias,
        originalUrl: url,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Erreur serveur',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
