import express from 'express';
import cors from 'cors';
import puppeteer from 'puppeteer';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

// --- SISTEMA DE PERFILES ESTRICTOS ---
function getProfileForUrl(url) {
    const urlLower = url.toLowerCase();
    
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
                draw: null,
                away: '[class*="-runnersContainer"] > div:nth-child(2) button'
            }
        };
    }
    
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
    
    if (urlLower.includes('betexplorer.com') && urlLower.includes('/basketball')) {
        return {
            name: 'BetExplorer Baloncesto',
            mainSelector: 'tr[data-dt]',
            extractMethod: 'split',
            teamSelectors: { combined: 'td.h-text-left a' },
            oddsSelectors: {
                home: 'td.table-main__odds:nth-child(3) button',
                draw: null,
                away: 'td.table-main__odds:nth-child(4) button'
            }
        };
    }
    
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
    
    return null; 
}

// --- EXTRACTOR UNIVERSAL HEURÍSTICO ---
async function scrapeGenericSportsEvents(page) {
    console.log(`[scraper-heuristico] Analizando el DOM con IA heurística...`);
    
    return await page.evaluate(() => {
        const results = [];
        // 1. Encontrar todos los botones o elementos que parezcan contener cuotas
        const possibleOdds = Array.from(document.querySelectorAll('button, [role="button"], .odd, .price, .cell'));
        const oddsRegex = /^(\d+[\.,]\d{2}|\d+\/\d+)$/; // Ej. 1.50, 3/1
        
        const validOddsNodes = possibleOdds.filter(b => {
           const text = b.innerText.trim();
           return oddsRegex.test(text) || oddsRegex.test(text.replace(/[^\d\.,\/]/g, ''));
        });

        // 2. Agrupar las cuotas por ancestro común (una fila de partido)
        const map = new Map();
        validOddsNodes.forEach(node => {
            let parent = node.parentElement;
            if(parent) parent = parent.parentElement; 
            if(parent) parent = parent.parentElement;
            
            if (parent) {
                if (!map.has(parent)) map.set(parent, []);
                map.get(parent).push(node);
            }
        });

        // 3. Analizar los contenedores agrupados
        map.forEach((oddsNodes, parent) => {
            // Si hay entre 2 y 4 cuotas en el contenedor, probablemente sea un partido
            if (oddsNodes.length >= 2 && oddsNodes.length <= 4) {
                
                // Extraer posibles nombres de equipos (Nodos hoja con longitud razonable, sin horas ni números solos)
                const allTexts = Array.from(parent.querySelectorAll('span, p, div, a'))
                    .filter(el => el.children.length === 0)
                    .map(el => el.innerText.trim())
                    .filter(text => text.length > 2 && text.length < 30) 
                    .filter(text => !oddsRegex.test(text) && !text.match(/^\d+$/) && !text.includes(':') && !text.includes('/')); 
                
                const uniqueTexts = [...new Set(allTexts)];
                
                let homeTeam = uniqueTexts[0] || 'Equipo Desconocido';
                let awayTeam = uniqueTexts[1] || 'Equipo Desconocido';
                
                if (uniqueTexts.length === 1 && uniqueTexts[0].includes('-')) {
                    const parts = uniqueTexts[0].split('-');
                    homeTeam = parts[0].trim();
                    awayTeam = parts[1] ? parts[1].trim() : 'Equipo Desconocido';
                }

                if (homeTeam === 'Equipo Desconocido' && awayTeam === 'Equipo Desconocido') return;

                // Limpiar cuotas extraídas
                const oddsTexts = oddsNodes.map(n => {
                    const match = n.innerText.trim().match(/(\d+[\.,]\d{2}|\d+\/\d+)/);
                    return match ? match[0] : 'N/A';
                });

                results.push({
                    equipoLocal: homeTeam,
                    equipoVisitante: awayTeam,
                    cuotas: {
                        local: oddsTexts[0] || 'N/A',
                        empate: oddsTexts.length === 3 ? oddsTexts[1] : 'N/A',
                        visitante: oddsTexts.length === 3 ? oddsTexts[2] : (oddsTexts[1] || 'N/A')
                    }
                });
            }
        });
        
        // 4. Limpiar duplicados causados por anidamientos
        const uniqueResults = [];
        const seen = new Set();
        results.forEach(r => {
            const key = r.equipoLocal + r.equipoVisitante;
            if (!seen.has(key)) {
                seen.add(key);
                uniqueResults.push(r);
            }
        });

        return uniqueResults;
    });
}

// --- FLUJO PRINCIPAL DE NAVEGACIÓN ---
async function runScraper(url) {
    const profile = getProfileForUrl(url);
    const modeName = profile ? `Perfil Exacto (${profile.name})` : 'Extractor Universal (Heurístico)';
    
    console.log(`[scraper] Iniciando con modo: ${modeName} para ${url}`);
    
    const browser = await puppeteer.launch({
        headless: "new",
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled']
    });
    
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1366, height: 768 });

    try {
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });
        
        let extractedData = [];
        
        if (profile) {
            console.log(`[scraper] Esperando al selector principal: ${profile.mainSelector}`);
            try {
                await page.waitForSelector(profile.mainSelector, { timeout: 15000 });
            } catch (e) {
                console.warn(`[scraper] Tiempo de espera agotado. Extraeremos lo que haya cargado...`);
            }
            
            // Extracción con perfil
            extractedData = await page.evaluate((prof) => {
                const eventNodes = document.querySelectorAll(prof.mainSelector);
                const results = [];
                for (const node of eventNodes) {
                    try {
                        let homeTeam = 'Desconocido', awayTeam = 'Desconocido';
                        if (prof.extractMethod === 'split') {
                            const combinedText = node.querySelector(prof.teamSelectors.combined)?.innerText.trim() || '';
                            const parts = combinedText.split(' - ');
                            if (parts.length >= 2) { homeTeam = parts[0].trim(); awayTeam = parts[1].trim(); }
                        } else {
                            homeTeam = node.querySelector(prof.teamSelectors.home)?.innerText.trim() || 'Desconocido';
                            awayTeam = node.querySelector(prof.teamSelectors.away)?.innerText.trim() || 'Desconocido';
                        }
                        if (homeTeam === 'Desconocido' && awayTeam === 'Desconocido') continue;
                        
                        results.push({
                            equipoLocal: homeTeam,
                            equipoVisitante: awayTeam,
                            cuotas: {
                                local: prof.oddsSelectors.home ? (node.querySelector(prof.oddsSelectors.home)?.innerText.trim() || 'N/A') : 'N/A',
                                empate: prof.oddsSelectors.draw ? (node.querySelector(prof.oddsSelectors.draw)?.innerText.trim() || 'N/A') : 'N/A',
                                visitante: prof.oddsSelectors.away ? (node.querySelector(prof.oddsSelectors.away)?.innerText.trim() || 'N/A') : 'N/A'
                            }
                        });
                    } catch (err) {}
                }
                return results;
            }, profile);
            
        } else {
            // Extracción Heurística para URLs desconocidas
            await new Promise(r => setTimeout(r, 5000)); // Esperar 5s adicionales a que carguen cuotas con JS
            extractedData = await scrapeGenericSportsEvents(page);
        }

        console.log(`[scraper] Se extrajeron ${extractedData.length} eventos exitosamente.`);
        return { data: extractedData, mode: modeName };
        
    } catch (error) {
        console.error(`[scraper] Error crítico: ${error.message}`);
        throw error;
    } finally {
        await browser.close();
        console.log(`[scraper] Navegador cerrado.`);
    }
}

// --- ENDPOINT API ---
app.post('/api/scrape', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'La URL es requerida.' });
    
    try {
        const result = await runScraper(url);
        res.json({ success: true, data: result.data, profileName: result.mode });
    } catch (error) {
        res.status(500).json({ success: false, error: 'Hubo un error extrayendo la información: ' + error.message });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor Scraper corriendo en http://localhost:${PORT}`);
});
