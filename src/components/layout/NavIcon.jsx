import {
  BarChart3,
  Bell,
  Briefcase,
  CreditCard,
  FileText,
  LayoutDashboard,
  Mail,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const ICONS = {
  overview: LayoutDashboard,
  jobs: Search,
  apply: Send,
  applications: Briefcase,
  studio: Sparkles,
  resumes: FileText,
  gmail: Mail,
  reminders: Bell,
  insights: BarChart3,
  subscription: CreditCard,
  settings: Settings,
  admin: ShieldCheck,
};

export default function NavIcon({ name, className = "h-4 w-4" }) {
  const Icon = ICONS[name] || LayoutDashboard;
  return <Icon className={className} />;
}