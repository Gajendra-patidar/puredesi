<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>New Contact Inquiry â€” Pure Desi</title>
</head>
<body style="margin:0;padding:0;background:#fbf7ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1d2a22;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;background:#fbf7ee;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:18px;border:1px solid #e4d8c1;overflow:hidden;">
                    <tr>
                        <td style="background:#5c111e;padding:20px 28px;color:#f6dfad;">
                            <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;font-weight:700;">Pure à¤¦à¥‡à¤¸à¥€ â€¢ Contact Form</div>
                            <h1 style="margin:6px 0 0;font-size:22px;color:#ffffff;">New Customer Inquiry</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 28px;">
                            <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
                                <tr>
                                    <td style="padding:8px 0;font-size:13px;color:#6e6659;width:130px;"><strong>Name:</strong></td>
                                    <td style="padding:8px 0;font-size:14px;color:#5c111e;font-weight:600;">{{ $inquiry->name }}</td>
                                </tr>
                                <tr>
                                    <td style="padding:8px 0;font-size:13px;color:#6e6659;"><strong>Email:</strong></td>
                                    <td style="padding:8px 0;font-size:14px;">
                                        <a href="mailto:{{ $inquiry->email }}" style="color:#c88a1e;text-decoration:none;font-weight:600;">{{ $inquiry->email }}</a>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding:8px 0;font-size:13px;color:#6e6659;"><strong>Topic:</strong></td>
                                    <td style="padding:8px 0;font-size:14px;color:#1d2a22;">{{ $inquiry->topic }}</td>
                                </tr>
                                <tr>
                                    <td style="padding:8px 0;font-size:13px;color:#6e6659;"><strong>Submitted:</strong></td>
                                    <td style="padding:8px 0;font-size:13px;color:#6e6659;">{{ $inquiry->created_at?->format('d M Y, h:i A') ?? now()->format('d M Y, h:i A') }}</td>
                                </tr>
                            </table>

                            <div style="margin-top:18px;padding:16px 18px;background:#fbf7ee;border-radius:12px;border:1px solid #e4d8c1;">
                                <div style="font-size:12px;text-transform:uppercase;letter-spacing:1px;color:#6e6659;font-weight:700;margin-bottom:8px;">Message</div>
                                <div style="font-size:14px;line-height:1.65;color:#1d2a22;white-space:pre-line;">{{ $inquiry->message }}</div>
                            </div>

                            <p style="margin:20px 0 0;font-size:12px;color:#6e6659;">
                                Tip: You can reply directly to this email to respond to {{ $inquiry->name }}.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
