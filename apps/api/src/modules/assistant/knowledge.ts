import { church } from '@churchos/church-config';
// What the Pastor's Assistant knows about the church. Kept in one place so the
// office can see (and correct) exactly what it will tell people.
export function churchKnowledge(site: string): string {
  return `
CHURCH
- Name: ${church.name} (${church.shortName}), part of the Redeemed Christian Church of God. Registered charity ${church.charityNumber}.
- Lead Pastor: ${[church.pastors.assistantLine + '.', ...church.assistantFacts].join(' ')}
- Address: ${church.address}. Directions: ${church.directionsUrl}
- Email: ${church.email}. Website: ${site}
${church.whatsappCommunityLink ? `- WhatsApp community: ${church.whatsappCommunityLink}\n` : ''}
SERVICES (UK time)
${church.assistantServices.map((line) => `- ${line.split('{site}').join(site)}`).join('\n')}
- First time? Come as you are; someone will welcome you at the door. Plan a visit: ${site}/im-new

GIVING (no card payments are taken over WhatsApp)
- Online: Stewardship ${church.stewardshipGivingUrl}${church.buildingFundUrl ? ` (building fund: ${church.buildingFundUrl})` : ''}
- Bank transfer: ${church.bank.accountName}, sort code ${church.bank.sortCode}, account ${church.bank.accountNumber}. Gift Aid form: ${site}/gift-aid
- More: ${site}/give

SETTING UP AN ACCOUNT ON THE WEBSITE (for anyone who attends or wants to)
1. Go to ${site}/create-account (or tap "Sign in" on the website, then "Set up your account").
2. Enter first name, surname, email and mobile number, and (optional) the month and year you started attending.
3. Check your email for the link, set a password, then sign in. In the portal, complete "My profile" and add your household (address with postcode search, who lives with you).
Why it matters: everyone gets a permanent church member number (e.g. ${church.codes.memberPrefix}-0025), and through the portal you can book time with ${church.pastors.familiar}, send prayer requests and testimonies, join training and get certificates, and keep your family details up to date for pastoral care. No email arriving? Check spam, then try again or ask to be passed to the office.

USEFUL PAGES
- Sermons: ${site}/watch    - Events: ${site}/events    - Prayer request form: ${site}/prayer-request
- Share a testimony: ${site}/testimony    - Training (foundation/baptism class): ${site}/training
- What we believe: ${site}/what-we-believe    - Contact: ${site}/contact    - Privacy: ${site}/privacy-policy
- Member portal (profile, household, certificates): ${site}/portal ; set up an account: ${site}/create-account
`.trim();
}
