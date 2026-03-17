import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as cheerio from 'cheerio';

export interface ScrapedProduct {
  name?: string;
  price?: number;
  imageUrl?: string;
  description?: string;
}

@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

  async scrapeProduct(url: string): Promise<ScrapedProduct> {
    try {
      // Amazon uchun maxsus headers
      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Cache-Control': 'max-age=0',
      };

      const { data } = await axios.get(url, {
        headers,
        timeout: 15000,
      });

      const $ = cheerio.load(data);
      const result: ScrapedProduct = {};

      // Amazon specific selectors - try multiple approaches
      if (url.includes('amazon')) {
        // Price - try many selectors
        const priceSelectors = [
          '#priceblock_ourprice',
          '#priceblock_dealprice', 
          '#priceblock_saleprice',
          '.a-price .a-offscreen',
          '[data-asin-price]',
          '.a-price-whole',
          '#corePrice_feature_div .a-offscreen',
          '#corePriceDisplay_desktop_feature_div .a-offscreen',
          'span.a-price-whole',
          '.apexPriceToPay .a-offscreen',
        ];
        
        for (const selector of priceSelectors) {
          const priceText = $(selector).first().text().trim();
          if (priceText) {
            const priceMatch = priceText.replace(/,/g, '').match(/[\d.]+/);
            if (priceMatch) {
              result.price = parseFloat(priceMatch[0]);
              this.logger.log(`Found price: ${result.price} using selector: ${selector}`);
              break;
            }
          }
        }

        // Product title
        const titleSelectors = [
          '#productTitle',
          '#title',
          'h1.product-title-word-break',
        ];
        
        for (const selector of titleSelectors) {
          const title = $(selector).text().trim();
          if (title && title.length > 5) {
            result.name = title;
            this.logger.log(`Found title: ${title.substring(0, 50)}...`);
            break;
          }
        }

        // Product image
        const imageSelectors = [
          '#landingImage',
          '#imgBlkFront',
          '#main-image',
          'img#landingImage',
          '[data-old-hires]',
          '[data-a-dynamic-image]',
        ];
        
        for (const selector of imageSelectors) {
          const imgSrc = $(selector).attr('src') || $(selector).attr('data-old-hires');
          if (imgSrc && imgSrc.startsWith('http')) {
            result.imageUrl = imgSrc;
            this.logger.log(`Found image: ${imgSrc.substring(0, 50)}...`);
            break;
          }
        }

        // Try JSON-LD schema
        const jsonLd = $('script[type="application/ld+json"]').html();
        if (jsonLd) {
          try {
            const schema = JSON.parse(jsonLd);
            if (schema.name && !result.name) result.name = schema.name;
            if (schema.offers) {
              const offer = Array.isArray(schema.offers) ? schema.offers[0] : schema.offers;
              if (offer.price && !result.price) result.price = parseFloat(offer.price);
            }
            if (schema.image && !result.imageUrl) {
              result.imageUrl = Array.isArray(schema.image) ? schema.image[0] : schema.image;
            }
          } catch (e) {
            // Ignore JSON parse errors
          }
        }
      }

      // Generic meta tags (for other sites)
      if (!result.name) {
        result.name =
          $('meta[property="og:title"]').attr('content') ||
          $('meta[name="twitter:title"]').attr('content') ||
          $('title').text().trim() ||
          undefined;
      }

      if (!result.imageUrl) {
        result.imageUrl =
          $('meta[property="og:image"]').attr('content') ||
          $('meta[name="twitter:image"]').attr('content') ||
          undefined;
      }

      if (!result.description) {
        result.description =
          $('meta[property="og:description"]').attr('content') ||
          $('meta[name="description"]').attr('content') ||
          undefined;
      }

      // Generic price from meta
      if (!result.price) {
        const priceMetaContent =
          $('meta[property="product:price:amount"]').attr('content') ||
          $('meta[name="price"]').attr('content');
        if (priceMetaContent) {
          const parsed = parseFloat(priceMetaContent.replace(/,/g, ''));
          if (!isNaN(parsed)) result.price = parsed;
        }
      }

      this.logger.log(`Scraped result: ${JSON.stringify(result)}`);
      return result;
    } catch (error) {
      this.logger.warn(`Failed to scrape ${url}: ${error.message}`);
      return {};
    }
  }
}
