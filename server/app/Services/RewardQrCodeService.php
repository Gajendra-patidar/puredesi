<?php

namespace App\Services;

use App\Models\CustomerRewardCode;
use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QRGdImagePNG;
use chillerlan\QRCode\Output\QRMarkupSVG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;

class RewardQrCodeService
{
    public function ensureQrGenerated(CustomerRewardCode $reward): string
    {
        $relativePath = "rewards/qr/{$reward->reward_uid}.svg";
        $fullPath = storage_path('app/' . $relativePath);

        if ($reward->qr_image_path && is_file(storage_path('app/' . $reward->qr_image_path))) {
            return $reward->qr_image_path;
        }

        try {
            File::ensureDirectoryExists(dirname($fullPath));
            $svg = $this->renderSvg($reward->getRewardLandingUrl());
            File::put($fullPath, $svg);

            if ($reward->qr_image_path !== $relativePath) {
                $reward->qr_image_path = $relativePath;
                $reward->save();
            }
        } catch (\Throwable $e) {
            Log::warning('Failed to persist reward QR SVG: ' . $e->getMessage(), [
                'reward_uid' => $reward->reward_uid,
            ]);
        }

        return $relativePath;
    }

    public function getSvgContent(CustomerRewardCode $reward): string
    {
        $path = $reward->qr_image_path ? storage_path('app/' . $reward->qr_image_path) : '';
        if ($path !== '' && is_file($path)) {
            return (string) File::get($path);
        }

        $this->ensureQrGenerated($reward);
        $path = storage_path('app/rewards/qr/' . $reward->reward_uid . '.svg');
        if (is_file($path)) {
            return (string) File::get($path);
        }

        return $this->renderSvg($reward->getRewardLandingUrl());
    }

    public function getPngDataUri(CustomerRewardCode $reward): string
    {
        $url = $reward->getRewardLandingUrl();

        if (extension_loaded('gd')) {
            try {
                $options = new QROptions([
                    'outputInterface' => QRGdImagePNG::class,
                    'eccLevel' => EccLevel::M,
                    'scale' => 8,
                    'quietzoneSize' => 2,
                    'outputBase64' => true,
                    'bgColor' => [251, 247, 238],
                    'imageTransparent' => false,
                ]);

                return (string) (new QRCode($options))->render($url);
            } catch (\Throwable $e) {
                Log::warning('QR PNG generation fallback to SVG: ' . $e->getMessage());
            }
        }

        $svg = $this->getSvgContent($reward);

        return 'data:image/svg+xml;base64,' . base64_encode($svg);
    }

    public function renderSvg(string $url): string
    {
        $options = new QROptions([
            'outputInterface' => QRMarkupSVG::class,
            'eccLevel' => EccLevel::M,
            'scale' => 6,
            'quietzoneSize' => 2,
            'outputBase64' => false,
            'svgAddXmlHeader' => true,
            'svgUseFillAttributes' => true,
            'drawLightModules' => false,
        ]);

        $svg = (string) (new QRCode($options))->render($url);

        // Apply Pure Desi deep green foreground for brand-consistent QR rendering
        return str_replace('fill="#000000"', 'fill="#143d29"', $svg);
    }
}
