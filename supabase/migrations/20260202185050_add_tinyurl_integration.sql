/*
  # Add TinyURL Integration to Platform Settings

  1. Changes
    - Add `tinyurl_enabled` boolean column to enable/disable TinyURL
    - Add `tinyurl_api_token` text column for API authentication
    - Add `tinyurl_domain` text column for custom domain (optional)
    - Add `tinyurl_auto_shorten_sms` boolean to auto-shorten URLs in SMS

  2. Security
    - No RLS changes needed (platform_settings already configured)
*/

-- Add TinyURL settings columns to platform_settings
ALTER TABLE platform_settings
ADD COLUMN IF NOT EXISTS tinyurl_enabled boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS tinyurl_api_token text,
ADD COLUMN IF NOT EXISTS tinyurl_domain text,
ADD COLUMN IF NOT EXISTS tinyurl_auto_shorten_sms boolean DEFAULT true;

-- Add comments for documentation
COMMENT ON COLUMN platform_settings.tinyurl_enabled IS 'Enable/disable TinyURL integration for shortening URLs';
COMMENT ON COLUMN platform_settings.tinyurl_api_token IS 'TinyURL API token for authentication';
COMMENT ON COLUMN platform_settings.tinyurl_domain IS 'Optional custom domain for shortened URLs';
COMMENT ON COLUMN platform_settings.tinyurl_auto_shorten_sms IS 'Automatically shorten URLs in SMS messages';
