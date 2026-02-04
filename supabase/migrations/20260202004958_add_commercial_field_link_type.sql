/*
  # Add Link Type to Sales Tracking Links
  
  1. Changes
    - Add `link_type` column to differentiate between public and commercial input links
    - Types: 'public' (visitor fills form) or 'commercial' (sales rep fills form on the go)
  
  2. Security
    - Default to 'public' for backward compatibility
*/

-- Add link_type column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales_tracking_links' AND column_name = 'link_type'
  ) THEN
    ALTER TABLE sales_tracking_links 
    ADD COLUMN link_type text DEFAULT 'public' CHECK (link_type IN ('public', 'commercial'));
  END IF;
END $$;

-- Set existing links to 'public' type
UPDATE sales_tracking_links SET link_type = 'public' WHERE link_type IS NULL;
