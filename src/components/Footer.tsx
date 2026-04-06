import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Facebook, Instagram, MessageCircle, Youtube } from "lucide-react";
import { getSocialMediaLinks, SOCIAL_MEDIA } from "../config/social";

export default function Footer() {
  const location = useLocation();
  const [socialLinks, setSocialLinks] = useState(SOCIAL_MEDIA);

  useEffect(() => {
    // Fetch social media settings from API
    getSocialMediaLinks().then(links => {
      setSocialLinks(links);
    }).catch(() => {
      // Use defaults on error
      setSocialLinks(SOCIAL_MEDIA);
    });
  }, []);

  if (location.pathname.toLowerCase().startsWith("/watch")) {
    return null;
  }

  const year = new Date().getFullYear();

  const socials = [
    { label: "Facebook", href: socialLinks.facebook.url, Icon: Facebook },
    { label: "Instagram", href: socialLinks.instagram.url, Icon: Instagram },
    { label: "YouTube", href: socialLinks.youtube.url, Icon: Youtube },
    { label: "WhatsApp", href: socialLinks.whatsapp.url, Icon: MessageCircle },
  ];

  return (
    <footer className="bg-cinema-darker mt-10 sm:mt-12 md:mt-16">
      <div className="container mx-auto px-3 sm:px-4 lg:px-6 py-10 sm:py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <div className="text-lg sm:text-xl font-bold bg-gradient-to-r from-cinema-blue to-cinema-purple bg-clip-text text-transparent">
                MusingaFilm
              </div>
            </Link>
            <p className="text-gray-400 text-sm leading-relaxed max-w-sm">
              Your premium destination for the latest movies and entertainment.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {socials.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-cinema-blue transition-colors"
                  aria-label={label}
                  title={label}
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">Navigation</h4>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li>
                <Link to="/" className="hover:text-cinema-blue transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/movies" className="hover:text-cinema-blue transition-colors">
                  Movies
                </Link>
              </li>
              <li>
                <Link to="/categories" className="hover:text-cinema-blue transition-colors">
                  Categories
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">Support</h4>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li>
                <Link to="/contact" className="hover:text-cinema-blue transition-colors">
                  Help Center
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cinema-blue transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cinema-blue transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-foreground mb-4">Legal</h4>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li>
                <Link to="/contact" className="hover:text-cinema-blue transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cinema-blue transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cinema-blue transition-colors">
                  Cookie Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-6 text-center text-gray-400 text-xs sm:text-sm">
          <p>&copy; {year} MusingaFilm. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
