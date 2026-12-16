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

export default function SeoHead({
  title,
  description,
  path = '/',
  image = 'https://pure-desi.com/images/a2-gir-ghee.jpg',
  schema = null,
}) {
  useEffect(() => {
    const fullTitle = title
      ? `${title} | Pure देसी (Pure Desi)`
      : 'Pure देसी (Pure Desi) — Vedic Bilona A2 Gir Cow Ghee & Organic Dairy';
    const fullUrl = `https://pure-desi.com${path.startsWith('/') ? path : `/${path}`}`;

    document.title = fullTitle;
    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      upsertMeta('name', 'twitter:description', description);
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
  }, [title, description, path, image, schema]);

  return null;
}
