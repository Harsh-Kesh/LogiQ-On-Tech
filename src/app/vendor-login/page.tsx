import { redirect } from "next/navigation";

// There is no supplier portal sign-in (only the owner has an account). Old links land on Contact.
export default function VendorLoginRedirect() {
  redirect("/contact");
}
