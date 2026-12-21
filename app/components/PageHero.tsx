export default function PageHero({ title, intro, tagline }: { title: string; intro: string; tagline: string }) {
  return (
    <section className="bg-navy text-white py-16 px-4 sm:px-6 lg:px-8 text-center">
      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold mb-4">{title}</h1>
      <p className="text-lg sm:text-xl max-w-2xl mx-auto mb-6 text-sand/90 font-medium leading-relaxed">{intro}</p>
      <p className="text-sm sm:text-base text-sand/70 font-medium tracking-wide">{tagline}</p>
    </section>
  );
}
