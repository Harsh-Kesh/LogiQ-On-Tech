"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, ShoppingBag, X } from "lucide-react";
import { NAV_LINKS, FOOTER_COLUMNS } from "@/lib/nav";
import { COMPANY } from "@/lib/data/site";
import Logo from "@/components/site/Logo";
import SocialLinks from "./SocialLinks";
import { useCart } from "./store/CartContext";

// Pages that start on a light background (no dark hero) get the solid header from the top.
const LIGHT_TOP = ["/products/shop/product", "/products/shop/cart", "/products/shop/checkout", "/products/shop/confirmation"];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function Header() {
  const pathname = usePathname() || "/";
  const { totalCount } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      // Hide while scrolling down a long page, reveal on any scroll up.
      if (y > 480 && y > lastY.current + 4) setHidden(true);
      else if (y < lastY.current - 4 || y <= 480) setHidden(false);
      lastY.current = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const solid = scrolled || LIGHT_TOP.some((p) => pathname.startsWith(p));
  const light = !solid || open; // white text over dark hero / open menu

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[60] transition-[transform,background-color,box-shadow,border-color] duration-300 ${
          hidden && !open ? "-translate-y-full" : "translate-y-0"
        } ${
          solid && !open
            ? "border-b border-slate-200/70 bg-white/80 shadow-[0_8px_30px_-18px_rgba(15,23,42,0.35)] backdrop-blur-xl"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="lq-container flex h-[72px] items-center justify-between gap-6 lg:h-20">
          <Link href="/" className="group shrink-0" aria-label="LogiQ-On Tech home">
            <Logo className="h-12 sm:h-14 lg:h-16" priority />
          </Link>

          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="flex items-center gap-0.5 xl:gap-1">
              {NAV_LINKS.map((l) => {
                const active = isActive(pathname, l.href);
                return (
                  <li key={l.key}>
                    <Link
                      href={l.href}
                      aria-current={active ? "page" : undefined}
                      className={`relative block whitespace-nowrap rounded-full px-3 py-2 font-heading text-[15px] font-semibold transition-colors xl:px-4 ${
                        light ? "text-white/85 hover:text-white" : "text-slate-700 hover:text-ink"
                      } ${active ? (light ? "!text-white" : "!text-ink") : ""}`}
                    >
                      {active && (
                        <motion.span
                          layoutId="nav-pill"
                          className={`absolute inset-0 -z-10 rounded-full ${light ? "bg-white/10 ring-1 ring-white/20" : "bg-slate-900/[0.06]"}`}
                          transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        />
                      )}
                      {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/products/shop/cart"
              aria-label={totalCount > 0 ? `Cart, ${totalCount} item${totalCount === 1 ? "" : "s"}` : "Cart"}
              className={`relative grid h-11 w-11 place-items-center rounded-full transition-colors ${
                light ? "text-white hover:bg-white/10" : "text-ink hover:bg-slate-900/5"
              }`}
            >
              <ShoppingBag className="h-[21px] w-[21px]" strokeWidth={1.9} />
              {totalCount > 0 && (
                <span className="absolute right-1 top-1 grid min-w-[19px] place-items-center rounded-full bg-gradient-to-r from-brand-600 to-signal-500 px-1 text-[11px] font-bold leading-[19px] text-white">
                  {totalCount > 99 ? "99+" : totalCount}
                </span>
              )}
            </Link>
            {/* Main conversion for a B2B integrator: a quote. Also balances the cart icon. */}
            <span className="hidden sm:block">
              <Link href="/request-quote" className="lq-btn lq-btn-primary lq-btn-sm">
                Get a quote
              </Link>
            </span>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className={`grid h-11 w-11 place-items-center rounded-full lg:hidden ${
                light ? "text-white hover:bg-white/10" : "text-ink hover:bg-slate-900/5"
              }`}
            >
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-0 z-[55] overflow-y-auto bg-ink pt-[72px] text-white lg:hidden"
            initial={{ clipPath: "circle(0% at calc(100% - 44px) 36px)" }}
            animate={{ clipPath: "circle(150% at calc(100% - 44px) 36px)" }}
            exit={{ clipPath: "circle(0% at calc(100% - 44px) 36px)" }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div aria-hidden="true" className="lq-glow left-[-20%] top-[10%] h-72 w-72 bg-brand-600" />
            <div aria-hidden="true" className="lq-glow bottom-[5%] right-[-15%] h-72 w-72 bg-signal-500/70" />
            <div className="lq-container relative flex min-h-full flex-col pb-10 pt-6">
              <nav aria-label="Mobile">
                <ul className="space-y-1">
                  {NAV_LINKS.map((l, i) => (
                    <motion.li
                      key={l.key}
                      initial={{ opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.12 + i * 0.05, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <Link
                        href={l.href}
                        aria-current={isActive(pathname, l.href) ? "page" : undefined}
                        className="flex items-center justify-between border-b border-white/10 py-4 font-heading text-[30px] font-bold tracking-tight"
                      >
                        <span className={isActive(pathname, l.href) ? "lq-gradient-text" : ""}>{l.label}</span>
                        <ArrowUpRight className="h-6 w-6 text-white/40" />
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              <motion.div
                className="mt-8 grid grid-cols-2 gap-x-6 gap-y-2 text-[15px] text-slate-300"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                {FOOTER_COLUMNS.flatMap((c) => c.links.slice(0, 3)).map((l) => (
                  <Link key={l.href} href={l.href} className="py-1.5 hover:text-white">
                    {l.label}
                  </Link>
                ))}
              </motion.div>

              <div className="mt-auto space-y-5 pt-10">
                <div className="flex flex-wrap gap-3">
                  <Link href="/request-quote" className="lq-btn lq-btn-primary">
                    Get a quote
                  </Link>
                  <a href={COMPANY.phoneHref} className="lq-btn lq-btn-ghost">
                    Call {COMPANY.phone}
                  </a>
                </div>
                <SocialLinks tone="light" />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
