/*
  # Fix Direct Message Notifications to use user_id

  1. Changes
    - Update notify_new_direct_message function to store sender's user_id in related_id
    - This allows the notification to correctly identify the sender's user account
    
  2. Security
    - Maintains existing security model
*/

-- Update function to use user_id instead of employee_id
CREATE OR REPLACE FUNCTION notify_new_direct_message()
RETURNS TRIGGER AS $$
DECLARE
  sender_name text;
  sender_user_id uuid;
  sender_company_id uuid;
BEGIN
  -- Get sender's name, user_id, and company_id from employees/profiles
  SELECT e.user_id, p.full_name, p.company_id 
  INTO sender_user_id, sender_name, sender_company_id
  FROM employees e
  JOIN profiles p ON p.id = e.user_id
  WHERE e.id = NEW.sender_id;

  -- Create notification for receiver (need to get receiver's user_id)
  INSERT INTO workspace_notifications (
    user_id,
    company_id,
    type,
    title,
    message,
    related_id,
    related_user_name,
    is_read
  ) 
  SELECT 
    e.user_id,
    NEW.company_id,
    'direct_message',
    'Nouveau message privé',
    COALESCE(sender_name, 'Un collègue') || ' vous a envoyé un message',
    sender_user_id,
    sender_name,
    false
  FROM employees e
  WHERE e.id = NEW.receiver_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
