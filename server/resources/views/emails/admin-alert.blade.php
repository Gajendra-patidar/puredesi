<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>{{ $headline }}</title>
</head>
<body style="margin:0;padding:0;background:#fbf7ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1d2a22;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;background:#fbf7ee;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:18px;border:1px solid #e4d8c1;overflow:hidden;">
                    <tr>
                        <td style="background:#5c111e;padding:20px 28px;color:#f6dfad;">
                            <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:700;">Pure à¤¦à¥‡à¤¸à¥€ â€¢ Admin Alert</div>
                            <h1 style="margin:6px 0 0;font-size:21px;color:#ffffff;">{{ $headline }}</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 28px;">
                            <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                                @foreach($details as $label => $value)
                                    <tr>
                                        <td style="padding:7px 0;font-size:13px;color:#6e6659;width:140px;vertical-align:top;"><strong>{{ $label }}:</strong></td>
                                        <td style="padding:7px 0;font-size:14px;color:#5c111e;">{{ $value }}</td>
                                    </tr>
                                @endforeach
                            </table>

                            @if(!empty($bodyText))
                                <div style="margin-top:16px;padding:14px 16px;background:#fbf7ee;border-radius:12px;border:1px solid #e4d8c1;">
                                    <div style="font-size:14px;line-height:1.6;color:#1d2a22;white-space:pre-line;">{{ $bodyText }}</div>
                                </div>
                            @endif

                            @if(!empty($actionUrl))
                                <div style="margin-top:20px;">
                                    <a href="{{ $actionUrl }}" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#5c111e;color:#f6dfad;text-decoration:none;font-weight:700;font-size:13px;">
                                        Open Admin Panel
                                    </a>
                                </div>
                            @endif
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
