<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\Recipe;
use App\Models\SiteSettings;
use App\Models\User;
use Illuminate\Database\Seeder;

class PureDesiSeeder extends Seeder
{
    public function run(): void
    {
        $this->seedProducts();
        $this->seedAdmin();
        $this->seedRecipes();
        SiteSettings::getOrCreateDefault();
    }

    private function seedProducts(): void
    {
        if (Product::query()->count() > 0) {
            return;
        }

        $products = [
            [
                'code' => 'a2-gir-cow-ghee',
                'slug' => 'a2-gir-cow-bilona-ghee',
                'name' => 'A2 Gir Cow Cultured Bilona Ghee',
                'hindi_tag' => 'शुद्ध गिर गाय बिलोना घी',
                'category' => 'A2 Cow Ghee',
                'badge' => 'Bestseller',
                'rating' => 4.9,
                'reviews' => 1284,
                'short_desc' => 'Hand-churned from A2 curd of free-grazing Gir cows using traditional wooden bilona & slow-simmered on earthen chulha.',
                'description' => 'Crafted in small dawn batches from the whole milk of grass-fed indigenous Gir cows. We culture the milk into curd overnight in earthen pots, hand-churn it bi-directionally with a wooden madhani to separate makhan, and slow-simmer on cow-dung & wood-fired flames until aromatic golden danedar ghee emerges.',
                'image' => '/images/a2-gir-ghee.jpg',
                'variants' => [
                    ['size' => '250 ml', 'price' => 625, 'mrp' => 699, 'stock' => 80],
                    ['size' => '500 ml', 'price' => 1190, 'mrp' => 1350, 'stock' => 65],
                    ['size' => '1 Litre', 'price' => 2290, 'mrp' => 2599, 'stock' => 45],
                    ['size' => '2 Litre', 'price' => 4390, 'mrp' => 4999, 'stock' => 25],
                ],
                'highlights' => [
                    '100% Grass-Fed Indigenous Gir Cow A2 Milk',
                    '30 Litres of A2 Milk = 1 Litre of Pure Ghee',
                    'Rich Granular (Danedar) Texture & Nutty Aroma',
                    'Lab-Tested Zero Adulteration • Glass Jar Packed',
                ],
                'batch_no' => 'PD-GIR-2612',
                'smoke_point' => '252°C',
                'nutrition' => [
                    'energy' => '898 kcal / 100g',
                    'totalFat' => '99.7g',
                    'saturatedFat' => '62.4g',
                    'butyricAcid' => '4.1g',
                    'vitaminA' => '3100 IU',
                ],
            ],
            [
                'code' => 'buffalo-bilona-ghee',
                'slug' => 'desi-murrah-buffalo-bilona-ghee',
                'name' => 'Murrah Buffalo Cultured Bilona Ghee',
                'hindi_tag' => 'देसी भैंस का बिलोना घी',
                'category' => 'Buffalo Ghee',
                'badge' => 'Rich & Creamy',
                'rating' => 4.8,
                'reviews' => 642,
                'short_desc' => 'Velvety ivory-white bilona ghee from free-grazing Murrah buffaloes, ideal for rotis, sweets, and deep nourishment.',
                'description' => 'Sourced from pasture-raised Murrah buffaloes in rural Haryana & Gujarat, this traditional white bilona ghee is prized for its dense, cooling nourishment, high-calorie vitality, and unmistakable sweet dairy aroma on hot phulkas and halwa.',
                'image' => '/images/buffalo-ghee.jpg',
                'variants' => [
                    ['size' => '250 ml', 'price' => 540, 'mrp' => 599, 'stock' => 60],
                    ['size' => '500 ml', 'price' => 990, 'mrp' => 1150, 'stock' => 50],
                    ['size' => '1 Litre', 'price' => 1890, 'mrp' => 2150, 'stock' => 30],
                ],
                'highlights' => [
                    'Cultured from Whole Murrah Buffalo Curd',
                    'Rich in Calcium, Magnesium & Phosphorus',
                    'Traditional Snow-White Granular Finish',
                    'Zero Hormones • Zero Synthetic Additives',
                ],
                'batch_no' => 'PD-BUF-2611',
                'smoke_point' => '250°C',
                'nutrition' => [
                    'energy' => '900 kcal / 100g',
                    'totalFat' => '99.8g',
                    'saturatedFat' => '64.0g',
                    'butyricAcid' => '3.9g',
                    'vitaminE' => '2.8 mg',
                ],
            ],
            [
                'code' => 'turmeric-spiced-ghee',
                'slug' => 'ayurvedic-haldi-pepper-a2-ghee',
                'name' => 'Lakadong Haldi & Black Pepper A2 Ghee',
                'hindi_tag' => 'हल्दी काली मिर्च आयुर्वेदिक घी',
                'category' => 'Spiced Ghee',
                'badge' => 'Immunity Blend',
                'rating' => 4.9,
                'reviews' => 418,
                'short_desc' => 'A2 Gir Cow Bilona Ghee slow-infused with high-curcumin Lakadong turmeric and freshly cracked Malabar black pepper.',
                'description' => 'Inspired by classical Ayurvedic ghrita formulations, fat-soluble curcumin from heirloom Meghalaya Lakadong turmeric binds directly with pure A2 ghee lipids—boosting absorption up to 7x with a pinch of piperine from Malabar black pepper.',
                'image' => '/images/turmeric-ghee.jpg',
                'variants' => [
                    ['size' => '250 ml', 'price' => 740, 'mrp' => 850, 'stock' => 45],
                    ['size' => '500 ml', 'price' => 1390, 'mrp' => 1590, 'stock' => 35],
                ],
                'highlights' => [
                    '7%+ Curcumin Lakadong Heirloom Turmeric',
                    'Infused in Pure A2 Gir Cow Bilona Base',
                    'Ideal for Golden Milk, Khichdi & Morning Spoonful',
                    'Supports Joint Comfort & Seasonal Immunity',
                ],
                'batch_no' => 'PD-HLD-2609',
                'smoke_point' => '245°C',
                'nutrition' => [
                    'energy' => '890 kcal / 100g',
                    'totalFat' => '98.5g',
                    'curcuminoids' => '1.2g',
                    'butyricAcid' => '3.8g',
                    'vitaminA' => '2950 IU',
                ],
            ],
            [
                'code' => 'desi-makhan-butter',
                'slug' => 'hand-churned-white-desi-makhan',
                'name' => 'Hand-Churned White Desi Makhan',
                'hindi_tag' => 'ताज़ा मटका मक्खन',
                'category' => 'Makhan & Paneer',
                'badge' => 'Chilled Fresh',
                'rating' => 4.9,
                'reviews' => 356,
                'short_desc' => 'Unsalted, probiotic-rich cultured white butter churned at dawn in clay matkas—soft, airy, and melt-in-mouth.',
                'description' => 'Just like grandma’s morning matka, our Desi Makhan is churned before sunrise from cultured A2 Gir cow curd and packed chilled without a grain of salt or preservative. Top your parathas, bhakri, or saag with pure farm nostalgia.',
                'image' => '/images/desi-makhan.jpg',
                'variants' => [
                    ['size' => '200 g', 'price' => 320, 'mrp' => 360, 'stock' => 40],
                    ['size' => '400 g', 'price' => 590, 'mrp' => 670, 'stock' => 30],
                ],
                'highlights' => [
                    'Churned Daily at 5 AM in Earthen Pots',
                    '100% Unsalted • Probiotic Cultured Curd Base',
                    'Zero Vegetable Oil or Margarine',
                    'Delivered in Insulated Cold-Chain Boxes',
                ],
                'batch_no' => 'PD-MKH-2614',
                'smoke_point' => '150°C',
                'nutrition' => [
                    'energy' => '717 kcal / 100g',
                    'totalFat' => '81.0g',
                    'protein' => '0.9g',
                    'probiotics' => 'Live Cultures',
                    'vitaminA' => '2490 IU',
                ],
            ],
            [
                'code' => 'a2-milk-paneer-combo',
                'slug' => 'farm-fresh-a2-milk-malai-paneer',
                'name' => 'A2 Gir Cow Milk & Malai Paneer Pack',
                'hindi_tag' => 'ताज़ा A2 दूध एवं मलाई पनीर',
                'category' => 'Makhan & Paneer',
                'badge' => 'Morning Harvest',
                'rating' => 4.8,
                'reviews' => 512,
                'short_desc' => 'Raw-chilled A2 Gir cow milk in reusable glass bottles paired with lemon-curdled soft malai paneer.',
                'description' => 'Milked humanely after the calf has had its share, our A2 Gir cow milk is chilled within 30 minutes and bottled in sterilized glass. Paired with our pillowy-soft paneer curdled naturally using organic lemon juice—never citric acid.',
                'image' => '/images/a2-milk-paneer.jpg',
                'variants' => [
                    ['size' => '1L Milk + 250g Paneer', 'price' => 395, 'mrp' => 450, 'stock' => 50],
                    ['size' => '2L Milk + 500g Paneer', 'price' => 740, 'mrp' => 850, 'stock' => 25],
                ],
                'highlights' => [
                    'Single-Origin Gir Cow Herd (A2A2 Tested)',
                    'Zero Oxytocin • Zero Antibiotics',
                    'Paneer Curdled with Fresh Lemon Juice',
                    'Reusable Eco-Friendly Glass Bottle',
                ],
                'batch_no' => 'PD-MLK-2614',
                'smoke_point' => 'N/A',
                'nutrition' => [
                    'energy' => '142 kcal / 100g',
                    'protein' => '18.5g (Paneer)',
                    'calcium' => '208 mg',
                    'fat' => '4.8% (Milk)',
                    'betaCasein' => '100% A2',
                ],
            ],
            [
                'code' => 'family-ghee-combo',
                'slug' => 'pure-desi-heritage-ghee-trio',
                'name' => 'Pure Desi Heritage Ghee Trio Box',
                'hindi_tag' => 'शुद्ध देसी विरासत कॉम्बो',
                'category' => 'Combos',
                'badge' => 'Save 15%',
                'rating' => 5.0,
                'reviews' => 289,
                'short_desc' => 'A2 Gir Cow Ghee (500ml) + Murrah Buffalo Ghee (500ml) + Lakadong Haldi Ghee (250ml) with a complimentary brass spoon.',
                'description' => 'Experience the full spectrum of Pure Desi’s Vedic dairy craft. Includes our signature golden A2 Gir Cow Bilona Ghee, creamy Murrah Buffalo Ghee, and Ayurvedic Haldi-Pepper Ghee—beautifully boxed with a handcrafted Kansa/brass ghee spoon.',
                'image' => '/images/a2-gir-ghee.jpg',
                'variants' => [
                    ['size' => '1.25L Trio + Brass Spoon', 'price' => 2590, 'mrp' => 3050, 'stock' => 30],
                    ['size' => '2.5L Family Box + Spoon', 'price' => 4790, 'mrp' => 5600, 'stock' => 18],
                ],
                'highlights' => [
                    'Includes Free Handcrafted Brass Ghee Spoon',
                    'All 3 Signature Bilona Ghee Varieties',
                    'Festive Gift-Ready Eco Kraft Packaging',
                    'Lab Certificates Included Inside Box',
                ],
                'batch_no' => 'PD-CMB-2612',
                'smoke_point' => '250°C',
                'nutrition' => [
                    'energy' => '896 kcal / 100g',
                    'totalFat' => '99.5g',
                    'butyricAcid' => '4.0g',
                    'omega3' => '1.4g',
                    'vitaminA' => '3050 IU',
                ],
            ],
        ];

        foreach ($products as $item) {
            Product::create($item);
        }
    }

    private function seedAdmin(): void
    {
        $adminEmail = strtolower(trim((string) config('puredesi.admin.email', 'admin@puredesi.in')));
        $adminPassword = (string) config('puredesi.admin.password', 'PureDesi@2026');

        if (User::query()->where('email', $adminEmail)->exists()) {
            return;
        }

        User::create([
            'name' => 'Pure Desi Admin',
            'email' => $adminEmail,
            'password' => $adminPassword,
            'role' => 'admin',
        ]);
    }

    private function seedRecipes(): void
    {
        if (Recipe::query()->count() > 0) {
            return;
        }

        $recipes = [
            [
                'code' => 'phulka-ghee',
                'title' => 'Hot Phulka Roti with Bilona Ghee',
                'time' => '5 mins',
                'dosha' => 'Balances Vata & Pitta',
                'image' => '/images/a2-gir-ghee.jpg',
                'benefit' => 'A teaspoon of A2 ghee on warm wheat roti lowers its glycemic index and lubricates digestion.',
                'steps' => [
                    'Puff fresh whole-wheat phulka directly over the flame.',
                    'Immediately drizzle 1 tsp Pure Desi A2 Gir Cow Ghee from a warm brass spoon.',
                    'Let the golden drop melt across the blistered surface before serving.',
                ],
            ],
            [
                'code' => 'golden-haldi-milk',
                'title' => 'Bedtime Golden Haldi A2 Milk',
                'time' => '7 mins',
                'dosha' => 'Deep Sleep & Immunity',
                'image' => '/images/turmeric-ghee.jpg',
                'benefit' => 'Healthy A2 milk fats + curcuminoids soothe joints and calm the nervous system before sleep.',
                'steps' => [
                    'Warm 200ml Pure Desi A2 Gir Cow Milk in a steel or clay vessel.',
                    'Stir in 1/2 tsp Lakadong Haldi & Black Pepper A2 Ghee.',
                    'Whisk gently until frothy and sip warm.',
                ],
            ],
            [
                'code' => 'morning-ritual',
                'title' => 'Ayurvedic Morning Empty-Stomach Ritual',
                'time' => '2 mins',
                'dosha' => 'Ojas & Gut Lining',
                'image' => '/images/buffalo-ghee.jpg',
                'benefit' => 'Butyric acid in cultured bilona ghee nourishes colonocytes and awakens digestive fire (Agni).',
                'steps' => [
                    'Scoop 1/2 tsp room-temperature Pure Desi A2 Ghee into a clean spoon.',
                    'Consume on an empty stomach, followed by 150ml lukewarm water.',
                    'Wait 20 minutes before breakfast for optimal absorption.',
                ],
            ],
        ];

        foreach ($recipes as $recipe) {
            Recipe::create($recipe);
        }
    }
}
