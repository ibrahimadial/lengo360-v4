/*
  # Add Social Media Columns to Profiles

  1. Changes
    - Add `twitter_url` column to profiles table for X (Twitter) profile links
    - Add `instagram_url` column to profiles table for Instagram profile links
    - Add `telegram_url` column to profiles table for Telegram profile links

  2. Purpose
    - Allow users to add their X (Twitter), Instagram and Telegram profiles
    - These will be included in the vCard QR code for professional networking
*/

-- Add X (Twitter) column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'twitter_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN twitter_url text;
  END IF;
END $$;

-- Add Instagram column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'instagram_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN instagram_url text;
  END IF;
END $$;

-- Add Telegram column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'telegram_url'
  ) THEN
    ALTER TABLE profiles ADD COLUMN telegram_url text;
  END IF;
END $$;