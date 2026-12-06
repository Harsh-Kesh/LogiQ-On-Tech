import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Shop",
  description: "Buy barcode scanners, mobile computers, label printers, RFID and supplies online from LogiQ-On Tech.",
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
