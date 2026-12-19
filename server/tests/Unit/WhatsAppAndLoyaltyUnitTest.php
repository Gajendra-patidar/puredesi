<?php

namespace Tests\Unit;

use App\Models\WhatsAppSetting;
use App\Services\PhoneNumberService;
use App\Services\WhatsAppTemplateValidator;
use Tests\TestCase;

class WhatsAppAndLoyaltyUnitTest extends TestCase
{
    public function test_phone_number_normalization_and_validation(): void
    {
        $svc = new PhoneNumberService();

        $this->assertSame('919876543210', $svc->normalize('9876543210', '91'));
        $this->assertSame('919876543210', $svc->normalize('+91 98765-43210', '91'));
        $this->assertSame('919876543210', $svc->normalize('09876543210', '91'));
        $this->assertSame('14155552671', $svc->normalize('+1 415 555 2671', '91'));
        $this->assertTrue($svc->isValid('9876543210', '91'));
        $this->assertFalse($svc->isValid('12345', '91'));
    }

    public function test_whatsapp_template_and_placeholder_validation(): void
    {
        $validator = new WhatsAppTemplateValidator();

        $valid = $validator->validate('puredesi_loyalty_first_order', 'en', 'marketing', ['Aarav', 'https://pure-desi.com/my-rewards'], 2);
        $this->assertTrue($valid['valid']);

        $invalidName = $validator->validate('Invalid Template Name!', 'en', 'marketing', ['Aarav']);
        $this->assertFalse($invalidName['valid']);

        $invalidCategory = $validator->validate('valid_name', 'en', 'invalid_cat', ['Aarav']);
        $this->assertFalse($invalidCategory['valid']);

        $emptyParam = $validator->validate('valid_name', 'en', 'marketing', ['Aarav', '   '], 2);
        $this->assertFalse($emptyParam['valid']);

        $goodPlaceholders = $validator->validatePlaceholders('Hi {{1}}, your progress is {{2}}/5. Track: {{3}}');
        $this->assertTrue($goodPlaceholders['valid']);
        $this->assertSame([1, 2, 3], $goodPlaceholders['placeholders']);

        $gapPlaceholders = $validator->validatePlaceholders('Hi {{1}}, code {{3}}');
        $this->assertFalse($gapPlaceholders['valid']);
    }

    public function test_secret_masking(): void
    {
        $this->assertSame('', WhatsAppSetting::maskSecret(''));
        $this->assertSame('••••••••', WhatsAppSetting::maskSecret('12345678'));
        $masked = WhatsAppSetting::maskSecret('EAAGm0PX4ZCpsBA1234567890WXYZ');
        $this->assertStringStartsWith('EAAG', $masked);
        $this->assertStringEndsWith('WXYZ', $masked);
        $this->assertStringNotContainsString('PX4ZCpsBA', $masked);
    }
}
