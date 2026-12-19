<?php

namespace App\Services;

use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QRGdImagePNG;
use chillerlan\QRCode\Output\QRMarkupSVG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;

class RewardQrCodeService
{
    public function buildRewardsUrl(?string $qrToken = null): string
    {
        $base = rtrim((string) config('puredesi.client_url', config('app.url', 'https://pure-desi.com')), '/');
        if ($qrToken) {
            return $base . '/my-rewards?qr=' . urlencode($qrToken);
        }

        return $base . '/my-rewards';
    }

    public function generateSvg(string $url): string
    {
        $options = new QROptions([
            'outputInterface' => QRMarkupSVG::class,
            'eccLevel' => EccLevel::M,
            'addQuietzone' => true,
            'outputBase64' => false,
            'svgAddXmlHeader' => false,
        ]);

        return (new QRCode($options))->render($url);
    }

    public function generateDataUri(string $url): string
    {
        $options = new QROptions([
            'outputInterface' => QRGdImagePNG::class,
            'eccLevel' => EccLevel::M,
            'scale' => 6,
            'outputBase64' => true,
        ]);

        return (new QRCode($options))->render($url);
    }
}
