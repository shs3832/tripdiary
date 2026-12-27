import { PaperButtonLink } from "@/components/paper-button";

export function TripSignInLink({ className, variant, label = "새 탭에서 로그인" }: {
  className?: string;
  variant?: "primary" | "secondary";
  label?: string;
}) {
  const props = { href: "/login", target: "_blank", rel: "noopener noreferrer", className };

  if (variant) return <PaperButtonLink {...props} variant={variant}>{label}</PaperButtonLink>;
  return <a {...props}>{label}</a>;
}
