import Image from "next/image";
import Link from "next/link";
import type { HomeContent } from "@/content/home";
import { nav } from "@/lib/navigation";

export function HomeView({ content }: { content: HomeContent }) {
  const { hero, aboutUs, ourHistory, whoWeAre, theSpace, ourTeam, getDirections, questionsAndAnswers } = content;

  return (
    <>
      <section className="px-10 lg:px-16 max-w-[1536px] mx-auto py-16 lg:py-24 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        <div>
          <h1 className="sr-only">
            The Poppy Estate: historic wedding and event venue in Aurora, Illinois
          </h1>
          <p className="text-display-4 lg:text-display-2 font-seriff-condensed font-light text-burgundy max-w-3xl">
            {hero.quote}
          </p>
          <p
            className="inline-block mt-6 text-label-big font-dm-sans">
            {hero.linkLabel}
          </p>
        </div>
        <div className="relative aspect-[2/3] rounded-md overflow-hidden w-full md:w-[66.25%] md:ml-auto">
          <Image
            src={hero.image.src}
            alt={hero.image.alt}
            fill
            priority
            className="object-cover"
            sizes="(min-width: 868px) 28vw, 150vw"
          />
        </div>
      </section>

      <section id="about" className="px-10 lg:px-16 max-w-[1536px] mx-auto pt-16 lg:pt-24 pb-8 lg:pb-12 text-center">
        <h2 className="text-display-3 font-seriff-condensed font-light text-burgundy mb-6">
          {aboutUs.heading}
        </h2>
        {aboutUs.paragraphs.map((paragraph) => (
          <p key={paragraph} className="text-body font-seriff text-ground max-w-5xl mx-auto mb-4 last:mb-0">
            {paragraph}
          </p>
        ))}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-12">
          {aboutUs.images.map((image) => (
            <div key={image.src} className="relative aspect-[4/3] rounded-md overflow-hidden">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                className="object-cover"
                sizes="(min-width: 768px) 33vw, 100vw"
              />
            </div>
          ))}
        </div>
      </section>

      <section id="our-history" className="px-10 lg:px-16 max-w-[1536px] mx-auto py-8 lg:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-display-3 font-seriff-condensed font-light text-burgundy mb-6">
              {ourHistory.heading}
            </h2>
            <p className="text-body-small font-seriff text-ground">{ourHistory.body}</p>
          </div>
          <div className="relative aspect-[5/4] rounded-md overflow-hidden">
            <Image
              src={ourHistory.image.src}
              alt={ourHistory.image.alt}
              fill
              className="object-cover"
              sizes="(min-width: 768px) 50vw, 100vw"
            />
          </div>
        </div>
      </section>

      <section id="who-we-are" className="px-10 lg:px-16 max-w-[1536px] mx-auto py-8 lg:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div className="relative aspect-[5/4] rounded-md overflow-hidden">
            <Image
              src={whoWeAre.image.src}
              alt={whoWeAre.image.alt}
              fill
              className="object-cover"
              sizes="(min-width: 768px) 50vw, 100vw"
            />
          </div>
          <div>
            <h2 className="text-display-3 font-seriff-condensed font-light text-burgundy mb-6">
              {whoWeAre.heading}
            </h2>
            {whoWeAre.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-body-small font-seriff text-ground mb-4 last:mb-0">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section id="the-space" className="px-10 lg:px-16 max-w-[1536px] mx-auto pt-8 lg:pt-12 pb-16 lg:pb-24">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center mb-16">
          <div className="relative aspect-[5/4] rounded-md overflow-hidden order-1 md:order-2">
            <Image
              src={theSpace.image.src}
              alt={theSpace.image.alt}
              fill
              className="object-cover"
              sizes="(min-width: 768px) 50vw, 100vw"
            />
          </div>
          <div className="order-2 md:order-1">
            <h2 className="text-display-3 font-seriff-condensed font-light text-burgundy mb-6">
              {theSpace.heading}
            </h2>
            {theSpace.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-body-small font-seriff text-ground mb-4">
                {paragraph}
              </p>
            ))}
          </div>
        </div>

        <div id="inquire" className="text-center mb-16">
          <Link
            href={nav.cta.href}
            className="inline-block min-w-[280px] lg:min-w-[360px] text-label-big font-dm-sans text-white bg-[#435245] hover:bg-burgundy rounded-full px-16 lg:px-24 py-4 transition-colors"
          >
            Contact Us Now
          </Link>
        </div>

        <div className="max-w-3xl mx-auto">
          <h3 className="text-display-5 font-seriff-condensed font-light text-burgundy mb-6 text-center">
            {theSpace.amenities.heading}
          </h3>
          <ul>
            {theSpace.amenities.items.map((item) => (
              <li
                key={item}
                className="text-body-small font-seriff text-ground border-b border-gray/20 py-4"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="our-team" className="bg-light-gold">
        <div className="px-10 lg:px-16 max-w-[1536px] mx-auto py-16 lg:py-24">
          <h2 className="text-display-3 font-seriff-condensed font-light text-burgundy text-center mb-12">
            {ourTeam.heading}
          </h2>

          <div className="flex flex-col md:flex-row justify-center gap-8 mb-16">
            {ourTeam.lead.map((lead) => (
              <div key={lead.name} className="flex flex-col items-center">
                <div className="relative aspect-[2/3] w-[250px] md:w-[333px] rounded-md overflow-hidden mb-4">
                  <Image
                    src={lead.image.src}
                    alt={lead.image.alt}
                    fill
                    className="object-cover"
                    sizes="333px"
                  />
                </div>
                <p className="text-label-big font-dm-sans text-burgundy">{lead.name}</p>
                <p className="text-label-medium font-dm-sans text-ground">{lead.title}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-8">
            {ourTeam.members.map((member) => (
              <div
                key={member.name}
                className="flex flex-col items-center w-[calc(50%-1rem)] md:w-[calc(25%-1.5rem)]"
              >
                <div className="relative aspect-[2/3] w-full rounded-md overflow-hidden mb-4">
                  <Image
                    src={member.image.src}
                    alt={member.image.alt}
                    fill
                    className="object-cover"
                    sizes="(min-width: 768px) 25vw, 50vw"
                  />
                </div>
                <p className="text-label-medium font-dm-sans text-burgundy text-center">
                  {member.name}
                </p>
                <p>
                  {member.title}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="get-directions" className="px-10 lg:px-16 max-w-[1536px] mx-auto py-16 lg:py-24">
        <h2 className="text-display-3 font-seriff-condensed font-light text-burgundy text-center mb-12">
          {getDirections.heading}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
          <div>
            <p className="text-body-small font-seriff text-ground mb-4">{getDirections.intro}</p>
            <p className="text-body-small font-seriff text-ground mb-4">
              {getDirections.directions}
            </p>
            <p className="text-body-small font-seriff text-ground mb-8">
              {getDirections.airportNote}
            </p>

            <h3 className="text-display-6 font-seriff-condensed font-light text-burgundy mb-4">
              {getDirections.hotelsHeading}
            </h3>
            <ul>
              {getDirections.hotels.map((hotel) => (
                <li key={hotel.name} className="border-b border-gray/20 py-3">
                  <p className="text-label-medium font-dm-sans text-burgundy">{hotel.name}</p>
                  <p className="text-label-small font-dm-sans text-gray">
                    {hotel.distance} · {hotel.phone}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative aspect-[4/3] rounded-md overflow-hidden">
            <iframe
              src={`https://www.google.com/maps?q=${encodeURIComponent(getDirections.mapAddress)}&output=embed`}
              className="absolute inset-0 w-full h-full border-0 grayscale contrast-125 brightness-105"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title="The Poppy Estate location map"
            />
          </div>
        </div>
      </section>

      <section id="questions-and-answers" className="px-10 lg:px-16 max-w-[1536px] mx-auto py-16 lg:py-24">
        <h2 className="text-display-3 font-seriff-condensed font-light text-burgundy text-center mb-12">
          {questionsAndAnswers.heading}
        </h2>
        <p className="text-body-small font-seriff text-ground text-center max-w-2xl mx-auto mb-12">
          {questionsAndAnswers.body}
        </p>

        <div className="max-w-4xl mx-auto">
          {questionsAndAnswers.faqs.map((faq) => (
            <div
              key={faq.question}
              className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-x-10 gap-y-2 border-b border-gray/20 py-6"
            >
              <p className="text-label-medium font-dm-sans font-bold text-burgundy">
                {faq.question}
              </p>
              <div className="text-body-small font-seriff text-ground">
                {faq.answer.split("\n\n").map((paragraph, i) => (
                  <p key={i} className={i > 0 ? "mt-4" : undefined}>
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="max-w-2xl mx-auto text-center mt-16">
          <h3 className="text-display-5 font-seriff-condensed font-light text-burgundy mb-4">
            {questionsAndAnswers.readyToBook.heading}
          </h3>
          <p className="text-body-small font-seriff text-ground mb-6">
            {questionsAndAnswers.readyToBook.body}
          </p>
          <p className="text-label-medium font-dm-sans text-burgundy mb-2">
            Phone: {questionsAndAnswers.readyToBook.phone}
          </p>
          <p className="text-label-medium font-dm-sans text-burgundy mb-8">
            Email: {questionsAndAnswers.readyToBook.email}
          </p>
          <Link
            href={questionsAndAnswers.readyToBook.checklistHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-label-big font-dm-sans text-burgundy underline underline-offset-4 hover:text-[#435245] transition-colors"
          >
            {questionsAndAnswers.readyToBook.checklistLinkLabel}
          </Link>
        </div>

        <div className="text-center mt-16">
          <Link
            href={nav.cta.href}
            className="inline-block min-w-[280px] lg:min-w-[360px] text-label-big font-dm-sans text-white bg-[#435245] hover:bg-burgundy rounded-full px-16 lg:px-24 py-4 transition-colors"
          >
            Contact Us Now
          </Link>
        </div>
      </section>
    </>
  );
}
