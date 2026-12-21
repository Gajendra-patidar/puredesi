<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class SiteSettings extends Model
{
    use SerializesApiAttributes;

    protected $table = 'site_settings';

    protected $fillable = [
        'key',
        'brand_name',
        'announcement_text',
        'free_shipping_threshold',
        'shipping_fee',
        'categories',
        'hero',
        'marquee_items',
        'heritage_banner',
        'bilona_steps',
        'lab_metrics',
        'contact',
        'footer',
        'media',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'free_shipping_threshold' => 'float',
            'shipping_fee' => 'float',
            'categories' => 'array',
            'hero' => 'array',
            'marquee_items' => 'array',
            'heritage_banner' => 'array',
            'bilona_steps' => 'array',
            'lab_metrics' => 'array',
            'contact' => 'array',
            'footer' => 'array',
            'media' => 'array',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function defaultMedia(): array
    {
        return [
            'logo' => '/logo.png',
            'heroBackground' => '/images/ghee-on-roti-hero.jpg',
            'heroJarImage' => '/images/a2-gir-ghee.jpg',
            'bilonaProcessImage' => '/images/real-bilona-churn.jpg',
            'storyFarmImage' => '/images/farm-heritage.jpg',
            'storyBilonaImage' => '/images/real-bilona-churn.jpg',
            'recipesHeroImage' => '/images/ghee-on-roti-hero.jpg',
            'bilonaAutoScrollMs' => 3200,
            'bilonaGallery' => [],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function defaultPayload(): array
    {
        return [
            'key' => 'main',
            'brand_name' => 'Pure देसी',
            'announcement_text' => 'Fresh Dawn Bilona Batch Ready • Free Delivery in Indore • 100% Lab-Tested A2 Gir Cow Ghee',
            'free_shipping_threshold' => 999,
            'shipping_fee' => 79,
            'categories' => [
                'A2 Cow Ghee',
                'Spiced Ghee',
                'Combos',
            ],
            'hero' => [
                'eyebrow' => 'Vedic Bilona Ghee • Gujarat & Haryana',
                'titleLine1' => 'Liquid Gold,',
                'titleHighlight' => 'Churned at Dawn.',
                'description' => 'Experience Pure देसी — authentic A2 Gir Cow Bilona Ghee and Lakadong Haldi A2 Ghee crafted from cultured whole curd, never cream. One warm drop on your phulka roti awakens generations of nourishment.',
                'primaryCtaText' => 'Shop Pure Bilona Ghee',
                'secondaryCtaText' => 'Explore Our Bilona Craft',
                'stats' => [
                    ['val' => '30:1', 'label' => 'A2 Milk to Ghee Ratio'],
                    ['val' => '100%', 'label' => 'Grass-Fed Gir Herd'],
                    ['val' => '4.9★', 'label' => '3,500+ Happy Kitchens'],
                ],
            ],
            'marquee_items' => [
                '30 Litres A2 Milk = 1 Litre Bilona Ghee',
                '100% Free-Grazing Indigenous Gir Cows',
                'Hand-Churned in Earthen Matkas Before Dawn',
                'Lab-Tested Zero Adulteration & A2A2 Purity',
                'UV-Safe Eco Glass Jars • Zero Plastic',
            ],
            'heritage_banner' => [
                'eyebrow' => 'Transparent Batch Traceability',
                'title' => 'Meet the Cows & Farmers Behind Every Jar',
                'description' => 'Every Pure देसी jar carries a batch code linked to independent NABL lab reports verifying A2 beta-casein purity, fatty acid profile, and zero adulteration.',
                'image' => '/images/farm-heritage.jpg',
            ],
            'bilona_steps' => [
                [
                    'step' => '01',
                    'title' => 'Free-Grazing Gir Cows',
                    'hindi' => 'मुक्त चरागाह',
                    'desc' => 'Our indigenous Gir cows graze freely on chemical-free pastures, herbs, and mineral-rich fodder—never tied or injected with hormones.',
                ],
                [
                    'step' => '02',
                    'title' => 'Earthen Pot Curd Setting',
                    'hindi' => 'मिट्टी की हांडी में दही',
                    'desc' => 'Fresh A2 milk is boiled gently and cultured overnight with a spoonful of heritage starter curd inside breathable clay matkas.',
                ],
                [
                    'step' => '03',
                    'title' => 'Dawn Bilona Churning',
                    'hindi' => 'ब्रह्म मुहूर्त बिलोना मथनी',
                    'desc' => 'Before sunrise, the whole curd is hand-churned bi-directionally with a wooden madhani until frothy white cultured butter rises.',
                ],
                [
                    'step' => '04',
                    'title' => 'Slow Chulha Simmering',
                    'hindi' => 'धीमी आंच पर पकाना',
                    'desc' => 'Pure cultured butter is simmered slowly over a gentle flame until moisture evaporates, leaving behind golden, nutty, danedar ghee.',
                ],
                [
                    'step' => '05',
                    'title' => 'Glass Jar & Lab Purity',
                    'hindi' => 'कांच के जार में पैकिंग',
                    'desc' => 'Every batch is tested for A2 purity and packed warm in UV-safe glass jars to lock in aroma without plastic leaching.',
                ],
            ],
            'lab_metrics' => [
                ['test' => 'A2 Beta-Casein Purity', 'result' => '100% A2A2 Verified', 'standard' => 'PCR DNA Assay'],
                ['test' => 'RM Value (Reichert-Meissl)', 'result' => '29.4 (Pure Milk Fat)', 'standard' => 'FSSAI >= 26.0'],
                ['test' => 'Moisture Content', 'result' => '0.18%', 'standard' => 'Max 0.30%'],
                [
                    'test' => 'Vegetable Oil / Vanaspati',
                    'result' => 'Not Detected (0%)',
                    'standard' => 'Baudouin & Phytosterol Test',
                ],
                [
                    'test' => 'Antibiotics & Oxytocin',
                    'result' => 'Not Detected (0%)',
                    'standard' => 'LC-MS/MS Screening',
                ],
            ],
            'contact' => [
                'gaushalaName' => 'Pure Desi Bilona Kendra',
                'address' => 'Survey 104, Bhavnagar Highway, Gujarat 364001',
                'phone' => '+91 98250 14321',
                'hours' => 'Mon–Sat, 9 AM – 7 PM',
                'email' => 'namaste@puredesi.in',
            ],
            'footer' => [
                'tagline' => 'Rooted in Vedic Bilona wisdom. We craft small-batch A2 Gir Cow Ghee and Ayurvedic spiced ghee directly from chemical-free Indian pastures.',
                'certificationsText' => 'FSSAI Certified • 100% A2A2 Tested Herd • Glass Jar Packed',
            ],
            'media' => static::defaultMedia(),
        ];
    }

    /**
     * Return the singleton settings record, creating it with defaults if missing.
     */
    public static function getOrCreateDefault(): self
    {
        $payload = static::defaultPayload();
        if (! \Illuminate\Support\Facades\Schema::hasColumn('site_settings', 'media')) {
            unset($payload['media']);
        }

        return static::firstOrCreate(
            ['key' => 'main'],
            $payload
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        $media = array_merge(static::defaultMedia(), is_array($this->media) ? $this->media : []);

        return array_merge($this->apiBaseAttributes(), [
            'key' => $this->key,
            'brandName' => $this->brand_name,
            'announcementText' => $this->announcement_text,
            'freeShippingThreshold' => (float) $this->free_shipping_threshold,
            'shippingFee' => (float) $this->shipping_fee,
            'categories' => $this->categories ?? [],
            'hero' => $this->hero ?? [],
            'marqueeItems' => $this->marquee_items ?? [],
            'heritageBanner' => $this->heritage_banner ?? [],
            'bilonaSteps' => $this->bilona_steps ?? [],
            'labMetrics' => $this->lab_metrics ?? [],
            'contact' => $this->contact ?? [],
            'footer' => $this->footer ?? [],
            'media' => $media,
        ]);
    }
}
