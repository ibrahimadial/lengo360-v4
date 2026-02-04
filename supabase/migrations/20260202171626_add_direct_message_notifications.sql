/*
  # Add Direct Message Notifications

  1. Changes
    - Create trigger to send workspace notifications when a direct message is sent
    - Notify receiver when they receive a new direct message
    
  2. Security
    - Notifications are only sent to the receiver
    - Uses existing workspace_notifications table
*/

-- Create function to notify on new direct message
CREATE OR REPLACE FUNCTION notify_new_direct_message()
RETURNS TRIGGER AS $$
DECLARE
  sender_name text;
  sender_company_id uuid;
BEGIN
  -- Get sender's name and company_id
  SELECT full_name, company_id INTO sender_name, sender_company_id
  FROM profiles
  WHERE id = NEW.sender_id;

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
    NEW.receiver_id,
    NEW.company_id,
    'direct_message',
    'Nouveau message privé',
    COALESCE(sender_name, 'Un collègue') || ' vous a envoyé un message',
    NEW.sender_id,
    sender_name,
    false
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for direct messages
DROP TRIGGER IF EXISTS on_direct_message_sent ON workplace_direct_messages;
CREATE TRIGGER on_direct_message_sent
  AFTER INSERT ON workplace_direct_messages
  FOR EACH ROW
  EXECUTE FUNCTION notify_new_direct_message();
