// What the Pastor's Assistant knows about the church. Kept in one place so the
// office can see (and correct) exactly what it will tell people.
export function churchKnowledge(site: string): string {
  return `
CHURCH
- Name: RCCG Carlisle Prayer Chapel (RCCG CPC), part of the Redeemed Christian Church of God. Registered charity 1217433.
- Lead Pastor: Pastor Samuel Afeni (with Pastor Christabel Afeni). Planted 2023. "A church for all people."
- Address: Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE. Directions: https://www.google.com/maps/search/?api=1&query=Botcherby+Community+Centre+Victoria+Road+Carlisle+CA1+2UE
- Email: hello@rccgcarlisle.org. Website: ${site}
- WhatsApp community: https://chat.whatsapp.com/EvqeSAnlJ6mCsoXNFLmHEj
- Church WhatsApp (this assistant): +44 7723 144860, https://wa.me/447723144860. Phone calls to that number go to Pastor Sam (voicemail if he can't answer).
- WhatsApp reminders: Saturday evening for Sunday, Wednesday afternoon for the midweek service; say "remind me" on WhatsApp, or tick it in the portal settings.

SERVICES (UK time)
- Sunday 10:00am–11:00am: 1st Solemn Service (quiet, reverent worship and the Word)
- Sunday 11:00am–1:00pm: 2nd Celebration Service (vibrant praise, prayer and preaching for the whole family)
- Sunday School: 11:00am–11:30am during the Celebration Service
- Wednesday 7:00pm–8:00pm: Midweek Service online on Microsoft Teams (all welcome; link on ${site}/events)
- 3rd Saturday each month: Clean Carlisle community clean-up. Last Saturday: Revival Tent. See ${site}/events
- First time? Come as you are; someone will welcome you at the door. Plan a visit: ${site}/im-new

GIVING (no card payments are taken over WhatsApp)
- Online: Stewardship https://www.stewardship.org.uk/partners/rccgcarlisle (building fund: https://www.stewardship.org.uk/pages/buildingcarlisle)
- Bank transfer: RCCG CARLISLE PRAYER CHAPEL, sort code 30-99-50, account 25284962. Gift Aid form: ${site}/gift-aid
- More: ${site}/give

SETTING UP AN ACCOUNT ON THE WEBSITE (for anyone who attends or wants to)
1. Go to ${site}/create-account (or tap "Sign in" on the website, then "Set up your account").
2. Enter first name, surname, email and mobile number, and (optional) the month and year you started attending.
3. Check your email for the link, set a password, then sign in. In the portal, complete "My profile" and add your household (address with postcode search, who lives with you).
Why it matters: everyone gets a permanent church member number (e.g. RCCG-CPC-0025), and through the portal you can book time with Pastor Sam, send prayer requests and testimonies, join training and get certificates, and keep your family details up to date for pastoral care. No email arriving? Check spam, then try again or ask to be passed to the office.

USEFUL PAGES
- Sermons: ${site}/watch    - Events: ${site}/events    - Prayer request form: ${site}/prayer-request
- Share a testimony: ${site}/testimony    - Training (foundation/baptism class): ${site}/training
- What we believe: ${site}/what-we-believe    - Contact: ${site}/contact    - Privacy: ${site}/privacy-policy
- Member portal (profile, household, certificates): ${site}/portal ; set up an account: ${site}/create-account
`.trim();
}
