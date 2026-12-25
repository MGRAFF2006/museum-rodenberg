import React, { createContext, useContext } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AudioPlayer } from './AudioPlayer';
import { getMediaType } from '../utils/markdownUtils';
import { dropUnderlineTags } from '../utils/markdownParsing.js';
import { markdownMediaBlocks, mediaUrlTransform, URL_LABEL_PROPERTY } from '../utils/markdownMediaBlocks';

interface MarkdownRendererProps {
  content: string;
  onMediaClick?: (type: 'image' | 'video' | 'audio', url: string, title?: string) => void;
}

const InsideLink = createContext(false);

/** A picture that opens the viewer, unless it is the label of a link. */
function MarkdownImage({ src, alt, onOpen }: { src: string; alt?: string; onOpen?: () => void }) {
  const insideLink = useContext(InsideLink);
  const className = 'block w-full max-w-2xl mx-auto rounded-lg shadow-md hover:shadow-lg transition-shadow';
  if (!onOpen || insideLink) return <img src={src} alt={alt} loading="lazy" className={className} />;
  return (
    <button type="button" onClick={onOpen} aria-label={alt ? undefined : src.split('/').pop()} className={`${className} focus-ring-sm`}>
      <img src={src} alt={alt} loading="lazy" className="w-full rounded-lg m-0" />
    </button>
  );
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ 
  content, 
  onMediaClick 
}) => {
  return (
    <div className="prose prose-lg max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, dropUnderlineTags]}
        rehypePlugins={[markdownMediaBlocks]}
        urlTransform={mediaUrlTransform}
        components={{
          a: ({ node, href, children }) => {
            const isMedia = href && /^(audio|video|image):/i.test(href);
            
            if (isMedia) {
              const type = href.split(':')[0].toLowerCase() as 'image' | 'video' | 'audio';
              const url = href?.split(':').slice(1).join(':');
              const title = children?.toString() || '';
              
              const icons = {
                audio: '🎵',
                video: '🎬',
                image: '🖼️'
              };

              return (
                <button
                  type="button"
                  onClick={() => onMediaClick?.(type, url || '', title)}
                  className="inline-flex items-center px-3 py-1 bg-primary-100 text-primary-800 rounded-full text-sm font-medium cursor-pointer hover:bg-blue-200 transition-colors my-2 focus-ring-sm"
                >
                  <span aria-hidden="true" className="mr-2">{icons[type]}</span>
                  {title}
                </button>
              );
            }
            
            // A generated URL label must wrap anywhere, even in a table cell.
            const wrap = node?.properties?.[URL_LABEL_PROPERTY] ? ' overflow-wrap-anywhere' : '';
            return (
              <a href={href} target="_blank" rel="noopener noreferrer" className={`text-primary-600 hover:text-primary-700 underline${wrap}`}>
                <InsideLink.Provider value={true}>{children}</InsideLink.Provider>
              </a>
            );
          },

          h1: ({ children }) => (
            <h1 className="text-3xl font-bold text-neutral-900 mb-6 border-b-2 border-blue-200 pb-3">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-2xl font-bold text-neutral-800 mb-4 mt-8">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-xl font-semibold text-neutral-700 mb-3 mt-6">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="text-neutral-700 leading-relaxed mb-4">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc list-inside text-neutral-700 mb-4 space-y-1">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal list-inside text-neutral-700 mb-4 space-y-1">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="mb-1">{children}</li>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-neutral-900">{children}</strong>
          ),
          em: ({ children }) => (
            <em className="italic text-neutral-800">{children}</em>
          ),
          img: ({ src, alt }) => {
            const url = src || '';
            const type = getMediaType(url);
            if (type === 'video') {
              return (
                <div className="my-6">
                  <video 
                    src={url} 
                    controls 
                    className="w-full max-w-2xl mx-auto rounded-lg shadow-md"
                  />
                  {alt && (
                    <p className="text-xs md:text-sm text-neutral-600 text-center mt-2 italic">
                      {alt}
                    </p>
                  )}
                </div>
              );
            }

            if (type === 'audio') {
              return (
                <div className="my-6">
                  <AudioPlayer url={url} title={alt || undefined} />
                </div>
              );
            }

            return (
              <div className="my-6">
                <MarkdownImage src={url} alt={alt} onOpen={onMediaClick && (() => onMediaClick('image', url, alt))} />
                {alt && (
                  <p className="text-xs md:text-sm text-neutral-600 text-center mt-2 italic">
                    {alt}
                  </p>
                )}
              </div>
            );
          },
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-blue-300 pl-4 py-2 my-4 bg-blue-50 italic text-neutral-700">
              {children}
            </blockquote>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
