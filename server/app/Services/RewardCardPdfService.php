<?php

namespace App\Services;

use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Collection;

class RewardCardPdfService
{
    public function __construct(
        private readonly RewardQrCodeService $qrService,
    ) {}

    public function generateSingleCardPdf(CustomerRewardCode $reward, bool $printReady = true): string
    {
        return $this->generateBulkCardsPdf(collect([$reward]), $printReady, singleSheet: ! $printReady);
    }

    /**
     * Generate a print-ready PDF containing front and back reward card layouts (with bleed & crop marks).
     *
     * @param  Collection<int, CustomerRewardCode>  $rewards
     */
    public function generateBulkCardsPdf(Collection $rewards, bool $printReady = true, bool $singleSheet = false): string
    {
        $settings = LoyaltyRewardSetting::getOrCreateDefault();
        $design = array_merge(
            LoyaltyRewardSetting::defaultPayload()['card_design_config'],
            $settings->card_design_config ?? []
        );

        $cards = $rewards->map(function (CustomerRewardCode $reward): array {
            return [
                'reward' => $reward,
                'qrDataUri' => $this->qrService->getPngDataUri($reward),
                'landingHost' => parse_url($reward->getRewardLandingUrl(), PHP_URL_HOST) ?: 'pure-desi.com',
                'expiryFormatted' => $reward->expires_at?->format('d M Y') ?? '90 Days',
                'discountFormatted' => number_format((float) $reward->discount_amount, 0),
                'minOrderFormatted' => number_format((float) $reward->min_order_amount, 0),
            ];
        })->values();

        $html = view('pdf.reward-cards', [
            'cards' => $cards,
            'design' => $design,
            'printReady' => $printReady,
            'singleSheet' => $singleSheet,
            'allowCombination' => (bool) $settings->allow_coupon_combination,
            'validityDays' => (int) $settings->validity_days,
        ])->render();

        $pdf = Pdf::loadHTML($html);
        if ($singleSheet && $cards->count() === 1) {
            // Custom card-friendly landscape sheet (Front + Back side-by-side on A5)
            $pdf->setPaper('a5', 'landscape');
        } else {
            $pdf->setPaper('a4', 'portrait');
        }

        return $pdf->output();
    }

    /**
     * Generate Admin Loyalty Rewards Report PDF.
     *
     * @param  array<string, mixed>  $stats
     * @param  Collection<int, CustomerRewardCode>  $rewards
     */
    public function generateReportPdf(array $stats, Collection $rewards): string
    {
        $html = view('pdf.reward-report', [
            'stats' => $stats,
            'rewards' => $rewards,
            'generatedAt' => now()->format('d M Y, h:i A'),
        ])->render();

        return Pdf::loadHTML($html)->setPaper('a4', 'landscape')->output();
    }
}
