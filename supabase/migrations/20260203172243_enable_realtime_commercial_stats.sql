/*
  # Enable Realtime for Commercial Activity Statistics

  1. Changes
    - Enable realtime replication for commercial activity tables
    - Allows dashboard to receive real-time updates for:
      - Invoices (unpaid and partially paid)
      - Quotes (pending)
      - Orders (active)
      - Payments (affects invoice status)

  2. Benefits
    - Dashboard stats update automatically without page refresh
    - Multiple users see updates in real-time
    - Better user experience with instant feedback

  3. Security
    - Uses existing RLS policies
    - Only authorized users can access their company data
*/

-- Enable realtime for commercial activity tables
DO $$
BEGIN
  -- Add invoices table
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE invoices;
  EXCEPTION
    WHEN duplicate_object THEN NULL;
  END;

  -- Add quotes table
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE quotes;
  EXCEPTION
    WHEN duplicate_object THEN NULL;
  END;

  -- Add orders table
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE orders;
  EXCEPTION
    WHEN duplicate_object THEN NULL;
  END;

  -- Add payments table
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE payments;
  EXCEPTION
    WHEN duplicate_object THEN NULL;
  END;
END $$;
