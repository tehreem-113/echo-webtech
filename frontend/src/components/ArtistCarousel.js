import { useEffect, useState, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Edit this list to match your images in frontend/public/artists/
// "image" is the path under public/, "name" and "tagline" are shown on the card.
const SLIDES = [
  { image: "/artists/atif-aslam.jpg", name: "Atif Aslam", tagline: "Pakistani pop and playback singer" },
  { image: "/artists/aespa.jpg", name: "AESPA", tagline: "Hyper-pop from the metaverse" },
  { image: "/artists/newjeans.jpg", name: "NewJeans", tagline: "Y2K pop, global stage" },
  { image: "/artists/iu.jpg", name: "IU", tagline: "The Nation's Sweetheart" }, 
  { image: "/artists/arooj-aftab.jpg", name: "Arooj Aftab", tagline: "Classical meets contemporary" },
  { image: "/artists/stray-kids.jpg", name: "Stray Kids", tagline: "Self-produced, high-energy" },
  { image: "/artists/taeyeon.jpg", name: "Taeyeon", tagline: "Vocal powerhouse" },
  { image: "/artists/ali-zafar.jpg", name: "Ali Zafar", tagline: "Singer, songwriter and actor" }
];

const INTERVAL_MS = 4500;

export default function ArtistCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = SLIDES.length;

  const next = useCallback(() => setIndex((i) => (i + 1) % count), [count]);
  const prev = useCallback(() => setIndex((i) => (i - 1 + count) % count), [count]);

  // Auto-advance unless the user is hovering over the carousel.
  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(next, INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, next]);

  return (
    <section
      className="relative max-w-5xl mx-auto px-6 py-10"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="Featured artists"
    >
<div className="relative aspect-[4/3] max-h-[560px] mx-auto overflow-hidden rounded-3xl border border-white/10">        {SLIDES.map((slide, i) => (
          <div
            key={slide.name}
            className={`absolute inset-0 transition-opacity duration-700 ${
              i === index ? "opacity-100" : "opacity-0 pointer-events-none"
            }`}
          >
            <img
              src={slide.image}
              alt={slide.name}
              className="w-full h-full object-cover"
              loading={i === 0 ? "eager" : "lazy"}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 text-left">
              <p className="text-violet-300 text-xs font-semibold uppercase tracking-widest mb-1">
                Featured Artist
              </p>
              <h3 className="text-3xl md:text-4xl font-black text-white">{slide.name}</h3>
              <p className="text-white/70 text-sm mt-1">{slide.tagline}</p>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={prev}
          aria-label="Previous artist"
          className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full cursor-pointer"
        >
          <ChevronLeft size={22} />
        </button>
        <button
          type="button"
          onClick={next}
          aria-label="Next artist"
          className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white p-2 rounded-full cursor-pointer"
        >
          <ChevronRight size={22} />
        </button>
      </div>

      {/* Dots */}
      <div className="flex justify-center gap-2 mt-4">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.name}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Show ${slide.name}`}
            className={`h-2 rounded-full transition-all cursor-pointer ${
              i === index ? "w-6 bg-violet-500" : "w-2 bg-white/30 hover:bg-white/50"
            }`}
          />
        ))}
      </div>
    </section>
  );
}