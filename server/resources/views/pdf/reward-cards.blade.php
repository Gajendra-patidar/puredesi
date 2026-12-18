<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Pure Desi Loyalty Reward Cards</title>
<style>
  @page {
    margin: {{ $singleSheet ? '8mm' : '10mm' }};
  }
  * {
    box-sizing: border-box;
  }
  body {
    margin: 0;
    padding: 0;
    font-family: "DejaVu Sans", sans-serif;
    color: #1c1914;
    background: #ffffff;
  }
  .serif {
    font-family: "DejaVu Serif", serif;
  }
  .sheet-header {
    font-size: 10px;
    color: #6e6659;
    margin-bottom: 8px;
    border-bottom: 1px solid #e4d8c1;
    padding-bottom: 4px;
  }
  .card-pair-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    margin-bottom: 10mm;
    page-break-inside: avoid;
  }
  .card-slot {
    width: 50%;
    vertical-align: top;
    text-align: center;
    padding: 2mm;
  }
  .bleed-box {
    position: relative;
    display: inline-block;
    width: {{ (float)($design['cardWidthMm'] ?? 90) + ($printReady ? 2 * (float)($design['bleedMm'] ?? 3) : 0) }}mm;
    height: {{ (float)($design['cardHeightMm'] ?? 54) + ($printReady ? 2 * (float)($design['bleedMm'] ?? 3) : 0) }}mm;
    background: {{ $design['backgroundColor'] ?? '#fbf7ee' }};
    border: 0.4pt solid #d8cbb1;
    overflow: hidden;
  }
  .trim-area {
    position: absolute;
    top: {{ $printReady ? (float)($design['bleedMm'] ?? 3) : 0 }}mm;
    left: {{ $printReady ? (float)($design['bleedMm'] ?? 3) : 0 }}mm;
    width: {{ (float)($design['cardWidthMm'] ?? 90) }}mm;
    height: {{ (float)($design['cardHeightMm'] ?? 54) }}mm;
    border: {{ $printReady && ($design['showCropMarks'] ?? true) ? '0.4pt dashed rgba(176,115,20,0.45)' : 'none' }};
  }
  .safe-frame {
    margin: 3.5mm;
    height: {{ (float)($design['cardHeightMm'] ?? 54) - 7 }}mm;
    border: 1pt solid {{ $design['accentColor'] ?? '#c88a1e' }};
    padding: 3mm 3.5mm;
    position: relative;
  }
  .corner-dot {
    width: 4px;
    height: 4px;
    background: {{ $design['accentColor'] ?? '#c88a1e' }};
  }
  .brand-title {
    font-family: "DejaVu Serif", serif;
    font-size: 13pt;
    font-weight: bold;
    letter-spacing: 2.2px;
    color: {{ $design['primaryColor'] ?? '#143d29' }};
    margin: 0;
  }
  .subtitle {
    font-size: 6.8pt;
    color: #b07314;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    font-weight: bold;
    margin-top: 1px;
  }
  .offer-pill {
    display: inline-block;
    background: {{ $design['primaryColor'] ?? '#143d29' }};
    color: #f6dfad;
    font-size: 15pt;
    font-weight: bold;
    padding: 2.5px 10px;
    border-radius: 4px;
    margin: 4px 0 3px;
  }
  .thank-you {
    font-size: 7.2pt;
    color: #433d33;
    margin: 2px 0 5px;
  }
  .code-box {
    background: #ffffff;
    border: 1pt dashed {{ $design['accentColor'] ?? '#c88a1e' }};
    padding: 3px 6px;
    border-radius: 3px;
    display: inline-block;
  }
  .code-label {
    font-size: 6pt;
    color: #6e6659;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .code-value {
    font-size: 11pt;
    font-weight: bold;
    color: {{ $design['primaryColor'] ?? '#143d29' }};
    letter-spacing: 1.4px;
  }
  .qr-img {
    width: 21mm;
    height: 21mm;
    border: 0.6pt solid #e4d8c1;
    padding: 1mm;
    background: #ffffff;
  }
  .scan-caption {
    font-size: 6pt;
    color: {{ $design['primaryColor'] ?? '#143d29' }};
    font-weight: bold;
    margin-top: 2px;
  }
  .back-title {
    font-family: "DejaVu Serif", serif;
    font-size: 10.5pt;
    font-weight: bold;
    color: {{ $design['primaryColor'] ?? '#143d29' }};
    border-bottom: 0.7pt solid {{ $design['accentColor'] ?? '#c88a1e' }};
    padding-bottom: 2.5px;
    margin-bottom: 4px;
    text-align: left;
  }
  .rules-list {
    margin: 0;
    padding-left: 11px;
    text-align: left;
    font-size: 6.7pt;
    line-height: 1.45;
    color: #433d33;
  }
  .back-footer {
    position: absolute;
    left: 3.5mm;
    right: 3.5mm;
    bottom: 2.5mm;
    border-top: 0.5pt solid #e4d8c1;
    padding-top: 2.5px;
    font-size: 6.5pt;
    color: {{ $design['primaryColor'] ?? '#143d29' }};
  }
  .crop-mark {
    position: absolute;
    background: #1c1914;
  }
  .cm-tl-h { top: 3mm; left: 0; width: 2.2mm; height: 0.25mm; }
  .cm-tl-v { top: 0; left: 3mm; width: 0.25mm; height: 2.2mm; }
  .cm-tr-h { top: 3mm; right: 0; width: 2.2mm; height: 0.25mm; }
  .cm-tr-v { top: 0; right: 3mm; width: 0.25mm; height: 2.2mm; }
  .cm-bl-h { bottom: 3mm; left: 0; width: 2.2mm; height: 0.25mm; }
  .cm-bl-v { bottom: 0; left: 3mm; width: 0.25mm; height: 2.2mm; }
  .cm-br-h { bottom: 3mm; right: 0; width: 2.2mm; height: 0.25mm; }
  .cm-br-v { bottom: 0; right: 3mm; width: 0.25mm; height: 2.2mm; }
</style>
</head>
<body>
  <div class="sheet-header">
    <strong>PURE DESI</strong> &bull; Print-Ready Loyalty Reward Cards ({{ $cards->count() }} {{ $cards->count() === 1 ? 'card' : 'cards' }})
    &bull; Trim: {{ $design['cardWidthMm'] ?? 90 }}mm &times; {{ $design['cardHeightMm'] ?? 54 }}mm
    @if($printReady) &bull; Bleed: {{ $design['bleedMm'] ?? 3 }}mm @endif
  </div>

  @foreach($cards as $item)
    @php
      /** @var \App\Models\CustomerRewardCode $reward */
      $reward = $item['reward'];
    @endphp
    <table class="card-pair-table">
      <tr>
        {{-- CARD FRONT --}}
        <td class="card-slot">
          <div style="font-size: 7pt; color: #6e6659; margin-bottom: 2px;">FRONT &bull; {{ $reward->coupon_code }}</div>
          <div class="bleed-box">
            @if($printReady && ($design['showCropMarks'] ?? true))
              <div class="crop-mark cm-tl-h"></div><div class="crop-mark cm-tl-v"></div>
              <div class="crop-mark cm-tr-h"></div><div class="crop-mark cm-tr-v"></div>
              <div class="crop-mark cm-bl-h"></div><div class="crop-mark cm-bl-v"></div>
              <div class="crop-mark cm-br-h"></div><div class="crop-mark cm-br-v"></div>
            @endif
            <div class="trim-area">
              <div class="safe-frame">
                <table style="width: 100%; border-collapse: collapse; height: 100%;">
                  <tr>
                    <td style="vertical-align: top; text-align: left; width: 64%;">
                      <div class="brand-title">{{ $design['brandHeadline'] ?? 'PURE DESI' }}</div>
                      <div class="subtitle">{{ $design['frontSubtitle'] ?? 'A Little Gift for Your Next Order' }}</div>
                      <div class="offer-pill">&#8377;{{ $item['discountFormatted'] }} OFF</div>
                      <div class="thank-you">{{ $design['frontNote'] ?? 'Thank you for choosing Pure Desi' }}</div>
                      <div class="code-box">
                        <div class="code-label">Your Reward Code</div>
                        <div class="code-value">{{ $reward->coupon_code }}</div>
                      </div>
                    </td>
                    <td style="vertical-align: middle; text-align: center; width: 36%;">
                      <img class="qr-img" src="{{ $item['qrDataUri'] }}" alt="QR {{ $reward->coupon_code }}">
                      <div class="scan-caption">Scan QR to Shop Again</div>
                      <div style="font-size: 5.5pt; color: #6e6659; margin-top: 2px;">Valid till {{ $item['expiryFormatted'] }}</div>
                    </td>
                  </tr>
                </table>
              </div>
            </div>
          </div>
        </td>

        {{-- CARD BACK --}}
        <td class="card-slot">
          <div style="font-size: 7pt; color: #6e6659; margin-bottom: 2px;">BACK &bull; {{ $reward->coupon_code }}</div>
          <div class="bleed-box">
            @if($printReady && ($design['showCropMarks'] ?? true))
              <div class="crop-mark cm-tl-h"></div><div class="crop-mark cm-tl-v"></div>
              <div class="crop-mark cm-tr-h"></div><div class="crop-mark cm-tr-v"></div>
              <div class="crop-mark cm-bl-h"></div><div class="crop-mark cm-bl-v"></div>
              <div class="crop-mark cm-br-h"></div><div class="crop-mark cm-br-v"></div>
            @endif
            <div class="trim-area">
              <div class="safe-frame">
                <div class="back-title">How to Redeem Your &#8377;{{ $item['discountFormatted'] }} Reward</div>
                <ul class="rules-list">
                  <li>Minimum order value &#8377;{{ $item['minOrderFormatted'] }}</li>
                  <li>One-time use only on your next Pure Desi order</li>
                  <li>Valid for {{ $validityDays }} days (expires {{ $item['expiryFormatted'] }})</li>
                  @if(!$allowCombination)
                    <li>Cannot be combined with other coupon offers</li>
                  @endif
                  <li>Scan QR code to shop again or apply <strong>{{ $reward->coupon_code }}</strong> at checkout</li>
                </ul>
                <div class="back-footer">
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="text-align: left; font-weight: bold;">Website: {{ $design['websiteLabel'] ?? 'pure-desi.com' }}</td>
                      <td style="text-align: right; color: #b07314; font-weight: bold;">Vedic Bilona A2 Ghee</td>
                    </tr>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </td>
      </tr>
    </table>
  @endforeach
</body>
</html>
