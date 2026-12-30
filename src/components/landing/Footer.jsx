import { Link } from "@tanstack/react-router";
import Logo from "@/components/brand/Logo";

export default function Footer() {
  return (
    <footer className="border-t border-border/60 py-12">
      <div className="mx-auto w-[min(1160px,calc(100%-32px))]">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-[320px]">
            <Logo subtitle />
            <p className="mt-4 text-[12.5px] leading-relaxed text-muted-foreground">
              The AI career command center for job seekers in Nigeria, Africa and beyond. Built for a practical,
              honest job search.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Product</p>
              <div className="mt-3 flex flex-col gap-2 text-[12.5px]">
                <a href="#features" className="text-foreground/80 hover:text-foreground">Features</a>
                <a href="#how" className="text-foreground/80 hover:text-foreground">How it works</a>
                <a href="#pricing" className="text-foreground/80 hover:text-foreground">Pricing</a>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Account</p>
              <div className="mt-3 flex flex-col gap-2 text-[12.5px]">
                <Link to="/register" className="text-foreground/80 hover:text-foreground">Create account</Link>
                <Link to="/login" className="text-foreground/80 hover:text-foreground">Sign in</Link>
                <Link to="/forgot-password" className="text-foreground/80 hover:text-foreground">Reset password</Link>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Trust</p>
              <div className="mt-3 flex flex-col gap-2 text-[12.5px] text-foreground/80">
                <Link to="/privacy" className="hover:text-foreground">Privacy policy</Link>
                <Link to="/terms" className="hover:text-foreground">Terms of use</Link>
                <span>Private by default</span>
                <span>No fabricated listings</span>
                <span>No guaranteed outcomes</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border/60 pt-6 text-[11.5px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} JobPilot. All rights reserved.</span>
          <span>JobPilot does not guarantee interviews, offers or ATS outcomes.</span>
        </div>
      </div>
    </footer>
  );
}