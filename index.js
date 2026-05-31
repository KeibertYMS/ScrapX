import express from 'express';
import cors from 'cors';
import puppeteer from 'puppeteer';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// --- SISTEMA DE PERFILES ---
function getProfileForUrl(url) {
    const urlLower = url.toLowerCase();
    
    // Betfair - Tenis
    if (urlLower.includes('betfair.com') && urlLower.includes('/tenis')) {
        return {
            name: 'Betfair Tenis',
            mainSelector: '[class*="-couponEventScoreContainer"]',
            extractMethod: 'standard',
            teamSelectors: {
                home: '[class*="-teams"] > div:nth-child(1) [class*="-teamNameLabel"]',
                away: '[class*="-teams"] > div:nth-child(2) [class*="-teamNameLabel"]'
            },
            oddsSelectors: {
                home: '[class*="-runnersContainer"] > div:nth-child(1) button',
                draw: null, // No hay empate en tenis
                away: '[class*="-runnersContainer"] > div:nth-child(2) button'
            }
        };
    }
    
    // Betfair - Fútbol
    if (urlLower.includes('betfair.com') && (urlLower.includes('/fútbol') || urlLower.includes('/futbol'))) {
        return {
            name: 'Betfair Fútbol',
            mainSelector: 'div[class$="-couponContainer"]',
            extractMethod: 'standard',
            teamSelectors: {
                home: 'div[class*="-teams"] > div:nth-child(1) [class*="-teamNameLabel"]',
                away: 'div[class*="-teams"] > div:nth-child(2) [class*="-teamNameLabel"]'
            },
            oddsSelectors: {
                home: 'div[class*="-runnersContainer"] > div:nth-child(1) button',
                draw: 'div[class*="-runnersContainer"] > div:nth-child(2) button',
                away: 'div[class*="-runnersContainer"] > div:nth-child(3) button'
            }
        };
    }
    
    // BetExplorer - Baloncesto
    if (urlLower.includes('betexplorer.com') && urlLower.includes('/basketball')) {
        return {
            name: 'BetExplorer Baloncesto',
            mainSelector: 'tr[data-dt]',
            extractMethod: 'split',
            teamSelectors: {
                combined: 'td.h-text-left a'
            },
            oddsSelectors: {
                home: 'td.table-main__odds:nth-child(3) button',
                draw: null, // Normalmente no hay empate disponible para apostar al ganador del partido
                away: 'td.table-main__odds:nth-child(4) button'
            }
        };
    }
    
    // BetExplorer - Fútbol (Default / General)
    if (urlLower.includes('betexplorer.com')) {
        return {
            name: 'BetExplorer Fútbol',
            mainSelector: 'ul.table-main__matchInfo',
            extractMethod: 'standard',
            teamSelectors: {
                home: '.table-main__participantHome p',
                away: '.table-main__participantAway p'
            },
            oddsSelectors: {
                home: '.oddsColumn .table-main__odds:nth-child(1) button',
                draw: '.oddsColumn .table-main__odds:nth-child(2) button',
                away: '.oddsColumn .table-main__odds:nth-child(3) button'
            }
        };
    }
    
    return null; // URL no soportada
}

async function scrapeSportsEvents(url, profile) {
    console.log(`[scraper] Aplicando perfil: ${profile.name}`);
    const browser = await puppeteer.launch({
        headless: "new",
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
    });
    
    const page = await browser.newPage();
    // Configuración furtiva básica para ayudar con Betfair
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 768 });

    try {
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });
        
        console.log(`[scraper] Esperando al selector principal: ${profile.mainSelector}`);
        try {
            await page.waitForSelector(profile.mainSelector, { timeout: 15000 });
        } catch (e) {
            console.warn(`[scraper] Tiempo de espera agotado para el selector. Intentaremos extraer de todas formas...`);
        }

        // Inyectamos el perfil en el navegador
        const extractedData = await page.evaluate((prof) => {
            const eventNodes = document.querySelectorAll(prof.mainSelector);
            const results = [];
            
            for (const node of eventNodes) {
                try {
                    let homeTeam = 'Desconocido';
                    let awayTeam = 'Desconocido';
                    
                    if (prof.extractMethod === 'split') {
                        const combinedText = node.querySelector(prof.teamSelectors.combined)?.innerText.trim() || '';
                        const parts = combinedText.split(' - ');
                        if (parts.length >= 2) {
                            homeTeam = parts[0].trim();
                            awayTeam = parts[1].trim();
                        }
                    } else {
                        homeTeam = node.querySelector(prof.teamSelectors.home)?.innerText.trim() || 'Desconocido';
                        awayTeam = node.querySelector(prof.teamSelectors.away)?.innerText.trim() || 'Desconocido';
                    }

                    if (homeTeam === 'Desconocido' && awayTeam === 'Desconocido') continue;

                    let oddsHome = 'N/A';
                    let oddsDraw = 'N/A';
                    let oddsAway = 'N/A';

                    if (prof.oddsSelectors.home) {
                        oddsHome = node.querySelector(prof.oddsSelectors.home)?.innerText.trim() || 'N/A';
                    }
                    if (prof.oddsSelectors.draw) {
                        oddsDraw = node.querySelector(prof.oddsSelectors.draw)?.innerText.trim() || 'N/A';
                    }
                    if (prof.oddsSelectors.away) {
                        oddsAway = node.querySelector(prof.oddsSelectors.away)?.innerText.trim() || 'N/A';
                    }

                    results.push({
                        equipoLocal: homeTeam,
                        equipoVisitante: awayTeam,
                        cuotas: {
                            local: oddsHome,
                            empate: oddsDraw,
                            visitante: oddsAway
                        }
                    });
                } catch (err) {
                    console.error('Error procesando nodo', err);
                }
            }
            return results;
        }, profile);

        console.log(`[scraper] Se extrajeron ${extractedData.length} eventos exitosamente.`);
        return extractedData;
        
    } catch (error) {
        console.error(`[scraper] Error crítico: ${error.message}`);
        throw error;
    } finally {
        await browser.close();
        console.log(`[scraper] Navegador cerrado.`);
    }
}

app.post('/api/scrape', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'La URL es requerida.' });
    
    const profile = getProfileForUrl(url);
    if (!profile) {
        return res.status(400).json({ error: 'La URL ingresada no es soportada actualmente por ningún perfil de extracción.' });
    }
    
    try {
        const data = await scrapeSportsEvents(url, profile);
        res.json({ success: true, data, profileName: profile.name });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Hubo un error extrayendo la información: ' + error.message });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor Scraper corriendo en http://localhost:${PORT}`);
});
