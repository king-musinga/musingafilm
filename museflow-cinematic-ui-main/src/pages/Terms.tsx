import { useEffect } from "react";
import Header from "@/components/Header";

const Terms = () => {
  useEffect(() => {
    document.title = "Terms & Conditions | MusingaFilm";
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-10">
        <div className="max-w-4xl">
          <h1 className="text-3xl md:text-4xl font-bold text-white">Terms & Conditions</h1>

          <p className="mt-4 text-gray-300 leading-relaxed">
            By accessing or using MusingaFilm, you agree to these Terms & Conditions. If you do not
            agree, do not use the service.
          </p>

          <div className="mt-8 space-y-6 text-gray-300 leading-relaxed">
            <section>
              <h2 className="text-xl font-semibold text-white">1. Use of the Service</h2>
              <p className="mt-2">
                You agree to use the service only for lawful purposes and not to attempt to disrupt
                or compromise the platform.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">2. Content</h2>
              <p className="mt-2">
                Content is provided "as is" and may change or be removed at any time. Availability
                may vary.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">3. Intellectual Property</h2>
              <p className="mt-2">
                The service design and branding are protected. You may not copy, redistribute, or
                republish any part of the service without permission.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">4. Limitation of Liability</h2>
              <p className="mt-2">
                To the maximum extent permitted by law, MusingaFilm will not be liable for any
                indirect or consequential damages arising from your use of the service.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">5. Changes</h2>
              <p className="mt-2">
                We may update these Terms from time to time. Continued use of the service indicates
                acceptance of the updated terms.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Terms;
