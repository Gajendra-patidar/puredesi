<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { margin: 12px; }
    body {
      font-family: DejaVu Sans, sans-serif;
      background: #fbf7ee;
      color: #5c111e;
      margin: 0;
      padding: 0;
    }
    .card {
      border: 2px solid #c88a1e;
      border-radius: 14px;
      padding: 18px 20px;
      background: #fffdf8;
    }
    .eyebrow {
      font-size: 9px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: #b07314;
      font-weight: bold;
    }
    h1 {
      font-size: 18px;
      margin: 4px 0 6px;
      color: #5c111e;
    }
    p {
      font-size: 10px;
      line-height: 1.45;
      color: #433d33;
      margin: 0 0 8px;
    }
    .table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
    }
    .circles {
      margin: 10px 0;
    }
    .circle {
      display: inline-block;
      width: 24px;
      height: 24px;
      line-height: 24px;
      text-align: center;
      border-radius: 12px;
      font-size: 10px;
      font-weight: bold;
      margin-right: 6px;
    }
    .filled {
      background: #5c111e;
      color: #f6dfad;
      border: 1px solid #5c111e;
    }
    .empty {
      background: #f3ead8;
      color: #6e6659;
      border: 1px dashed #c88a1e;
    }
    .qr-box {
      text-align: center;
      border: 1px solid #e4d8c1;
      border-radius: 10px;
      padding: 8px;
      background: #fbf7ee;
    }
    .footer {
      margin-top: 8px;
      font-size: 8px;
      color: #6e6659;
    }
  </style>
</head>
<body>
  <div class="card">
    <table class="table">
      <tr>
        <td style="width: 64%; vertical-align: top; padding-right: 12px;">
          <div class="eyebrow">Pure Desi â€¢ Loyalty Rewards</div>
          <h1>Thank You, {{ $customerName }}!</h1>
          <p>
            Every Pure Desi Bilona Ghee jar brings your kitchen closer to our
            <strong>â‚¹{{ number_format($settings->reward_amount, 0) }} Loyalty Reward</strong>.
            Complete {{ $cycle->cycle_size }} eligible delivered orders to unlock your reward coupon!
          </p>
          <div class="circles">
            @for ($i = 1; $i <= $cycle->cycle_size; $i++)
              <span class="circle {{ $i <= $cycle->completed_orders_count ? 'filled' : 'empty' }}">{{ $i }}</span>
            @endfor
          </div>
          <p style="font-size: 9px; color: #5c111e;">
            <strong>Current Progress:</strong> {{ $cycle->completed_orders_count }}/{{ $cycle->cycle_size }} Orders (Cycle #{{ $cycle->cycle_number }})
          </p>
          <div class="footer">
            Scan the QR code to verify your account &amp; track your My Rewards progress.<br />
            Pure Desi â€” Asli Swad, Apno Ke Naam â€¢ https://pure-desi.com
          </div>
        </td>
        <td style="width: 36%; vertical-align: middle;">
          <div class="qr-box">
            <img src="{{ $qrDataUri }}" alt="My Rewards QR" style="width: 110px; height: 110px;" />
            <div style="font-size: 8px; font-weight: bold; color: #5c111e; margin-top: 4px;">
              Scan for My Rewards
            </div>
          </div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>
