
import { test, expect } from '@playwright/test';

test('LOGIN-001 - Login dan Semakan Lesen Maklumat Pemilik', async ({ page }) => {
  // ==========================================
  // TEST DATA
  // ==========================================
  const username = process.env.TEST_USERNAME;
  const password = process.env.TEST_PASSWORD;

  if (!username || !password) {
    throw new Error(
      'TEST_USERNAME atau TEST_PASSWORD belum ditetapkan.'
    );
  }

  // ==========================================
  // STEP 1: LOGIN
  // ==========================================
  await test.step('Login ke Portal JPJ', async () => {
    await page.goto('https://public-uat.jpj.gov.my/');

    await page
      .getByRole('button', {
        name: 'ID Pengenalan & KATA LALUAN',
      })
      .click();

    await page.getByLabel('ID Pengenalan').fill(username);
    await page.locator('#password').fill(password);

    await page
      .getByRole('button', { name: 'Log Masuk' })
      .click();

    // Expected Result: Pengguna berjaya log masuk
    await expect(
      page.getByText('Laman Utama', { exact: true })
    ).toBeVisible({ timeout: 15000 });
  });

  // ==========================================
  // STEP 2: PILIH PEMANDU
  // ==========================================
  await test.step('Pilih menu Pemandu', async () => {
    await page
      .getByText('Pemandu', { exact: true })
      .first()
      .click();

    // Expected Result: Menu Pemandu dipaparkan
    await expect(
      page.getByText('Lesen Memandu Saya', { exact: true })
    ).toBeVisible({ timeout: 15000 });

    await expect(
      page.getByText('Transaksi Umum Pemandu', { exact: true })
    ).toBeVisible();
  });

  // ==========================================
  // STEP 3: PILIH PERKHIDMATAN PELESENAN
  // ==========================================
  await test.step('Pilih Perkhidmatan Pelesenan', async () => {
    await page
      .getByText('Perkhidmatan Pelesenan', { exact: true })
      .first()
      .click();

    // Expected Result: Senarai perkhidmatan pelesenan dipaparkan
    await expect(
      page.getByText('Permohonan Lesen Memandu', { exact: true })
    ).toBeVisible({ timeout: 15000 });

    await expect(
      page.getByText('Pembaharuan Lesen Memandu', { exact: true })
    ).toBeVisible();

    await expect(
      page.locator('.service-card:has(img[alt="Semakan Lesen"])')
    ).toBeVisible();
  });

  // ==========================================
  // STEP 4: KLIK KAD SEMAKAN LESEN
  // ==========================================
  await test.step('Buka skrin Semakan Lesen', async () => {
    const semakanLesenCard = page.locator(
      '.service-card:has(img[alt="Semakan Lesen"])'
    );

    await expect(semakanLesenCard).toBeVisible({
      timeout: 15000,
    });

    // Dapatkan kedudukan kad
    const box = await semakanLesenCard.boundingBox();

    if (!box) {
      throw new Error(
        'Kad Semakan Lesen tidak mempunyai bounding box.'
      );
    }

    console.log('Card bounding box:', box);

    // Semak elemen yang berada pada titik tengah kad
    const hitTest = await page.evaluate(
      ({ x, y }) => {
        const element = document.elementFromPoint(x, y);

        return {
          tagName: element?.tagName,
          className:
            typeof element?.className === 'string'
              ? element.className
              : '',
          text: element?.textContent?.trim().slice(0, 100),
        };
      },
      {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      }
    );

    console.log('Element receiving click:', hitTest);

    // Cuba klik menggunakan koordinat mouse
    await page.mouse.click(
      box.x + box.width / 2,
      box.y + box.height / 2
    );

    // Tunggu aplikasi memproses tindakan
    await page.waitForTimeout(1500);

    // Expected Result: Skrin Semakan Lesen dipaparkan
    await expect(
      page.getByText('Maklumat Pemilik', { exact: true }).first()
    ).toBeVisible({ timeout: 15000 });
  });

  // ==========================================
  // STEP 5: SEMAK MAKLUMAT PEMILIK
  // ==========================================
  await test.step('Semak paparan Maklumat Pemilik', async () => {
    // Expected Result: Bahagian Maklumat Pemilik dipaparkan
    await expect(
      page.getByText('Maklumat Pemilik', { exact: true }).first()
    ).toBeVisible();

    const expectedFields = [
      'Nama',
      'ID Pengenalan',
      'E-mel',
      'Kategori ID',
      'Nombor Telefon',
      'Alamat',
      'Bandar',
      'Poskod',
      'Negeri',
      'Negara',
      'Jantina',
      'Tarikh Lahir',
      'Warganegara',
      'Sekatan Fizikal',
      'Hukuman Mahkamah',
      'Maklumat Penguatkuasaan',
    ];

    for (const field of expectedFields) {
      await expect(
        page.getByText(field, { exact: true }).first(),
        `Medan "${field}" sepatutnya dipaparkan`
      ).toBeVisible({ timeout: 10000 });
    }

    // Simpan screenshot selepas semakan
    await page.screenshot({
      path: 'test-results/semakan-lesen-maklumat-pemilik.png',
      fullPage: true,
    });
  });
});
