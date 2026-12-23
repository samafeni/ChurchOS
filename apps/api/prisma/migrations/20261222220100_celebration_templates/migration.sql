-- Birthday and anniversary greetings by text and WhatsApp, the church-family
-- email and the WhatsApp community message. Their wording comes from
-- email-defaults.ts, which takes the church's name and pastors from
-- church-config, so no rows are added here (a migration stays
-- church-neutral). A Super Admin can still edit any of them in Messages ›
-- templates, which saves the church's own copy.

-- The pastors' morning list now carries the WhatsApp community message.
-- Only a saved default copy that hasn't got it yet is changed.
UPDATE "CommunicationTemplate"
SET "body" = replace("body", E'A personal call or message goes a long way.\n\n', E'A personal call or message goes a long way.\n\n{{community}}\n\n')
WHERE "key" = 'greeting.pastors-digest.email' AND "isDefault" = true AND "body" NOT LIKE '%{{community}}%';
