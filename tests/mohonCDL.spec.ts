
import { test, expect, Locator } from '@playwright/test';

// ==========================================
// HELPER FUNCTION
// ==========================================

function parseDate(value: string): Date {
    const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    if (!match) {
        throw new Error(`Format tarikh tidak sah: ${value}`);
    }

    const [, day, month, year] = match;

    return new Date(Number(year), Number(month) - 1, Number(day));
}

function formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
}

function calculateCdlExpiryDate(
    applicationDate: Date,
    birthDate: Date,
    durationYears: number
): Date {
    const baseDate = new Date(applicationDate);
    baseDate.setFullYear(baseDate.getFullYear() + durationYears);

    const birthDay = birthDate.getDate();
    const birthMonth = birthDate.getMonth();

    let expiryDate = new Date(
        baseDate.getFullYear(),
        birthMonth,
        birthDay
    );

    if (expiryDate < baseDate) {
        expiryDate = new Date(
            baseDate.getFullYear() + 1,
            birthMonth,
            birthDay
        );
    }

    return expiryDate;
}

async function getFieldValue(locator: Locator): Promise<string> {
    return locator.evaluate((element) => {
        if (
            element instanceof HTMLInputElement ||
            element instanceof HTMLTextAreaElement ||
            element instanceof HTMLSelectElement
        ) {
            return element.value.trim();
        }

        return element.textContent?.trim() ?? '';
    });
}

// ==========================================
// TEST CASE
// ==========================================

test(
    'CDL-APPLICATION-001 - Permohonan Lesen CDL Pembayaran Melalui SPay Global',
    async ({ page }) => {

        // Had masa keseluruhan test: 120 saat
        test.setTimeout(120000);

        // ==========================================
        // TEST DATA
        // ==========================================

        const username = process.env.TEST_USERNAME;
        const password = process.env.TEST_PASSWORD;

        const expectedRevenueCode = '1201016';
        const expectedLicenseAmount = 60;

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

            await page.getByRole('button', {
                name: 'ID PENGGUNA & KATA LALUAN',
            }).click();

            await page.getByLabel('ID Pengenalan').fill(username);

            await page.locator('#password').fill(password);

            await page.getByRole('button', {
                name: 'Log Masuk',
            }).click();

            // Expected Result: Pengguna berjaya log masuk
            await expect(
                page.getByRole('link', {
                    name: 'Laman Utama',
                    exact: true,
                })
            ).toBeVisible();

        });

        // ==========================================
        // STEP 2: PILIH PEMANDU
        // ==========================================

        await test.step('Pilih menu Pemandu', async () => {

            await page.getByText('Pemandu', {
                exact: true,
            }).first().click();

            // Expected Result: Skrin Pemandu dipaparkan
            await expect(
                page.getByText('Lesen Memandu Saya', {
                    exact: true,
                })
            ).toBeVisible();

        });

        // ==========================================
        // STEP 3: PILIH PERKHIDMATAN PELESENAN
        // ==========================================

        await test.step('Pilih Perkhidmatan Pelesenan', async () => {

            const perkhidmatanPelesenan = page.getByRole('button', {
                name: /Perkhidmatan Pelesenan/,
            });

            await expect(perkhidmatanPelesenan).toBeVisible();
            await expect(perkhidmatanPelesenan).toBeEnabled();

            await perkhidmatanPelesenan.click();

            // Expected Result: Senarai perkhidmatan pelesenan dipaparkan
            await expect(
                page.getByText('Permohonan Lesen Memandu', {
                    exact: true,
                })
            ).toBeVisible();

            await expect(
                page.getByText('Pembaharuan Lesen Memandu', {
                    exact: true,
                })
            ).toBeVisible();

        });

        // ==========================================
        // STEP 4: BUKA PERMOHONAN LESEN MEMANDU
        // ==========================================

        await test.step('Buka skrin Permohonan Lesen Memandu', async () => {

            const permohonanLesenMemanduCard = page.locator(
                '.service-card:has(img[alt="Permohonan Lesen Memandu"])'
            );

            await expect(
                permohonanLesenMemanduCard
            ).toBeVisible();

            await permohonanLesenMemanduCard.click();

            // Expected Result: Skrin Permohonan Lesen Memandu dipaparkan
            await expect(
                page.getByText('Permohonan Lesen Memandu', {
                    exact: true,
                }).last()
            ).toBeVisible();

        });

        // ==========================================
        // STEP 5: PILIH JENIS LESEN
        // ==========================================

        await test.step('Pilih Jenis Lesen CDL', async () => {

            const jenisLesen = page.locator('select').nth(0);

            await expect(jenisLesen).toBeVisible();

            await jenisLesen.selectOption({
                label: 'Lesen Memandu Kompeten (CDL)',
            });

        });

        // ==========================================
        // STEP 6: PILIH TEMPOH DAN SEMAK MAKLUMAT LESEN
        // ==========================================

        await test.step('Semak Maklumat Lesen', async () => {

            const tempohDropdown = page.locator('select').nth(1);

            await expect(tempohDropdown).toBeVisible();

            await tempohDropdown.selectOption({
                label: '1 Tahun',
            });

            // Expected Result: Maklumat Pemohon dan Maklumat Lesen dipaparkan
            await expect(
                page.getByText('Maklumat Pemohon', {
                    exact: true,
                })
            ).toBeVisible();

            await expect(
                page.getByText('Maklumat Lesen', {
                    exact: true,
                })
            ).toBeVisible();

            // AMBIL TEMPOH DIPILIH
            const tempohDipilih = await tempohDropdown
                .locator('option:checked')
                .textContent();

            if (!tempohDipilih) {
                throw new Error('Tempoh lesen tidak dijumpai.');
            }

            const durationYears = Number(
                tempohDipilih.match(/\d+/)?.[0]
            );

            if (!durationYears) {
                throw new Error(
                    `Tempoh lesen tidak sah: ${tempohDipilih}`
                );
            }

            // AMBIL TARIKH PERMOHONAN
            // TODO: Gantikan dengan locator sebenar portal
            const tarikhMohonText = await getFieldValue(
                page.locator('YOUR_TARIKH_PERMOHONAN_LOCATOR')
            );

            if (!tarikhMohonText) {
                throw new Error('Tarikh Permohonan tidak dijumpai.');
            }

            // AMBIL TARIKH LAHIR
            // TODO: Gantikan dengan locator sebenar portal
            const tarikhLahirText = await getFieldValue(
                page.locator('YOUR_TARIKH_LAHIR_LOCATOR')
            );

            if (!tarikhLahirText) {
                throw new Error('Tarikh Lahir tidak dijumpai.');
            }

            // KIRA TARIKH TAMAT
            const tarikhMohon = parseDate(tarikhMohonText);
            const tarikhLahir = parseDate(tarikhLahirText);

            const expectedTarikhTamat = calculateCdlExpiryDate(
                tarikhMohon,
                tarikhLahir,
                durationYears
            );

            const expectedTarikhTamatText = formatDate(
                expectedTarikhTamat
            );

            console.log('Tarikh Permohonan:', tarikhMohonText);
            console.log('Tarikh Lahir:', tarikhLahirText);
            console.log('Tempoh Dipilih:', tempohDipilih);
            console.log(
                'Expected Tarikh Tamat:',
                expectedTarikhTamatText
            );

            // SEMAK TARIKH TAMAT
            // TODO: Gantikan dengan locator sebenar portal
            const tarikhTamatLocator = page.locator(
                'YOUR_TARIKH_TAMAT_LOCATOR'
            );

            await expect.poll(
                async () => getFieldValue(tarikhTamatLocator)
            ).toBe(expectedTarikhTamatText);

            await page.screenshot({
                path: 'test-results/CDL-maklumat-permohonan.png',
                fullPage: true,
            });

        });

        // ==========================================
        // STEP 7: CETAK LESEN FIZIKAL - PILIH YA
        // ==========================================

        await test.step('Pilih Ya untuk Cetak Lesen Fizikal', async () => {

            await expect(
                page.getByText('Cetak Lesen Fizikal', {
                    exact: true,
                })
            ).toBeVisible();

            const radioYa = page.getByRole('radio', {
                name: 'Ya',
                exact: true,
            });

            await radioYa.check();

            // Klik butang Ya pada popup pengesahan
            const popupYa = page.getByRole('button', {
                name: 'Ya',
                exact: true,
            });

            await expect(popupYa).toBeVisible();

            await popupYa.click();

            // Expected Result: Pilihan cetak lesen fizikal disahkan

        });

        // ==========================================
        // STEP 8: KLIK SETERUSNYA
        // ==========================================

        await test.step('Teruskan ke halaman pembayaran', async () => {

            await page.getByRole('button', {
                name: 'Seterusnya',
            }).click();

            // Expected Result: Skrin pembayaran dipaparkan
            await expect(
                page.getByText('Kaedah Pembayaran', {
                    exact: true,
                })
            ).toBeVisible();

        });

        // ==========================================
        // STEP 9: SEMAK MAKLUMAT KOD HASIL
        // ==========================================

        await test.step('Semak maklumat kod hasil permohonan CDL', async () => {

            console.log('Expected Revenue Code:', expectedRevenueCode);
            console.log('Expected License Amount:', expectedLicenseAmount);

            // Kod hasil dan amaun belum dibuat assertion kerana
            // locator paparan transaksi sebenar belum dikenal pasti.

        });

        // ==========================================
        // STEP 10: PILIH KAEDAH PEMBAYARAN SPAY GLOBAL
        // ==========================================

        await test.step('Pilih kaedah pembayaran SPay Global', async () => {

            await page.getByText('e-Wallet', {
                exact: true,
            }).click();

            // Expected Result: Drawer pilihan e-Wallet dipaparkan
            await expect(
                page.getByText('Touch n Go', {
                    exact: false,
                })
            ).toBeVisible();

            await expect(
                page.getByText('SPay Global', {
                    exact: true,
                })
            ).toBeVisible();

            await page.getByText('SPay Global', {
                exact: true,
            }).click();

            // Expected Result: SPay Global berjaya dipilih
            await expect(
                page.getByText('SPay Global', {
                    exact: true,
                })
            ).toBeVisible();

        });

        // ==========================================
        // STEP 11: TERUSKAN PEMBAYARAN
        // ==========================================

        await test.step(
            'Teruskan pembayaran melalui SPay Global',
            async () => {

                await page.getByRole('button', {
                    name: 'Teruskan Pembayaran',
                }).click();

                // Tunggu navigasi jika gateway membuka halaman baru
                await page.waitForLoadState('domcontentloaded');

            }
        );

        // ==========================================
        // STEP 12: PENGESAHAN PEMBAYARAN BERJAYA
        // ==========================================

        await test.step('Semak pembayaran berjaya', async () => {

            // Nota: Proses pengesahan gateway perlu mengikut
            // flow sebenar SPay Global.

            await expect(
                page.getByText('Pembayaran Berjaya', {
                    exact: false,
                })
            ).toBeVisible();

            // Expected Result: Maklumat transaksi dipaparkan
            await expect(
                page.getByText('Tarikh Pembayaran', {
                    exact: false,
                })
            ).toBeVisible();

            await expect(
                page.getByText('Kaedah Pembayaran', {
                    exact: false,
                })
            ).toBeVisible();

            await expect(
                page.getByText('Jumlah Pembayaran', {
                    exact: false,
                })
            ).toBeVisible();

            await page.screenshot({
                path: 'test-results/CDL-pembayaran-berjaya.png',
                fullPage: true,
            });

        });

        // ==========================================
        // STEP 13: MUAT TURUN RESIT
        // ==========================================

        await test.step('Muat turun resit pembayaran', async () => {

            const downloadPromise = page.waitForEvent('download');

            await page.getByRole('button', {
                name: 'Muat Turun Resit',
            }).click();

            const download = await downloadPromise;

            // Expected Result: Resit berjaya dimuat turun
            expect(download.suggestedFilename()).toBeTruthy();

            console.log(
                'Resit downloaded:',
                download.suggestedFilename()
            );

        });

    }
);
