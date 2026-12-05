export type Partner = {
  file: string;
  name: string;
  /** What they're known for (from the client's partner page). */
  tag: string;
  desc: string;
};

export const PARTNER_LOGOS: Partner[] = [
  { file: "zebra_technologies-a1.png", name: "Zebra Technologies", tag: "Mobility & RFID", desc: "Barcode, mobile computing, printing and RFID hardware trusted by supply chains worldwide." },
  { file: "honeywell-a2.png", name: "Honeywell", tag: "Scanning & Printing", desc: "Rugged barcode scanners, mobile computers and label printers for every workflow." },
  { file: "GreyOrange-logo-R.png", name: "GreyOrange", tag: "Retail Software", desc: "AI-driven fulfilment software and gStore, the platform that makes store inventory self-aware." },
  { file: "impinj-a1.png", name: "Impinj", tag: "RAIN RFID", desc: "RAIN RFID chips, readers and authentication that connect billions of everyday items." },
  { file: "cisco-a.png", name: "Cisco", tag: "Networking", desc: "Enterprise networking, wireless and security infrastructure." },
  { file: "aruba-a.png", name: "Aruba", tag: "Networking", desc: "Secure wired and wireless networking for the intelligent edge." },
  { file: "extreme_networks-a.png", name: "Extreme Networks", tag: "Networking", desc: "Cloud-driven wired and wireless networks for demanding environments." },
  { file: "ruckus-a1.png", name: "RUCKUS Networks", tag: "Wireless", desc: "High-performance Wi-Fi and switching built for dense, busy sites." },
  { file: "cambium_networks-a.png", name: "Cambium Networks", tag: "Wireless", desc: "Wireless broadband and Wi-Fi that reaches indoor and outdoor spaces alike." },
  { file: "ekahau-a.png", name: "Ekahau", tag: "Wi-Fi Design", desc: "Professional Wi-Fi survey and design tools behind our site surveys." },
  { file: "solum-logo-ra.png", name: "SOLUM ESL", tag: "Shelf Labels", desc: "Electronic shelf labels for instant, accurate pricing across every store." },
  { file: "HID.png", name: "HID", tag: "Identity & RTLS", desc: "Trusted physical and digital credentials, plus BLE location services." },
  { file: "getac-a1.png", name: "Getac", tag: "Rugged Devices", desc: "Ultra-rugged tablets and laptops built for field and industrial work." },
  { file: "cipherlab-a.png", name: "CipherLab", tag: "Mobility", desc: "AIDC mobile computers and scanners for warehouse and retail." },
  { file: "urovo-a.png", name: "Urovo", tag: "Mobility", desc: "Android mobile computers, tablets and scanners with great value." },
  { file: "pointmobile-a.png", name: "Point Mobile", tag: "Mobility", desc: "Rugged handhelds and mobile computers for logistics and retail." },
  { file: "proglove-a.png", name: "ProGlove", tag: "Wearables", desc: "Wearable barcode scanners that keep both hands free." },
  { file: "Keonn_Logo.png", name: "Keonn", tag: "RFID", desc: "RFID solutions for retail loss prevention and inventory." },
  { file: "pervasid-logo.png", name: "Pervasid", tag: "RFID", desc: "Passive RFID systems that track goods across large spaces." },
  { file: "times-7-a.png", name: "Times-7", tag: "RFID Antennas", desc: "High-performance UHF RFID antennas for every installation." },
  { file: "benq-a.png", name: "BenQ", tag: "Displays", desc: "Projectors, interactive flat panels and professional displays." },
  { file: "smartsign-a.png", name: "Smartsign", tag: "Digital Signage", desc: "Digital signage hardware and content solutions." },
  { file: "RAM-Mounts.png", name: "RAM Mounts", tag: "Mounting", desc: "Rugged mounts that hold devices securely in vehicles and on equipment." },
  { file: "42gears-1.png", name: "42Gears", tag: "Device Management", desc: "Mobile device management to secure and control every device." },
  { file: "soti-a.png", name: "SOTI", tag: "Device Management", desc: "Enterprise mobility management for business-critical devices." },
  { file: "inanti-a1.png", name: "Ivanti", tag: "Device Management", desc: "Device management and terminal emulation for frontline teams." },
  { file: "bartender-a.png", name: "BarTender", tag: "Label Software", desc: "Label, barcode and RFID design and print-management software." },
  { file: "cartoncloud-a.png", name: "CartonCloud", tag: "WMS & TMS", desc: "Cloud warehouse and transport management software." },
  { file: "the_ric_group-a.png", name: "The RIC Group", tag: "WMS & TMS", desc: "Warehouse and transport management systems for Australian operators." },
  { file: "GS1-Australia-ra.png", name: "GS1 Australia", tag: "Standards", desc: "The not-for-profit behind barcode standards used across 25+ Australian industries." },
  { file: "iria-ra.png", name: "IRIA", tag: "Racking Safety", desc: "Racking inspection technology that keeps warehouses safe." },
];
