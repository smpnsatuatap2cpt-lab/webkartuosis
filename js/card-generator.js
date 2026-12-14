/**
 * CardGenerator - High-fidelity SVG & Canvas ID Card Generator
 * Matches the portrait Figma design of SMK Negeri Cipatujah ID Card (CR-80: 54 × 85.6 mm)
 */
class CardGenerator {
    static CARD_WIDTH = 204.094482;
    static CARD_HEIGHT = 323.527557;

    static escapeXml(unsafe) {
        if (unsafe === null || unsafe === undefined) return '';
        return String(unsafe)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    static generateUid(student, prefix) {
        const base = (student && (student.id || student.nisn || student.nipd || student.no)) || '';
        const safeBase = String(base).replace(/[^a-zA-Z0-9_-]/g, '');
        const rand = Math.random().toString(36).substring(2, 8);
        return `${prefix}-${safeBase ? safeBase + '-' : ''}${rand}`;
    }

    static formatDisplayName(name) {
        const clean = String(name || '').trim().replace(/\s+/g, ' ');
        if (!clean) return 'Nama Lengkap';

        // Preserve intentional mixed case (e.g. "Dimas Tia Rahayu")
        if (clean !== clean.toUpperCase()) {
            return clean;
        }

        return clean
            .split(' ')
            .map(word => {
                const upper = word.toUpperCase();
                if (upper === 'M.' || upper === 'M' || upper === 'H.' || upper === 'HJ.') {
                    return upper;
                }
                return upper.charAt(0) + upper.slice(1).toLowerCase();
            })
            .join(' ');
    }

    static resolveProgramKeahlian(student, settings) {
        if (student && student.program_keahlian && String(student.program_keahlian).trim()) {
            return String(student.program_keahlian).trim();
        }
        const rombel = String((student && student.rombel) || '').toUpperCase();
        if (rombel.includes('TJKT') || rombel.includes('TKJ')) {
            return 'Teknik Jaringan Komputer & Telekomunikasi';
        }
        if (rombel.includes('APHP')) {
            return 'Agribisnis Pengolahan Hasil Pertanian';
        }
        if (rombel.includes('MPLB')) {
            return 'Manajemen Perkantoran & Layanan Bisnis';
        }
        if (rombel.includes('PM') || rombel.includes('BR')) {
            return 'Pemasaran / Bisnis Ritel';
        }
        if (rombel.includes('TO')) {
            return 'Teknik Otomotif';
        }
        if (student && student.class_fullname) {
            return String(student.class_fullname).replace(/\s+\d+$/, '').trim();
        }
        return (student && student.rombel) || '-';
    }

    static splitNameLines(name, maxLineChars = 19) {
        const words = String(name || '').trim().split(/\s+/).filter(Boolean);
        if (words.length <= 1) return [name];

        const lines = [];
        let current = '';
        for (const word of words) {
            const candidate = current ? `${current} ${word}` : word;
            if (candidate.length <= maxLineChars || !current) {
                current = candidate;
            } else {
                lines.push(current);
                current = word;
            }
        }
        if (current) lines.push(current);

        if (lines.length <= 2) return lines;
        return [lines[0], lines.slice(1).join(' ')];
    }

    /**
     * Generate dynamic QR Code Data URL using QRCode library
     */
    static async generateQrCode(text, size = 180) {
        return new Promise((resolve) => {
            const container = document.createElement('div');
            container.style.display = 'none';
            document.body.appendChild(container);

            try {
                /* global QRCode */
                new QRCode(container, {
                    text: text || 'SMKN CIPATUJAH',
                    width: size,
                    height: size,
                    colorDark: '#101A2C',
                    colorLight: '#FFFFFF',
                    correctLevel: QRCode.CorrectLevel.M
                });

                const canvas = container.querySelector('canvas');
                if (canvas) {
                    const dataUrl = canvas.toDataURL('image/png');
                    document.body.removeChild(container);
                    resolve(dataUrl);
                    return;
                }

                setTimeout(() => {
                    const c = container.querySelector('canvas');
                    const img = container.querySelector('img');
                    let dataUrl = '';
                    if (c) {
                        dataUrl = c.toDataURL('image/png');
                    } else if (img && img.src) {
                        dataUrl = img.src;
                    }
                    if (container.parentNode) document.body.removeChild(container);
                    resolve(dataUrl);
                }, 20);
            } catch (err) {
                console.error('QR code generation error:', err);
                if (container.parentNode) document.body.removeChild(container);
                resolve('');
            }
        });
    }

    /**
     * Generate FRONT Card SVG string (Figma 4:2)
     */
    static generateFrontSvg(student, settings = {}, qrDataUrl) {
        const rawPhotoUrl = student.photo_data_url || student.photo_url || '';
        const hasPhoto = Boolean(rawPhotoUrl && rawPhotoUrl !== 'assets/avatar-placeholder.svg');
        const logoUrl = settings.logo_data_url || settings.logoUrl || 'assets/logo.png';

        const cardTitle = String(settings.card_title || 'KARTU PELAJAR').toUpperCase();
        const schoolName = String(settings.name || 'SMK NEGERI CIPATUJAH').toUpperCase();
        const statusLabel = String(settings.status_label || 'SISWA').toUpperCase();

        const displayName = this.formatDisplayName(student.nama || 'Nama Lengkap');
        const nisValue = student.nipd || student.nisn || '-';
        const kelasValue = student.rombel || 'X';

        let titleFontSize = 15.7;
        if (cardTitle.length > 20) titleFontSize = 11.8;
        else if (cardTitle.length > 15) titleFontSize = 13.6;

        let schoolFontSize = 8.5;
        if (schoolName.length > 30) schoolFontSize = 6.9;
        else if (schoolName.length > 24) schoolFontSize = 7.6;

        const nisFontSize = String(nisValue).length > 8 ? 9.5 : 10.7;
        const kelasFontSize = String(kelasValue).length > 9 ? 9.5 : 10.7;

        let nameSvg = '';
        let badgeY = 211;

        if (displayName.length <= 18) {
            const nameFontSize = displayName.length > 14 ? 14.8 : 17.6;
            nameSvg = `<text x="102.047241" y="200.5" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${nameFontSize}" font-weight="700" fill="#10234A" letter-spacing="-0.38" text-anchor="middle">${this.escapeXml(displayName)}</text>`;
        } else {
            const lines = this.splitNameLines(displayName, 20);
            const maxLineLen = Math.max(...lines.map(l => l.length));
            const nameFontSize = maxLineLen > 20 ? 11.2 : 12.6;
            badgeY = 213.5;
            nameSvg = `
      <text x="102.047241" y="194.5" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${nameFontSize}" font-weight="700" fill="#10234A" letter-spacing="-0.25" text-anchor="middle">${this.escapeXml(lines[0])}</text>
      <text x="102.047241" y="207.5" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${nameFontSize}" font-weight="700" fill="#10234A" letter-spacing="-0.25" text-anchor="middle">${this.escapeXml(lines[1] || '')}</text>`;
        }

        const cardClipId = this.generateUid(student, 'card-front-clip');
        const photoClipId = this.generateUid(student, 'photo-clip');

        return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${this.CARD_WIDTH}" height="${this.CARD_HEIGHT}" viewBox="0 0 ${this.CARD_WIDTH} ${this.CARD_HEIGHT}">
  <defs>
    <clipPath id="${cardClipId}">
      <rect width="${this.CARD_WIDTH}" height="${this.CARD_HEIGHT}" rx="11.3" ry="11.3"/>
    </clipPath>
    <clipPath id="${photoClipId}">
      <circle cx="102.047241" cy="133" r="39"/>
    </clipPath>
  </defs>

  <g clip-path="url(#${cardClipId})">
    <!-- Base Card Background -->
    <rect width="${this.CARD_WIDTH}" height="${this.CARD_HEIGHT}" fill="#FBFBFD"/>

    <!-- Top Blue & Ribbon Header Asset (4:10) -->
    <image x="0" y="0" width="204.094482" height="170" preserveAspectRatio="none" href="assets/figma/card-front-header.svg"/>

    <!-- School Logo Badge (4:17 & 4:18) -->
    <rect x="84.547241" y="11" width="35" height="35" rx="8" fill="#FFFFFF"/>
    <image x="86.547241" y="13" width="31" height="31" preserveAspectRatio="xMidYMid meet" href="${this.escapeXml(logoUrl)}"/>

    <!-- Card Title & School Name (4:20 & 4:21) -->
    <text x="102.047241" y="67.5" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${titleFontSize}" font-weight="700" fill="#FFFFFF" letter-spacing="0.86" text-anchor="middle">${this.escapeXml(cardTitle)}</text>
    <text x="102.047241" y="81.8" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${schoolFontSize}" font-weight="600" fill="#FFFFFF" letter-spacing="0.68" text-anchor="middle">${this.escapeXml(schoolName)}</text>

    <!-- Circular Student Photo Area (4:22) -->
    <image x="60.047241" y="91" width="84" height="84" preserveAspectRatio="none" href="assets/figma/card-front-photo-bg.svg"/>
    ${hasPhoto
        ? `<image x="63.047241" y="94" width="78" height="78" preserveAspectRatio="xMidYMin slice" clip-path="url(#${photoClipId})" href="${this.escapeXml(rawPhotoUrl)}"/>`
        : `<text x="102.047241" y="130.5" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="8" font-weight="700" fill="#064397" letter-spacing="0.95" text-anchor="middle">PAS FOTO</text>
    <text x="102.047241" y="142.5" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.8" font-weight="500" fill="#4C6182" text-anchor="middle">Foto siswa</text>`}
    <image x="63.047241" y="94" width="78" height="78" preserveAspectRatio="none" href="assets/figma/card-front-photo-ring.svg"/>

    <!-- Student Name & Status Pill (4:28 - 4:31) -->
    ${nameSvg}
    <rect x="79.047241" y="${badgeY}" width="46" height="16" rx="3" fill="#064397"/>
    <text x="102.047241" y="${badgeY + 10.7}" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.5" font-weight="700" fill="#FFFFFF" letter-spacing="1.3" text-anchor="middle">${this.escapeXml(statusLabel)}</text>

    <!-- NIS & Kelas Panel (4:32 - 4:39) -->
    <rect x="15" y="237" width="174.094482" height="43.4" rx="6" fill="#EDF3FC" stroke="#CFDCEF" stroke-width="0.7"/>
    <text x="25.7" y="252.2" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.6" font-weight="700" fill="#4C6182" letter-spacing="0.75">NIS</text>
    <text x="25.7" y="266.2" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${nisFontSize}" font-weight="700" fill="#10234A">${this.escapeXml(nisValue)}</text>
    <rect x="101.547241" y="244.7" width="1" height="27" fill="#CFDCEF"/>
    <text x="112.547241" y="252.2" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.6" font-weight="700" fill="#4C6182" letter-spacing="0.75">KELAS</text>
    <text x="112.547241" y="266.2" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${kelasFontSize}" font-weight="700" fill="#10234A">${this.escapeXml(kelasValue)}</text>

    <!-- Bottom Identity Band (4:5, 4:40, 4:41) -->
    <rect x="0" y="296" width="204.094482" height="27.527557" fill="#081C45"/>
    <rect x="0" y="296" width="30" height="2" fill="#FFE622"/>
    <rect x="30" y="296" width="174.094482" height="2" fill="#DA1020"/>

    <!-- Subtle Outer Border -->
    <rect x="0.35" y="0.35" width="203.394482" height="322.827557" rx="11" ry="11" fill="none" stroke="#CBD5E1" stroke-opacity="0.45" stroke-width="0.7"/>
  </g>
</svg>`;
    }

    /**
     * Generate BACK Card SVG string (Figma 4:81)
     */
    static generateBackSvg(student, settings = {}, qrDataUrl) {
        const logoUrl = settings.logo_data_url || settings.logoUrl || 'assets/logo.png';
        const finalQrUrl = qrDataUrl || student.qr_data_url || student.qr_url || '';

        const schoolName = String(settings.name || 'SMK NEGERI CIPATUJAH').toUpperCase();
        const cardTitle = String(settings.card_title || 'KARTU PELAJAR').toUpperCase();

        const fullName = this.formatDisplayName(student.nama || 'Nama Lengkap Siswa');
        const nisValue = student.nipd || '-';
        const nisnValue = student.nisn || '-';
        const ttlValue = student.ttl || '-';
        const kelasValue = student.rombel || '-';
        const validityValue = settings.validity_text || 'Lulus / pindah / keluar';
        const programValue = this.resolveProgramKeahlian(student, settings);

        let backSchoolFontSize = 8.3;
        if (schoolName.length > 26) backSchoolFontSize = 7.0;
        else if (schoolName.length > 22) backSchoolFontSize = 7.6;

        let nameValFontSize = 9.6;
        if (fullName.length > 32) nameValFontSize = 7.6;
        else if (fullName.length > 24) nameValFontSize = 8.4;

        let ttlValFontSize = 9.6;
        if (ttlValue.length > 34) ttlValFontSize = 7.6;
        else if (ttlValue.length > 27) ttlValFontSize = 8.5;

        let validityFontSize = 9.6;
        if (validityValue.length > 24) validityFontSize = 8.0;
        else if (validityValue.length > 20) validityFontSize = 8.8;

        let programFontSize = 9.6;
        if (programValue.length > 38) programFontSize = 7.3;
        else if (programValue.length > 30) programFontSize = 8.1;
        else if (programValue.length > 24) programFontSize = 8.8;

        const cardClipId = this.generateUid(student, 'card-back-clip');

        return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${this.CARD_WIDTH}" height="${this.CARD_HEIGHT}" viewBox="0 0 ${this.CARD_WIDTH} ${this.CARD_HEIGHT}">
  <defs>
    <clipPath id="${cardClipId}">
      <rect width="${this.CARD_WIDTH}" height="${this.CARD_HEIGHT}" rx="11.3" ry="11.3"/>
    </clipPath>
  </defs>

  <g clip-path="url(#${cardClipId})">
    <!-- Dark Navy Card Background -->
    <rect width="${this.CARD_WIDTH}" height="${this.CARD_HEIGHT}" fill="#081C45"/>

    <!-- Top Diagonal Stripes Graphic (4:83) -->
    <image x="0" y="0" width="204.094482" height="100" preserveAspectRatio="none" href="assets/figma/card-back-header.svg"/>

    <!-- School Logo Badge (4:89 & 4:90) -->
    <rect x="15" y="13" width="30" height="30" rx="6" fill="#FFFFFF"/>
    <image x="17" y="15" width="26" height="26" preserveAspectRatio="xMidYMid meet" href="${this.escapeXml(logoUrl)}"/>

    <!-- Header Text (4:92 & 4:93) -->
    <text x="52" y="25.2" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${backSchoolFontSize}" font-weight="700" fill="#FFFFFF" letter-spacing="0.42">${this.escapeXml(schoolName)}</text>
    <text x="52" y="37.2" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.4" font-weight="600" fill="#DCEBFF" letter-spacing="0.7">${this.escapeXml(cardTitle)}</text>

    <!-- Section Title: Data Siswa (4:94 - 4:96) -->
    <text x="15" y="66.5" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="17" font-weight="700" fill="#FFFFFF" letter-spacing="-0.4">Data Siswa</text>
    <rect x="15" y="74" width="22" height="1.8" rx="0.6" fill="#FFE622"/>

    <!-- Row 1: NAMA LENGKAP -->
    <text x="15" y="96.2" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.1" font-weight="700" fill="#BFDAFE" letter-spacing="0.58">NAMA LENGKAP</text>
    <text x="15" y="108.4" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${nameValFontSize}" font-weight="600" fill="#FFFFFF">${this.escapeXml(fullName)}</text>
    <rect x="15" y="113" width="174.094482" height="0.65" fill="#34568E"/>

    <!-- Row 2: NIS & NISN -->
    <text x="15" y="122.85" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.1" font-weight="700" fill="#BFDAFE" letter-spacing="0.58">NIS</text>
    <text x="15" y="135.05" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="9.6" font-weight="600" fill="#FFFFFF">${this.escapeXml(nisValue)}</text>
    <text x="107.047241" y="122.85" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.1" font-weight="700" fill="#BFDAFE" letter-spacing="0.58">NISN</text>
    <text x="107.047241" y="135.05" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="9.6" font-weight="600" fill="#FFFFFF">${this.escapeXml(nisnValue)}</text>
    <rect x="15" y="139.65" width="174.094482" height="0.65" fill="#34568E"/>

    <!-- Row 3: TEMPAT, TANGGAL LAHIR -->
    <text x="15" y="149.5" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.1" font-weight="700" fill="#BFDAFE" letter-spacing="0.58">TEMPAT, TANGGAL LAHIR</text>
    <text x="15" y="161.7" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${ttlValFontSize}" font-weight="600" fill="#FFFFFF">${this.escapeXml(ttlValue)}</text>
    <rect x="15" y="166.3" width="174.094482" height="0.65" fill="#34568E"/>

    <!-- Row 4: KELAS & BERLAKU SAMPAI -->
    <text x="15" y="176.15" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.1" font-weight="700" fill="#BFDAFE" letter-spacing="0.58">KELAS</text>
    <text x="15" y="188.35" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="9.6" font-weight="600" fill="#FFFFFF">${this.escapeXml(kelasValue)}</text>
    <text x="78" y="176.15" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.1" font-weight="700" fill="#BFDAFE" letter-spacing="0.58">BERLAKU SAMPAI</text>
    <text x="78" y="188.35" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${validityFontSize}" font-weight="600" fill="#FFFFFF">${this.escapeXml(validityValue)}</text>
    <rect x="15" y="192.95" width="174.094482" height="0.65" fill="#34568E"/>

    <!-- Row 5: PROGRAM KEAHLIAN -->
    <text x="15" y="202.8" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="7.1" font-weight="700" fill="#BFDAFE" letter-spacing="0.58">PROGRAM KEAHLIAN</text>
    <text x="15" y="215.0" font-family="'Inter', 'Plus Jakarta Sans', Arial, sans-serif" font-size="${programFontSize}" font-weight="600" fill="#FFFFFF">${this.escapeXml(programValue)}</text>

    <!-- Bottom Red & Blue Ribbon Graphic (4:113) -->
    <image x="0" y="245" width="204.094482" height="78.527557" preserveAspectRatio="none" href="assets/figma/card-back-footer.svg"/>

    <!-- QR Verification Panel (4:151 & 4:152) -->
    <rect x="15" y="228" width="174.094482" height="85.4" rx="6" fill="#16366D" stroke="#496CA8" stroke-width="0.7"/>
    <rect x="66.047241" y="234.7" width="72" height="72" fill="#FFFFFF"/>
    ${finalQrUrl ? `<image x="71.047241" y="239.7" width="62" height="62" preserveAspectRatio="xMidYMid meet" href="${this.escapeXml(finalQrUrl)}"/>` : ''}
  </g>
</svg>`;
    }

    static imageCache = new Map();

    /**
     * Convert any URL (relative, absolute, or blob) to a base64 Data URL
     */
    static async toDataUrl(url) {
        if (!url) return '';
        if (url.startsWith('data:')) return url;
        if (this.imageCache.has(url)) return this.imageCache.get(url);

        try {
            const res = await fetch(encodeURI(url));
            if (!res.ok) throw new Error(`HTTP error ${res.status}`);
            let blob = await res.blob();
            if (url.toLowerCase().endsWith('.svg') && blob.type !== 'image/svg+xml') {
                blob = new Blob([blob], { type: 'image/svg+xml' });
            }
            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => {
                    const result = reader.result;
                    CardGenerator.imageCache.set(url, result);
                    resolve(result);
                };
                reader.onerror = () => resolve(url);
                reader.readAsDataURL(blob);
            });
        } catch (err) {
            console.warn('Failed to convert to data URL:', url, err);
            return url;
        }
    }

    /**
     * Replaces any relative/external image href in an SVG string with inline base64 Data URLs
     * This is REQUIRED for browser canvas rendering, otherwise the browser security sandbox
     * blocks all external images inside an SVG loaded into an <img> element!
     */
    static async inlineSvgImages(svgString) {
        // Find all href="..." in <image> tags (supporting both href and xlink:href)
        const regex = /<image\b([^>]*?)(?:xlink:href|href)="([^"]+)"([^>]*?)>/gi;
        const matches = [];
        let match;
        while ((match = regex.exec(svgString)) !== null) {
            matches.push({
                fullMatch: match[0],
                before: match[1],
                url: match[2],
                after: match[3]
            });
        }

        let updatedSvg = svgString;
        for (const m of matches) {
            if (!m.url.startsWith('data:')) {
                const dataUrl = await this.toDataUrl(m.url);
                if (dataUrl && dataUrl.startsWith('data:')) {
                    const replacedTag = `<image ${m.before} href="${dataUrl}" ${m.after}>`;
                    updatedSvg = updatedSvg.replace(m.fullMatch, replacedTag);
                }
            }
        }
        return updatedSvg;
    }

    /**
     * Convert SVG string to HTML Canvas at high resolution
     * Scale 3x = 612 x 971 px (approx 300 DPI for portrait CR-80)
     */
    static async svgToCanvas(svgString, scale = 3) {
        // Automatically inline all images as Data URLs so canvas renders photo, logo, QR code, and Figma assets!
        const inlinedSvg = await this.inlineSvgImages(svgString);

        return new Promise((resolve, reject) => {
            const width = Math.round(this.CARD_WIDTH * scale);
            const height = Math.round(this.CARD_HEIGHT * scale);
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');

            const img = new Image();
            const blob = new Blob([inlinedSvg], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(blob);

            img.onload = () => {
                ctx.drawImage(img, 0, 0, width, height);
                URL.revokeObjectURL(url);
                resolve(canvas);
            };

            img.onerror = (err) => {
                URL.revokeObjectURL(url);
                reject(err);
            };

            img.src = url;
        });
    }

    /**
     * Download an SVG string as a PNG file
     */
    static async downloadSvgAsPng(svgString, filename, scale = 3) {
        const canvas = await this.svgToCanvas(svgString, scale);
        const link = document.createElement('a');
        link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    }

    /**
     * Download an SVG file directly
     */
    static downloadSvgFile(svgString, filename) {
        const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
    }
}

if (typeof window !== 'undefined') {
    window.CardGenerator = CardGenerator;
}
