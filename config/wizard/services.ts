import {
  CurrencyCode,
  ProductDefinition,
  ProductId,
  ServiceDefinition,
  ServiceId,
  WizardFormState,
} from "./types";

export const PRIMARY_SERVICES: ServiceDefinition[] = [
  {
    id: "web-development",
    name: "Website Development & SEO",
    shortName: "Web Development",
    tagline: "High-performance marketing websites, blogs, and conversion-optimized architectures.",
    iconName: "Globe",
    accentColor: "#0284c7",
    questions: [
      {
        id: "website_type",
        label: "What type of website are you planning?",
        description: "Select the architectural archetype that best reflects your requirements.",
        type: "radio",
        required: true,
        options: [
          { value: "corporate", label: "Corporate / Company Profile", description: "Multi-page brand authority showcase" },
          { value: "ecommerce", label: "E-Commerce / Online Store", description: "Product catalog, payments & order handling" },
          { value: "leadgen_landing", label: "Landing Page / Campaign", description: "Focused conversion funnel & lead capture" },
          { value: "editorial_blog", label: "Editorial / News / Blog", description: "Content-driven publishing platform" },
          { value: "portfolio", label: "Portfolio / Creative Agency", description: "Case studies & visual showcase" },
          { value: "directory_portal", label: "Directory / Listing Portal", description: "Searchable listings with user submissions" },
        ],
      },
      {
        id: "estimated_pages",
        label: "Estimated Page Count",
        description: "How many unique pages or template layouts do you anticipate needing?",
        type: "radio",
        required: true,
        options: [
          { value: "1_to_5", label: "1 – 5 Pages", description: "Core essentials (Home, About, Services, Contact)" },
          { value: "6_to_15", label: "6 – 15 Pages", description: "Comprehensive corporate or multi-service site" },
          { value: "16_to_30", label: "16 – 30 Pages", description: "Substantial catalog or deep content architecture" },
          { value: "30_plus", label: "30+ Pages / Enterprise", description: "Large-scale publishing or custom taxonomy" },
        ],
      },
      {
        id: "cms_platform",
        label: "Platform or CMS Preference",
        description: "We build tailored Next.js solutions or headless CMS workflows based on your team's workflow.",
        type: "radio",
        required: true,
        options: [
          { value: "nextjs_custom", label: "Custom Next.js & React (Recommended)", description: "Ultra-fast, secure, top Core Web Vitals" },
          { value: "headless_cms", label: "Headless CMS (Sanity / Strapi / Decap)", description: "Self-serve editor dashboards for editorial teams" },
          { value: "wordpress", label: "WordPress / Classic CMS", description: "Familiar blogging interface" },
          { value: "no_preference", label: "No Preference / Advise Us", description: "Recommend the best balance of speed and usability" },
        ],
      },
      {
        id: "key_features",
        label: "Key Features Required",
        description: "Select all capabilities that should be baked into your website.",
        type: "checkbox",
        options: [
          { value: "cms_publishing", label: "Self-serve Blog & Content Management" },
          { value: "mpesa_cards", label: "Payment Gateway (M-Pesa, Card, Bank)" },
          { value: "booking_calendar", label: "Appointment Booking & Calendar Sync" },
          { value: "multilingual", label: "Multi-Language Localization" },
          { value: "chat_ai", label: "AI Chat Assistant / Lead Capture" },
          { value: "client_portal", label: "Restricted Client / Member Area" },
        ],
      },
      {
        id: "seo_readiness",
        label: "SEO & Search Engine Goals",
        description: "What level of organic search positioning are you aiming for?",
        type: "checkbox",
        options: [
          { value: "technical_seo", label: "Technical Core Web Vitals & Schema markup" },
          { value: "keyword_strategy", label: "Commercial Keyword Research & Content Architecture" },
          { value: "local_nairobi", label: "Local SEO & Google Maps optimization" },
          { value: "monthly_growth", label: "Ongoing SEO monitoring and link building" },
        ],
      },
      {
        id: "existing_assets",
        label: "Existing Digital Assets",
        description: "What do you currently have in place?",
        type: "checkbox",
        options: [
          { value: "domain_ready", label: "Registered Domain Name" },
          { value: "hosting_ready", label: "Existing Web Hosting / Server" },
          { value: "branding_ready", label: "Final Brand Identity / Logo" },
          { value: "copy_ready", label: "Written Copy & Photography Ready" },
          { value: "figma_ready", label: "Figma or UI/UX Mockups Available" },
          { value: "from_scratch", label: "Starting Completely from Scratch" },
        ],
      },
    ],
  },
  {
    id: "web-app",
    name: "Web Application Development",
    shortName: "Web Application",
    tagline: "Scalable SaaS platforms, custom business automation, and data portals.",
    iconName: "Laptop",
    accentColor: "#0f172a",
    questions: [
      {
        id: "app_nature",
        label: "What is the primary nature of the web application?",
        description: "Choose the category that best describes your software solution.",
        type: "radio",
        required: true,
        options: [
          { value: "saas_product", label: "Commercial SaaS Product", description: "Multi-tenant software for paying subscribers" },
          { value: "internal_erp", label: "Internal Operations System / ERP", description: "Automating workflows for staff and teams" },
          { value: "customer_portal", label: "Customer Portal / Self-Service Hub", description: "Account management, ticketing, documents" },
          { value: "marketplace", label: "Marketplace / Two-Sided Platform", description: "Connecting buyers and sellers" },
          { value: "custom_backend", label: "Custom API & Database Engine", description: "Backend infrastructure for integrations" },
        ],
      },
      {
        id: "user_roles",
        label: "User Roles & Permissions",
        description: "How many access tiers or user groups interact with this system?",
        type: "radio",
        required: true,
        options: [
          { value: "single_tier", label: "Single User Tier", description: "Standard accounts with uniform permissions" },
          { value: "two_tier", label: "Admin vs Customer", description: "Staff oversight and client self-service" },
          { value: "multi_rbac", label: "Complex Multi-Tier RBAC", description: "Granular roles (Superadmin, Manager, Agent, Auditor, Client)" },
        ],
      },
      {
        id: "integrations",
        label: "Third-Party Integrations Required",
        description: "Select the external APIs and services this application must connect to.",
        type: "checkbox",
        options: [
          { value: "payment_gateways", label: "Payment Gateways (M-Pesa STK, Stripe, Pesapal, Flutterwave)" },
          { value: "sms_whatsapp", label: "SMS / WhatsApp Notifications (Africa's Talking, Twilio)" },
          { value: "accounting_crm", label: "Accounting or CRM (QuickBooks, Zoho, HubSpot, Xero)" },
          { value: "cloud_storage", label: "Document / Asset Storage (S3, Supabase, Cloudinary)" },
          { value: "external_rest_api", label: "Proprietary Legacy Database or REST API" },
        ],
      },
      {
        id: "auth_security",
        label: "Authentication & Identity Requirements",
        description: "How should users authenticate securely?",
        type: "checkbox",
        options: [
          { value: "email_password", label: "Standard Email + Secure Password" },
          { value: "social_oauth", label: "Social Login (Google, Microsoft, Apple)" },
          { value: "otp_2fa", label: "SMS / Email OTP Two-Factor Authentication (2FA)" },
          { value: "enterprise_sso", label: "Enterprise Single Sign-On (SAML / Okta / Azure AD)" },
        ],
      },
      {
        id: "migration_status",
        label: "Existing System Migration",
        description: "Are we starting anew or replacing existing infrastructure?",
        type: "radio",
        required: true,
        options: [
          { value: "greenfield", label: "Greenfield Build", description: "Brand new system built from the ground up" },
          { value: "legacy_rewrite", label: "Rewriting Legacy Software", description: "Modernizing an existing slow or outdated platform" },
          { value: "spreadsheet_migration", label: "Migrating from Spreadsheets", description: "Transferring Excel / Google Sheets operations into a relational database" },
        ],
      },
    ],
  },
  {
    id: "mobile-app",
    name: "Mobile Application Development",
    shortName: "Mobile Application",
    tagline: "Native and cross-platform iOS and Android apps with offline resilience.",
    iconName: "Smartphone",
    accentColor: "#ea580c",
    questions: [
      {
        id: "target_platforms",
        label: "Target Mobile Platforms",
        description: "Where should your users be able to download and run the app?",
        type: "radio",
        required: true,
        options: [
          { value: "cross_platform", label: "Both iOS & Android (Cross-Platform)", description: "React Native or Flutter for unified delivery" },
          { value: "android_only", label: "Android Only (Google Play)", description: "Prioritizing mobile accessibility in East Africa" },
          { value: "ios_only", label: "iOS Only (Apple App Store)", description: "Tailored exclusively for Apple ecosystems" },
        ],
      },
      {
        id: "device_features",
        label: "Hardware & Device Features Required",
        description: "Which native device capabilities will the app leverage?",
        type: "checkbox",
        options: [
          { value: "push_notifications", label: "Real-Time Push Notifications" },
          { value: "offline_sync", label: "Offline Mode & Background Data Sync" },
          { value: "gps_maps", label: "GPS / Geofencing / Interactive Maps" },
          { value: "camera_scanner", label: "Camera, QR / Barcode Scanner" },
          { value: "biometrics", label: "Biometric Authentication (FaceID / Fingerprint)" },
          { value: "in_app_purchases", label: "In-App Purchases or Subscriptions" },
        ],
      },
      {
        id: "backend_status",
        label: "Backend & API Readiness",
        description: "Do you have existing APIs, or should MegaScript build the full backend?",
        type: "radio",
        required: true,
        options: [
          { value: "need_full_backend", label: "Need Complete Backend & Database", description: "MegaScript designs, hosts, and builds the full server architecture" },
          { value: "have_existing_api", label: "Existing Backend API Ready", description: "We already have documented REST or GraphQL endpoints" },
          { value: "need_api_extension", label: "Have Web Backend, Need Mobile Endpoints", description: "Extend our current web app backend for mobile clients" },
        ],
      },
    ],
  },
  {
    id: "graphic-design",
    name: "Graphic Design & Brand Identity",
    shortName: "Graphic Design",
    tagline: "Impactful brand identities, corporate design systems, and marketing collateral.",
    iconName: "Palette",
    accentColor: "#0284c7",
    questions: [
      {
        id: "design_deliverables",
        label: "Deliverables Required",
        description: "Select all visual assets you require our design studio to craft.",
        type: "checkbox",
        required: true,
        options: [
          { value: "brand_identity", label: "Complete Brand Identity (Logo, Colors, Typography, Usage Rules)" },
          { value: "marketing_collateral", label: "Marketing Collateral (Brochures, Flyers, Posters, Rollup Banners)" },
          { value: "pitch_deck", label: "Executive Pitch Deck & Investor Presentation (Keynote / PPT)" },
          { value: "social_media_kit", label: "Social Media Templates & Brand Kit (Instagram, LinkedIn, X)" },
          { value: "packaging", label: "Product Packaging & Retail Labels" },
          { value: "stationery", label: "Corporate Stationery (Business Cards, Letterheads, Envelopes)" },
        ],
      },
      {
        id: "brand_guidelines_status",
        label: "Existing Brand Guidelines",
        description: "What brand foundation exists currently?",
        type: "radio",
        required: true,
        options: [
          { value: "starting_scratch", label: "Starting Completely from Scratch", description: "Need conceptualization, naming, and visual identity" },
          { value: "refresh_existing", label: "Brand Refresh / Modernization", description: "Have existing logo, but need elevated corporate identity" },
          { value: "have_strict_guide", label: "Have Strict Brand Guidelines", description: "Produce design assets strictly according to our existing brand book" },
        ],
      },
      {
        id: "visual_style",
        label: "Desired Aesthetic & Tone",
        description: "What mood or personality best conveys your brand's market positioning?",
        type: "checkbox",
        options: [
          { value: "modern_minimalist", label: "Modern & Minimalist" },
          { value: "corporate_authoritative", label: "Corporate, Executive & Trustworthy" },
          { value: "bold_vibrant", label: "Bold, Vibrant & Eye-Catching" },
          { value: "elegant_luxury", label: "Refined, Luxury & Sophisticated" },
          { value: "approachable_friendly", label: "Approachable, Warm & Community-Centered" },
        ],
      },
    ],
  },
  {
    id: "video-editing",
    name: "Video Editing & Motion Graphics",
    shortName: "Video Production",
    tagline: "Cinematic corporate videos, high-converting social reels, and product demos.",
    iconName: "Video",
    accentColor: "#0f172a",
    questions: [
      {
        id: "video_category",
        label: "What category of video do you need produced?",
        description: "Select the format that represents the primary video objective.",
        type: "radio",
        required: true,
        options: [
          { value: "short_form_reels", label: "Short-Form Reels / TikTok / YouTube Shorts", description: "Snappy, high-retention vertical videos" },
          { value: "corporate_brand_story", label: "Corporate Brand Story / Documentary", description: "Company overview, mission, leadership narrative" },
          { value: "product_demo_explainer", label: "Product Demo & SaaS Explainer", description: "Feature walkthrough, UI animated screencasts" },
          { value: "youtube_longform", label: "YouTube Long-Form / Podcast Episode", description: "Multi-camera editing, intro/outro, audio cleanup" },
          { value: "course_educational", label: "Educational Course / Training Modules", description: "Structured slides, animations, crystal-clear audio" },
        ],
      },
      {
        id: "raw_footage_status",
        label: "Raw Footage Status",
        description: "Where will the video clips originate?",
        type: "radio",
        required: true,
        options: [
          { value: "footage_ready", label: "Footage Already Shot & Ready to Transfer", description: "We have raw clips in Google Drive, Dropbox, or hard drive" },
          { value: "need_shooting_guidance", label: "Need Scripting & Self-Shooting Guidance", description: "We will shoot on smartphone/camera with your creative direction" },
          { value: "stock_and_motion_only", label: "No Footage (100% Stock & Motion Graphics)", description: "Craft the entire video from premium licensed stock and typography" },
        ],
      },
      {
        id: "editing_elements",
        label: "Key Editing Techniques Required",
        description: "Select the post-production enhancements your video requires.",
        type: "checkbox",
        options: [
          { value: "animated_captions", label: "Dynamic Animated Captions & Kinetic Typography" },
          { value: "sound_design", label: "Professional Sound Design & Foley Mixing" },
          { value: "color_grading", label: "Cinematic Color Grading & Correction" },
          { value: "motion_graphics_2d", label: "Custom 2D Motion Graphics & Lower Thirds" },
          { value: "thumbnail_design", label: "High-CTR YouTube / Social Thumbnail Design" },
        ],
      },
      {
        id: "production_cadence",
        label: "Cadence & Engagement Model",
        description: "Is this a one-time project or an ongoing creative partnership?",
        type: "radio",
        required: true,
        options: [
          { value: "single_deliverable", label: "Single Video Project", description: "One-off video delivered to perfection" },
          { value: "batch_project", label: "Project Batch (3 – 8 videos)", description: "Campaign series or multi-video rollout" },
          { value: "monthly_retainer", label: "Monthly Retainer (8 – 20+ videos/month)", description: "Dedicated weekly content pipeline for brands and creators" },
        ],
      },
    ],
  },
  {
    id: "google-maps",
    name: "Google Maps & Local SEO Visibility",
    shortName: "Google Maps SEO",
    tagline: "Dominant local search rankings, verified profiles, and citation consistency.",
    iconName: "MapPin",
    accentColor: "#ea580c",
    questions: [
      {
        id: "profile_status",
        label: "Current Google Business Profile Status",
        description: "What is the standing of your business on Google Maps today?",
        type: "radio",
        required: true,
        options: [
          { value: "verified_underperforming", label: "Claimed & Verified (Underperforming)", description: "Listing exists but ranks poorly in search or receives few calls" },
          { value: "unverified_unclaimed", label: "Created but Unclaimed or Unverified", description: "Visible on Maps but lacks owner verification credentials" },
          { value: "not_created_yet", label: "Not Yet Created", description: "Brand new business needing full setup from scratch" },
          { value: "suspended_reinstatement", label: "Suspended / Need Reinstatement", description: "Profile was flagged or disabled by Google and needs appeal" },
        ],
      },
      {
        id: "locations_count",
        label: "Number of Physical Locations",
        description: "How many business branches or service areas require optimization?",
        type: "radio",
        required: true,
        options: [
          { value: "single_branch", label: "1 Primary Location", description: "Single commercial office, retail store, or clinic" },
          { value: "two_to_five", label: "2 – 5 Locations", description: "Multi-branch local operations" },
          { value: "six_plus_enterprise", label: "6+ Locations / Franchise", description: "Regional chain with centralized brand control" },
        ],
      },
      {
        id: "local_goals",
        label: "Primary Local Visibility Objectives",
        description: "What results matter most for your physical operations?",
        type: "checkbox",
        options: [
          { value: "local_3_pack", label: "Rank in the Google Local 3-Pack for core keywords" },
          { value: "increase_calls_directions", label: "Drive more incoming phone calls and GPS directions" },
          { value: "review_acceleration", label: "System to consistently collect 5-star customer reviews" },
          { value: "nap_citation_cleanup", label: "Fix Name/Address/Phone (NAP) mismatches across directories" },
          { value: "photos_geo_optimization", label: "High-resolution geotagged photography & virtual showcase" },
        ],
      },
    ],
  },
  {
    id: "business-coaching",
    name: "Business Systems & Growth Coaching",
    shortName: "Business Coaching",
    tagline: "Strategic advisory for founders: systems automation, revenue architecture, scaling.",
    iconName: "TrendingUp",
    accentColor: "#0284c7",
    questions: [
      {
        id: "coaching_focus",
        label: "Primary Coaching & Advisory Focus",
        description: "Where does your business require the deepest strategic breakthrough?",
        type: "checkbox",
        required: true,
        options: [
          { value: "digital_systems_automation", label: "Digital Systems & Workflow Automation" },
          { value: "revenue_pricing_models", label: "Pricing Architecture, Offer Creation & Margins" },
          { value: "sales_pipeline_growth", label: "Inbound Sales Pipelines & Client Acquisition" },
          { value: "operational_delegation", label: "Team Leadership, SOPs & Delegation Architecture" },
          { value: "tech_stack_selection", label: "Technology Stack & Product Strategy Guidance" },
        ],
      },
      {
        id: "business_maturity",
        label: "Current Business Maturity Stage",
        description: "Where does your venture currently operate financially?",
        type: "radio",
        required: true,
        options: [
          { value: "validation_idea", label: "Concept / Pre-Launch Validation", description: "Refining offer, business model, and initial market fit" },
          { value: "early_revenue", label: "Early Revenue (< KES 1.5M / $10k annual)", description: "Proving repeatable sales with early adopters" },
          { value: "scaling_growth", label: "Growing (KES 1.5M – 15M / $10k – $100k annual)", description: "Breaking operational bottlenecks to scale sustainably" },
          { value: "established", label: "Established Enterprise (KES 15M+ / $100k+ annual)", description: "Institutional systems, executive governance, and expansion" },
        ],
      },
      {
        id: "team_size",
        label: "Core Team Size",
        description: "How many individuals work in your organization?",
        type: "radio",
        required: true,
        options: [
          { value: "solo_founder", label: "Solo Founder / Freelance Operator" },
          { value: "small_team_2_10", label: "2 – 10 Team Members" },
          { value: "growing_team_11_30", label: "11 – 30 Team Members" },
          { value: "enterprise_30_plus", label: "30+ Staff & Contractors" },
        ],
      },
      {
        id: "primary_bottleneck",
        label: "Biggest Operational Bottleneck Today",
        description: "What single challenge is holding back your next level of growth?",
        type: "textarea",
        placeholder: "e.g., Too much manual work on WhatsApp, inconsistent client follow-ups, unclear pricing, or lack of automated invoicing...",
      },
    ],
  },
];

export const PRODUCTS: ProductDefinition[] = [
  {
    id: "fortress",
    name: "Fortress",
    tagline: "Enterprise Security & Threat Monitoring",
    description: "Real-time vulnerability auditing, network scanning, and infrastructure defense console.",
    badge: "Enterprise Security",
    iconName: "Shield",
  },
  {
    id: "leaseflow",
    name: "LeaseFlow",
    tagline: "Intelligent Property & Tenancy Management",
    description: "Automated rent collection via M-Pesa, digital lease contracts, maintenance tickets, and owner dashboards.",
    badge: "PropTech SaaS",
    iconName: "Building2",
  },
  {
    id: "uzadigital",
    name: "UzaDigital",
    tagline: "Retail & Multi-Channel E-Commerce Engine",
    description: "Point-of-sale sync, inventory control, WhatsApp commerce integrations, and unified storefronts.",
    badge: "Commerce Hub",
    iconName: "ShoppingBag",
  },
  {
    id: "fmscheduler",
    name: "FM Scheduler",
    tagline: "Facility Maintenance & Workforce Dispatch",
    description: "Preventative maintenance calendars, technician GPS dispatch, SLA tracking, and parts inventory.",
    badge: "Field Operations",
    iconName: "Calendar",
  },
];

export const INDUSTRIES = [
  "Retail & E-Commerce",
  "Financial Services & Fintech",
  "Healthcare & Life Sciences",
  "Real Estate & Property Management",
  "Education & EdTech",
  "Hospitality & Tourism",
  "Professional Services & Consulting",
  "Logistics & Supply Chain",
  "Media, Entertainment & Agency",
  "Agriculture & Manufacturing",
  "Non-Profit & NGO",
  "Technology, Software & SaaS",
  "Other",
];

export const TARGET_AUDIENCES = [
  { value: "b2b", label: "Business-to-Business (B2B)", description: "Serving companies, institutions, or executives" },
  { value: "b2c", label: "Business-to-Consumer (B2C)", description: "Direct retail customers or general public" },
  { value: "hybrid", label: "Both B2B and B2C", description: "Dual-market product or service lines" },
  { value: "internal", label: "Internal Team / Enterprise Only", description: "Internal operations tool with no external users" },
];

export const ONLINE_PLATFORMS = [
  { id: "website", label: "Existing Website", placeholder: "https://yourbrand.com" },
  { id: "instagram", label: "Instagram", placeholder: "https://instagram.com/yourhandle" },
  { id: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/company/yourbrand" },
  { id: "tiktok", label: "TikTok", placeholder: "https://tiktok.com/@yourhandle" },
  { id: "facebook", label: "Facebook Page", placeholder: "https://facebook.com/yourbrand" },
  { id: "google_maps", label: "Google Maps Listing", placeholder: "Link to your Google Maps pin or profile" },
];

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { symbol: string; label: string; ranges: Array<{ value: string; label: string }> }
> = {
  KES: {
    symbol: "KES",
    label: "Kenyan Shillings (KES)",
    ranges: [
      { value: "under_50k", label: "Under KES 50,000" },
      { value: "50k_150k", label: "KES 50,000 – KES 150,000" },
      { value: "150k_350k", label: "KES 150,000 – KES 350,000" },
      { value: "350k_750k", label: "KES 350,000 – KES 750,000" },
      { value: "750k_1.5m", label: "KES 750,000 – KES 1,500,000" },
      { value: "1.5m_plus", label: "KES 1,500,000+" },
    ],
  },
  USD: {
    symbol: "$",
    label: "US Dollars (USD)",
    ranges: [
      { value: "under_500", label: "Under $500" },
      { value: "500_1500", label: "$500 – $1,500" },
      { value: "1500_3500", label: "$1,500 – $3,500" },
      { value: "3500_7500", label: "$3,500 – $7,500" },
      { value: "7500_15000", label: "$7,500 – $15,000" },
      { value: "15000_plus", label: "$15,000+" },
    ],
  },
  EUR: {
    symbol: "€",
    label: "Euros (EUR)",
    ranges: [
      { value: "under_500", label: "Under €500" },
      { value: "500_1500", label: "€500 – €1,500" },
      { value: "1500_3500", label: "€1,500 – €3,500" },
      { value: "3500_7500", label: "€3,500 – €7,500" },
      { value: "7500_plus", label: "€7,500+" },
    ],
  },
  GBP: {
    symbol: "£",
    label: "British Pounds (GBP)",
    ranges: [
      { value: "under_400", label: "Under £400" },
      { value: "400_1200", label: "£400 – £1,200" },
      { value: "1200_3000", label: "£1,200 – £3,000" },
      { value: "3000_6500", label: "£3,000 – £6,500" },
      { value: "6500_plus", label: "£6,500+" },
    ],
  },
  TZS: {
    symbol: "TZS",
    label: "Tanzanian Shillings (TZS)",
    ranges: [
      { value: "under_1m", label: "Under TZS 1,000,000" },
      { value: "1m_3m", label: "TZS 1,000,000 – 3,000,000" },
      { value: "3m_8m", label: "TZS 3,000,000 – 8,000,000" },
      { value: "8m_plus", label: "TZS 8,000,000+" },
    ],
  },
  UGX: {
    symbol: "UGX",
    label: "Ugandan Shillings (UGX)",
    ranges: [
      { value: "under_1.5m", label: "Under UGX 1,500,000" },
      { value: "1.5m_4.5m", label: "UGX 1,500,000 – 4,500,000" },
      { value: "4.5m_12m", label: "UGX 4,500,000 – 12,000,000" },
      { value: "12m_plus", label: "UGX 12,000,000+" },
    ],
  },
};

export const TIMELINE_URGENCIES = [
  { value: "immediate", label: "Immediate (< 2 weeks)", description: "Ready to initiate kickoff immediately" },
  { value: "within_1_month", label: "Within 1 Month", description: "Currently preparing scope and budget sign-off" },
  { value: "one_to_three_months", label: "1 – 3 Months", description: "Planned for upcoming quarter or fiscal rollout" },
  { value: "exploratory", label: "Exploratory / Flexible", description: "Evaluating architectural feasibility and costs" },
];

export const CONSULTATION_MODES = [
  { value: "google_meet", label: "Google Meet / Zoom Video Call", description: "30-min shared screen technical discovery session" },
  { value: "whatsapp", label: "WhatsApp Messaging Consultation", description: "Fast, asynchronous mobile conversation" },
  { value: "phone_call", label: "Direct Phone Call", description: "Voice call with an engineering lead" },
  { value: "email_detailed", label: "Email Technical Briefing", description: "Comprehensive written scoping exchange" },
];

export function getServiceById(id: ServiceId): ServiceDefinition | undefined {
  return PRIMARY_SERVICES.find((s) => s.id === id);
}

export function getProductById(id: ProductId | string): ProductDefinition | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function getDefaultFormState(): WizardFormState {
  return {
    intent: "services",
    selectedServices: ["web-development"],
    selectedProduct: "fortress",
    business: {
      brandName: "",
      industry: "Retail & E-Commerce",
      location: "Kenya",
      targetAudience: "b2b",
      onlinePresence: [],
      onlineUrls: {},
      briefDescription: "",
    },
    serviceAnswers: {},
    materials: {
      files: [],
      externalLinks: [],
      markdownBrief: "",
    },
    budget: {
      currency: "KES",
      budgetRange: "150k_350k",
      urgency: "within_1_month",
      targetLaunchDate: "",
      consultationFormat: "google_meet",
    },
    contact: {
      fullName: "",
      workEmail: "",
      phone: "",
      position: "",
      organization: "",
      preferredChannel: "email",
      privacyConsent: false,
      newsletterConsent: false,
    },
    honeypot: "",
    sessionStartedAt: Date.now(),
    idempotencyKey: "",
  };
}
