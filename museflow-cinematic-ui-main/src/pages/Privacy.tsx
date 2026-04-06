import { useEffect } from "react";
import Header from "@/components/Header";

const Privacy = () => {
  useEffect(() => {
    document.title = "Privacy Policy | MusingaFilm";
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-10">
        <div className="max-w-4xl">
          <h1 className="text-3xl md:text-4xl font-bold text-white">Privacy Policy</h1>

          <p className="mt-4 text-gray-300 leading-relaxed">
            This Privacy Policy explains how MusingaFilm collects, uses, and protects your
            information when you use our website and services.
          </p>

          <div className="mt-8 space-y-6 text-gray-300 leading-relaxed">
            <section>
              <h2 className="text-xl font-semibold text-white">1. Information We Collect</h2>
              <p className="mt-2">
                We may collect information you provide directly (for example, when you contact us),
                and basic technical information (such as browser type, device information, and
                pages visited) for service performance and security.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">2. How We Use Information</h2>
              <p className="mt-2">
                We use information to operate and improve the service, respond to support requests,
                and protect the platform from abuse.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">3. Cookies</h2>
              <p className="mt-2">
                We may use cookies or similar technologies to maintain sessions and improve user
                experience. You can control cookies through your browser settings.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">4. Data Sharing</h2>
              <p className="mt-2">
                We do not sell your personal data. We may share information only when required by
                law or to protect the security of the service.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">5. Data Security</h2>
              <p className="mt-2">
                We implement reasonable security measures to protect your data. However, no method
                of transmission over the Internet is 100% secure.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">6. Contact</h2>
              <p className="mt-2">
                If you have questions about this Privacy Policy, please contact us using the
                Contact page.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Privacy;
