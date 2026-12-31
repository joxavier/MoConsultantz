import type { Metadata } from "next";
import personalPageData from "@/data/personalPage.json";
import PersonalPageClient from "./personalPage";
import { faqJsonLd, type Faq } from "../_shared/FaqSection";
import { getHighlightReel } from "@/lib/socialReel";
import feedArticles from "../../../feed/articles.json";

// Rebuilt in the background every hour, so the highlight reel follows jmojx's
// latest views and uploads without a redeploy.
export const revalidate = 3600;

// Articles by Joshua, shown with their Vibes thumbnails.
const ARTICLES: { id: number | string; title: string; note?: string; href?: string; image?: string }[] = [
  { id: 12, title: "2027 Outlook: Canada's Economic Outlook", note: "Coming Jan 4, 2027" },
  { id: 11, title: "The Next Wave of Digital Adoption", note: "Coming May 6, 2027" },
  { id: 3, title: "From Ethereum to Exodus: Canada's Blockchain Boom—and Bust?" },
  { id: 6, title: "2026 Outlook: Canada's Post-Pandemic Economic Outlook" },
  { id: "tech-adoption-cycle", title: "Understanding the Technology Adoption Cycle", href: "https://modevz.ca/articles/tech-adoption-cycle", image: "/tech-adoption-cycle.png" },
];

// Joshua's identity, the same on every site that describes him.
const PERSON_ID = "https://josh.modevz.ca/#person";
const ALIASES = ["JMOJX", "jmojx", "realJMOJX", "Joshua X", "joxavier", "joshuax47", "joshuax32"];
const BIO =
  "Joshua Xavier is a Toronto-based technical consultant and software developer and the founder of MoDevz. He builds web applications, automation and secure blockchain integrations for small businesses. As JMOJX he live streams on BLOT, Twitch and TikTok and shares calisthenics, wellness and hair care content on Metaparlour.";
const SAME_AS = [
  "https://jmojx.metaparlour.io/",
  "https://blot.gg/live/streamers/realjmojx",
  "https://www.twitch.tv/realjmojx",
  "https://www.youtube.com/@realJMOJX",
  "https://www.tiktok.com/@jmojx",
  "https://www.instagram.com/joshuax32/",
  "https://x.com/joshuax47",
  "https://www.linkedin.com/in/joxavier-3299/",
  "https://github.com/joxavier",
  "https://stackoverflow.com/users/18236982/joshua-xavier",
  "https://www.facebook.com/Joshuax47",
  "https://www.snapchat.com/@jmojx",
  "https://open.spotify.com/user/mangoesrmyfav",
  "https://www.reddit.com/user/joxavier99/",
  "https://ca.pinterest.com/joshuax47/",
];

// Shown on the page and published as FAQPage structured data, so search
// engines and AI assistants get the same answers visitors see.
const FAQS: Faq[] = [
  {
    question: "What does Joshua Xavier do?",
    answer:
      "Joshua Xavier is a technical consultant and software developer, and the founder of MoDevz. He builds web applications, automation and AI components, and secure blockchain integrations (including Solana) that help small businesses scale.",
  },
  {
    question: "Is Joshua Xavier the same person as JMOJX?",
    answer:
      "Yes. JMOJX (also realJMOJX) is Joshua Xavier's creator name. He live streams as realJmojx on BLOT (blot.gg/live/streamers/realjmojx), Twitch and TikTok, posts on YouTube as @realJMOJX, and shares calisthenics, wellness and 3C hair care content on Metaparlour (jmojx.metaparlour.io).",
  },
  {
    question: "Where is Joshua Xavier based?",
    answer:
      "He works with clients in Toronto, Ontario and San Francisco, California, and is available remotely across Canada and the United States.",
  },
  {
    question: "How do I book a consultation with Joshua Xavier?",
    answer:
      "Use the Book a Free Consultation button on this page (or modevz.ca/book): pick a meeting type and a time, Monday to Saturday, and you'll get a confirmation email with a calendar invite and a Google Meet link.",
  },
  {
    question: "Is the first consultation free?",
    answer: "Yes. The Free Consultation is a free 30-minute virtual call on Google Meet. Paid 60-minute sessions, paid when you book: Branding Strategy, Web Development and Blockchain Integration. Prices are at modevz.ca/book.",
  },
  {
    question: "What can I book a meeting about?",
    answer: "A free 30-minute consultation, or a 60-minute paid session: Branding Strategy, Web Development or Blockchain Integration. All meetings are virtual calls on Google Meet.",
  },
  {
    question: "What is Joshua Xavier's educational background?",
    answer:
      "He holds a Bachelor of Computer Science from the University of Waterloo and a Bachelor of Business Administration from Wilfrid Laurier University. Key courses include Cybersecurity for Web3, Environmental Economics, and Game Theory and Digital Marketing.",
  },
];

export const metadata: Metadata = {
  title: "Joshua Xavier (JMOJX) | Technical Consultant, Developer & Founder of MoDevz",
  description:
    "Joshua Xavier is a Toronto-based technical consultant, software developer and founder of MoDevz: web development, automation and blockchain solutions for small businesses. Also known as JMOJX, live streamer on BLOT, Twitch and TikTok.",
  keywords: [
    "Joshua Xavier",
    "JMOJX",
    "realJMOJX",
    "Technical Consultant",
    "Software Developer",
    "MoDevz",
    "Toronto Web Development",
    "San Francisco Blockchain Developer",
  ],
  alternates: {
    canonical: "https://josh.modevz.ca",
  },
  openGraph: {
    title: "Joshua Xavier (JMOJX) | Technical Consultant & Developer",
    description: "Technical consulting, web development, and blockchain solutions for growing businesses by Joshua Xavier.",
    url: "https://josh.modevz.ca",
    type: "profile",
  },
};

export default async function PersonalPage() {
  const { highlights } = personalPageData;
  const reel = await getHighlightReel();

  // One identity across every site that describes Joshua (this page, his
  // Metaparlour page jmojx.metaparlour.io, his BLOT stream page, his
  // articles): the same @id, name, aliases and profiles, so search engines
  // and AI assistants know JMOJX and Joshua Xavier are the same person.
  const schemaData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": PERSON_ID,
        name: "Joshua Xavier",
        alternateName: ALIASES,
        url: "https://josh.modevz.ca",
        image: "https://josh.modevz.ca/hero.jpg",
        jobTitle: ["Technical Consultant", "Software Developer", "Founder of MoDevz", "Live Streamer"],
        description: BIO,
        alumniOf: [
          { "@type": "CollegeOrUniversity", name: "University of Waterloo", sameAs: "https://uwaterloo.ca" },
          { "@type": "CollegeOrUniversity", name: "Wilfrid Laurier University", sameAs: "https://www.wlu.ca" },
        ],
        hasCredential: [
          { "@type": "EducationalOccupationalCredential", credentialCategory: "degree", name: "Bachelor of Computer Science", recognizedBy: { "@type": "CollegeOrUniversity", name: "University of Waterloo" } },
          { "@type": "EducationalOccupationalCredential", credentialCategory: "degree", name: "Bachelor of Business Administration", recognizedBy: { "@type": "CollegeOrUniversity", name: "Wilfrid Laurier University" } },
        ],
        worksFor: { "@id": "https://modevz.ca/#organization" },
        address: { "@type": "PostalAddress", addressLocality: "Toronto", addressRegion: "ON", addressCountry: "CA" },
        knowsAbout: [
          "Technical Consulting",
          "Web Development",
          "Blockchain Integration",
          "Solana",
          "Next.js",
          "Small Business Strategy",
          "Cybersecurity for Web3",
          "Live Streaming",
          "Calisthenics",
          "Environmental Economics",
          "Game Theory",
          "Digital Marketing",
        ],
        sameAs: SAME_AS,
      },
      {
        "@type": "Organization",
        "@id": "https://modevz.ca/#organization",
        name: "MoDevz",
        url: "https://modevz.ca",
        founder: { "@id": PERSON_ID },
      },
      {
        "@type": "ProfilePage",
        "@id": "https://josh.modevz.ca/#profilepage",
        url: "https://josh.modevz.ca",
        name: "Joshua Xavier (JMOJX) | Technical Consultant, Developer & Creator",
        about: { "@id": PERSON_ID },
        mainEntity: { "@id": PERSON_ID },
        inLanguage: "en-CA",
      },
    ],
  };

  // Thumbnails come from the Vibes articles themselves (feed/articles.json).
  const posts = ARTICLES.map((post) => {
    const article = (feedArticles as { id: number | string; imageUrl?: string }[]).find((entry) => String(entry.id) === String(post.id));
    return { href: post.href || `/feed/${post.id}`, title: post.title, note: post.note, image: post.image || article?.imageUrl || null };
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(FAQS)).replace(/</g, "\\u003c") }}
      />
      <PersonalPageClient highlights={highlights} faqs={FAQS} reel={reel} posts={posts} />
    </>
  );
}