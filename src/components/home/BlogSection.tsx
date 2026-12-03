import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, User, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { imageFallbacks } from '../../utils/imageFallbacks';
import { loadBlogPosts, publishedBlogPosts } from '../../services/blogStore';
import { safeBlogImageUrl } from '../../utils/sanitizeBlog';

const BlogSection: React.FC = () => {
  const scrollRef = useRef<HTMLDivElement>(null);
  let blogArticles;
  try { blogArticles = publishedBlogPosts(loadBlogPosts(localStorage)); }
  catch (error) { return <section className="p-6"><p role="alert">{error instanceof Error ? error.message : 'Unable to load articles.'}</p></section>; }

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const { current } = scrollRef;
      const scrollAmount = direction === 'left' ? -current.offsetWidth / 2 : current.offsetWidth / 2;
      current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <section className="py-20 bg-white px-4 sm:px-6 lg:px-8 border-t border-slate-100 overflow-hidden">
      <style>{`
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="text-left">
            <h2 className="text-3xl md:text-4xl font-extrabold text-blue-950 mb-3">Travel Inspiration & Guides</h2>
            <p className="text-slate-500 max-w-2xl text-base sm:text-lg">Stay updated with our latest tips, destination guides, and travel news to help you plan your next perfect trip.</p>
          </div>
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-200 pt-4">
            <Link to="/blog" className="text-blue-900 font-semibold flex items-center hover:text-amber-500 transition-colors">
              Read all articles <ArrowRight className="w-4 h-4 ml-2" />
            </Link>
            <div className="flex gap-2">
              <button type="button" aria-label="Scroll travel guides left" onClick={() => scroll('left')} className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 hover:bg-blue-900 hover:text-white transition-colors">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button type="button" aria-label="Scroll travel guides right" onClick={() => scroll('right')} className="w-10 h-10 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 hover:bg-blue-900 hover:text-white transition-colors">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <div ref={scrollRef} className="flex overflow-x-auto gap-6 pb-8 pt-4 snap-x snap-mandatory hide-scrollbar scroll-smooth">
          {blogArticles.map((post) => (
            <div key={post.id} className="relative bg-slate-50 rounded-2xl border border-slate-100 overflow-hidden group hover:shadow-lg transition-all duration-300 snap-start shrink-0 w-[85vw] sm:w-[45vw] lg:w-[calc(33.333%-1rem)]">
              <div className="h-56 overflow-hidden relative">
                <img
                  src={safeBlogImageUrl(post.coverImage) || imageFallbacks.blog}
                  alt={post.coverAlt}
                  loading="lazy"
                  width="1200"
                  height="800"
                  onError={(event) => {
                    event.currentTarget.src = imageFallbacks.blog;
                  }}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute top-4 left-4 bg-amber-500 text-slate-900 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide shadow-sm">
                  {post.category}
                </div>
              </div>
              <div className="p-6 md:p-8 flex flex-col h-[calc(100%-14rem)]">
                <div className="flex items-center space-x-4 text-xs font-medium text-slate-400 mb-4">
                  <div className="flex items-center"><Calendar className="w-3.5 h-3.5 mr-1.5" /> {post.publishDate}</div>
                  <div className="flex items-center"><User className="w-3.5 h-3.5 mr-1.5" /> {post.author}</div>
                </div>
                <h3 className="text-xl font-bold text-blue-950 mb-3 leading-snug group-hover:text-amber-500 transition-colors line-clamp-2">
                  <Link to={`/blog/${encodeURIComponent(post.slug)}`} className="after:absolute after:inset-0 after:content-['']">{post.title}</Link>
                </h3>
                <p className="text-slate-500 text-sm leading-relaxed mb-6 line-clamp-3 flex-grow">
                  {post.excerpt}
                </p>
                <Link to={`/blog/${encodeURIComponent(post.slug)}`} className="inline-flex items-center text-sm font-bold text-blue-900 hover:text-amber-500 transition-colors mt-auto">
                  Read More <ArrowRight className="w-4 h-4 ml-1.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
        {!blogArticles.length && <p role="status">No published articles yet.</p>}
      </div>
    </section>
  );
};

export default BlogSection;
