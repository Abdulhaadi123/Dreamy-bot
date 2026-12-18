import puppeteer, { Browser, Page } from "puppeteer";

class BrowserManager {
  private static instance: BrowserManager;
  private browser: Browser | null = null;
  private isLaunching: boolean = false;
  private launchPromise: Promise<Browser> | null = null;

  private constructor() {}

  public static getInstance(): BrowserManager {
    if (!BrowserManager.instance) {
      BrowserManager.instance = new BrowserManager();
    }
    return BrowserManager.instance;
  }

  public async getBrowser(): Promise<Browser> {
    // If browser exists and is connected, return it
    if (this.browser && this.browser.connected) {
      return this.browser;
    }

    // If browser is currently launching, wait for it
    if (this.isLaunching && this.launchPromise) {
      return this.launchPromise;
    }

    // Launch new browser
    this.isLaunching = true;
    this.launchPromise = this.launchBrowser();

    try {
      this.browser = await this.launchPromise;
      return this.browser;
    } finally {
      this.isLaunching = false;
      this.launchPromise = null;
    }
  }

  public async createPage(): Promise<Page> {
    const browser = await this.getBrowser();

    return await browser.newPage();
  }

  public async closePage(page: Page): Promise<void> {
    try {
      if (!page.isClosed()) {
        await page.close();
      }
    } catch (error) {
      console.error("[BrowserManager] Error closing page:", error);
    }
  }

  public async close(): Promise<void> {
    if (this.browser) {
      console.log("[BrowserManager] Closing browser...");
      await this.browser.close();
      this.browser = null;
    }
  }

  private async launchBrowser(): Promise<Browser> {
    console.log("[BrowserManager] Launching new Chromium instance...");
    const browser = await puppeteer.launch({
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--disable-web-security",
        "--disable-features=IsolateOrigins,site-per-process",
      ],
    });

    // Handle browser disconnect
    browser.on("disconnected", () => {
      console.log("[BrowserManager] Browser disconnected");
      this.browser = null;
    });

    console.log("[BrowserManager] Chromium instance launched successfully");
    return browser;
  }
}

export default BrowserManager.getInstance();
