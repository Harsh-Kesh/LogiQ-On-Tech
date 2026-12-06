import LoginView from "@/components/auth/LoginView";

export const metadata = {
  title: "Sign In",
  description: "Sign in to the LogiQ-On Tech console.",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return <LoginView />;
}
