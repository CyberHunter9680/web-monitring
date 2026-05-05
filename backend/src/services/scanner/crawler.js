import * as cheerio from "cheerio";
import { normalizeUrl, getHostname } from "./helpers.js";

export class WebsiteCrawler {
  constructor(browser, options = {}) {
    this.browser = browser;
    this.maxDepth = options.maxDepth || 3;
    this.maxPages = options.maxPages || 50;
    this.concurrency = options.concurrency || 5;
    this.visited = new Set();
    this.results = [];
    this.queue = [];
    this.skippedUrls = new Set();
    this.onPageScanned = options.onPageScanned || (() => {});
    this.stopRequested = false;
  }

  stop() {
    this.stopRequested = true;
  }

  async crawl(startUrl) {
    const rootUrl = normalizeUrl(startUrl);
    const hostname = getHostname(rootUrl);
    this.queue.push({ url: rootUrl, depth: 0 });

    try {
      const urlObj = new URL(rootUrl);
      this.queue.push({ url: `${urlObj.origin}/about`, depth: 1 });
      this.queue.push({ url: `${urlObj.origin}/contact`, depth: 1 });
      this.queue.push({ url: `${urlObj.origin}/about-us`, depth: 1 });
      this.queue.push({ url: `${urlObj.origin}/contact-us`, depth: 1 });
    } catch {}

    while (this.queue.length > 0 && this.visited.size < this.maxPages && !this.stopRequested) {
      const batch = [];
      while (this.queue.length > 0 && batch.length < this.concurrency && (this.visited.size + batch.length) < this.maxPages) {
        const next = this.queue.shift();
        if (!this.visited.has(next.url) && next.depth <= this.maxDepth) {
          batch.push(next);
        } else if (next.depth > this.maxDepth) {
          this.skippedUrls.add(next.url);
        }
      }

      if (batch.length === 0) break;

      const batchResults = await Promise.all(
        batch.map(async (item) => {
          if (this.stopRequested) return null;
          this.visited.add(item.url);
          try {
            this.onPageScanned(item.url, this.visited.size);
            const pageResult = await this.scanPage(item.url, item.depth);
            
              if (item.depth < this.maxDepth && !this.stopRequested) {
                const links = pageResult.internalLinks;
                for (const rawLink of links) {
                  // Duplicate URL filtering (remove query params)
                  try {
                    const parsedUrl = new URL(rawLink);
                    parsedUrl.search = "";
                    parsedUrl.hash = "";
                    const link = parsedUrl.toString();

                    if (!this.visited.has(link) && !this.queue.some(q => q.url === link)) {
                      // Prioritize contact and about pages by unshifting them to the front of the queue
                      const isPriority = /contact|about|support|help/i.test(link);
                      if (isPriority) {
                        this.queue.unshift({ url: link, depth: item.depth + 1 });
                      } else {
                        this.queue.push({ url: link, depth: item.depth + 1 });
                      }
                    } else {
                      this.skippedUrls.add(link);
                    }
                  } catch (e) {
                    this.skippedUrls.add(rawLink);
                  }
                }
              }

            return pageResult;
          } catch (error) {
            if (error.message === "SCAN_CANCELLED") throw error;
            console.error(`[Crawler] Failed at ${item.url}:`, error.message);
            if (item.depth === 0) {
                return {
                    url: item.url,
                    depth: 0,
                    title: "FAILED TO LOAD",
                    text: "",
                    html: "",
                    timestamp: Date.now(),
                    error: error.message,
                    internalLinks: []
                };
            }
            return null;
          }
        })
      );

      this.results.push(...batchResults.filter(Boolean));
    }

    return this.results;
  }

  async scanPage(url, depth) {
    const page = await this.browser.newPage();
    try {
      await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36");
      await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' });

      const redirects = [];
      const suspiciousScripts = [];
      const externalLinks = new Set();

      await page.setRequestInterception(true);
      page.on('request', (req) => {
        if (['image', 'font', 'media', 'stylesheet', 'eventsource', 'websocket'].includes(req.resourceType())) {
          req.abort();
        } else {
          req.continue();
        }
      });

      page.on('response', (response) => {
        const chain = response.request().redirectChain();
        if (chain.length > 0) {
          chain.forEach(req => redirects.push(req.url()));
        }
      });

      await page.setViewport({ width: 1440, height: 900 });
      
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
      } catch (e) {
        // Log silently, we will proceed with whatever DOM is loaded
      }

      // Scroll to footer for dynamic content and contact info (with hard timeout to prevent infinite scroll freeze)
      try {
        await page.evaluate(async () => {
          await new Promise((resolve) => {
            let totalHeight = 0;
            const distance = 200;
            let scrolls = 0;
            const timer = setInterval(() => {
              const scrollHeight = document.body.scrollHeight;
              window.scrollBy(0, distance);
              totalHeight += distance;
              scrolls++;
              
              // Stop after 20 scrolls (max ~4000px) or bottom reached
              if (totalHeight >= scrollHeight || scrolls >= 20) {
                clearInterval(timer);
                resolve();
              }
            }, 50);
          });
        });
      } catch (e) {}

      // Wait a bit for any lazy-loaded content, or skip if stuck (auto skip after 20 sec)
      await new Promise(r => setTimeout(r, 500));

      const html = await page.content();
      const $ = cheerio.load(html);
      
      // Whitelists for Scripts and Links
      const trustedScriptDomains = ['google-analytics.com', 'googletagmanager.com', 'facebook.net', 'cloudflare.com', 'unpkg.com', 'jsdelivr.net', 'react', 'next', 'vimeo.com', 'youtube.com'];
      
      // Analyze scripts
      $('script').each((_, el) => {
        const src = $(el).attr('src') || '';
        const content = $(el).html() || '';
        
        const isTrustedSrc = trustedScriptDomains.some(d => src.includes(d));
        if (src && !isTrustedSrc) {
          if (src.includes('bit.ly') || src.includes('short.url') || src.includes('eval') || src.includes('atob')) {
            suspiciousScripts.push(`Remote script obfuscation: ${src}`);
          }
        }
        
        if (!isTrustedSrc && content) {
          if (content.includes('eval(') || content.includes('atob(') || content.includes('unescape(')) {
            suspiciousScripts.push("Obfuscated inline script detected (eval/atob)");
          } else if (content.includes('window.location.replace') || content.includes('window.location.href =')) {
            // hidden redirects
            suspiciousScripts.push("Hidden JS redirect detected");
          }
        }
      });

      // Extract links and contacts using Puppeteer for best accuracy
      const currentHostname = getHostname(url);
      const forensicSignals = await page.evaluate((hostname) => {
        const internal = new Set();
        const external = new Set();
        const phones = new Set();
        const emails = new Set();
        
        const trustedExternalDomains = ['instagram.com', 'linkedin.com', 'x.com', 'twitter.com', 'facebook.com', 'coursera.org', 'netacad.com', 'google.com', 'youtube.com'];
        // 1. Links
        const links = Array.from(document.querySelectorAll('a[href]'));
        links.forEach(a => {
          try {
            const url = new URL(a.href);
            if (url.hostname === hostname) {
              internal.add(url.origin + url.pathname);
            } else if (url.protocol.startsWith('http')) {
              if (!trustedExternalDomains.some(d => url.hostname.includes(d))) {
                external.add(url.hostname);
              }
            }
            if (url.protocol === 'mailto:') {
              const email = url.pathname.split('?')[0];
              if (email) emails.add(email);
            }
            if (url.protocol === 'tel:') {
              const phone = url.pathname.split('?')[0];
              if (phone) phones.add(phone);
            }
          } catch {}
        });

        // 2. Text-based contacts (Regex in browser)
        // Check footer specifically for contacts
        const footer = document.querySelector('footer');
        const footerText = footer ? footer.innerText : '';
        const text = document.body.innerText;
        const fullTextForContacts = text + " " + footerText;
        
        const phoneRegex = /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}|\+91\s?\d{10}|\d{10}/g;
        const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
        
        const foundPhones = fullTextForContacts.match(phoneRegex) || [];
        const foundEmails = fullTextForContacts.match(emailRegex) || [];
        
        foundPhones.forEach(p => phones.add(p.trim()));
        foundEmails.forEach(e => emails.add(e.trim().toLowerCase()));

        // Brand Detection Fix: Extract title, logo alt, meta description
        const title = document.title || '';
        const metaDesc = document.querySelector('meta[name="description"]')?.content || '';
        const logoAlt = document.querySelector('img[src*="logo"], img[class*="logo"], img[id*="logo"]')?.alt || '';
        const footerBrand = footerText.substring(0, 500); // Check first 500 chars of footer for copyright/brand

        const images = Array.from(document.querySelectorAll('img')).map(img => ({
          src: img.src,
          alt: img.alt || ''
        })).filter(img => img.src);

        const audio = Array.from(document.querySelectorAll('audio, source[type^="audio"]')).map(a => a.src || '').filter(Boolean);
        const videos = Array.from(document.querySelectorAll('video, iframe')).map(v => {
          if (v.tagName.toLowerCase() === 'iframe') {
            if (v.src && (v.src.includes('youtube') || v.src.includes('vimeo') || v.src.includes('video') || v.src.includes('player'))) return v.src;
            return null;
          }
          return v.src || (v.querySelector('source') ? v.querySelector('source').src : null);
        }).filter(Boolean);
        
        const paymentForms = Array.from(document.querySelectorAll('input, form')).map(el => {
          const content = (el.name || '') + ' ' + (el.id || '') + ' ' + (el.className || '') + ' ' + (el.action || '');
          return content;
        }).filter(content => /card|cvv|cc-number|payment|crypto|upi|bitcoin|wallet/i.test(content));

        return { 
          internalLinks: Array.from(internal), 
          externalNodes: Array.from(external),
          phones: Array.from(phones),
          emails: Array.from(emails),
          images: Array.from(new Set(images.map(i => JSON.stringify(i)))).map(i => JSON.parse(i)),
          audio: Array.from(new Set(audio)),
          videos: Array.from(new Set(videos)),
          paymentForms: Array.from(new Set(paymentForms)),
          title,
          metaDesc,
          logoAlt,
          footerBrand
        };
      }, currentHostname);

      forensicSignals.externalNodes.forEach(node => externalLinks.add(node));

      $('script, style, noscript, iframe, svg, canvas').remove();
      const text = $("body").text().replace(/\s+/g, " ").trim();
      const title = $("title").text().trim();

      return {
        url,
        depth,
        title,
        text,
        html,
        redirects: [...new Set(redirects)],
        suspiciousScripts: [...new Set(suspiciousScripts)],
        externalLinks: Array.from(externalLinks).slice(0, 10),
        internalLinks: forensicSignals.internalLinks,
        phoneNumbers: forensicSignals.phones,
        emails: forensicSignals.emails,
        images: forensicSignals.images,
        audio: forensicSignals.audio,
        videos: forensicSignals.videos,
        paymentForms: forensicSignals.paymentForms,
        metaDesc: forensicSignals.metaDesc,
        logoAlt: forensicSignals.logoAlt,
        footerBrand: forensicSignals.footerBrand,
        timestamp: Date.now()
      };
    } finally {
      await page.close();
    }
  }
}
