import { useEffect } from 'react';

function upsertMeta(attrName, attrValue, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url) {
  if (!url) return;
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', url);
}

const DEFAULT_KEYWORDS =
  'pure desi ghee, desi cow ghee, A2 cow ghee, A2 Gir cow ghee, bilona ghee, vedic bilona ghee, pure cow ghee, organic A2 ghee India, cultured ghee, danedar desi ghee, Lakadong haldi ghee, Pure Desi';

export default function SeoHead({
  title,
  description,
  keywords = DEFAULT_KEYWORDS,
  path = '/',
  image = 'https://pure-desi.com/images/a2-gir-ghee.jpg',
  schema = null,
}) {
  useEffect(() => {
    const fullTitle = title
      ? `${title} | Pure देसी (Pure Desi)`
      : 'Pure देसी (Pure Desi) — Pure Desi Ghee & Vedic Bilona A2 Cow Ghee';
    const fullUrl = `https://pure-desi.com${path.startsWith('/') ? path : `/${path}`}`;

    document.title = fullTitle;
    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      upsertMeta('name', 'twitter:description', description);
    }
    if (keywords) {
      upsertMeta('name', 'keywords', keywords);
    }
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:url', fullUrl);
    upsertMeta('property', 'og:image', image);
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:image', image);
    upsertCanonical(fullUrl);

    const scriptId = 'puredesi-page-jsonld';
    const existingScript = document.getElementById(scriptId);
    if (schema) {
      const script = existingScript || document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(schema);
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [title, description, keywords, path, image, schema]);

  return null;
}
