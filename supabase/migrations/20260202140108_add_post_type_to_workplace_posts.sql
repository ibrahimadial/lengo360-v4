/*
  # Add post_type column to workplace_posts

  1. Changes
    - Add `post_type` column to workplace_posts table
      - Type: text with CHECK constraint
      - Values: 'post', 'event', 'poll', 'announcement'
      - Default: 'post'
    - Update existing posts to have 'post' type

  2. Notes
    - This column is needed to differentiate between regular posts, events, polls, and announcements
    - All existing posts will be marked as 'post' type
*/

-- Add post_type column to workplace_posts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'workplace_posts' AND column_name = 'post_type'
  ) THEN
    ALTER TABLE workplace_posts
    ADD COLUMN post_type text DEFAULT 'post'
    CHECK (post_type IN ('post', 'event', 'poll', 'announcement'));
  END IF;
END $$;

-- Update existing posts to have 'post' type
UPDATE workplace_posts
SET post_type = 'post'
WHERE post_type IS NULL;
