"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import CanadaEconomicOutlook from './canada_economic_outlook';
import { SkyCover, SkyPage } from './NightSky';

interface Article {
  id: string;
  title: string;
  content: string;
  author: string;
  date: string;
  tags: string[];
  imageUrl?: string;
  readTime: string;
  excerpt?: string;
  // Announced but not yet published: shown as a preview with a signup.
  comingSoon?: boolean;
  outline?: string[];
  // The earlier article to read first, linked from a preview.
  previous?: { title: string; href: string };
  // A live night sky behind the page, with the cover as its hero (see NightSky.tsx).
  nightSky?: boolean;
}

const AUTHOR_LINKS: Record<string, string> = {
  "Joshua Xavier": "https://josh.modevz.ca",
};

const AuthorByline = ({ author }: { author: string }) => {
  const href = AUTHOR_LINKS[author];
  if (!href) return <span className="font-medium">{author}</span>;
  return (
    <a
      href={href}
      className="font-medium underline decoration-white/40 underline-offset-2 hover:decoration-white"
    >
      {author}
    </a>
  );
};

// Email signup on a preview page (the same list as the site newsletter).
const NotifyForm = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('busy');
    try {
      const response = await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      setStatus(response.ok ? 'done' : 'error');
    } catch {
      setStatus('error');
    }
  };
  if (status === 'done') return <p className="font-semibold text-white">You&apos;re on the list. We&apos;ll email you when it&apos;s out.</p>;
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
      <label htmlFor="notify-email" className="sr-only">Email address</label>
      <input
        id="notify-email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@company.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="min-w-0 flex-1 rounded-full border border-white/20 bg-black/30 px-5 py-3 text-white placeholder-blue-200/60 focus:border-white focus:outline-none"
      />
      <button type="submit" disabled={status === 'busy'} className="rounded-full bg-white px-6 py-3 font-semibold text-black disabled:opacity-60">
        {status === 'busy' ? 'Signing up…' : 'Notify me'}
      </button>
      {status === 'error' && <p className="text-sm text-red-300 sm:basis-full">That didn&apos;t work. Please try again.</p>}
    </form>
  );
};

// Its own dark background, so it reads the same in the site's light and dark modes.
const ComingSoon: React.FC<{ article: Article; formatDate: (date: string) => string }> = ({ article, formatDate }) => {
  const sky = Boolean(article.nightSky && article.imageUrl);
  const body = (
    <div className={sky ? 'pb-32 pt-24 sm:pt-28' : 'min-h-screen bg-gradient-to-b from-[#0b0d12] via-[#111827] to-[#0b0d12] pb-32 pt-28'}>
    <div className={`container mx-auto max-w-3xl px-4 ${sky ? 'pt-4' : 'py-8'}`}>
      <Link href="/feed" className="mb-8 inline-flex items-center gap-2 text-blue-200 transition-colors duration-200 hover:text-white">
        ← Back to Feed
      </Link>
    </div>
    {/* The cover in full, as on the published article: in the sky as the page's hero, or at the top of the card. */}
    {sky && <SkyCover src={article.imageUrl!} alt={article.title} />}
    <div className={`container mx-auto max-w-3xl px-4 ${sky ? 'relative -mt-2 sm:-mt-8' : ''}`}>
      <article className={`overflow-hidden rounded-2xl border border-white/20 shadow-xl backdrop-blur-md ${sky ? 'bg-[#0a1340]/45' : 'bg-white/10'}`}>
        {!sky && article.imageUrl && <img src={article.imageUrl} alt={article.title} className="block h-auto w-full" />}
        <div className="p-6 md:p-10">
          <span className="inline-block rounded-full border border-amber-300/50 bg-amber-400/20 px-3 py-1 text-sm font-semibold text-amber-100">
            Coming {formatDate(article.date)}
          </span>
          <p className="mt-5 text-sm font-semibold uppercase tracking-[0.18em] text-blue-200">Preview</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-white md:text-5xl">{article.title}</h1>
          <p className="mt-4 text-blue-200">
            By <AuthorByline author={article.author} /> · Publishing {formatDate(article.date)}
          </p>
          {article.excerpt && <p className="mt-6 text-lg leading-relaxed text-blue-50">{article.excerpt}</p>}

          {article.outline?.length ? (
            <div className="mt-8">
              <h2 className="text-xl font-bold text-white">What it will cover</h2>
              <ul className="mt-4 space-y-3">
                {article.outline.map((point) => (
                  <li key={point} className="flex gap-3 text-blue-50">
                    <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-amber-300" />
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-10 rounded-2xl border border-white/15 bg-black/20 p-6">
            <h2 className="text-lg font-bold text-white">Get it when it&apos;s published</h2>
            <p className="mt-1 mb-4 text-sm text-blue-200">One email on {formatDate(article.date)}, plus occasional notes from MoDevz.</p>
            <NotifyForm />
          </div>

          {article.previous && (
            <p className="mt-8 text-blue-200">
              Catch up first:{' '}
              <Link href={article.previous.href} className="font-semibold text-white underline underline-offset-4">
                {article.previous.title}
              </Link>
            </p>
          )}
        </div>
      </article>
    </div>
    </div>
  );
  return sky ? <SkyPage>{body}</SkyPage> : body;
};

const ArticleContent: React.FC<{ article: Article }> = ({ article }) => {
  if (article.id === "6") {
    return (
      <div className="min-h-screen mt-12 flex items-center justify-center">
        <CanadaEconomicOutlook />
      </div>
    );
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    });
  };

  if (article.comingSoon) return <ComingSoon article={article} formatDate={formatDate} />;

  const sky = Boolean(article.nightSky && article.imageUrl);
  const page = (
    <div className={sky ? 'pb-16 pt-24 sm:pt-28' : 'min-h-screen mt-12'}>
      <div className={`container mx-auto px-4 max-w-4xl ${sky ? 'pt-4' : 'py-8'}`}>
        {/* Back Button */}
        <div className="mb-8">
          <Link
            href="/feed"
            className="inline-flex items-center gap-2 text-blue-200 hover:text-white transition-colors duration-200"
          >
            <svg className="w-4 h-4 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            Back to Feed
          </Link>
        </div>
      </div>

      {/* With the night sky, the cover is the page's hero instead of a cropped image in the card. */}
      {sky && <SkyCover src={article.imageUrl!} alt={article.title} />}

      <div className={`container mx-auto px-4 max-w-4xl ${sky ? 'relative -mt-2 sm:-mt-8' : 'pb-8'}`}>
        {/* Article Header */}
        <article className={`backdrop-blur-md rounded-2xl p-6 md:p-8 shadow-xl border border-white/20 ${sky ? 'bg-[#0a1340]/45' : 'bg-white/10'}`}>
          {/* Tags */}
          <div className="flex flex-wrap gap-2 mb-6">
            {article.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 bg-blue-400/30 text-blue-100 rounded-full text-sm font-medium"
              >
                {tag}
              </span>
            ))}
          </div>

          {/* Title */}
          <h1 className="text-3xl md:text-5xl font-bold text-white mb-6 leading-tight">
            {article.title}
          </h1>

          {/* Article Meta */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-8 text-blue-200">
            <AuthorByline author={article.author} />
            <span className="hidden sm:inline">•</span>
            <span>{formatDate(article.date)}</span>
            <span className="hidden sm:inline">•</span>
            <span>{article.readTime}</span>
          </div>

          {/* Featured Image */}
          {!sky && article.imageUrl && (
            <div className="mb-8">
              <img
                src={article.imageUrl}
                alt={article.title}
                className="w-full h-64 md:h-96 object-cover rounded-xl shadow-lg"
              />
            </div>
          )}

          {/* Article Content */}
          <div
            className="prose prose-lg prose-invert max-w-none"
            dangerouslySetInnerHTML={{ __html: article.content }}
            style={{
              color: '#e0f2fe',
              lineHeight: '1.8'
            }}
          />

          {/* Article Footer */}
          <div className="mt-12 pt-8 border-t border-white/20">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="text-blue-200">
                <p>
                  Written by <span className="font-semibold text-white"><AuthorByline author={article.author} /></span>
                </p>
                <p className="text-sm">Published on {formatDate(article.date)}</p>
              </div>

              <div className="flex gap-3">
                <button className="px-4 py-2 bg-white/20 text-white rounded-full hover:bg-white/30 transition-colors duration-200">
                  Share
                </button>
                <button className="px-4 py-2 bg-white/20 text-white rounded-full hover:bg-white/30 transition-colors duration-200">
                  Save
                </button>
              </div>
            </div>
          </div>
        </article>

        {/* Related Articles or Navigation */}
        <div className="mt-8 text-center">
          <Link
            href="/feed"
            className="inline-flex items-center gap-2 bg-white text-purple-700 px-6 py-3 rounded-full font-semibold hover:bg-blue-50 transition-all duration-200 hover:transform hover:scale-105 shadow-lg"
          >
            Read More Articles
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>
      </div>
    </div>
  );
  return sky ? <SkyPage>{page}</SkyPage> : page;
};

export default ArticleContent;
