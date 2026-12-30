// Everything that makes a deployment belong to one church: names, places,
// people, codes, links and money details. Each church has one file in
// ./churches; CHURCH_ID (API, at runtime) or NEXT_PUBLIC_CHURCH_ID (website,
// at build time) picks which one. With neither set it is Carlisle, so church 1
// behaves exactly as before.

export interface ServiceTime {
  label: string;
  time: string;
}

export interface SocialLink {
  label: string;
  href: string;
}

export interface ChurchConfig {
  /** Short id used in CHURCH_ID, e.g. 'carlisle'. */
  id: string;

  // ── Names ──────────────────────────────────────────────────────────────
  /** Full name used everywhere: "RCCG Carlisle Prayer Chapel". */
  name: string;
  /** As registered: "The Redeemed Christian Church of God (RCCG) Carlisle Prayer Chapel". */
  legalName: string;
  /** Sign-off on texts and the chat title: "RCCG CPC". */
  shortName: string;
  /** Logo lockup: line 1 in white, line 2 in gold ("CARLISLE" / "PRAYER CHAPEL"). */
  logoLines: [string, string];
  /** Side menu brand: ["RCCG Carlisle", "Prayer Chapel"]. */
  menuLines: [string, string];
  /** Name line on certificates: "Carlisle Prayer Chapel". */
  certificateName: string;
  tagline: string;
  /** Town or city the church serves: "Carlisle". */
  town: string;
  /** County or region: "Cumbria". */
  region: string;
  charityNumber: string;

  // ── Web and email ──────────────────────────────────────────────────────
  domain: string;
  siteUrl: string;
  /** Public church email: hello@… */
  email: string;
  /** Super Admin and staff roles only count on accounts at this domain. */
  staffEmailDomain: string;
  /**
   * Areas only Super Admins may see (the pastors' wish). Left out, Admins and
   * Ministers in Charge see them too.
   * - pastoralCare: Pastor's Assistant inbox, prayer requests, appointments, testimonies, feedback
   * - reports: every report, including people growth, attendance, activity and pastoral
   */
  superAdminsOnly?: { pastoralCare?: boolean; reports?: boolean };
  /** Who hears about urgent pastoral matters when nothing else is set. */
  pastoralAlertEmails: string[];

  // ── Place ──────────────────────────────────────────────────────────────
  venue: { name: string; street: string; town: string; postcode: string };
  /** "Botcherby Community Centre, Victoria Road, Carlisle, CA1 2UE" */
  address: string;
  /** "Botcherby Community Centre, Victoria Road, Carlisle CA1 2UE" (letters and emails). */
  addressLine: string;
  directionsUrl: string;

  // ── Services ───────────────────────────────────────────────────────────
  serviceTimes: ServiceTime[];
  /** Sunday services in short form: ["Solemn Service 10am", "Celebration Service 11am"]. */
  sundayServices: string[];
  /** The midweek meeting, as said in a sentence: "Our Wednesday Bible Study (online, 7pm)". */
  midweekLine: string;
  /** Meetings the ushers can record a head-count for (Attendance page). */
  attendanceServices: string[];
  /** The installable church app: names, colours and its files under apps/web/public/app/<id>/. */
  app: {
    name: string;
    shortName: string;
    themeColor: string;
    backgroundColor: string;
    /** The lockup shown at the top of the installed app (not on the website). */
    lockup: { alt: string; width: number; height: number };
  };
  /** Starting email copies (Person.copyEmailsTo), set once on start-up for the person with that email; Super Admins change them after. */
  emailCopies: { email: string; copyTo: string[] }[];
  /** Family thanksgiving: the season (first and last Sunday, YYYY-MM-DD) and the pastors' email addresses that get the Sunday list (each one is emailed). */
  thanksgiving: { from: string; to: string; pastorEmails: string[] };
  /** Quality Assurance: the services checks run for (UK time) and the first QA officers. */
  qa: {
    sunday: { name: string; time: string; minutes: number };
    midweek: { name: string; weekday: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'; time: string; minutes: number };
    /** Added on start-up while the church has no QA officers: by email, or a first name only one person has. */
    officers: { email?: string; firstName?: string }[];
    /** A daily online prayer meeting with its own QA checks (Limelight's Night Prayers). Leave out for none. */
    night?: { name: string; time: string; minutes: number; checklist: { name: string; items: string[] } };
    /**
     * The church's own starting running order for each kind of service. Put in place once on
     * start-up, only while the church still has the general one (never over staff edits).
     */
    programme?: Partial<Record<'SUNDAY' | 'MIDWEEK' | 'NIGHT', { label: string; minutes: number }[]>>;
  };
  /** The online midweek meeting whose Teams attendance report is read automatically. */
  teamsAttendance: { service: string; weekday: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'; fromHour: number };
  /** For the assistant: one line per regular meeting. */
  assistantServices: string[];

  // ── People ─────────────────────────────────────────────────────────────
  pastors: {
    /** "Pastor Samuel Afeni" */
    lead: string;
    /** Everyone who signs certificates. */
    signatories: string[];
    /** "Pastor Samuel & Pastor Christabel Afeni" */
    together: string;
    /** "Pastor Samuel & Christabel Afeni" */
    togetherShort: string;
    /** On texts: "Pastors Samuel & Christabel" */
    textSignOff: string;
    /** Who people book time with: "Pastor Sam" */
    familiar: string;
    /** "Pastor Afeni" */
    formal: string;
    /** For the assistant: "Pastor Samuel Afeni (with Pastor Christabel Afeni)" */
    assistantLine: string;
    /** Matches sermon titles on YouTube to a speaker name. */
    youtubeSpeakers: { match: string[]; name: string }[];
  };
  /** Extra facts the assistant should know, one per line (planted year, motto…). */
  assistantFacts: string[];

  // ── Codes ──────────────────────────────────────────────────────────────
  codes: {
    /** Member numbers: "RCCG-CPC" → RCCG-CPC-0020 */
    memberPrefix: string;
    /** Referral codes: "RCCG-CPC-REF" */
    referralPrefix: string;
    /** Family gift codes: "CPC" → CPC-ABC-123 */
    giftPrefix: string;
    /** Approved SMS sender name, once registered: "RCCGCPC" */
    smsSender: string;
  };

  // ── Giving ─────────────────────────────────────────────────────────────
  bank: { accountName: string; accountNumber: string; sortCode: string };
  stewardshipGivingUrl: string;
  buildingFundUrl: string;
  stewardshipAccountUrl: string;

  // ── Online ─────────────────────────────────────────────────────────────
  socialHandle: string;
  socialPlatforms: string[];
  socials: SocialLink[];
  facebookUrl: string;
  linktreeUrl: string;
  whatsappCommunityLink: string;
  /** The assistant's WhatsApp number, digits only. Empty until live. */
  assistantWhatsapp: string;
  youtubeChannelId: string;
  youtubeLiveUrl: string;
  /**
   * Live audio on Mixlr, for churches that stream there. When set, the Watch page and the
   * pages of Sunday services and special services (online or hybrid) show Watch and Listen buttons.
   */
  mixlrUrl?: string;
  /** The church's own Microsoft Teams meeting link, used for group meetings unless a group has its own. Empty: groups must set their own. */
  teamsLink: string;
  /**
   * Regular events the church holds that are added to the website once on start-up
   * (never changed afterwards: staff edit them in Admin). start is UK date and time;
   * link 'teams' means the church Teams meeting above.
   */
  regularEvents?: {
    id: string;
    title: string;
    type: 'SUNDAY' | 'MIDWEEK' | 'PRAYER_NIGHT' | 'BIBLE_STUDY' | 'OUTREACH' | 'OTHER';
    format: 'IN_PERSON' | 'ONLINE' | 'HYBRID';
    description: string;
    start: { date: string; time: string };
    minutes: number;
    /** FREQ=DAILY, FREQ=WEEKLY, FREQ=MONTHLY;BYDAY=SA;BYSETPOS=3, FREQ=YEARLY */
    rule: string;
    venue?: string;
    link?: 'teams' | string;
  }[];
  /** Regular-expression source for the church's own name in YouTube titles, stripped when tidying sermon titles. */
  youtubeTitleChurchPattern: string;

  // ── Colours ────────────────────────────────────────────────────────────
  /** Website palette. The names are the roles the pages use (midnight = the
   *  dark sections, brass = buttons and highlights), not literal colours. */
  theme: {
    paper: string;
    ivory: string;
    ivoryLine: string;
    midnight: string;
    midnightDeep: string;
    midnightInk: string;
    forest: string;
    brass: string;
    /** Highlight text on the dark sections. */
    brassLight: string;
    /** Highlight text on the light page (must stay readable: 4.5:1). */
    brassDark: string;
    ink: string;
    inkSoft: string;
    inkFaint: string;
    /** Soft background behind the pastors' cut-out photo (CSS gradient). */
    portraitBackground: string;
    /** Glowing card edges: light → main → end colour. */
    glow: { gold: string; green: string; navy: string };
  };
  /** Colours of the emails the API sends. */
  emailColours: { navy: string; gold: string; ink: string; paper: string };

  // ── First-time database set-up (prisma/seed.ts) ────────────────────────
  seed: {
    parishId: string;
    pastorEmail: string;
    pastorFirstName: string;
    pastorLastName: string;
    serviceTimesJson: Record<string, unknown>;
    brandColorsJson: Record<string, string>;
    socialLinksJson: Record<string, unknown>;
    events: {
      id: string;
      title: string;
      description?: string;
      type: 'SUNDAY' | 'MIDWEEK' | 'BIBLE_STUDY' | 'PRAYER_NIGHT' | 'TONGUES_AND_DECLARATION' | 'OUTREACH' | 'CONVENTION' | 'OTHER';
      format: 'IN_PERSON' | 'ONLINE' | 'HYBRID';
      /** 0 = Sunday … 6 = Saturday */
      weekday: number;
      /** 24-hour "HH:MM", UK time */
      start: string;
      minutes: number;
      inPerson: boolean;
      recurrenceRule: string;
    }[];
  };
}

/** The church this deployment serves. */
export declare const church: ChurchConfig;
/** Every church we know about, by id. */
export declare const churches: Record<string, ChurchConfig>;
/** Looks up a church by id; throws for an unknown id. */
export declare function getChurch(id?: string | null): ChurchConfig;
/** Values still marked TODO (must be empty before a church goes live). */
export declare function missingValues(config: ChurchConfig): string[];
