<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Pure Desi Loyalty Reward Report</title>
<style>
  @page { margin: 12mm; }
  body { font-family: "DejaVu Sans", sans-serif; color: #1c1914; font-size: 9pt; }
  h1 { font-family: "DejaVu Serif", serif; color: #143d29; margin: 0 0 4px; font-size: 18pt; }
  .meta { color: #6e6659; font-size: 8.5pt; margin-bottom: 14px; }
  .kpi-table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  .kpi-table td {
    border: 1px solid #e4d8c1;
    background: #fbf7ee;
    padding: 8px 10px;
    width: 20%;
  }
  .kpi-label { font-size: 7.5pt; color: #6e6659; text-transform: uppercase; }
  .kpi-val { font-size: 13pt; font-weight: bold; color: #143d29; margin-top: 2px; }
  table.data { width: 100%; border-collapse: collapse; font-size: 8pt; }
  table.data th {
    background: #143d29;
    color: #fbf7ee;
    padding: 6px 6px;
    text-align: left;
  }
  table.data td {
    border-bottom: 1px solid #e4d8c1;
    padding: 5px 6px;
  }
  tr:nth-child(even) td { background: #fffdf8; }
</style>
</head>
<body>
  <h1>Pure Desi — Customer Loyalty Reward Report</h1>
  <div class="meta">Generated on {{ $generatedAt }} &bull; pure-desi.com</div>

  <table class="kpi-table">
    <tr>
      <td>
        <div class="kpi-label">Total Generated</div>
        <div class="kpi-val">{{ $stats['totalRewards'] ?? 0 }}</div>
      </td>
      <td>
        <div class="kpi-label">Active / Redeemed / Expired</div>
        <div class="kpi-val">{{ $stats['activeRewards'] ?? 0 }} / {{ $stats['redeemedRewards'] ?? 0 }} / {{ $stats['expiredRewards'] ?? 0 }}</div>
      </td>
      <td>
        <div class="kpi-label">Redemption Rate</div>
        <div class="kpi-val">{{ $stats['redemptionRate'] ?? 0 }}%</div>
      </td>
      <td>
        <div class="kpi-label">Total Discount Given</div>
        <div class="kpi-val">&#8377;{{ number_format((float)($stats['totalDiscountGiven'] ?? 0), 0) }}</div>
      </td>
      <td>
        <div class="kpi-label">Repeat Revenue</div>
        <div class="kpi-val">&#8377;{{ number_format((float)($stats['revenueFromRedemptions'] ?? 0), 0) }}</div>
      </td>
    </tr>
  </table>

  <table class="data">
    <thead>
      <tr>
        <th>Reward ID</th>
        <th>Coupon</th>
        <th>Customer</th>
        <th>Contact</th>
        <th>Orig Order</th>
        <th>Discount</th>
        <th>Min Order</th>
        <th>Issued</th>
        <th>Expiry</th>
        <th>Status</th>
        <th>Redeemed Order</th>
        <th>WhatsApp</th>
      </tr>
    </thead>
    <tbody>
      @foreach($rewards as $r)
      <tr>
        <td>{{ $r->reward_uid }}</td>
        <td><strong>{{ $r->coupon_code }}</strong></td>
        <td>{{ $r->customer_name }}</td>
        <td>{{ $r->customer_phone ?: $r->customer_email }}</td>
        <td>{{ $r->original_order_number }}</td>
        <td>&#8377;{{ number_format((float)$r->discount_amount, 0) }}</td>
        <td>&#8377;{{ number_format((float)$r->min_order_amount, 0) }}</td>
        <td>{{ $r->issued_at?->format('d M Y') }}</td>
        <td>{{ $r->expires_at?->format('d M Y') }}</td>
        <td>{{ strtoupper($r->effectiveStatus()) }}</td>
        <td>{{ $r->redeemed_order_number ?: '—' }}</td>
        <td>{{ strtoupper($r->whatsapp_status) }}</td>
      </tr>
      @endforeach
    </tbody>
  </table>
</body>
</html>
