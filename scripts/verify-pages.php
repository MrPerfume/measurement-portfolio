<?php

declare(strict_types=1);

$root = dirname(__DIR__);
$dist = $root.'/.pages-dist';
$indexPath = $dist.'/index.html';

function assertPage(bool $condition, string $message): void
{
    if (! $condition) {
        throw new RuntimeException($message);
    }
}

$index = file_get_contents($indexPath);
assertPage($index !== false, 'Missing generated index.html.');
assertPage(! str_contains($index, '__DEMO_DATA__'), 'Demo-data placeholder was not replaced.');
assertPage(str_contains($index, "connect-src 'none'"), 'The page must keep network connections disabled.');
assertPage(str_contains($index, "form-action 'none'"), 'The page must keep form submissions disabled.');
assertPage(str_contains($index, '纯静态合成演示'), 'The top-bar boundary badge is missing.');
assertPage(! str_contains($index, 'Next role'), 'Resume-style closing copy must not appear.');
assertPage(! preg_match('/<script(?![^>]*\bsrc=)[^>]*>/i', $index), 'Inline scripts are not allowed.');
assertPage(! preg_match('/<(select|datalist|details)\b/i', $index), 'Bare native <select>, <datalist>, or <details> is forbidden.');
assertPage(str_contains($index, 'id="boundary-dialog"'), 'Boundary explanation dialog is missing.');

$demoData = json_decode(
    (string) file_get_contents($root.'/site/data/demo.json'),
    true,
    512,
    JSON_THROW_ON_ERROR,
);
assertPage(($demoData['meta']['prototype'] ?? null) === '静态交互原型', 'Demo metadata is invalid.');
assertPage(count($demoData['roles'] ?? []) === 3, 'The demo must expose exactly three role views.');
$expectedScenarios = ['weekly', 'intake', 'lab', 'returns', 'certificate', 'audit', 'triage', 'baseline'];
$scenarioIds = array_column($demoData['scenarios'] ?? [], 'id');
assertPage($scenarioIds === $expectedScenarios, 'The eight named scenario contracts must be present.');

$views = (string) file_get_contents($dist.'/views.mjs');
foreach ($scenarioIds as $scenarioId) {
    assertPage(str_contains($views, $scenarioId.': render'), "Missing renderer for {$scenarioId}.");
    assertPage(str_contains($index, 'data-scenario="'.$scenarioId.'"'), "Missing entry for {$scenarioId}.");
}
assertPage(($demoData['meta']['referenceDate'] ?? '') === substr($demoData['meta']['referenceAt'] ?? '', 0, 10), 'Demo date must match its fixed reference time.');

// Warm-paper industrial palette and zero bare native controls in runtime JS modules
$styles = (string) file_get_contents($dist.'/styles.css');
assertPage(str_contains($styles, '--paper: #faf9f7;'), 'Warm-paper background token is missing.');
assertPage(str_contains($styles, '--amber: #d97706;'), 'Warm-amber accent token is missing.');
assertPage(str_contains($styles, 'prefers-reduced-motion: reduce'), 'Reduced-motion safeguard is missing.');
assertPage(str_contains($styles, 'tabular-nums'), 'Tabular numeric typography rule is missing.');
assertPage(! str_contains($styles, 'break-all'), 'break-all must not be used on Chinese/general UI styles.');

$modules = [
    'app.mjs',
    'state.mjs',
    'views.mjs',
    'select-control.mjs',
    'guidance.mjs',
    'feedback.mjs',
    'domain/common.mjs',
    'domain/physical.mjs',
    'domain/weekly.mjs',
    'domain/certificates.mjs',
    'domain/triage.mjs',
    'domain/baseline.mjs',
];
foreach ($modules as $module) {
    $source = (string) file_get_contents($dist.'/'.$module);
    assertPage(! preg_match('/<(select|datalist|details)\b/i', $source), "Bare native control found in {$module}.");
    assertPage(! preg_match('/\bwindow\.(alert|confirm|prompt)\s*\(/i', $source), "Native browser dialog found in {$module}.");
}

$document = new DOMDocument();
$previous = libxml_use_internal_errors(true);
$loaded = $document->loadHTML($index, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
libxml_clear_errors();
libxml_use_internal_errors($previous);
assertPage($loaded, 'Generated HTML could not be parsed.');

$xpath = new DOMXPath($document);
foreach (['top', 'cases', 'demo', 'evidence', 'boundary', 'notice-region'] as $landmark) {
    assertPage($xpath->query('//*[@id="'.$landmark.'"]')->length === 1, "Landmark #{$landmark} is missing or duplicated.");
}
assertPage($xpath->query('//article[contains(@class, "arch-card")]')->length === 4, 'Exactly four architecture trade-off cards are required.');
assertPage($xpath->query('//a[@class="case-screenshot"]/img')->length === 3, 'Three interactive-prototype case screenshots are required.');
assertPage($xpath->query('//figure[contains(@class, "gallery-featured") or ancestor::*[@class="gallery"]]')->length === 6, 'The gallery must show exactly six backend screenshots.');

foreach ($xpath->query('//*[@src or @href]') as $node) {
    foreach (['src', 'href'] as $attribute) {
        if (! $node->hasAttribute($attribute)) {
            continue;
        }

        $reference = trim($node->getAttribute($attribute));

        if ($reference === '' || str_starts_with($reference, '#') || preg_match('#^https?://#i', $reference)) {
            continue;
        }

        $path = parse_url($reference, PHP_URL_PATH);
        assertPage(is_string($path) && is_file($dist.'/'.ltrim($path, '/')), "Broken local asset reference: {$reference}");
    }
}

foreach (range(1, 6) as $number) {
    $matches = glob(sprintf('%s/assets/screenshots/%02d-*.png', $dist, $number)) ?: [];
    assertPage(count($matches) === 1, sprintf('Screenshot %02d is missing or ambiguous.', $number));
    $size = getimagesize($matches[0]);
    assertPage($size !== false && $size[0] === 1600 && $size[1] === 900, sprintf('Unexpected screenshot dimensions for %02d: expected 1600x900.', $number));
}

foreach (['01-weekly.png', '02-returns.png', '03-review.png'] as $case) {
    $path = 'assets/cases/'.$case;
    $size = getimagesize($dist.'/'.$path);
    assertPage($size !== false && $size[0] === 1440 && $size[1] === 1000, "Unexpected case image dimensions: {$case}");
    assertPage($xpath->query('//img[@src="'.$path.'" and contains(@alt,"交互原型")]')->length === 1, "Missing image source label for {$case}.");
}

preg_match('/src="app\.mjs\?v=([a-f0-9]{16})"/', $index, $versionMatch);
assertPage(isset($versionMatch[1]), 'Entry module needs a content version.');
$version = $versionMatch[1];
assertPage(str_contains($index, 'href="styles.css?v='.$version.'"'), 'Styles must use the same content version.');
foreach ($modules as $module) {
    $source = file_get_contents($dist.'/'.$module);
    assertPage($source !== false, "Missing module {$module}.");
    preg_match_all('/from\s+[\'"](\.[^\'"]+)[\'"]/', $source, $imports);
    foreach ($imports[1] as $import) {
        assertPage(parse_url($import, PHP_URL_QUERY) === 'v='.$version, "Unversioned dependency in {$module}.");
        assertPage(is_file(dirname($dist.'/'.$module).'/'.parse_url($import, PHP_URL_PATH)), "Broken module import in {$module}.");
    }
}

echo 'OK: generated Pages artifact, 8-scenario contract, warm-paper UI guards, and asset dimensions are valid'.PHP_EOL;
