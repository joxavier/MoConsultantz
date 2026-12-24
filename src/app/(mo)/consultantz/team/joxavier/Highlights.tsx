import React from 'react';
import { HighlightData } from '@/data/types/PersonalPage';
import Image from "next/image";

interface HighlightsProps {
  highlights: HighlightData[];
}

const StatCard = ({
    link,
    iconSrc,
    altText,
    title,
    description
  }: {
    link: string,
    iconSrc: string,
    altText: string,
    title: string,
    description: string
  }) => {
    return (
      <div >
        <a href={link}
          style={{
            alignItems: 'center',
            // Theme colours from the page (personalPage.tsx), with the old look as fallback.
            backgroundColor: "var(--jx-card, rgb(250, 250, 250))",
            boxShadow: "rgba(0, 0, 0, 0.08) 6px 8px 28px 0px",
            color: "var(--jx-accent, rgb(28, 78, 110))",
            display: 'flex',
            fontSize: '19.2px',
            letterSpacing: '0.48px',
            padding: '15px',
            borderRadius: '8px',
            border: '1px solid var(--jx-line, transparent)',
            height: '120px',
            textSizeAdjust: '100%',
            transitionBehavior: 'normal',
            transitionDelay: '0s',
            transitionDuration: '0.3s',
            transitionProperty: 'all',
            transitionTimingFunction: 'ease-in-out',
            visibility: 'visible',
          }}
        >
          <div className="icon mb-3"
            style={{
              display: 'flex',
              width: '60px',
            }}
          >
            <Image src={iconSrc} alt={altText} width={45} height={45} className="jx-logo" />
          </div>
          <div className="text" style={{ textAlign: 'center', width: '100%' }}>
            <h3 style={{ fontSize: "2rem" }}>{title}</h3>
            <p style={{ color: "var(--jx-ink, #000)", fontSize: "1rem" }}>{description}</p>
          </div>
        </a>
      </div>
    );
  };

const Highlights: React.FC<HighlightsProps> = ({ highlights }) => {
  return (
    <div className={`mb-8 grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-8`}
      style={{ transition: 'opacity 0.5s ease-in-out, transform 0.5s ease-in-out', margin: '20px 0', width: "100%" }}>
      {highlights.map((highlight, index) => (
        <StatCard
          key={index}
          link={highlight.link}
          iconSrc={highlight.iconSrc}
          altText={highlight.altText}
          title={highlight.title}
          description={highlight.description}
        />
      ))}
    </div>
  );
};

export default Highlights;
