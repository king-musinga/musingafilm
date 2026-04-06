import { useEffect } from "react";
import Header from "@/components/Header";

const About = () => {
  useEffect(() => {
    document.title = "About | MusingaFilm";
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-10">
        <div className="max-w-3xl">
          <h1 className="text-3xl md:text-4xl font-bold text-white">About</h1>
          <p className="mt-4 text-gray-300 leading-relaxed">
            MusingaFilm is your premium destination for streaming movies and entertainment.
            We focus on a clean viewing experience, fast playback, and an easy way to discover
            content by categories.
          </p>

          <div className="mt-8 space-y-4 text-gray-300 leading-relaxed">
            <p>
              Our goal is to make it simple to watch your favorite movies on any device.
              We are continuously improving performance, reliability, and the overall user
              experience.
            </p>
            <p>
              If you have suggestions or need assistance, please use the Contact page.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};

export default About;
