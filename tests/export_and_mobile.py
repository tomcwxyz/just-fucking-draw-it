import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]

async def run_desktop(p):
    html=(ROOT/'dist/index.html').read_text()
    browser=await p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page=await browser.new_page(viewport={'width':1440,'height':1000}, accept_downloads=True)
    errors=[]
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    await page.set_content(html, wait_until='load')
    await page.wait_for_timeout(250)
    await page.screenshot(path=str(ROOT/'tests/home.png'), full_page=True)
    await page.locator('.template-card', has_text='The Procurement').click()
    await page.wait_for_timeout(100)
    async with page.expect_download() as info:
        await page.locator('[data-download-png]').first.click()
    download=await info.value
    path=ROOT/'tests/export-test.png'
    await download.save_as(str(path))
    assert path.exists() and path.stat().st_size > 10_000
    assert not errors, errors
    await browser.close()

async def run_mobile(p):
    html=(ROOT/'dist/index.html').read_text()
    browser=await p.chromium.launch(headless=True, executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page=await browser.new_page(viewport={'width':390,'height':844})
    errors=[]
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    await page.set_content(html, wait_until='load')
    await page.wait_for_timeout(250)
    await page.locator('.template-card').first.click()
    await page.wait_for_timeout(100)
    assert await page.locator('.mobile-dock').is_visible()
    await page.locator('[data-mobile-mode="arrange"]').click()
    await page.locator('[data-mobile-sheet="assets"]').click()
    assert await page.locator('.mobile-sheet [data-add-semantic]').count() > 0
    await page.screenshot(path=str(ROOT/'tests/mobile.png'), full_page=True)
    assert not errors, errors
    await browser.close()

async def main():
    async with async_playwright() as p:
        await run_desktop(p)
        await run_mobile(p)

asyncio.run(main())