import asyncio
from pathlib import Path
from playwright.async_api import async_playwright, expect

SHOTS = Path("/tmp/browser/moneywise-modes/screenshots")
SHOTS.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=15_000)
URL = "http://localhost:8080/"

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1280, "height": 1800})
        page = await context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and print("CONSOLE ERROR:", m.text))
        try:
            await page.goto(URL, wait_until="domcontentloaded")
            welcome = page.get_by_role("dialog")
            await expect(welcome.get_by_role("heading", name="How would you like to start?", exact=True)).to_be_visible()
            await expect(welcome.get_by_role("button", name="Continue as Guest")).to_be_visible()
            await expect(welcome.get_by_role("button", name="Sign In with Email / Google")).to_be_visible()
            await page.screenshot(path=str(SHOTS / "1_welcome.png"))
            await page.keyboard.press("Escape")
            await expect(welcome).to_be_visible()
            print("PASS: first visit shows the mode choice and it cannot be dismissed")

            await welcome.get_by_role("button", name="Judge Demo / Mock Data").click()
            await expect(page.get_by_role("heading", name="Make your money go further.", exact=True)).to_be_visible()
            await expect(page.get_by_role("button", name="Edit Weekly allowance", exact=True)).to_be_visible()
            chip = page.get_by_role("button", name="Data mode: Mock Data. Switch mode", exact=True).filter(visible=True)
            await expect(chip).to_be_visible()
            await page.get_by_role("button", name="Add entry", exact=True).filter(visible=True).click()
            await page.get_by_label("Amount in rupees", exact=True).fill("25")
            await page.get_by_role("dialog").get_by_label("Note").fill("Mock only snack")
            await page.get_by_role("button", name="Save entry", exact=True).click()
            await expect(page.get_by_text("Mock only snack", exact=True)).to_be_visible()
            await page.screenshot(path=str(SHOTS / "2_mock.png"))
            assert await page.evaluate("localStorage.getItem('moneywise.browser-data.v1')") is None
            print("PASS: mock mode shows demo data and writes nothing to guest storage")

            await chip.click()
            await page.screenshot(path=str(SHOTS / "3_menu.png"))
            await page.get_by_role("menuitem", name="Guest").click()
            await expect(page.get_by_role("button", name="Data mode: Guest. Switch mode", exact=True).filter(visible=True)).to_be_visible()
            await expect(page.get_by_role("heading", name="A fresh start", exact=True)).to_be_visible()
            await expect(page.get_by_text("Mock only snack", exact=True)).to_have_count(0)
            await expect(page.get_by_role("button", name="Edit Weekly allowance", exact=True)).to_have_count(0)
            print("PASS: guest mode starts empty, without demo entries")

            await page.get_by_role("button", name="Add entry", exact=True).filter(visible=True).click()
            await page.get_by_label("Amount in rupees", exact=True).fill("40")
            await page.get_by_role("dialog").get_by_label("Note").fill("Guest lunch")
            await page.get_by_role("button", name="Save entry", exact=True).click()
            await expect(page.get_by_text("Guest lunch", exact=True)).to_be_visible()
            await page.reload(wait_until="domcontentloaded")
            await expect(page.get_by_text("Guest lunch", exact=True)).to_be_visible()
            await expect(page.get_by_role("button", name="Data mode: Guest. Switch mode", exact=True).filter(visible=True)).to_be_visible()
            saved = await page.evaluate("localStorage.getItem('moneywise.browser-data.v1')")
            assert "Guest lunch" in saved and "sample-" not in saved and "Mock only snack" not in saved, saved
            print("PASS: guest entry and mode survive a reload; guest storage holds no demo data")

            await page.get_by_role("button", name="Data mode: Guest. Switch mode", exact=True).filter(visible=True).click()
            await page.get_by_role("menuitem", name="Mock Data").click()
            await expect(page.get_by_role("button", name="Edit Weekly allowance", exact=True)).to_be_visible()
            await expect(page.get_by_text("Guest lunch", exact=True)).to_have_count(0)
            print("PASS: switching back to mock hides guest entries")

            await page.get_by_role("button", name="Data mode: Mock Data. Switch mode", exact=True).filter(visible=True).click()
            await page.get_by_role("menuitem", name="Sign in").click()
            auth = page.get_by_role("dialog")
            await expect(auth.get_by_role("heading", name="Sign in to your account", exact=True)).to_be_visible()
            await expect(auth.get_by_role("button", name="Continue with Google", exact=True)).to_be_visible()
            await auth.get_by_label("Email").fill("nobody-here@example.com")
            await auth.get_by_label("Password").fill("wrong-password-1")
            await auth.get_by_role("button", name="Sign in", exact=True).click()
            await expect(auth.get_by_role("alert")).to_contain_text("don’t match")
            await page.screenshot(path=str(SHOTS / "4_signin.png"))
            await auth.get_by_role("button", name="New here? Create an account", exact=True).click()
            await expect(auth.get_by_role("heading", name="Create your account", exact=True)).to_be_visible()
            await page.keyboard.press("Escape")
            await expect(page.get_by_role("dialog")).to_have_count(0)
            await expect(page.get_by_role("button", name="Edit Weekly allowance", exact=True)).to_be_visible()
            print("PASS: sign-in form opens from the switcher, rejects wrong details, and closes back to the app")

            for w, h in ((644, 594), (390, 844)):
                await page.set_viewport_size({"width": w, "height": h})
                mchip = page.get_by_role("button", name="Data mode: Mock Data. Switch mode", exact=True).filter(visible=True)
                await expect(mchip).to_have_count(1)
                assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"overflow at {w}"
                await page.screenshot(path=str(SHOTS / f"5_app_{w}.png"))
            await mchip.click()
            await expect(page.get_by_role("menuitem", name="Guest")).to_be_visible()
            await page.screenshot(path=str(SHOTS / "6_menu_390.png"))
            await page.keyboard.press("Escape")
            print("PASS: mode indicator visible once at 644px and 390px, no sideways scroll")

            phone = await browser.new_context(viewport={"width": 390, "height": 844})
            ppage = await phone.new_page()
            await ppage.goto(URL, wait_until="domcontentloaded")
            pdialog = ppage.get_by_role("dialog")
            await expect(pdialog.get_by_role("button", name="Judge Demo / Mock Data")).to_be_visible()
            box = await pdialog.bounding_box()
            assert box["x"] >= 0 and box["x"] + box["width"] <= 390 and box["y"] >= 0 and box["y"] + box["height"] <= 844, box
            await ppage.screenshot(path=str(SHOTS / "7_welcome_390.png"))
            await pdialog.get_by_role("button", name="Sign In with Email / Google").click()
            await expect(pdialog.get_by_role("button", name="Continue with Google", exact=True)).to_be_visible()
            box = await pdialog.bounding_box()
            assert box["x"] >= 0 and box["x"] + box["width"] <= 390 and box["y"] >= 0 and box["y"] + box["height"] <= 844, box
            await ppage.screenshot(path=str(SHOTS / "8_signin_390.png"))
            print("PASS: welcome and sign-in dialogs fit a 390px phone")
            assert not errors, errors
        except Exception:
            print("FAILED at", page.url)
            print(await page.locator("body").aria_snapshot())
            await page.screenshot(path=str(SHOTS / "failure.png"))
            raise
        await browser.close()

asyncio.run(main())
