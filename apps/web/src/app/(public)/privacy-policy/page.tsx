import Link from 'next/link';
import { PageHero, Accent } from '@/components/layout/PageHero';
import { churchProfile } from '@/lib/church-profile';

export const metadata = { title: 'Privacy Policy — RCCG Carlisle Prayer Chapel' };

const LAST_UPDATED = '03/12/2026';

// Written to match what the site actually does (December 2026). It is a
// draft for review by the church's solicitor; keep the notice below until
// they have signed it off.
const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: 'who',
    title: 'Who we are',
    body: (
      <>
        <p>
          The Redeemed Christian Church of God (RCCG) Carlisle Prayer Chapel is a charitable company registered in England and Wales
          (charity number {churchProfile.charityNumber}). We meet at {churchProfile.address}.
        </p>
        <p>
          We are the data controller for the personal information collected through this website and the member portal. If you have
          any question about your information, email{' '}
          <a href={`mailto:${churchProfile.email}`}>{churchProfile.email}</a>.
        </p>
      </>
    ),
  },
  {
    id: 'collect',
    title: 'What we collect',
    body: (
      <>
        <p>We only collect what you give us, or what is created when you use the site:</p>
        <ul>
          <li><strong>Registering or creating an account:</strong> your name, email, phone number, address (first line and postcode), and whether you are a visitor or member.</li>
          <li><strong>Your profile and household:</strong> date of birth, marital status and wedding anniversary if you add them, the people in your household, and your children&apos;s names and dates of birth if you add them as their parent or guardian.</li>
          <li><strong>Prayer requests and testimonies:</strong> what you write, which may include details about your health, family or faith.</li>
          <li><strong>Appointments:</strong> the time you book, how you want to meet, and anything you tell us about why.</li>
          <li><strong>Church life:</strong> event bookings, ministry teams you serve in, courses and certificates, and the sermons you watch, react to or save.</li>
          <li><strong>Your account:</strong> your password (stored only in scrambled form), sign-in times, and the device and internet address used to sign in, which helps us keep your account safe.</li>
          <li><strong>Messages:</strong> a record of the emails and portal notices we send you.</li>
        </ul>
        <p>
          <strong>Giving:</strong> all giving is made through your own Stewardship Giving Account. Your bank and card details, giving history
          and Gift Aid declaration are held by Stewardship, not by us. Stewardship tells us what we receive. See{' '}
          <a href="https://www.stewardship.org.uk" target="_blank" rel="noopener noreferrer">stewardship.org.uk</a> for their privacy policy.
        </p>
      </>
    ),
  },
  {
    id: 'why',
    title: 'Why we use it, and our legal basis',
    body: (
      <>
        <ul>
          <li><strong>To welcome you and care for you as part of the church family:</strong> keeping in touch, pastoral care, praying with you, and arranging appointments. Legal basis: our legitimate interests as a church.</li>
          <li><strong>To run church life:</strong> events, ministry teams, courses, certificates, and the welcome gift for new households. Legal basis: our legitimate interests.</li>
          <li><strong>To run your account securely:</strong> sign-in, password resets and two-step sign-in. Legal basis: our legitimate interests, and providing the service you asked for.</li>
          <li><strong>Birthday and anniversary greetings, and announcements:</strong> sent only while you keep them switched on in your settings. Legal basis: your consent, which you can withdraw at any time.</li>
          <li><strong>Service reminders on WhatsApp:</strong> adults on our records with a mobile number get a short reminder before Sunday and the midweek service, from the church&apos;s WhatsApp number. You can stop them at any time by replying STOP or unticking them in your settings. Legal basis: our legitimate interests as a church.</li>
          <li><strong>To meet our legal duties:</strong> for example safeguarding and charity law. Legal basis: legal obligation.</li>
        </ul>
        <p>
          Some of this information is &ldquo;special category&rdquo; data, because it shows your religious belief or, in a prayer request, may
          include health details. We use it as a not-for-profit religious body, only about our members and people in regular contact with
          us, and we do not share it outside the church without your consent. Where you choose to tell us about your health or other
          sensitive matters in a prayer request, we rely on your explicit consent, given when you send it.
        </p>
      </>
    ),
  },
  {
    id: 'families',
    title: 'Families and children',
    body: (
      <>
        <p>
          When you register, we link you to your household automatically if someone already registered shares your surname, postcode
          and first line of address. Nothing is shown to you about other people while you register. You can see who is in your
          household in your profile, and ask us to correct a link at any time.
        </p>
        <p>
          Children are only added by a parent or guardian, who confirms they are entitled to do so. We record their name and date of birth
          so we can welcome and look after them. Children do not have their own accounts.
        </p>
      </>
    ),
  },
  {
    id: 'who-sees',
    title: 'Who can see your information',
    body: (
      <>
        <ul>
          <li><strong>Church staff with admin access</strong> (the pastors and a small number of named church officers, all using church email accounts protected by secure sign-in) can see member records so they can care for the church.</li>
          <li><strong>Prayer requests</strong> go only to the pastors. If you ask to share anonymously, your name is left out when your request is passed on; the pastors can still see who sent it, so they can care for you.</li>
          <li><strong>Heads of department</strong> see the names of the people in their own team.</li>
          <li><strong>The protocol team</strong> can check a household&apos;s welcome-gift code.</li>
          <li><strong>Other members</strong> see your name and photo in the church directory only if you choose to be listed.</li>
        </ul>
        <p>We never sell your information or use it for advertising.</p>
      </>
    ),
  },
  {
    id: 'providers',
    title: 'Services we use',
    body: (
      <>
        <p>We use a few trusted providers to run the site. They act on our instructions and must keep your information safe:</p>
        <ul>
          <li><strong>Microsoft Azure</strong> hosts the website and our database in the UK (UK South region).</li>
          <li><strong>Microsoft 365</strong> sends our emails from the church&apos;s own mailbox.</li>
          <li><strong>Twilio and WhatsApp (Meta)</strong> deliver our texts and WhatsApp messages, including the church&apos;s WhatsApp assistant.</li>
          <li><strong>Bunny.net</strong> streams sermon videos. When you watch, your device&apos;s internet address is used to deliver the video.</li>
        </ul>
        <p>
          Microsoft or Bunny.net may occasionally process information outside the UK (for example, Bunny.net is based in the EU). Where
          that happens, it is protected by UK-approved safeguards. Stewardship (giving) and WhatsApp (our community group, if you join) are
          separate organisations with their own privacy policies.
        </p>
      </>
    ),
  },
  {
    id: 'keep',
    title: 'How long we keep it',
    body: (
      <ul>
        <li><strong>Your member record and household:</strong> while you are part of the church, and until you ask us to remove it.</li>
        <li><strong>Prayer requests, appointments and testimonies:</strong> while they are useful for your care, and no longer than your member record.</li>
        <li><strong>Sign-in history and email records:</strong> kept to protect accounts and to show what we sent; we aim to keep them for no more than two years.</li>
        <li><strong>When you ask us to remove your record,</strong> we anonymise it: your name, contact details and date of birth are removed, so what remains (for example, that a place at an event was booked) can no longer identify you.</li>
      </ul>
    ),
  },
  {
    id: 'rights',
    title: 'Your rights',
    body: (
      <>
        <p>You have the right to:</p>
        <ul>
          <li><strong>Get a copy of your information.</strong> Signed-in members can do this any time from Settings, using <em>Download my data</em>. For pastoral notes, or if you have no account, email us.</li>
          <li><strong>Correct it.</strong> You can change most details yourself in My Profile, or ask us.</li>
          <li><strong>Have it removed.</strong> Email us and we will anonymise your record.</li>
          <li><strong>Object to, or ask us to limit, how we use it.</strong></li>
          <li><strong>Withdraw consent</strong> for greetings and announcements at any time in Settings.</li>
        </ul>
        <p>
          Email <a href={`mailto:${churchProfile.email}`}>{churchProfile.email}</a> and we will reply within one month. If you are
          unhappy with how we have handled your information, you can complain to the Information Commissioner&apos;s Office at{' '}
          <a href="https://ico.org.uk/make-a-complaint" target="_blank" rel="noopener noreferrer">ico.org.uk</a> or on 0303 123 1113.
        </p>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies',
    body: (
      <p>
        We use one essential cookie, only when you sign in, to keep you signed in securely. We do not use advertising or tracking cookies.
      </p>
    ),
  },
  {
    id: 'security',
    title: 'Keeping it safe',
    body: (
      <p>
        Information is encrypted on its way to and from the site, passwords are never stored in readable form, staff access is limited
        to church email accounts, and changes to important records are logged.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>If we change how we use your information, we will update this page and, for significant changes, let members know.</p>,
  },
];

export default function PrivacyPolicyPage() {
  return (
    <main className="bg-ivory">
      <PageHero
        eyebrow="YOUR INFORMATION"
        title={
          <>
            Privacy <Accent>policy.</Accent>
          </>
        }
        lede="How we look after the information you share with us, in plain English."
      />

      <section className="mx-auto max-w-3xl px-5 py-14 md:px-8 md:py-20">
        <p className="rounded-xl border border-brass/50 bg-brass-light/20 px-5 py-4 text-[15px] text-midnight">
          Draft for review by our solicitor. Last updated {LAST_UPDATED}.
        </p>

        <nav className="mt-8 rounded-2xl border border-ivory-line bg-white p-6" aria-label="Contents">
          <p className="text-[14px] font-semibold tracking-[0.22em] text-forest">CONTENTS</p>
          <ol className="mt-3 grid gap-1.5 text-[16px] sm:grid-cols-2">
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-midnight hover:underline">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 flex flex-col gap-10">
          {SECTIONS.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-28">
              <h2 className="font-display text-[26px] font-semibold uppercase leading-tight tracking-[0.01em] text-midnight">
                {i + 1}. {s.title}
              </h2>
              <div className="mt-3 flex flex-col gap-3 text-[17px] leading-relaxed text-[#3E4456] [&_a]:border-b [&_a]:border-brass [&_a]:font-medium [&_a]:text-midnight [&_li]:pl-1 [&_strong]:text-midnight [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5">
                {s.body}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-12 text-[15px] text-[#3E4456]">
          See also our <Link href="/terms-of-use">terms of use</Link>.
        </p>
      </section>
    </main>
  );
}
