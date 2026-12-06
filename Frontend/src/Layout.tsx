import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  DoorOpen,
  BedDouble,
  CalendarCheck2,
  Wrench,
  CreditCard,
  Bell,
  User,
  ArrowLeftRight,
  LogOut,
  Menu,
  X,
  Building2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Footer from "./Components/Footer";
import Header from "./Components/Header";

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STUDENT_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", to: "/user/dashboard", icon: LayoutDashboard },
  { label: "Rooms", to: "/user/rooms", icon: DoorOpen },
  { label: "Book a Bed", to: "/user/book-bed", icon: BedDouble },
  { label: "My Bookings", to: "/user/bookings", icon: CalendarCheck2 },
  // Points at the real maintenance feature. /user/services is the cleaning
  // and laundry booking page, which this label used to lead to by mistake.
  { label: "Maintenance Requests", to: "/user/maintenance", icon: Wrench },
  { label: "Cleaning Services", to: "/user/services", icon: Sparkles },
  { label: "Fee Payments", to: "/user/payments", icon: CreditCard },
  { label: "Notifications", to: "/user/notifications", icon: Bell },
  { label: "Profile", to: "/user/profile", icon: User },
];

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", to: "/hostel-admin/dashboard", icon: LayoutDashboard },
  { label: "Rooms", to: "/hostel-admin/rooms", icon: DoorOpen },
  {
    label: "Admin Management",
    to: "/hostel-admin/management",
    icon: ShieldCheck,
  },
  { label: "Mess Coupons", to: "/mess-admin/dashboard", icon: CreditCard },
  { label: "Cleaning Requests", to: "/clean-admin/dashboard", icon: Wrench },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pathname = location.pathname;

  const isStudentPortal = pathname.startsWith("/user");
  const isAdminPortal =
    pathname.startsWith("/hostel-admin") ||
    pathname.startsWith("/mess-admin") ||
    pathname.startsWith("/clean-admin");

  const isPortalRoute = isStudentPortal || isAdminPortal;

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setMobileMenuOpen(false);
    navigate("/auth/signin");
  };

  if (!isPortalRoute) {
    return (
      <>
        <Header />
        {children}
        <Footer />
      </>
    );
  }

  const navItems = isAdminPortal ? ADMIN_NAV_ITEMS : STUDENT_NAV_ITEMS;
  const viewLabel = isAdminPortal ? "ADMIN VIEW" : "STUDENT VIEW";

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#122e56] text-white">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <Link
            to={isAdminPortal ? "/hostel-admin/dashboard" : "/user/dashboard"}
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">
                Hostel Portal
              </p>
              <p className="text-[10px] font-semibold tracking-wider text-blue-200/80">
                {viewLabel}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-blue-100 hover:bg-white/10 md:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-white text-[#122e56] shadow-sm"
                      : "text-blue-100/90 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom View Switcher & Logout */}
      <div className="space-y-1 border-t border-white/10 px-3 py-4">
        <Link
          to={isAdminPortal ? "/user/dashboard" : "/hostel-admin/dashboard"}
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-medium text-blue-100/90 transition-colors hover:bg-white/10 hover:text-white"
        >
          <ArrowLeftRight className="h-4 w-4 shrink-0" />
          <span>
            {isAdminPortal ? "Switch to Student view" : "Switch to Admin view"}
          </span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-medium text-rose-200 transition-colors hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50/70">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-64 shrink-0 md:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-bold text-[#122e56]">
              Hostel Portal
            </span>
          </div>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
            {viewLabel}
          </span>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}