export type NavLink = {
  key: string;
  label: string;
  href: string;
};

// Main navigation — the client asked for exactly these six. Everything else lives in the footer.
export const NAV_LINKS: NavLink[] = [
  { key: "home", label: "Home", href: "/" },
  { key: "about", label: "About Us", href: "/about" },
  { key: "shop", label: "Shop", href: "/products/shop" },
  { key: "industries", label: "Industries", href: "/industries" },
  { key: "buzz", label: "Logiqon Buzz", href: "/buzz" },
  { key: "contact", label: "Contact Us", href: "/contact" },
];

export const FOOTER_COLUMNS: { heading: string; links: NavLink[] }[] = [
  {
    heading: "Products",
    links: [
      { key: "products", label: "All Products", href: "/products" },
      { key: "barcode", label: "Barcode Scanners", href: "/products/barcode-scanners" },
      { key: "mobile", label: "Rugged Mobile Computers", href: "/products/mobile-computers" },
      { key: "rfid", label: "RFID Solutions", href: "/products/rfid-solutions" },
      { key: "wireless", label: "Wireless Solutions", href: "/products/wireless-solutions" },
      { key: "printers", label: "Label Printing", href: "/products/label-printing/desktop-printers" },
      { key: "signage", label: "Digital Display Solutions", href: "/products/digital-signage" },
    ],
  },
  {
    heading: "Solutions",
    links: [
      { key: "solutions", label: "All Solutions", href: "/solutions" },
      { key: "gstore", label: "gStore by GreyOrange", href: "/solutions/retail-rfid-solutions/gstore-greyorange" },
      { key: "retail", label: "Retail Stores", href: "/retail-stores" },
      { key: "partners", label: "Technology Partners", href: "/partners" },
    ],
  },
  {
    heading: "Get Started",
    links: [
      { key: "shop", label: "Shop Online", href: "/products/shop" },
      { key: "demo", label: "Request a Demo", href: "/request-demo" },
      { key: "quote", label: "Request a Quote", href: "/request-quote" },
      { key: "login", label: "Customer Login", href: "/auth/login" },
      { key: "vendor", label: "Vendor Login", href: "/vendor-login" },
    ],
  },
];

export type SocialLink = {
  key: "facebook" | "instagram" | "linkedin" | "youtube" | "tiktok";
  label: string;
  href: string;
};

// ponytail: YouTube + TikTok handles are assumed to match the others ("logiqontech") —
// the old site only links Facebook, Instagram and LinkedIn. Confirm with the client.
export const SOCIAL_LINKS: SocialLink[] = [
  { key: "facebook", label: "Facebook", href: "https://www.facebook.com/LogiqOnTech" },
  { key: "instagram", label: "Instagram", href: "https://www.instagram.com/logiqontech/" },
  { key: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/company/logiqontech/" },
  { key: "youtube", label: "YouTube", href: "https://www.youtube.com/@logiqontech" },
  { key: "tiktok", label: "TikTok", href: "https://www.tiktok.com/@logiqontech" },
];

export function getAssetPath(path: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (basePath && (cleanPath === basePath || cleanPath.startsWith(`${basePath}/`))) {
    return cleanPath;
  }
  return `${basePath}${cleanPath}`;
}
