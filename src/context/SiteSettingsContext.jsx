import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import { BILONA_STEPS, CATEGORIES } from '../data/products';

export const DEFAULT_SITE_SETTINGS = {
  brandName: 'Pure देसी',
  announcementText:
    'Fresh Dawn Bilona Batch Ready • Free Shipping Above ₹999 • 100% Lab-Tested A2 Gir Cow Ghee',
  freeShippingThreshold: 999,
  shippingFee: 79,
  categories: CATEGORIES.filter((c) => c !== 'All'),
  hero: {
    eyebrow: 'Vedic Bilona Dairy • Gujarat & Haryana',
    titleLine1: 'Liquid Gold,',
    titleHighlight: 'Churned at Dawn.',
    description:
      'Experience Pure देसी — authentic A2 Gir Cow Bilona Ghee, Murrah Buffalo Ghee, and earthen-pot Makhan crafted from cultured whole curd, never cream. One warm drop on your phulka roti awakens generations of nourishment.',
    primaryCtaText: 'Shop Pure Bilona Ghee',
    secondaryCtaText: 'Explore Our Bilona Craft',
    stats: [
      { val: '30:1', label: 'A2 Milk to Ghee Ratio' },
      { val: '100%', label: 'Grass-Fed Gir Herd' },
      { val: '4.9★', label: '3,500+ Happy Kitchens' },
    ],
  },
  marqueeItems: [
    '30 Litres A2 Milk = 1 Litre Bilona Ghee',
    '100% Free-Grazing Indigenous Gir Cows',
    'Hand-Churned in Earthen Matkas Before Dawn',
    'Lab-Tested Zero Adulteration & A2A2 Purity',
    'UV-Safe Eco Glass Jars • Zero Plastic',
  ],
  heritageBanner: {
    eyebrow: 'Transparent Batch Traceability',
    title: 'Meet the Cows & Farmers Behind Every Jar',
    description:
      'Every Pure देसी jar carries a batch code linked to independent NABL lab reports verifying A2 beta-casein purity, fatty acid profile, and zero adulteration.',
    image: '/images/farm-heritage.jpg',
  },
  bilonaSteps: BILONA_STEPS,
  labMetrics: [
    { test: 'A2 Beta-Casein Purity', result: '100% A2A2 Verified', standard: 'PCR DNA Assay' },
    { test: 'RM Value (Reichert-Meissl)', result: '29.4 (Pure Milk Fat)', standard: 'FSSAI >= 26.0' },
    { test: 'Moisture Content', result: '0.18%', standard: 'Max 0.30%' },
    {
      test: 'Vegetable Oil / Vanaspati',
      result: 'Not Detected (0%)',
      standard: 'Baudouin & Phytosterol Test',
    },
    {
      test: 'Antibiotics & Oxytocin',
      result: 'Not Detected (0%)',
      standard: 'LC-MS/MS Screening',
    },
  ],
  contact: {
    gaushalaName: 'Pure Desi Gaushala & Bilona Kendra',
    address: 'Survey 104, Bhavnagar Highway, Gujarat 364001',
    phone: '+91 98250 14321',
    hours: 'Mon–Sat, 9 AM – 7 PM',
    email: 'namaste@puredesi.in',
  },
  footer: {
    tagline:
      'Rooted in Vedic Bilona wisdom. We craft small-batch A2 Gir Cow Ghee, Murrah Buffalo Ghee, and dawn-churned Makhan directly from chemical-free Indian pastures.',
    certificationsText: 'FSSAI Certified • 100% A2A2 Tested Herd • Glass Jar Packed',
  },
};

const SiteSettingsContext = createContext({
  settings: DEFAULT_SITE_SETTINGS,
  categories: ['All', ...DEFAULT_SITE_SETTINGS.categories],
  isLive: false,
  refreshSettings: async () => {},
});

export function SiteSettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [isLive, setIsLive] = useState(false);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await api.getSiteSettings();
      if (data && typeof data === 'object') {
        setSettings((prev) => ({
          ...prev,
          ...data,
          hero: { ...prev.hero, ...(data.hero || {}) },
          heritageBanner: { ...prev.heritageBanner, ...(data.heritageBanner || {}) },
          contact: { ...prev.contact, ...(data.contact || {}) },
          footer: { ...prev.footer, ...(data.footer || {}) },
        }));
        setIsLive(true);
      }
    } catch {
      // Keep graceful defaults when backend is offline
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const categories = [
    'All',
    ...((settings.categories && settings.categories.length > 0
      ? settings.categories
      : DEFAULT_SITE_SETTINGS.categories)),
  ];

  return (
    <SiteSettingsContext.Provider value={{ settings, categories, isLive, refreshSettings }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}
