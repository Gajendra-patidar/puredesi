<?php

namespace App\Services;

class WhatsAppTemplateValidator
{
    public const ALLOWED_CATEGORIES = ['marketing', 'utility', 'authentication'];

    /**
     * Validate a template definition and its ordered body variables.
     *
     * @param  array<int, string|int|float>  $bodyParams
     * @return array{valid: bool, errors: array<int, string>}
     */
    public function validate(
        string $templateName,
        string $language,
        string $category,
        array $bodyParams = [],
        ?int $expectedVariableCount = null,
    ): array {
        $errors = [];
        $name = trim($templateName);
        $lang = trim($language);
        $cat = strtolower(trim($category));

        if ($name === '') {
            $errors[] = 'Template name is required.';
        } elseif (! preg_match('/^[a-z0-9_]{1,512}$/', $name)) {
            $errors[] = 'Meta template names must contain only lowercase letters, numbers, and underscores.';
        }

        if ($lang === '') {
            $errors[] = 'Template language code is required (e.g. en, en_US, hi).';
        } elseif (! preg_match('/^[a-z]{2}(?:_[A-Z]{2})?$/', $lang)) {
            $errors[] = 'Template language must be a valid Meta locale code (e.g. en, en_US, hi).';
        }

        if (! in_array($cat, self::ALLOWED_CATEGORIES, true)) {
            $errors[] = 'Template category must be marketing, utility, or authentication.';
        }

        if ($expectedVariableCount !== null && count($bodyParams) !== $expectedVariableCount) {
            $errors[] = "Expected {$expectedVariableCount} template variable(s), got " . count($bodyParams) . '.';
        }

        foreach (array_values($bodyParams) as $idx => $val) {
            $str = trim((string) $val);
            if ($str === '') {
                $pos = $idx + 1;
                $errors[] = "Template variable {{{$pos}}} cannot be empty.";
            }
        }

        return [
            'valid' => count($errors) === 0,
            'errors' => $errors,
        ];
    }

    /**
     * Validate placeholder numbering in sample template copy ({{1}}..{{N}}).
     *
     * @return array{valid: bool, placeholders: array<int, int>, errors: array<int, string>}
     */
    public function validatePlaceholders(string $templateBody): array
    {
        preg_match_all('/\{\{(\d+)\}\}/', $templateBody, $matches);
        $numbers = array_map('intval', $matches[1] ?? []);
        sort($numbers);
        $unique = array_values(array_unique($numbers));
        $errors = [];

        foreach ($unique as $index => $num) {
            $expected = $index + 1;
            if ($num !== $expected) {
                $errors[] = "Dynamic placeholders must be sequential starting from {{1}} (expected {{{$expected}}}, found {{{$num}}}).";
                break;
            }
        }

        return [
            'valid' => count($errors) === 0,
            'placeholders' => $unique,
            'errors' => $errors,
        ];
    }
}
