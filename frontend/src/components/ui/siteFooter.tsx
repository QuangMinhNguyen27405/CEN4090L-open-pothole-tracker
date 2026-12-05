import { Link } from "react-router-dom";
import { CONTACT_EMAIL } from "@/components/pages/legal/legalPage";

export default function SiteFooter() {
  return (
    <footer className="border-t border-border px-4 py-6 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 sm:flex-row">
        <p>&copy; {new Date().getFullYear()} OpenPotholeMap</p>
        <nav aria-label="Legal">
          <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <li><Link className="hover:text-foreground hover:underline" to="/privacy">Privacy Policy</Link></li>
            <li><Link className="hover:text-foreground hover:underline" to="/terms">Terms of Use</Link></li>
            <li><a className="hover:text-foreground hover:underline" href={`mailto:${CONTACT_EMAIL}`}>Contact</a></li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
