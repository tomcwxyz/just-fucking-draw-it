import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]

async def main():
    html = (ROOT / 'dist' / 'index.html').read_text()
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox'])
        page = await browser.new_page(viewport={"width": 1440, "height": 1000})
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        await page.set_content(html, wait_until='load')
        await page.wait_for_timeout(350)
        assert await page.locator('.template-card').count() == 17, await page.locator('body').inner_text()
        await page.locator('.template-card').first.click()
        await page.wait_for_selector('.canvas-wrap svg')
        fields = page.locator('[data-edit-layer-field]')
        assert await fields.count() >= 1
        area = fields.first
        await area.fill('A TEST CARTOON')
        await page.wait_for_timeout(100)
        assert 'A TEST CARTOON' in await page.locator('.canvas-wrap > svg').text_content()
        await page.locator('[data-mode="arrange"]').click()
        await page.wait_for_selector('[data-add-semantic]')
        before = await page.locator('.canvas-wrap [data-layer-id]').count()
        await page.locator('[data-add-semantic="figure"]').click()
        after = await page.locator('.canvas-wrap [data-layer-id]').count()
        assert after >= before + 1
        # Parametric person controls should be contextual, not generic transforms only.
        assert await page.locator('[data-semantic-field="expression"]').count() >= 1
        assert await page.locator('[data-semantic-field="hair"]').count() >= 1
        assert not errors, errors
        await page.screenshot(path=str(ROOT / 'tests' / 'smoke.png'), full_page=True)
        await browser.close()

asyncio.run(main())