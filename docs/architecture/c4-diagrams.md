# C4 Diagrams

Source of truth from Phase 2 review. Rendered version with full styling: see the Phase 2 architecture artifact shared during review. These are the same diagrams in plain Mermaid so they render directly on GitHub.

## Level 1 — Context

```mermaid
flowchart TB
  subgraph Actors["People"]
    direction LR
    Visitor["Visitor / Public"]
    Member["Member / Worker / HOD"]
    Finance["Finance Admin"]
    Pastor["Pastor / Super Admin"]
  end

  ChurchOS(["ChurchOS\nWeb + API + DB"])

  subgraph External["External Systems"]
    direction LR
    YT["YouTube Live\n(live stream only)"]
    Bunny["Bunny.net Stream\n(VOD archive)"]
    Steward["Stewardship\n(Giving + Gift Aid)"]
    Twilio["Twilio\n(SMS)"]
    R2["Cloudflare R2\n(file storage)"]
    MS365["Microsoft 365\n(pastor@ email)"]
    N8N["n8n\n(automation engine)"]
  end

  subgraph Later["Deferred (designed, not wired)"]
    direction LR
    OAuth["Google / Facebook OAuth"]
    Social["FB / IG / TikTok auto-post"]
    Xero["Xero reconciliation"]
    WaBiz["Twilio WhatsApp API"]
  end

  Visitor -->|"submits I'm New form"| ChurchOS
  Member -->|"portal: training, giving, prayer"| ChurchOS
  Finance -->|"Gift Aid + reconciliation"| ChurchOS
  Pastor -->|"approvals, reports"| ChurchOS

  ChurchOS -->|"live embed"| YT
  ChurchOS -->|"upload / stream VOD"| Bunny
  ChurchOS -->|"webhook: donation + Gift Aid"| Steward
  ChurchOS -->|"send SMS"| Twilio
  ChurchOS -->|"store files"| R2
  ChurchOS -->|"send email"| MS365
  ChurchOS -->|"trigger workflow"| N8N
  N8N -->|"callback"| ChurchOS

  ChurchOS -.->|"future"| OAuth
  ChurchOS -.->|"future"| Social
  ChurchOS -.->|"future"| Xero
  ChurchOS -.->|"future"| WaBiz
```

## Level 2 — Containers

```mermaid
flowchart TB
  Browser(["Browser"])

  subgraph Nginx["Nginx (shared host, new server blocks only)"]
    direction LR
    NginxNew["churchos.conf\n:443 to bridge"]
    NginxOld["existing vhosts\nuntouched"]
  end

  subgraph Net["Docker network: churchos_net (new, isolated)"]
    direction TB
    Web["Next.js Web\nport 3002"]
    Api["NestJS API\nport 3003"]
    Redis["Redis\nnew, isolated\nBull queues"]
  end

  PG[("PostgreSQL\nexisting instance\nnew DB: churchos")]
  N8n["n8n\nexisting instance\nnew workflows only"]

  subgraph Existing["Pre-existing (do not touch)"]
    direction LR
    Site1["raphanations-next :3000"]
    Site2["facnations :3001"]
  end

  Browser --> NginxNew
  Browser -.-> NginxOld
  NginxNew --> Web
  Web -->|"REST/JSON"| Api
  Api -->|"Prisma"| PG
  Api -->|"Bull jobs"| Redis
  Api -->|"webhook out"| N8n
  N8n -->|"callback in"| Api
  NginxOld -.-> Site1
  NginxOld -.-> Site2
```

## Level 3 — API Module Boundaries

```mermaid
flowchart TB
  subgraph Identity["Identity"]
    Auth["auth"]
    People["people"]
    Families["families"]
    Parishes["parishes"]
  end

  subgraph Ministry["Ministry Life"]
    Teams["ministry-teams"]
    Training["training"]
    Certificates["certificates"]
    Prayer["prayer"]
    Testimonies["testimonies"]
  end

  subgraph Engagement["Engagement"]
    Sermons["sermons"]
    Events["events"]
    Referrals["referrals"]
    Appointments["appointments"]
    Feedback["feedback"]
  end

  subgraph Money["Money"]
    Giving["giving"]
  end

  subgraph Spine["Shared Spine"]
    Events2["Domain Event Bus"]
    Notify["notifications"]
    Comms["communications"]
    Webhooks["webhooks\n(sole n8n gateway)"]
    Reports["reports"]
  end

  Identity --> Events2
  Ministry --> Events2
  Engagement --> Events2
  Money --> Events2
  Events2 --> Notify
  Events2 --> Webhooks
  Notify --> Comms
  Webhooks -->|"trigger"| N8n(["n8n"])
  N8n -->|"callback"| Webhooks
  Reports -.->|"reads via services, not raw queries"| Identity
  Reports -.-> Ministry
  Reports -.-> Engagement
  Reports -.-> Money
```
