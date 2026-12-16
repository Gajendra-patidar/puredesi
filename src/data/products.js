export const PRODUCTS = [
  {
    id: 'a2-gir-cow-ghee',
    slug: 'a2-gir-cow-bilona-ghee',
    name: 'A2 Gir Cow Cultured Bilona Ghee',
    hindiTag: 'शुद्ध गिर गाय बिलोना घी',
    category: 'A2 Cow Ghee',
    badge: 'Bestseller',
    rating: 4.9,
    reviews: 1284,
    shortDesc:
      'Hand-churned from A2 curd of free-grazing Gir cows using traditional wooden bilona & slow-simmered on earthen chulha.',
    description:
      'Crafted in small dawn batches from the whole milk of grass-fed indigenous Gir cows. We culture the milk into curd overnight in earthen pots, hand-churn it bi-directionally with a wooden madhani to separate cultured butter, and slow-simmer on cow-dung & wood-fired flames until aromatic golden danedar ghee emerges.',
    image: '/images/a2-gir-ghee.jpg',
    variants: [
      { size: '250 ml', price: 625, mrp: 699 },
      { size: '500 ml', price: 1190, mrp: 1350 },
      { size: '1 Litre', price: 2290, mrp: 2599 },
      { size: '2 Litre', price: 4390, mrp: 4999 },
    ],
    highlights: [
      '100% Grass-Fed Indigenous Gir Cow A2 Milk',
      '30 Litres of A2 Milk = 1 Litre of Pure Ghee',
      'Rich Granular (Danedar) Texture & Nutty Aroma',
      'Lab-Tested Zero Adulteration • Glass Jar Packed',
    ],
    batchNo: 'PD-GIR-2612',
    smokePoint: '252°C',
    nutrition: {
      energy: '898 kcal / 100g',
      totalFat: '99.7g',
      saturatedFat: '62.4g',
      butyricAcid: '4.1g',
      vitaminA: '3100 IU',
    },
  },
  {
    id: 'turmeric-spiced-ghee',
    slug: 'ayurvedic-haldi-pepper-a2-ghee',
    name: 'Lakadong Haldi & Black Pepper A2 Ghee',
    hindiTag: 'हल्दी काली मिर्च आयुर्वेदिक घी',
    category: 'Spiced Ghee',
    badge: 'Immunity Blend',
    rating: 4.9,
    reviews: 418,
    shortDesc:
      'A2 Gir Cow Bilona Ghee slow-infused with high-curcumin Lakadong turmeric and freshly cracked Malabar black pepper.',
    description:
      'Inspired by classical Ayurvedic ghrita formulations, fat-soluble curcumin from heirloom Meghalaya Lakadong turmeric binds directly with pure A2 ghee lipids—boosting absorption up to 7x with a pinch of piperine from Malabar black pepper.',
    image: '/images/turmeric-ghee.jpg',
    variants: [
      { size: '250 ml', price: 740, mrp: 850 },
      { size: '500 ml', price: 1390, mrp: 1590 },
    ],
    highlights: [
      '7%+ Curcumin Lakadong Heirloom Turmeric',
      'Infused in Pure A2 Gir Cow Bilona Base',
      'Ideal for Golden Milk, Khichdi & Morning Spoonful',
      'Supports Joint Comfort & Seasonal Immunity',
    ],
    batchNo: 'PD-HLD-2609',
    smokePoint: '245°C',
    nutrition: {
      energy: '890 kcal / 100g',
      totalFat: '98.5g',
      curcuminoids: '1.2g',
      butyricAcid: '3.8g',
      vitaminA: '2950 IU',
    },
  },
  {
    id: 'family-ghee-combo',
    slug: 'pure-desi-heritage-ghee-trio',
    name: 'Pure Desi Heritage Ghee Combo Box',
    hindiTag: 'शुद्ध देसी विरासत कॉम्बो',
    category: 'Combos',
    badge: 'Save 15%',
    rating: 5.0,
    reviews: 289,
    shortDesc:
      'A2 Gir Cow Ghee (500ml) + Lakadong Haldi & Black Pepper A2 Ghee (500ml) with a complimentary brass spoon.',
    description:
      'Experience the full spectrum of Pure Desi’s Vedic ghee craft. Includes our signature golden A2 Gir Cow Bilona Ghee and Ayurvedic Lakadong Haldi-Pepper A2 Ghee—beautifully boxed with a handcrafted Kansa/brass ghee spoon.',
    image: '/images/a2-gir-ghee.jpg',
    variants: [
      { size: '1L Combo + Brass Spoon', price: 2290, mrp: 2940 },
      { size: '2L Family Box + Spoon', price: 4390, mrp: 5490 },
    ],
    highlights: [
      'Includes Free Handcrafted Brass Ghee Spoon',
      'Signature A2 Gir Cow & Haldi Bilona Ghee Varieties',
      'Festive Gift-Ready Eco Kraft Packaging',
      'Lab Certificates Included Inside Box',
    ],
    batchNo: 'PD-CMB-2612',
    smokePoint: '250°C',
    nutrition: {
      energy: '896 kcal / 100g',
      totalFat: '99.5g',
      butyricAcid: '4.0g',
      omega3: '1.4g',
      vitaminA: '3050 IU',
    },
  },
];

export const CATEGORIES = [
  'All',
  'A2 Cow Ghee',
  'Spiced Ghee',
  'Combos',
];

export const BILONA_STEPS = [
  {
    step: '01',
    title: 'Free-Grazing Gir Cows',
    hindi: 'मुक्त चरागाह',
    desc: 'Our indigenous Gir cows graze freely on chemical-free pastures, herbs, and mineral-rich fodder—never tied or injected with hormones.',
  },
  {
    step: '02',
    title: 'Earthen Pot Curd Setting',
    hindi: 'मिट्टी की हांडी में दही',
    desc: 'Fresh A2 milk is boiled gently and cultured overnight with a spoonful of heritage starter curd inside breathable clay matkas.',
  },
  {
    step: '03',
    title: 'Dawn Bilona Churning',
    hindi: 'ब्रह्म मुहूर्त बिलोना मथनी',
    desc: 'Before sunrise, the whole curd is hand-churned bi-directionally with a wooden madhani until frothy white cultured butter rises.',
  },
  {
    step: '04',
    title: 'Slow Chulha Simmering',
    hindi: 'धीमी आंच पर पकाना',
    desc: 'Pure cultured butter is simmered slowly over a gentle flame until moisture evaporates, leaving behind golden, nutty, danedar ghee.',
  },
  {
    step: '05',
    title: 'Glass Jar & Lab Purity',
    hindi: 'कांच के जार में पैकिंग',
    desc: 'Every batch is tested for A2 purity and packed warm in UV-safe glass jars to lock in aroma without plastic leaching.',
  },
];

export const RECIPES = [
  {
    id: 'phulka-ghee',
    title: 'Hot Phulka Roti with Bilona Ghee',
    time: '5 mins',
    dosha: 'Balances Vata & Pitta',
    image: '/images/a2-gir-ghee.jpg',
    benefit: 'A teaspoon of A2 ghee on warm wheat roti lowers its glycemic index and lubricates digestion.',
    steps: [
      'Puff fresh whole-wheat phulka directly over the flame.',
      'Immediately drizzle 1 tsp Pure Desi A2 Gir Cow Ghee from a warm brass spoon.',
      'Let the golden drop melt across the blistered surface before serving.',
    ],
  },
  {
    id: 'golden-haldi-milk',
    title: 'Bedtime Golden Haldi A2 Milk',
    time: '7 mins',
    dosha: 'Deep Sleep & Immunity',
    image: '/images/turmeric-ghee.jpg',
    benefit: 'Healthy A2 milk fats + curcuminoids soothe joints and calm the nervous system before sleep.',
    steps: [
      'Warm 200ml fresh A2 cow milk in a steel or clay vessel.',
      'Stir in 1/2 tsp Lakadong Haldi & Black Pepper A2 Ghee.',
      'Whisk gently until frothy and sip warm.',
    ],
  },
  {
    id: 'morning-ritual',
    title: 'Ayurvedic Morning Empty-Stomach Ritual',
    time: '2 mins',
    dosha: 'Ojas & Gut Lining',
    image: '/images/a2-gir-ghee.jpg',
    benefit: 'Butyric acid in cultured bilona ghee nourishes colonocytes and awakens digestive fire (Agni).',
    steps: [
      'Scoop 1/2 tsp room-temperature Pure Desi A2 Ghee into a clean spoon.',
      'Consume on an empty stomach, followed by 150ml lukewarm water.',
      'Wait 20 minutes before breakfast for optimal absorption.',
    ],
  },
];
