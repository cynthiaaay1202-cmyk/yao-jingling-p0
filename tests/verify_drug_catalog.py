"""Run against the prototype with Python Playwright: verify_drug_catalog.py BASE_URL."""
import sys

from playwright.sync_api import sync_playwright


ROWS = [
    ("络活喜", "NORVASC", 5, "H10950224"),
    ("络活喜", "NORVASC", 10, "H20093660"),
    ("立普妥", "LIPITOR", 10, "H20051407"),
    ("立普妥", "LIPITOR", 20, "H20051408"),
    ("立普妥", "LIPITOR", 40, "H20051409"),
    ("西乐葆", "CELEBREX", 200, "HJ20140106"),
    ("思尔明", "NICERGOLINE TABLETS", 10, "H20054470"),
    ("耐较咛", "NITROSTAT", .6, "HJ20171217"),
    ("乐瑞卡", "LYRICA", 75, "HJ20150620"),
    ("乐瑞卡", "LYRICA", 150, "HJ20150623"),
    ("可多华", "CARDURA XL", 4, "HJ20170175"),
    ("左洛复", "ZOLOFT", 50, "H10980141"),
    ("左洛复", "ZOLOFT", 100, "H20204012"),
    ("怡诺思", "EFEXOR XR", 75, "HJ20160382"),
    ("怡诺思", "EFEXOR XR", 150, "HJ20160385"),
    ("卓乐定", "ZELDOX", 20, "HJ20160410"),
    ("卓乐定", "ZELDOX", 40, "HJ20160411"),
    ("利加隆", "LEGALON", 140, "HJ20181067"),
]


def verify(base_url, channel):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            channel=channel, args=["--use-fake-device-for-media-stream"]
        )
        page = browser.new_page(viewport={"width": 430, "height": 900}, device_scale_factor=2)
        page.goto(base_url + "box-samples.html")
        samples = page.locator(".source-sample")
        assert samples.count() == 11
        shots = [
            (el.locator("p").last.inner_text().split()[-1], el.screenshot())
            for el in samples.all()
        ]
        # Keep the valid name and approval, but contradict the specification.
        conflict = samples.filter(has_text="可多华")
        conflict.locator("p").first.evaluate("(el) => el.textContent = '8 mg'")
        shots.append((None, conflict.screenshot()))
        parts = samples.filter(has_text="乐瑞卡")
        parts.locator("p").last.evaluate("(el) => el.style.visibility = 'hidden'")
        front_photo = parts.screenshot()
        parts.locator("p").last.evaluate("(el) => el.style.visibility = 'visible'")
        for text in parts.locator("h2, span, p").all()[:-1]:
            text.evaluate("(el) => el.style.visibility = 'hidden'")
        side_photo = parts.screenshot()
        parts.locator("p").last.evaluate("(el) => el.textContent = '国药准字 HJ20150623'")
        wrong_side_photo = parts.screenshot()
        page.goto(base_url)
        assert page.locator('meta[name="app-version"]').get_attribute("content") == "0.7.0"
        page.evaluate(r"""rows => {
          const match = (text) => DrugCatalog.inspect(text).match;
          const assert = (test, msg) => { if (!test) throw new Error(msg); };
          for (const [zh, en, mg, id] of rows) {
            const spec = `${mg} mg`;
            const approval = `国药准字 ${id}`;
            for (const name of [zh, en]) {
              assert(match(`${name}\n${spec}\n${approval}`)?.approval === id, id);
            }
            for (const raw of [
              `${zh}\n${spec}`, `${zh}\n${approval}`, `${spec}\n${approval}`,
              `${zh}\n${mg + 1} mg\n${approval}`, `无关药片\n${spec}\n${approval}`,
              `${zh}\n${spec}\n国药准字 H00000000`,
              `${zh}\n${spec}\n${mg + 1} mg\n${approval}`,
              `${zh}\n${spec}\n${approval}\n国药准字 H00000000`,
            ]) {
              assert(!match(raw), raw);
            }
          }
          assert(match('NITROSTAT\n600 µg\nHJ20171217')?.approval === 'HJ20171217', 'µg');
          assert(match('CELEBREX\n0.2 g\nHJ20140106')?.approval === 'HJ20140106', 'g');
          assert(!match('CELEBREX\n02 g\nHJ20140106'), 'missing decimal');
          const { inspect, matchOtherSide } = DrugCatalog;
          const front = inspect('LYRICA\n75 mg').front;
          assert(front && !inspect('LYRICA\n75 mg').match, 'front only');
          assert(matchOtherSide(front, inspect('国药准字 HJ20150620'))?.approval === 'HJ20150620', 'other side');
          for (const side of [
            'HJ20150620', '国药准字 HJ20150623', '国药准字 HJ20170175',
            '倍他乐克\n酒石酸美托洛尔片\n国药准字 HJ20150620',
            'CARDURA XL\n国药准字 HJ20150620', '150 mg\n国药准字 HJ20150620',
            '国药准字 HJ20150620\n国药准字 HJ20150623',
          ]) assert(!matchOtherSide(front, inspect(side)), side);
        }""", ROWS)
        print("Matcher: 38 positive and 145 negative cases")
        page.locator("#btn-scan-home").click()
        failures = []
        for approval, png in shots:
            page.locator("#scan-photo").set_input_files(
                {"name": "package.png", "mimeType": "image/png", "buffer": png}
            )
            page.wait_for_function(
                "['card','package'].includes(document.querySelector('.screen.is-active').dataset.screen)",
                timeout=35_000,
            )
            screen = page.locator(".screen.is-active")
            actual = screen.get_attribute("data-screen")
            try:
                if approval:
                    assert actual == "card", screen.inner_text()
                    assert approval in page.locator("#card-spec").inner_text()
                    assert page.locator("#leaflet-link").get_attribute("href").endswith(".pdf")
                    assert not page.locator("#dose-card").is_visible()
                else:
                    assert actual == "package"
                    assert "8 mg" in screen.inner_text()
                    assert not page.locator("#verified-info").is_visible()
                print("Album passed:", approval or "conflicting specification")
            except AssertionError as error:
                failures.append((approval, actual, screen.inner_text()))
                print("Album failed:", approval, error)
            screen.locator("#btn-scan-again" if actual == "card" else "#btn-package-retry").click()

        def scan_photo(png, target):
            page.locator("#scan-photo").set_input_files(
                {"name": "box.png", "mimeType": "image/png", "buffer": png}
            )
            page.locator(f'[data-screen="{target}"].is-active').wait_for(timeout=35_000)

        for side, expected in [(side_photo, "card"), (wrong_side_photo, "package")]:
            scan_photo(front_photo, "package")
            page.locator("#btn-package-other-side").click()
            assert "同一药盒" in page.locator("#scan-ask").inner_text()
            scan_photo(side, expected)
            if expected == "card":
                assert "HJ20150620" in page.locator("#card-spec").inner_text()
                page.locator("#btn-scan-again").click()
            else:
                assert not page.locator("#btn-package-other-side").is_visible()
                page.locator("#btn-package-retry").click()
        # Abandoning the supplement must invalidate the first image.
        scan_photo(front_photo, "package")
        page.locator("#btn-package-other-side").click()
        page.locator("#btn-back").click()
        page.locator("#btn-scan-home").click()
        scan_photo(side_photo, "package")
        assert not page.locator("#btn-package-other-side").is_visible()
        print("Split photos passed: matching, wrong strength, and cleared after leaving")
        browser.close()
        assert not failures, failures


if __name__ == "__main__":
    verify(sys.argv[1].rstrip("/") + "/", sys.argv[2] if len(sys.argv) > 2 else None)
