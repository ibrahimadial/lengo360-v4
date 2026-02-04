/*
  # Fix Direct Message Notification - UUID Type
  
  1. Changes
    - Fix related_id type mismatch (should be UUID not text)
    - Store sender's user_id instead of employee_id in related_id
    
  2. Security
    - Maintains existing security policies
*/

CREATE OR REPLACE FUNCTION notify_new_direct_message()
RETURNS TRIGGER AS $$
DECLARE
  sender_name text;
  sender_user_id uuid;
  sender_company_id uuid;
  receiver_user_id uuid;
BEGIN
  -- Get sender's information from employees table
  SELECT 
    e.user_id,
    COALESCE(e.first_name || ' ' || e.last_name, 'Un collègue'),
    e.company_id
  INTO sender_user_id, sender_name, sender_company_id
  FROM employees e
  WHERE e.id = NEW.sender_id;

  -- Get receiver's user_id from employees table
  SELECT user_id INTO receiver_user_id
  FROM employees
  WHERE id = NEW.receiver_id;

  -- Only create notification if receiver has a user account
  IF receiver_user_id IS NOT NULL AND sender_user_id IS NOT NULL THEN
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
      sender_user_id,  -- UUID instead of text
      sender_name,
      false
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;