// Public-site content, adapted from the client's existing site (logiqon.com.au).
// One source for copy that appears in more than one place (home teasers, footer, pages).

export const COMPANY = {
  name: "LogiQ-On Tech",
  legalName: "LogiQ-On Technology Group Pty Ltd",
  abn: "87 641 792 770",
  since: 2020,
  phone: "1300 717 433",
  phoneHref: "tel:1300717433",
  altPhone: "03 9448 8011",
  altPhoneHref: "tel:0394488011",
  email: "info@logiqon.com.au",
  locations: [
    {
      key: "melbourne",
      label: "Melbourne",
      role: "Head Office",
      address: ["U1 11-15 Rocklea Drive", "Port Melbourne VIC 3207"],
      phone: "1300 717 433 · 03 9448 8011",
      mapHref: "https://www.google.com/maps/search/?api=1&query=11-15+Rocklea+Drive+Port+Melbourne+VIC+3207",
    },
    {
      key: "adelaide",
      label: "Adelaide",
      role: "Branch",
      address: ["Unit 3E/21 Beafield Road", "Para Hills West SA 5096"],
      phone: "1300 717 433",
      mapHref: "https://www.google.com/maps/search/?api=1&query=21+Beafield+Road+Para+Hills+West+SA+5096",
    },
  ],
};

export type ProductCategory = {
  key: string;
  title: string;
  short: string;
  description: string;
  items: string[];
  image: string;
  href: string;
};

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  {
    key: "barcode",
    title: "Barcode Scanners",
    short: "From handheld to wearable",
    description:
      "General purpose, rugged, portable, wearable and fixed-mount scanners that read 1D barcodes and 2D codes — even from 10m+ away in extreme temperatures.",
    items: ["General purpose", "Rugged", "Wearable", "Fixed mount"],
    image: "/images/pexels/products-barcode-scan.jpg",
    href: "/products/barcode-scanners",
  },
  {
    key: "mobile",
    title: "Rugged Mobile Computers",
    short: "Built for drops, dust and shifts",
    description:
      "Handheld, vehicle-mount, wearable and tablet computers with 5G and multiple scanning modes, configured with the accessories and mounts your team needs.",
    items: ["Handhelds", "Vehicle mount", "Tablets", "Stocktake kits"],
    image: "/images/photos/mobile-computer.jpg",
    href: "/products/mobile-computers",
  },
  {
    key: "rfid",
    title: "RFID Solutions",
    short: "See every item, automatically",
    description:
      "Mobile and fixed readers, antennas, printers and tags — plus retail RFID with gStore and BLE/RTLS asset tracking across Australia and New Zealand.",
    items: ["Mobile & fixed readers", "Antennas", "Tags & printers", "Asset tracking"],
    image: "/scraped/images/gstore/OverheadRFID_2.webp",
    href: "/products/rfid-solutions",
  },
  {
    key: "wireless",
    title: "Wireless Solutions",
    short: "Coverage you can count on",
    description:
      "Predictive and on-site wireless surveys, then gigabit Wi-Fi access points, antennas and PoE switching from Cambium, Ruckus and Extreme Networks.",
    items: ["Site surveys", "Access points", "Enterprise switching", "PoE"],
    image: "/images/photos/wireless-network.jpg",
    href: "/products/wireless-solutions",
  },
  {
    key: "printing",
    title: "Label Printing",
    short: "Fast, reliable labels everywhere",
    description:
      "Desktop, industrial, rugged mobile and speciality printers for barcodes, shipping and compliance labels — plus point-of-sale printers and accessories.",
    items: ["Desktop", "Industrial", "Mobile", "Point of sale"],
    image: "/images/photos/label-printing.jpg",
    href: "/products/label-printing/desktop-printers",
  },
  {
    key: "display",
    title: "Digital Display Solutions",
    short: "Screens that work as hard as you",
    description:
      "Interactive 4K flat panels up to 86\", wireless collaboration, digital signage and projectors — designed, mounted and installed by our team.",
    items: ["Interactive displays", "Digital signage", "Wireless collaboration", "Installation"],
    image: "/images/photos/digital-signage.jpg",
    href: "/products/digital-signage",
  },
];

export type Industry = {
  key: string;
  title: string;
  tagline: string;
  description: string;
  uses: string[];
  products: { label: string; href: string }[];
  image: string;
};

export const INDUSTRIES: Industry[] = [
  {
    key: "warehousing",
    title: "Warehousing & Distribution",
    tagline: "Faster picks, accurate stock, fewer blind spots.",
    description:
      "From receiving to despatch, we connect your people and inventory with scanners, rugged mobile computers, RFID and the wireless network that keeps them all talking.",
    uses: ["Receiving & put-away", "Pick, pack & despatch", "Cycle counts & stocktakes", "Yard and dock visibility"],
    products: [
      { label: "Barcode Scanners", href: "/products/barcode-scanners" },
      { label: "Mobile Computers", href: "/products/mobile-computers" },
      { label: "Wireless", href: "/products/wireless-solutions" },
    ],
    image: "/images/photos/home-operations.jpg",
  },
  {
    key: "logistics",
    title: "Transport & Logistics",
    tagline: "Real-time tracking for on-demand delivery.",
    description:
      "Customers expect instant despatch and live tracking. Rugged devices, vehicle-mount computers, mobile printers and RFID give drivers and depots the data they need on the move.",
    uses: ["Proof of delivery", "Consignment labelling", "Depot cross-docking", "Fleet & asset tracking"],
    products: [
      { label: "Mobile Computers", href: "/products/mobile-computers" },
      { label: "Label Printing", href: "/products/label-printing/desktop-printers" },
      { label: "RFID", href: "/products/rfid-solutions" },
    ],
    image: "/images/photos/industry-logistics.jpg",
  },
  {
    key: "retail",
    title: "Retail, Wholesale & Hospitality",
    tagline: "Always-accurate stock and instant price changes.",
    description:
      "Item-level RFID with gStore, electronic shelf labels, digital signage and point-of-sale hardware help stores keep shelves full, prices right and shoppers engaged.",
    uses: ["Item-level RFID stock counts", "Electronic shelf labels", "Click & collect", "In-store signage"],
    products: [
      { label: "gStore", href: "/solutions/retail-rfid-solutions/gstore-greyorange" },
      { label: "Digital Displays", href: "/products/digital-signage" },
      { label: "Barcode Scanners", href: "/products/barcode-scanners" },
    ],
    image: "/images/pexels/retail-store-aisle.jpg",
  },
  {
    key: "manufacturing",
    title: "Manufacturing",
    tagline: "Traceability from raw material to finished goods.",
    description:
      "Rugged scanners, fixed-mount readers, industrial printers and RFID track work-in-progress and components across the production line — without slowing it down.",
    uses: ["Work-in-progress tracking", "Component traceability", "Compliance labelling", "Tool & asset control"],
    products: [
      { label: "Barcode Scanners", href: "/products/barcode-scanners" },
      { label: "Label Printing", href: "/products/label-printing/desktop-printers" },
      { label: "RFID", href: "/products/rfid-solutions" },
    ],
    image: "/images/photos/industry-manufacturing.jpg",
  },
  {
    key: "healthcare",
    title: "Healthcare & Cold Chain",
    tagline: "Visibility where accuracy is critical.",
    description:
      "Rugged tablets, mobile printers and RFID help hospitals, pharmacies and cold-chain operators track stock, assets and temperature-sensitive goods with confidence.",
    uses: ["Asset & equipment tracking", "Specimen and medication labelling", "Cold-chain receiving", "Ward stock management"],
    products: [
      { label: "RFID & Asset Tracking", href: "/products/rfid-solutions" },
      { label: "Mobile Computers", href: "/products/mobile-computers" },
      { label: "Label Printing", href: "/products/label-printing/desktop-printers" },
    ],
    image: "/images/pexels/industries-cold-chain-dock.jpg",
  },
  {
    key: "field",
    title: "Field Service, Aviation & Government",
    tagline: "Rugged tech for the toughest environments.",
    description:
      "Ultra-rugged tablets and handhelds, RFID tool control and secure device management keep field crews, MRO teams and government operations productive anywhere.",
    uses: ["RFID tool control (FOD)", "Field inspections", "Fleet maintenance", "Mobile device management"],
    products: [
      { label: "Mobile Computers", href: "/products/mobile-computers" },
      { label: "RFID", href: "/products/rfid-solutions" },
      { label: "Wireless", href: "/products/wireless-solutions" },
    ],
    image: "/images/photos/industry-field.jpg",
  },
  {
    key: "education",
    title: "Education & Corporate",
    tagline: "Collaboration that just works.",
    description:
      "Interactive displays with germ-resistant, eye-care screens, plug-and-play wireless presentation for up to 32 people, and projectors — installed and supported by us.",
    uses: ["Interactive classrooms", "Meeting-room collaboration", "Digital noticeboards", "Library & asset tracking"],
    products: [
      { label: "Digital Displays", href: "/products/digital-signage" },
      { label: "Wireless", href: "/products/wireless-solutions" },
      { label: "Barcode Scanners", href: "/products/barcode-scanners" },
    ],
    image: "/images/photos/industry-education.jpg",
  },
];

export type BuzzPost = {
  id: number;
  title: string;
  tag: "Case Study" | "Podcast" | "RFID" | "Retail" | "Labelling" | "Mobility" | "News";
  teaser: string;
  image: string;
};

// ponytail: posts still link to the article pages on the current site. Migrate the articles
// (or redirect them) before logiqon.com.au is pointed at this app, or these links will break.
export const BUZZ_ARTICLE_URL = (id: number) => `https://logiqon.com.au/logiq-on-buzz?view=article&id=${id}`;

export const BUZZ_POSTS: BuzzPost[] = [
  {
    id: 530,
    title: "gStore in action",
    tag: "Retail",
    teaser: "See how gStore turns RFID data into real-time store inventory, from the back room to the shop floor.",
    image: "/scraped/images/gstore/adpat_1.jpg",
  },
  {
    id: 529,
    title: "LogiQ-On Tech powers Apex Steel to 99% next-day delivery confidence with Zebra Technologies",
    tag: "Case Study",
    teaser: "How rugged Zebra mobile computers took Apex Steel from paper chaos to real-time visibility.",
    image: "/scraped/images/LogiQ-On_Buzz/2026/Apex Steel Group-2-intro.jpg",
  },
  {
    id: 520,
    title: "Modernising Landpower: a 40-year perspective with Peter Jones",
    tag: "Podcast",
    teaser: "Four decades of lessons on bringing new technology into a long-established business.",
    image: "/scraped/images/LogiQ-On_Buzz/podcasts/Peter Jones Cover-i.jpg",
  },
  {
    id: 518,
    title: "New episode: designing Wi-Fi that works",
    tag: "Podcast",
    teaser: "What separates warehouse Wi-Fi that just works from the kind that drops scanners mid-pick.",
    image: "/scraped/images/LogiQ-On_Buzz/podcasts/Steve and Simon podcast-intro.jpg",
  },
  {
    id: 514,
    title: "Launching our podcast: Talking Tech",
    tag: "Podcast",
    teaser: "Conversations with the people building smarter supply chains across Australia.",
    image: "/scraped/images/LogiQ-On_Buzz/podcasts/Nicky Pod Cover Image-intro.jpg",
  },
  {
    id: 510,
    title: "Overhead vs. handheld RFID: which is right for your store?",
    tag: "RFID",
    teaser: "A practical comparison of fixed overhead readers and handheld RFID for retail inventory.",
    image: "/scraped/images/LogiQ-On_Buzz/gStore/Overhead-vs-handheld-intro-a.jpg",
  },
  {
    id: 507,
    title: "Partnering with GreyOrange to launch gStore in Australia & NZ",
    tag: "News",
    teaser: "The AI-driven retail platform that makes store inventory self-aware is now available locally.",
    image: "/scraped/images/LogiQ-On_Buzz/gStore/gStore-partnership-intro.jpg",
  },
  {
    id: 501,
    title: "5 tips for your retail RFID deployment",
    tag: "RFID",
    teaser: "Planning, tagging and change-management advice for a smooth retail RFID roll-out.",
    image: "/scraped/images/LogiQ-On_Buzz/Five-Tips/5-tips-intro.jpg",
  },
  {
    id: 437,
    title: "Why RFID tyre tread labels are a faster way to find and move inventory",
    tag: "RFID",
    teaser: "Tread labels that survive the tyre lifecycle and make every tyre findable in seconds.",
    image: "/scraped/images/LogiQ-On_Buzz/Tire-Tread-Labels/Tread-Labels-Intro.jpg",
  },
  {
    id: 430,
    title: "5 ways BarTender solves labelling inefficiencies",
    tag: "Labelling",
    teaser: "Centralised label design and printing that removes errors and rework.",
    image: "/scraped/images/LogiQ-On_Buzz/BarTender/BarTender-Solving-Labeling-intro.jpg",
  },
  {
    id: 423,
    title: "FOD in aviation: MRO software and RFID for automated tool control",
    tag: "RFID",
    teaser: "Stopping foreign object debris with RFID-tagged tools and automated check-in and check-out.",
    image: "/scraped/images/LogiQ-On_Buzz/FOD/aviation-fod-intro.jpg",
  },
  {
    id: 412,
    title: "Empowering workers across evolving use cases",
    tag: "Mobility",
    teaser: "How modern terminal emulation and device management keep frontline teams productive.",
    image: "/scraped/images/LogiQ-On_Buzz/ivanti/Ivanti Velocity-intro.jpg",
  },
  {
    id: 411,
    title: "What is RAIN RFID product authentication?",
    tag: "RFID",
    teaser: "Impinj Authenticity explained: tag, read and verify genuine products with RAIN RFID.",
    image: "/scraped/images/LogiQ-On_Buzz/Impinj/Product-Authentication-Blog.jpg",
  },
  {
    id: 410,
    title: "Optimise your RFID antenna placement for maximum performance",
    tag: "RFID",
    teaser: "Where, how high and which way: getting the most from every antenna in your space.",
    image: "/scraped/images/LogiQ-On_Buzz/Times-7/Antenna Placement blog image.jpg",
  },
];
