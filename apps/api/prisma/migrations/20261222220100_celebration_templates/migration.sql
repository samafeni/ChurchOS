-- Birthday and wedding anniversary wording for texts, WhatsApp and the
-- church family email, editable in Admin > Communications > Templates.
-- (isDefault = true: the built-in wording is used until someone edits it.)
INSERT INTO "CommunicationTemplate" ("id", "key", "channel", "subject", "body", "isDefault", "updatedAt") VALUES
  (gen_random_uuid()::text, 'greeting.birthday.sms', 'SMS', NULL, 'Happy birthday, {{firstName}}! We thank God for your life. May this new year bring you joy, good health and His favour. (Numbers 6:24-25) With love, Pastors Samuel & Christabel and your RCCG Carlisle Prayer Chapel family', true, NOW()),
  (gen_random_uuid()::text, 'greeting.wedding-anniversary.sms', 'SMS', NULL, 'Happy wedding anniversary, {{firstName}}! We thank God for your marriage and pray He fills your home with love, peace and joy. (Mark 10:9) With love, Pastors Samuel & Christabel and your RCCG Carlisle Prayer Chapel family', true, NOW()),
  (gen_random_uuid()::text, 'greeting.birthday.whatsapp', 'WHATSAPP', NULL, '🎉 *Happy birthday, {{firstName}}!* 🎂

All of us at RCCG Carlisle Prayer Chapel thank God for your life.

_"The Lord bless you and keep you; the Lord make his face shine on you and be gracious to you."_ (Numbers 6:24-25)

May this new year bring you joy, good health and His favour in everything you do.

With love,
Pastor Samuel & Pastor Christabel Afeni
and your church family 🙏', true, NOW()),
  (gen_random_uuid()::text, 'greeting.wedding-anniversary.whatsapp', 'WHATSAPP', NULL, '💍 *Happy wedding anniversary, {{firstName}}!* 🎉

All of us at RCCG Carlisle Prayer Chapel thank God for your marriage.

_"Therefore what God has joined together, let no one separate."_ (Mark 10:9)

May He continue to fill your home with love, peace and joy.

With love,
Pastor Samuel & Pastor Christabel Afeni
and your church family 🙏', true, NOW()),
  (gen_random_uuid()::text, 'greeting.church-family.email', 'EMAIL', 'Let''s celebrate together today ({{date}})', 'Dear {{firstName}},

Today we celebrate members of our church family:

{{list}}

Please take a moment to reach out to them today with a call, a message or a word of encouragement, and greet them warmly on Sunday.

"Rejoice with them that do rejoice." (Romans 12:15)

With love,
Pastor Samuel & Pastor Christabel Afeni
RCCG Carlisle Prayer Chapel

You can choose which messages you get: {{settingsLink}}', true, NOW()),
  (gen_random_uuid()::text, 'greeting.community.whatsapp', 'WHATSAPP', NULL, '🎉 *Celebrating today, {{date}}* 🎉

{{list}}

Church family, please join us in celebrating them! Send a message, give them a call or greet them warmly on Sunday. 🙏

_"Rejoice with them that do rejoice."_ (Romans 12:15)

Pastor Samuel & Pastor Christabel Afeni', true, NOW())
ON CONFLICT ("key") DO NOTHING;

-- The pastors' morning list now carries the WhatsApp community message.
UPDATE "CommunicationTemplate" SET "body" = replace("body", 'A personal call or message goes a long way.

RCCG Carlisle Prayer Chapel', 'A personal call or message goes a long way.

{{community}}

RCCG Carlisle Prayer Chapel')
WHERE "key" = 'greeting.pastors-digest.email' AND "isDefault" = true AND "body" NOT LIKE '%{{community}}%';
