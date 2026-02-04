/*
  # Fix Direct Message Notification Function
  
  1. Changes
    - Fix function to use employees table instead of profiles
    - Use first_name and last_name instead of full_name
    - Get user_id from employee to send notification
    
  2. Security
    - Maintains existing security policies
*/

-- Drop and recreate the function with correct columns
CREATE OR REPLACE FUNCTION notify_new_direct_message()
RETURNS TRIGGER AS $$
DECLARE
  sender_name text;
  sender_company_id uuid;
  receiver_user_id uuid;
BEGIN
  -- Get sender's name and company from employees table
  SELECT 
    COALESCE(e.first_name || ' ' || e.last_name, 'Un collègue'),
    e.company_id
  INTO sender_name, sender_company_id
  FROM employees e
  WHERE e.id = NEW.sender_id;

  -- Get receiver's user_id from employees table
  SELECT user_id INTO receiver_user_id
  FROM employees
  WHERE id = NEW.receiver_id;

  -- Only create notification if receiver has a user account
  IF receiver_user_id IS NOT NULL THEN
    -- Create notification for receiver
    INSERT INTO workspace_notifications (
      user_id,
      company_id,
      type,
      title,
      message,
      related_id,
      related_user_name,
      is_read
    ) VALUES (
      receiver_user_id,
      sender_company_id,
      'direct_message',
      'Nouveau message privé',
      COALESCE(sender_name, 'Un collègue') || ' vous a envoyé un message',
      NEW.sender_id::text,
      sender_name,
      false
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;